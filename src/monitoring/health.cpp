#include "lab.hpp"
#include <sys/utsname.h>
J health(){
    utsname u{};uname(&u);
    std::string lsm,filesystem;
    std::getline(std::ifstream("/sys/kernel/security/lsm"),lsm);
    std::ifstream mounts("/proc/mounts");std::string dev,path,type,rest;
    while(mounts>>dev>>path>>type){std::getline(mounts,rest);if(path=="/")filesystem=type;}
    J j={{"kernel",u.release},{"BTF",fs::exists("/sys/kernel/btf/vmlinux")},
    {"cgroup v2",fs::exists("/sys/fs/cgroup/cgroup.controllers")},
    {"LSM",lsm.empty()?"Unavailable":lsm},{"filesystem at /",filesystem},
    {"free MiB",fs::space(".").available/1048576},{"Docker socket",fs::exists("/var/run/docker.sock")},
    {"attach","Unverified until collector heartbeat"},{"policy","Observe only"},{"backup","Versioned copy"}};
    for(auto tool:{"clang","bpftool","cmake","fio","sysbench","g++"})j[tool]=access(("/usr/bin/"+std::string(tool)).c_str(),X_OK)==0;
    return j;
}
