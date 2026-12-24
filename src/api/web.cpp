#include <drogon/WebSocketController.h>
#include "demo.hpp"
#include "../storage/store.hpp"
#include <drogon/drogon.h>
#include <spdlog/spdlog.h>
using namespace drogon;
using WS=WebSocketConnectionPtr;
static std::mutex clientsLock;
static std::set<WS> clients;
static const std::string host="127.0.0.1:8080";
class Stream:public WebSocketController<Stream>{
public:
    WS_PATH_LIST_BEGIN
    WS_PATH_ADD("/api/v1/stream");
    WS_PATH_LIST_END
    void handleNewMessage(const WS& c,std::string&&,const WebSocketMessageType& type)override{
        if(type==WebSocketMessageType::Text||type==WebSocketMessageType::Binary)c->shutdown();
    }
    void handleNewConnection(const HttpRequestPtr& req,const WS& c)override{
        std::lock_guard g(clientsLock);
        if(req->getHeader("origin")!="http://"+host||clients.size()>=16)c->shutdown();
        else clients.insert(c);
    }
    void handleConnectionClosed(const WS& c)override{std::lock_guard g(clientsLock);clients.erase(c);}
};
static J snapshot(){
    fs::path p="/run/kernelshield/status.json";
    struct stat st{},dir{};
    J bad={{"mode","DEGRADED"},{"schema",1},{"timestamp",nowMs()},{"reason","Collector unavailable"}};
    if(lstat(p.parent_path().c_str(),&dir)||!S_ISDIR(dir.st_mode)||dir.st_uid||(dir.st_mode&0022)||
       lstat(p.c_str(),&st)||!S_ISREG(st.st_mode)||st.st_uid||(st.st_mode&0022)||st.st_size>262144)return bad;
    try{
        auto j=J::parse(std::ifstream(p));
        auto age=nowMs()-j.at("timestamp").get<long long>();
        if(j.at("schema")==1&&j.at("mode")=="DEGRADED")return j;
        if(age<0||age>3500){bad["reason"]="Collector heartbeat stale";return bad;}
        if(j.at("schema")==1&&j.at("mode")=="LIVE"&&j.at("containers").size()==3&&j.at("processes").size()<=128)return j;
    }catch(...){}
    bad["reason"]="Invalid collector data";return bad;
}
static J backups(){
    J list=J::array();
    for(auto& d:fs::directory_iterator("runtime")){
        auto s=d.path().filename().string();
        if(!s.starts_with("trusted-"))continue;
        try{list.push_back(recovery("verify",s.substr(8)));}
        catch(...){list.push_back({{"verified",false},{"version",s.substr(8)}});}
        if(list.size()==32)break;
    }
    return list;
}
int main()try{
    if(!geteuid())throw std::runtime_error("Web must be unprivileged");
    umask(0077);fs::create_directory("runtime");
    auto cfg=policy();std::unique_ptr<Store> store;
    try{store=std::make_unique<Store>(cfg["retention"]);}catch(...){spdlog::error("Persistence unavailable");}
    std::atomic_bool db=bool(store);
    auto& server=app();
    server.setDocumentRoot("frontend/dist").setUploadPath("runtime/uploads").setClientMaxBodySize(4096).addListener("127.0.0.1",8080);
    server.registerHandler("/api/v1/demo/alpha",[](const HttpRequestPtr& req,std::function<void(const HttpResponsePtr&)>&& send){
        auto res=HttpResponse::newHttpResponse();
        res->setContentTypeCode(CT_APPLICATION_JSON);
        auto j=snapshot();
        if(req->getHeader("host")!=host||req->getHeader("origin")!="http://"+host||
           req->getHeader("x-confirm-lab")!="alpha-v1"||!req->body().empty()||!req->query().empty()){
            res->setStatusCode(k403Forbidden);res->setBody(R"({"error":"Invalid demo request"})");
        }else if(j["mode"]!="LIVE"||!j["demo"].is_object()||j["demo"]["available"]!=true||!sendDemo()){
            res->setStatusCode(k409Conflict);res->setBody(R"({"error":"Demo unavailable or cooling down"})");
        }else{
            res->setStatusCode(k202Accepted);res->setBody(R"({"state":"queued"})");
        }
        send(res);
    },{Post});
    server.registerHandler("/api/v1/{1}",[&](const HttpRequestPtr& req,std::function<void(const HttpResponsePtr&)>&& send,std::string key){
        auto res=HttpResponse::newHttpResponse();res->setContentTypeCode(CT_APPLICATION_JSON);res->addHeader("Cache-Control","no-store");
        J out;
        try{
            if(req->getHeader("host")!=host)throw std::runtime_error("Host");
            auto j=snapshot();auto scenario=req->getParameter("scenario");
            if(key=="replay"){
                j=replay(scenario,cfg["threshold"]);j["timestamp"]=nowMs();
            }else if(key=="health"){
                j["health"]=health();
                if(j["mode"]=="LIVE"){
                    j["health"]["attach"]=std::to_string(j["attached"].get<int>())+" tracepoints attached";
                    j["health"]["Docker verification"]="Three lab workers confirmed by collector";
                    j["health"].erase("Docker socket");
                }
            }
            else if(key=="snapshots")j["snapshots"]=backups();
            else if(key=="benchmarks"){
                j["benchmarks"]=fs::exists("benchmarks/results.json")?J::parse(std::ifstream("benchmarks/results.json")):J::object();
                if(fs::exists("benchmarks/evidence/live.json"))j["experiment"]=J::parse(std::ifstream("benchmarks/evidence/live.json"));
            }else if(key!="overview"&&key!="containers"&&key!="processes"&&key!="kernel"&&key!="incidents")throw std::runtime_error("Endpoint");
            j["database"]=db.load();j["policy"]=cfg;out=std::move(j);
        }catch(...){res->setStatusCode(k400BadRequest);out={{"error","Invalid request or unavailable data"}};}
        res->setBody(out.dump());send(res);
    },{Get});
    server.getLoop()->runEvery(1.0,[&]{
        static long seq=0;static long long last=0;
        auto j=snapshot();
        if(j["mode"]=="LIVE"&&j["timestamp"]!=last&&store){
            last=j["timestamp"];
            try{store->save("metrics",{{"time",last},{"rows",j["rows"]},{"incidents",j["incidents"]}});db=true;}catch(...){db=false;}
        }
        auto msg=J{{"sequence",++seq},{"schema",1},{"mode",j["mode"]},{"timestamp",j["timestamp"]}}.dump();
        std::lock_guard g(clientsLock);for(auto& c:clients)if(c->connected())c->send(msg);
    });
    server.run();
}catch(const std::exception& e){spdlog::error("{}",e.what());return 1;}
