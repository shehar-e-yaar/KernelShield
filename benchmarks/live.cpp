#include "lab.hpp"
#include <iostream>
#include <thread>
#include <sstream>
#include <sys/wait.h>
#include <csignal>
using namespace std::chrono;
static void require(bool ok,const char* why){if(!ok)throw std::runtime_error(why);}
static J readJson(fs::path p){return J::parse(std::ifstream(p));}
static J container(const J& j,std::string name){
    for(auto& c:j.at("containers"))if(c.at("name")==name)return c;
    throw std::runtime_error("Missing worker");
}
static J verify(){
    auto before=readJson("evidence/before.json"),frozen=readJson("evidence/frozen.json"),
         peers=readJson("evidence/peers.json"),after=readJson("evidence/after.json");
    J result;
    for(auto name:labNames){
        auto a=container(before,name),b=container(frozen,name),c=container(peers,name),d=container(after,name);
        for(auto x:{a,b,c,d})require(x["id"]==a["id"]&&x["cg"]==a["cg"]&&x["identity"]=="Verified","Worker changed");
        require(a["paused"]==false&&d["paused"]==false&&b["paused"]==(name=="alpha")&&c["paused"]==(name=="alpha"),"Unexpected state");
        long diff=c["bytes"].get<long>()-b["bytes"].get<long>();
        require((name=="alpha"?diff==0:diff>0)&&d["bytes"]>c["bytes"],"Incorrect isolation");
        result[name+" bytes during pause"]=diff;
    }
    result["pause ms"]=readJson("evidence/pause.json").at("elapsed_ms");
    result["resume ms"]=readJson("evidence/resume.json").at("elapsed_ms");
    return result;
}
static long field(fs::path file,std::string key){
    std::ifstream f(file);std::string k,line;
    while(f>>k){if(k==key){long n;if(f>>n)return n;}std::getline(f,line);}
    throw std::runtime_error("Metric unavailable: "+key);
}
static long ticks(int pid){
    if(!pid)return 0;
    std::ifstream in("/proc/"+std::to_string(pid)+"/stat");
    std::string token;for(int i=0;i<13;i++)in>>token;
    long u,s;require(bool(in>>u>>s),"Process disappeared");return u+s;
}
struct Monitor{
    pid_t pid=0;
    explicit Monitor(bool on){
        if(!on)return;
        pid=fork();require(pid>=0,"fork failed");
        if(!pid){execl("build/ks","ks","collect",nullptr);_exit(127);}
    }
    ~Monitor(){if(pid>0){kill(pid,SIGTERM);waitpid(pid,nullptr,0);}}
};
struct Sample{
    long total=0,busy=0,cpu=0,workerUs=0,rss=0,workerBytes=0;
    steady_clock::time_point time=steady_clock::now();
    Sample(pid_t pid,const std::vector<fs::path>& dirs){
        std::ifstream proc("/proc/stat");std::string key;proc>>key;
        for(int i=0;i<8;i++){long n;proc>>n;total+=n;if(i!=3&&i!=4)busy+=n;}
        cpu=ticks(pid);
        if(pid)rss=field("/proc/"+std::to_string(pid)+"/status","VmRSS:");
        for(auto& dir:dirs){
            workerUs+=field(dir/"cpu.stat","usage_usec");
            long n;require(bool(std::ifstream(dir/"memory.current")>>n),"Missing RAM accounting");workerBytes+=n;
        }
    }
};
static J trial(bool on,int pair){
    std::vector<fs::path> dirs;
    for(auto name:labNames){
        auto c=ContainerTracker::inspect(name);require(c["paused"]==false,"Paused worker");
        std::string line;std::getline(std::ifstream("/proc/"+c["pid"].dump()+"/cgroup"),line);
        dirs.emplace_back("/sys/fs/cgroup"+line.substr(3));
    }
    Monitor monitor(on);
    std::this_thread::sleep_for(seconds(3));
    auto snap=[](){auto j=readJson("/run/kernelshield/status.json");
        require(j.at("mode")=="LIVE"&&j.at("attached")==16&&nowMs()-j.at("timestamp").get<long long>()<2500,"Unhealthy sensor");return j;};
    J first;if(on)first=snap();
    Sample a(monitor.pid,dirs);
    double rss=0,worker=0;
    for(int i=1;i<=6;i++){
        std::this_thread::sleep_until(a.time+seconds(i));
        Sample s(monitor.pid,dirs);rss+=s.rss;worker+=s.workerBytes;
    }
    Sample b(monitor.pid,dirs);
    double dt=duration<double>(b.time-a.time).count();
    J r={{"pair",pair},{"monitor",on},{"seconds",dt},{"hostBusyPct",100.*(b.busy-a.busy)/(b.total-a.total)},
         {"collectorCorePct",100.*(b.cpu-a.cpu)/sysconf(_SC_CLK_TCK)/dt},{"collectorRSSMiB",rss/6144},
         {"workersCorePct",(b.workerUs-a.workerUs)/10000./dt},{"workersMiB",worker/6/1048576}};
    if(on){
        auto last=snap();
        for(auto name:labNames){
            auto x=container(first,name),y=container(last,name);
            require(x["id"]==y["id"]&&y["bytes"]>x["bytes"],"No progress");
            r["bytes"][name]=y["bytes"].get<long>()-x["bytes"].get<long>();
            r["dropped"][name]=y["lost"].get<long>()-x["lost"].get<long>();
        }
    }
    return r;
}
int main()try{
    J summary=verify();std::cout<<summary.dump()<<std::endl;
    std::ofstream out("evidence/trials.jsonl");out.exceptions(std::ios::failbit|std::ios::badbit);
    J rows=J::array();
    for(int i=1;i<=5;i++)for(bool on:{i%2==0,i%2!=0}){
        auto r=trial(on,i);out<<r.dump()<<std::endl;rows.push_back(r);
        std::cout<<i<<" monitor="<<on<<" cpu="<<r["collectorCorePct"]<<" rss="<<r["collectorRSSMiB"]<<std::endl;
    }
    for(auto key:{"hostBusyPct","collectorCorePct","collectorRSSMiB","workersCorePct","workersMiB"}){
        std::vector<double> diffs;double off=0,on=0;
        for(int i=1;i<=5;i++){
            double a=0,b=0;
            for(auto& r:rows)if(r["pair"]==i)(r["monitor"]==true?b:a)=r[key];
            off+=a;on+=b;diffs.push_back(b-a);
        }
        double delta=(on-off)/5,ss=0;
        for(auto d:diffs)ss+=(d-delta)*(d-delta);
        std::sort(diffs.begin(),diffs.end());
        summary[key]={{"off",off/5},{"on",on/5},{"meanDelta",delta},{"medianDelta",diffs[2]},{"sdDelta",std::sqrt(ss/4)}};
    }
    summary["kernel"]=health()["kernel"];summary["timestamp"]=nowMs();summary["pairs"]=5;
    std::ofstream("evidence/live.json")<<summary.dump(2);std::cout<<summary.dump()<<std::endl;
}catch(const std::exception& e){std::cerr<<e.what()<<std::endl;return 1;}
