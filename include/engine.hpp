#pragma once
#include <nlohmann/json.hpp>
#include <deque>
#include <algorithm>
#include <numeric>
#include <cmath>
using J=nlohmann::json;
struct RiskScorer {
    static int score(double base,double writes,double changes,bool canary){
        return (writes>=32 && writes>4*std::max(1.,base)?35:0)
             + (changes>=8?35:0)+(canary?30:0);
    }
};
class BehaviorAnalyzer {
    std::deque<double> history;
public:
    J sample(double w,double m,bool canary=false,int threshold=65){
        double base=std::accumulate(history.begin(),history.end(),0.)/std::max<size_t>(1,history.size());
        bool ready=history.size()>=3;
        int score=RiskScorer::score(base,w,m,canary);
        bool alert=ready && score>=threshold;
        if(!alert){history.push_back(w);if(history.size()>30)history.pop_front();}
        return {{"writes",w},{"mutations",m},{"canary",canary},{"baseline",base},
                {"ready",ready},{"score",score},{"alert",alert}};
    }
};
J replay(std::string scenario,int threshold=65);
