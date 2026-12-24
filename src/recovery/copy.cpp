#include "lab.hpp"
#include "digest.hpp"
#include <fcntl.h>
static void writeNew(fs::path p,const std::string& data){
    int fd=open(p.c_str(),O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
    if(fd<0)throw std::runtime_error("Destination exists or unavailable");
    auto n=write(fd,data.data(),data.size());
    if(close(fd)||n!=(ssize_t)data.size())throw std::runtime_error("Partial write");
}
static std::string readSmall(fs::path p){
    if(!fs::is_regular_file(fs::symlink_status(p))||fs::file_size(p)>65536)throw std::runtime_error("Missing or invalid fixture");
    std::ifstream in(p,std::ios::binary);
    if(!in)throw std::runtime_error("Unreadable fixture");
    return std::string(std::istreambuf_iterator<char>(in),{});
}
J recovery(std::string action,std::string version){
    if(geteuid()==0)throw std::runtime_error("Use unprivileged operator");
    fs::path root="runtime",src=root/"canary.txt";
    fs::create_directory(root);
    if(action=="init"){writeNew(src,"KernelShield benign fixture\n");return {{"created",true}};}
    if(action=="backup")version=std::to_string(nowMs());
    if(version.size()!=13||version.find_first_not_of("0123456789")!=std::string::npos)throw std::runtime_error("Invalid version");
    auto dir=root/("backup-"+version),manifest=root/("trusted-"+version);
    if(action=="backup"){
        if(!fs::create_directory(dir))throw std::runtime_error("Version conflict");
        auto data=readSmall(src);writeNew(dir/"copy",data);writeNew(manifest,digest(data));
    }
    auto data=readSmall(dir/"copy"),expected=readSmall(manifest);
    if(digest(data)!=expected)throw std::runtime_error("Backup integrity failed");
    J result={{"version",version},{"sha256",expected},{"verified",true}};
    if(fs::exists(src))result["canary_matches"]=digest(readSmall(src))==expected;
    if(action=="restore"){
        auto dst=root/("restored-"+std::to_string(nowMs()));
        if(!fs::create_directory(dst))throw std::runtime_error("Output exists");
        writeNew(dst/"canary.txt",data);
        if(digest(readSmall(dst/"canary.txt"))!=expected)throw std::runtime_error("Restore mismatch");
        result["output"]=dst.string();
    }
    return result;
}
