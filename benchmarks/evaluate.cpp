#include "lab.hpp"
#include "../src/storage/store.hpp"
#include <iostream>
int main(){
    J raw=J::array();int tp=0,fp=0,tn=0,fn=0;
    for(auto name:{"benign","backup","suspicious","canary","slow"}){
        bool label=std::string(name)!="backup"&&std::string(name)!="benign";
        auto config=policy();bool predicted=false;
        replay(name,config["threshold"]);
        for(int i=0;i<5;i++){
            auto t=steady_clock::now();
            auto report=replay(name,config["threshold"]);
            auto us=duration_cast<microseconds>(steady_clock::now()-t).count();
            predicted=!report["incidents"].empty();
            raw.push_back({{"scenario",name},{"positive",label},{"detected",predicted},{"run",i+1},{"fixture_us",us}});
        }
        if(label){if(predicted)tp++;else fn++;}
        else{if(predicted)fp++;else tn++;}
    }
    J out={{"mode","REPLAY"},{"timestamp",nowMs()},{"kernel",health()["kernel"]},{"unique fixtures",5},{"TP",tp},{"TN",tn},{"FP",fp},{"FN",fn},{"recall",double(tp)/(tp+fn)},{"false positive rate",double(fp)/(fp+tn)}};
    if(tp+fp)out["precision"]=double(tp)/(tp+fp);
    for(auto name:{"benign","backup","suspicious","canary","slow"}){
        std::vector<double> t;
        for(auto& r:raw)if(r["scenario"]==name)t.push_back(r["fixture_us"]);
        std::sort(t.begin(),t.end());
        double mean=std::accumulate(t.begin(),t.end(),0.)/t.size(),variance=0;
        for(auto v:t)variance+=(v-mean)*(v-mean);
        out[std::string(name)+" (µs)"]={{"mean",mean},{"median",t[2]},{"sample_sd",std::sqrt(variance/4)}};
    }
    fs::create_directory("runtime");
    Store audit(policy()["retention"]);
    audit.save("benchmark",out);
    std::ofstream("benchmarks/raw.json")<<raw.dump(2);
    std::ofstream("benchmarks/results.json")<<out.dump(2);
    std::cout<<out.dump()<<std::endl;
}
