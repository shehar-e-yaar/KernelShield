#pragma once
#include <linux/types.h>
struct event {
    __u64 ns, cg, start;
    __u32 pid, op;
    __s64 result;
    char comm[16];
};
struct stats { __u64 attempts[4], completed[4], bytes, sent, lost; };
