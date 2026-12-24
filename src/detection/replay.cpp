#include "engine.hpp"
#include <fstream>
J replay(std::string scenario,int threshold){
    J data=J::parse(std::ifstream("lab/fixtures.json"));
    BehaviorAnalyzer a;
    J rows=J::array(),alerts=J::array();
    int t=0;
    for(auto &v:data.at(scenario)){
        auto r=a.sample(v.at(0),v.at(1),v.at(2),threshold);
        r["second"]=++t;r["source"]="fixture-a";
        rows.push_back(r);if(r["alert"]==true)alerts.push_back(r);
    }
    return {{"schema",1},{"mode","REPLAY"},{"scenario",scenario},{"rows",rows},{"incidents",alerts},
            {"containers",J::array({J{{"name","fixture-a"},{"identity","Synthetic"}}})}};
}
