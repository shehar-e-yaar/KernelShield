// Attach with an empty scope map. No process is registered or observed.
#include "../src/core/collector.cpp"
int main()try{
    EBPFManager sensor(false);
    std::cout<<"Attached "<<sensor.links.size()<<" programs with empty scope\n";
    return sensor.links.size()==16?0:1;
}catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
