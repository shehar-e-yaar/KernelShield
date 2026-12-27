#pragma once
#include "engine.hpp"
#include <filesystem>
#include <fstream>
#include <chrono>
#include <sys/stat.h>
#include <unistd.h>
namespace fs=std::filesystem;
using namespace std::chrono;
inline long long nowMs(){return duration_cast<milliseconds>(system_clock::now().time_since_epoch()).count();}
inline const std::vector<std::string> labNames={"alpha","beta","gamma"};
struct ContainerTracker{
    static J inspect(std::string name);
    static J change(std::string name,std::string action,const J* expected=nullptr);
};
inline bool shouldAutoPause(const J& row,const J& worker,bool raw){
    auto enabled=[](const char* key){auto v=std::getenv(key);return v && std::string_view(v)=="1";};
    return !raw && enabled("KS_PRIVATE_LAB") && enabled("KS_AUTO_PAUSE") &&
        row.at("alert")==true && row.at("ready")==true && worker.at("paused")==false &&
        worker.at("identity")=="Verified" && row.at("source")==worker.at("name") &&
        std::find(labNames.begin(),labNames.end(),worker.at("name").get<std::string>())!=labNames.end();
}
J health();
J recovery(std::string action,std::string version);
void collect(bool raw);
inline J policy(){
    auto p=J::parse(std::ifstream("configs/policy.json"));
    for(auto [k,min,max]:{std::tuple{"threshold",50,100},{"retention",10,1000},{"interval_ms",1000,1000}})
        if(!p.at(k).is_number_integer()||p[k]<min||p[k]>max)throw std::runtime_error("Invalid policy");
    return p;
}
