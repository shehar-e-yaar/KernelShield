#include "lab.hpp"
#include <curl/curl.h>
#include <thread>
static size_t receive(char* p,size_t s,size_t n,void* ptr){
    auto& out=*static_cast<std::string*>(ptr);
    if(out.size()+s*n>1048576)return 0;
    out.append(p,s*n);return s*n;
}
static J request(std::string endpoint,bool post=false,std::string payload="",long expected=0){
    std::unique_ptr<CURL,decltype(&curl_easy_cleanup)> h(curl_easy_init(),curl_easy_cleanup);
    auto c=h.get();if(!c)throw std::runtime_error("curl unavailable");
    std::string body,url="http://localhost/"+(endpoint.starts_with("exec/")?endpoint:"containers/"+endpoint);
    // Private lab selection is explicit. Never fall back to another daemon.
    const char* lab=std::getenv("KS_PRIVATE_LAB");
    curl_easy_setopt(c,CURLOPT_UNIX_SOCKET_PATH,lab && std::string_view(lab)=="1"
        ? "/run/ks-lab/docker.sock" : "/var/run/docker.sock");
    curl_easy_setopt(c,CURLOPT_PROXY,"");
    curl_easy_setopt(c,CURLOPT_URL,url.c_str());
    curl_easy_setopt(c,CURLOPT_TIMEOUT_MS,1500L);
    curl_easy_setopt(c,CURLOPT_WRITEFUNCTION,receive);
    curl_easy_setopt(c,CURLOPT_WRITEDATA,&body);
    std::unique_ptr<curl_slist,decltype(&curl_slist_free_all)> headers(
        curl_slist_append(nullptr,"Content-Type: application/json"),curl_slist_free_all);
    if(post){
        curl_easy_setopt(c,CURLOPT_HTTPHEADER,headers.get());
        curl_easy_setopt(c,CURLOPT_POSTFIELDS,payload.c_str());
    }
    if(curl_easy_perform(c)!=CURLE_OK)throw std::runtime_error("Docker unavailable");
    long status=0;curl_easy_getinfo(c,CURLINFO_RESPONSE_CODE,&status);
    if(status!=(expected?expected:post?204:200))throw std::runtime_error("Docker rejected request or lab missing");
    return body.empty()?J{}:J::parse(body);
}
// No request data is interpolated into the workload. One new file on alpha's tmpfs.
void runAlphaDemo(const J& alpha){
    if(alpha.at("name")!="alpha"||alpha.at("paused")!=false||
       std::string_view(getenv("KS_PRIVATE_LAB")?getenv("KS_PRIVATE_LAB"):"")!="1")
        throw std::runtime_error("Private lab required");
    auto id=alpha.at("id").get<std::string>();
    auto info=request(id+"/json");
    if(info.at("Config").at("Image")!="ks-worker:local"||
       !info.at("HostConfig").at("Tmpfs").contains("/lab")||
       info.at("HostConfig").at("ReadonlyRootfs")!=true||
       info.at("HostConfig").at("NetworkMode")!="none")
        throw std::runtime_error("Unexpected lab configuration");
    static constexpr auto script=R"SH(
        set -eu
        b=/bin/busybox
        d=$($b mktemp -d /lab/demo.XXXXXX)
        trap '$b rm -f "$d/a" "$d/b"; $b rmdir "$d"' EXIT
        $b dd if=/dev/zero of="$d/a" bs=1 count=12000 2>/dev/null
        i=0
        while [ "$i" -lt 12 ]; do
            $b mv "$d/a" "$d/b"
            $b mv "$d/b" "$d/a"
            i=$((i+1))
        done
    )SH";
    J spec={{"Cmd",J::array({"/bin/busybox","sh","-c",script})},{"Privileged",false}};
    std::string exec=request(id+"/exec",true,spec.dump(),201).at("Id");
    if(exec.size()!=64||exec.find_first_not_of("0123456789abcdef")!=std::string::npos)
        throw std::runtime_error("Invalid exec identifier");
    request("exec/"+exec+"/start",true,R"({"Detach":true,"Tty":false})",200);
}
J ContainerTracker::inspect(std::string name){
    if(std::find(labNames.begin(),labNames.end(),name)==labNames.end())throw std::runtime_error("Outside lab");
    auto d=request("kernelshield-"+name+"-1/json");
    auto labels=d.at("Config").at("Labels");auto s=d.at("State");
    std::string id=d.at("Id");
    if(id.size()!=64||id.find_first_not_of("0123456789abcdef")!=std::string::npos||
       labels["org.kernelshield.lab"]!="disposable-v1"||labels["com.docker.compose.project"]!="kernelshield"||
       labels["com.docker.compose.service"]!=name||s["Running"]!=true)throw std::runtime_error("Unverified lab identity");
    int pid=s.at("Pid");std::string line;
    std::getline(std::ifstream("/proc/"+std::to_string(pid)+"/cgroup"),line);
    struct stat st{};
    if(!line.starts_with("0::/")||line.find("..")!=std::string::npos||line.find(id)==std::string::npos||
       stat(("/sys/fs/cgroup"+line.substr(3)).c_str(),&st))throw std::runtime_error("Unknown cgroup");
    return {{"name",name},{"id",id},{"pid",pid},{"paused",s.at("Paused")},{"cg",st.st_ino},{"identity","Verified"}};
}
J ContainerTracker::change(std::string name,std::string action,const J* expected){
    if(action!="pause"&&action!="resume")throw std::runtime_error("Invalid action");
    auto a=inspect(name);
    if(expected && (a.at("id")!=expected->at("id") || a.at("pid")!=expected->at("pid") ||
        a.at("cg")!=expected->at("cg") || a.at("paused")!=false))
        throw std::runtime_error("Container changed before auto-pause");
    auto start=steady_clock::now();
    request(a["id"].get<std::string>()+(action=="pause"?"/pause":"/unpause"),true);
    for(int i=0;i<10;i++){
        auto b=inspect(name);
        if(a["id"]!=b["id"]||a["cg"]!=b["cg"])break;
        if(b["paused"]==(action=="pause")){
            b["elapsed_ms"]=duration_cast<milliseconds>(steady_clock::now()-start).count();return b;
        }
        std::this_thread::sleep_for(milliseconds(50));
    }
    throw std::runtime_error("State unconfirmed. Inspect lab manually");
}
