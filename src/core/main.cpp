#include "lab.hpp"
#include "../storage/store.hpp"
#include <iostream>
int main(int argc,char** argv)try{
    std::string a=argc>1?argv[1]:"health",b=argc>2?argv[2]:"";J j;
    if(a=="health")j=health();
    else if(a=="collect"){collect(b=="raw");return 0;}
    else if(a=="replay")j=replay(b,policy()["threshold"]);
    else if((a=="pause"||a=="resume")&&argc==4&&std::string(argv[3])=="--confirm-lab"&&!geteuid())j=ContainerTracker::change(b,a);
    else if(a=="init"||a=="backup"||a=="verify"||(a=="restore"&&argc==4&&std::string(argv[3])=="--confirm-lab"))j=recovery(a,b);
    else throw std::runtime_error("Unknown or unconfirmed operation");
    if(a=="backup"||a=="restore"||a=="verify"){
        try{Store audit(policy()["retention"]);audit.save(a,j);}
        catch(...){j["warning"]="Audit storage unavailable";}
    }
    std::cout<<j.dump()<<std::endl;
}catch(const std::exception& e){std::cerr<<e.what()<<std::endl;return 1;}
