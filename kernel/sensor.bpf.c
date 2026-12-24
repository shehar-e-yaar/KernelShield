#include "schema.h"
#include <linux/bpf.h>
#include <bpf/bpf_helpers.h>
#include <bpf/bpf_core_read.h>
struct task_struct { unsigned long long start_boottime; struct task_struct *group_leader; } __attribute__((preserve_access_index));
struct { __uint(type,BPF_MAP_TYPE_HASH); __uint(max_entries,3); __type(key,__u64); __type(value,struct stats); } scope SEC(".maps");
struct { __uint(type,BPF_MAP_TYPE_RINGBUF); __uint(max_entries,262144); } events SEC(".maps");
const volatile int raw = 0;
struct exit_ctx { __u64 common, id; long ret; };
static __always_inline int observe(int op,int entry,long ret){
    __u64 cg=bpf_get_current_cgroup_id();
    struct stats *s=bpf_map_lookup_elem(&scope,&cg);
    if(!s)return 0;
    if(entry){__sync_fetch_and_add(&s->attempts[op],1);return 0;}
    if(ret>=0){
        __sync_fetch_and_add(&s->completed[op],1);
        if(op==1)__sync_fetch_and_add(&s->bytes,ret);
    }
    if(!raw && op==1 && (s->completed[1]&31))return 0;
    struct event *e=bpf_ringbuf_reserve(&events,sizeof(*e),0);
    if(!e){__sync_fetch_and_add(&s->lost,1);return 0;}
    struct task_struct *t=(void*)bpf_get_current_task();
    e->start=BPF_CORE_READ(t,group_leader,start_boottime);
    e->pid=bpf_get_current_pid_tgid()>>32;
    e->ns=bpf_ktime_get_ns();e->cg=cg;e->op=op;e->result=ret;
    bpf_get_current_comm(e->comm,sizeof(e->comm));
    bpf_ringbuf_submit(e,0);
    __sync_fetch_and_add(&s->sent,1);
    return 0;
}
#define WATCH(name,i) \
SEC("tracepoint/syscalls/sys_enter_" #name) int in_##name(void *ctx){return observe(i,1,0);} \
SEC("tracepoint/syscalls/sys_exit_" #name) int out_##name(struct exit_ctx *ctx){return observe(i,0,ctx->ret);}
WATCH(openat,0)
WATCH(write,1)
WATCH(pwrite64,1)
WATCH(rename,2)
WATCH(renameat,2)
WATCH(renameat2,2)
WATCH(unlink,3)
WATCH(unlinkat,3)
char LICENSE[] SEC("license")="GPL";
