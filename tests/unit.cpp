#include "lab.hpp"
#include <gtest/gtest.h>
TEST(Detection,Warmup){BehaviorAnalyzer a;EXPECT_FALSE(a.sample(500,40,true)["alert"].get<bool>());}
TEST(Detection,Burst){EXPECT_EQ(replay("suspicious")["incidents"].size(),2);}
TEST(Detection,Backup){EXPECT_TRUE(replay("backup")["incidents"].empty());}
TEST(Detection,Boundary){EXPECT_EQ(RiskScorer::score(8,32,8,false),35);EXPECT_EQ(RiskScorer::score(8,33,8,false),70);}
TEST(Safety,Unknown){EXPECT_THROW(replay("../"),std::exception);
EXPECT_THROW(ContainerTracker::inspect("prod"),std::exception);
EXPECT_THROW(recovery("restore","../"),std::exception);}
TEST(Policy,Valid){EXPECT_EQ(policy()["threshold"],65);}
