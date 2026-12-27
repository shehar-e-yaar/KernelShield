#include "lab.hpp"
#include "demo.hpp"
#include "schema.h"
#include <bpf/libbpf.h>
#include <bpf/bpf.h>
#include <csignal>
#include <iostream>
#include <sys/sysinfo.h>
#include <ctime>
static long rssKiB(){
    long total=0,resident=0;
    if(!(std::ifstream("/proc/self/statm")>>total>>resident))return -1;
    return resident*sysconf(_SC_PAGESIZE)/1024;
}
static volatile sig_atomic_t stopped=0;
struct EventIngestor {
    std::deque<event> recent;
    static int add(void *ctx,void *p,size_t n){
        if(n!=sizeof(event))return -1;
        auto& q=static_cast<EventIngestor*>(ctx)->recent;
        if(q.size()==128)q.pop_front();
        q.push_back(*static_cast<event*>(p));return 0;
    }
};
struct EBPFManager {
    using Link=std::unique_ptr<bpf_link,decltype(&bpf_link__destroy)>;
    fs::path objectPath=fs::read_symlink("/proc/self/exe").parent_path()/"sensor.bpf.o";
    std::unique_ptr<bpf_object,decltype(&bpf_object__close)> obj{bpf_object__open_file(objectPath.c_str(),nullptr),bpf_object__close};
    std::vector<Link> links;
    int map;
    EBPFManager(bool raw){
        if(!obj)throw std::runtime_error("Open sensor failed");
        int flag=raw;
        auto ro=bpf_object__find_map_by_name(obj.get(),".rodata");
        if(raw&&(!ro||bpf_map__set_initial_value(ro,&flag,sizeof flag)))throw std::runtime_error("Raw mode unavailable");
        if(bpf_object__load(obj.get()))throw std::runtime_error("BPF load failed. Inspect verifier log");
        map=bpf_object__find_map_fd_by_name(obj.get(),"scope");
        bpf_program *prog;
        bpf_object__for_each_program(prog,obj.get()){
            links.emplace_back(bpf_program__attach(prog),bpf_link__destroy);
            if(!links.back())throw std::runtime_error("Tracepoint attachment failed");
        }
    }
};
static void publish(J j){
    const fs::path dir="/run/kernelshield";
    fs::create_directory(dir);
    struct stat st{};
    if(lstat(dir.c_str(),&st)||!S_ISDIR(st.st_mode)||st.st_uid||(st.st_mode&0022))throw std::runtime_error("Unsafe IPC directory");
    j["timestamp"]=nowMs();j["schema"]=1;
    std::ofstream out(dir/"next");out.exceptions(std::ios::failbit|std::ios::badbit);
    out<<j.dump(-1,' ',false,J::error_handler_t::replace);out.close();
    fs::rename(dir/"next",dir/"status.json");
}
void collect(bool raw){
    if(geteuid())throw std::runtime_error("Collector requires supervised privileges");
    umask(0022);
    std::signal(SIGINT,[](int){stopped=1;});std::signal(SIGTERM,[](int){stopped=1;});
    try {
        auto config=policy();
        publish({{"mode","DEGRADED"},{"reason","Starting collector"}});
        Demo demo;
        demo.openSocket();
        J containers=J::array();for(auto name:labNames)containers.push_back(ContainerTracker::inspect(name));
        EBPFManager b(raw);EventIngestor q;
        std::unique_ptr<ring_buffer,decltype(&ring_buffer__free)> ring(
            ring_buffer__new(bpf_object__find_map_fd_by_name(b.obj.get(),"events"),EventIngestor::add,&q,nullptr),ring_buffer__free);
        if(!ring)throw std::runtime_error("Ring unavailable");
        for(auto& c:containers){
            __u64 id=c["cg"];stats z{};
            if(bpf_map_update_elem(b.map,&id,&z,BPF_NOEXIST))throw std::runtime_error("Scope registration failed");
        }
        stats prev[3]{};BehaviorAnalyzer analyzers[3];auto last=steady_clock::now();
        J alerts=J::array();
        auto cpu=std::clock();
        while(!stopped){
            if(ring_buffer__poll(ring.get(),100)<0&&!stopped)throw std::runtime_error("Ring poll failed");
            if(steady_clock::now()-last<seconds(1))continue;
            for(auto& c:containers){
                auto check=ContainerTracker::inspect(c["name"]);
                if(check["id"]!=c["id"]||check["cg"]!=c["cg"]||check["pid"]!=c["pid"])throw std::runtime_error("Identity changed. Restart collector");
                c=check;
            }
            auto end=steady_clock::now();double dt=duration<double>(end-last).count();last=end;
            J processes=J::array(),rows=J::array(),demoState;int i=0;
            for(auto& c:containers){
                __u64 id=c["cg"];stats s{},old=prev[i];
                if(bpf_map_lookup_elem(b.map,&id,&s))throw std::runtime_error("Stats unavailable");
                c["attempts"]=s.attempts;c["completed"]=s.completed;c["bytes"]=s.bytes;c["sent"]=s.sent;c["lost"]=s.lost;
                // Keep frozen windows out of the learned baseline.
                auto frozen=analyzers[i];
                auto r=(c.at("paused")==true ? frozen : analyzers[i]).sample((s.completed[1]-old.completed[1])/dt,
                   (s.completed[2]+s.completed[3]-old.completed[2]-old.completed[3])/dt,false,config["threshold"]);
                r["source"]=c["name"];r["timestamp"]=nowMs();
                if(shouldAutoPause(r,c,raw)){
                    try{
                        auto confirmed=ContainerTracker::change(c.at("name"),"pause",&c);
                        c["paused"]=confirmed.at("paused");
                        r["containment"]="paused";
                        r["pause_ms"]=confirmed.at("elapsed_ms");
                        std::cerr<<"Auto-paused "<<c.at("name")<<" at "<<r.at("score")<<std::endl;
                    }catch(const std::exception& ex){
                        r["containment"]="unconfirmed";
                        std::cerr<<"Auto-pause unconfirmed for "<<c.at("name")<<": "<<ex.what()<<std::endl;
                    }
                }
                if(c["name"]=="alpha")demoState=demo.sample(r,c);
                rows.push_back(r);
                if(r["alert"]==true){alerts.push_back(r);if(alerts.size()>32)alerts.erase(0);}
                for(auto& e:q.recent)if(e.cg==id)processes.push_back({{"pid",e.pid},{"start_ns",e.start},{"command",std::string(e.comm,strnlen(e.comm,16))},{"ns",e.ns},{"category",e.op},{"result",e.result},{"container",c["name"]}});
                prev[i++]=s;
            }
            auto current=std::clock();
            J usage={{"cpuCorePercent",100.*(current-cpu)/CLOCKS_PER_SEC/dt},{"rssKiB",rssKiB()}};
            cpu=current;
            publish({{"mode","LIVE"},{"demo",demoState},{"collector",usage},{"raw",raw},{"containers",containers},{"processes",processes},{"rows",rows},{"incidents",alerts},{"attached",b.links.size()}});
        }
        publish({{"mode","DEGRADED"},{"reason","Stopped"}});
    } catch(const std::exception& e){publish({{"mode","DEGRADED"},{"reason",e.what()}});throw;}
}
