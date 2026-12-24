#pragma once
#include <openssl/sha.h>
#include <string>
inline std::string digest(const std::string& data){
    unsigned char bytes[32];
    SHA256(reinterpret_cast<const unsigned char*>(data.data()),data.size(),bytes);
    std::string out;
    for(unsigned char b:bytes){out+="0123456789abcdef"[b>>4];out+="0123456789abcdef"[b&15];}
    return out;
}
