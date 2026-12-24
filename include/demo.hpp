#pragma once
#include "lab.hpp"
#include <sys/socket.h>
#include <sys/un.h>
#include <cstring>
inline sockaddr_un demoAddress(){
    sockaddr_un addr{};
    addr.sun_family=AF_UNIX;
    std::strcpy(addr.sun_path,"/run/kernelshield/demo.sock");
    return addr;
}
inline constexpr char demoMessage[]="alpha-v1";
inline bool sendDemo(){
    int fd=socket(AF_UNIX,SOCK_DGRAM|SOCK_NONBLOCK|SOCK_CLOEXEC,0);
    if(fd<0)return false;
    auto addr=demoAddress();
    auto n=sendto(fd,demoMessage,sizeof demoMessage,0,(sockaddr*)&addr,sizeof addr);
    close(fd);
    return n==sizeof demoMessage;
}
void runAlphaDemo(const J&);
class Demo {
    int fd=-1;
    steady_clock::time_point next{};
    int remaining=0;
    J status={{"state","idle"}};
public:
    void openSocket(){
        auto group=getenv("KS_DEMO_GID");
        if(!group||!getenv("KS_PRIVATE_LAB")||std::string_view(getenv("KS_PRIVATE_LAB"))!="1")return;
        auto gid=std::stoul(group);
        if(!gid||gid>=UINT32_MAX)throw std::runtime_error("Invalid demo group");
        auto addr=demoAddress();
        fd=socket(AF_UNIX,SOCK_DGRAM|SOCK_NONBLOCK|SOCK_CLOEXEC,0);
        unlink(addr.sun_path);
        if(fd<0||bind(fd,(sockaddr*)&addr,sizeof addr)||chown(addr.sun_path,0,gid)||chmod(addr.sun_path,0620))
            throw std::runtime_error("Demo socket unavailable");
    }
    ~Demo(){if(fd>=0){close(fd);unlink(demoAddress().sun_path);}}
    J sample(J& row,const J& alpha){
        if(fd<0)return nullptr;
        if(remaining){
            row["demo"]=status["started"];
            if(!status.contains("peak")||row["score"]>status["peak"]["score"])status["peak"]=row;
            if(!--remaining)status["state"]=status["peak"]["alert"]==true?"detected":"no-alert";
        }
        char msg[32];bool requested=false;
        for(int i=0;i<32;i++){
            auto n=recv(fd,msg,sizeof msg,MSG_TRUNC);
            if(n<0)break;
            if(n==sizeof demoMessage&&!memcmp(msg,demoMessage,n))requested=true;
        }
        auto now=steady_clock::now();
        bool ready=row["ready"]==true&&alpha["paused"]==false;
        if(requested&&ready&&now>=next){
            next=now+seconds(12);
            status={{"state","running"},{"started",nowMs()}};
            try{runAlphaDemo(alpha);remaining=3;}
            catch(...){status["state"]="failed";}
        }
        status["cooldown"]=std::max(0LL,(long long)ceil(duration<double>(next-now).count()));
        status["available"]=ready&&now>=next;
        return status;
    }
};
