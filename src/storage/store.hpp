#pragma once
#include "lab.hpp"
#include "digest.hpp"
#include <sqlite3.h>
#include <mutex>
class Store {
    sqlite3* db=nullptr;
    std::mutex lock;
    int limit;
    void run(const char* sql){
        if(sqlite3_exec(db,sql,nullptr,nullptr,nullptr)!=SQLITE_OK)throw std::runtime_error("SQLite operation failed");
    }
public:
    explicit Store(int n):limit(n){
        if(sqlite3_open("runtime/evidence.db",&db))throw std::runtime_error("Database unavailable");
        run("CREATE TABLE IF NOT EXISTS evidence(id INTEGER PRIMARY KEY,kind TEXT,body TEXT,prev TEXT,hash TEXT);"
            "CREATE INDEX IF NOT EXISTS by_kind ON evidence(kind,id);PRAGMA user_version=1;");
    }
    ~Store(){sqlite3_close(db);}
    void save(std::string kind,const J& obj){
        std::lock_guard guard(lock);run("BEGIN IMMEDIATE");
        try{
            auto stmt=[&](const char* sql){
                sqlite3_stmt *s=nullptr;
                if(sqlite3_prepare_v2(db,sql,-1,&s,nullptr))throw std::runtime_error("Prepare failed");
                return std::unique_ptr<sqlite3_stmt,decltype(&sqlite3_finalize)>(s,sqlite3_finalize);
            };
            auto q=stmt("SELECT hash FROM evidence ORDER BY id DESC LIMIT 1");
            std::string prev;
            int state=sqlite3_step(q.get());
            if(state==SQLITE_ROW)prev=(const char*)sqlite3_column_text(q.get(),0);
            else if(state!=SQLITE_DONE)throw std::runtime_error("Read failed");
            q.reset();
            auto body=obj.dump(),hash=digest(prev+kind+body);
            auto s=stmt("INSERT INTO evidence(kind,body,prev,hash) VALUES(?,?,?,?)");
            int i=0;for(auto& v:{kind,body,prev,hash})sqlite3_bind_text(s.get(),++i,v.data(),v.size(),SQLITE_TRANSIENT);
            if(sqlite3_step(s.get())!=SQLITE_DONE)throw std::runtime_error("Insert failed");
            run(("DELETE FROM evidence WHERE id <= (SELECT max(id) FROM evidence)-"+std::to_string(limit)).c_str());
            run("COMMIT");
        }catch(...){run("ROLLBACK");throw;}
    }
};
