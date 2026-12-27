#include "lab.hpp"
#include <gtest/gtest.h>
TEST(Detection,Warmup){BehaviorAnalyzer a;EXPECT_FALSE(a.sample(500,40,true)["alert"].get<bool>());}
TEST(Detection,Burst){EXPECT_EQ(replay("suspicious")["incidents"].size(),2);}
TEST(Detection,Backup){EXPECT_TRUE(replay("backup")["incidents"].empty());}
TEST(Detection,Boundary){EXPECT_EQ(RiskScorer::score(8,32,8,false),35);EXPECT_EQ(RiskScorer::score(8,33,8,false),70);}
TEST(Safety,Unknown){EXPECT_THROW(replay("../"),std::exception);
EXPECT_THROW(ContainerTracker::inspect("prod"),std::exception);
EXPECT_THROW(recovery("restore","../"),std::exception);}
TEST(Containment,PrivateLiveAlertsOnly){
    setenv("KS_PRIVATE_LAB","1",1);setenv("KS_AUTO_PAUSE","1",1);
    BehaviorAnalyzer a;
    J worker={{"name","alpha"},{"identity","Verified"},{"paused",false}};
    auto row=[&](double w,double m){auto r=a.sample(w,m,false,65);r["source"]="alpha";return r;};
    EXPECT_FALSE(shouldAutoPause(row(1000,0),worker,false));
    row(1000,0);row(1000,0);
    EXPECT_FALSE(shouldAutoPause(row(1000,0),worker,false));
    auto alert=row(13000,24); EXPECT_EQ(alert["score"],70);
    EXPECT_TRUE(shouldAutoPause(alert,worker,false));
    EXPECT_FALSE(shouldAutoPause(alert,worker,true));
    worker["paused"]=true; EXPECT_FALSE(shouldAutoPause(alert,worker,false));
    worker["paused"]=false;worker["name"]="beta"; EXPECT_FALSE(shouldAutoPause(alert,worker,false));
    worker["name"]="alpha";unsetenv("KS_PRIVATE_LAB");EXPECT_FALSE(shouldAutoPause(alert,worker,false));
    unsetenv("KS_AUTO_PAUSE");
}
TEST(Policy,Valid){EXPECT_EQ(policy()["threshold"],65);}
