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
    static J change(std::string name,std::string action);
};
J health();
J recovery(std::string action,std::string version);
void collect(bool raw);
inline J policy(){
    auto p=J::parse(std::ifstream("configs/policy.json"));
    for(auto [k,min,max]:{std::tuple{"threshold",50,100},{"retention",10,1000},{"interval_ms",1000,1000}})
        if(!p.at(k).is_number_integer()||p[k]<min||p[k]>max)throw std::runtime_error("Invalid policy");
    return p;
}
