#include "radiosity.hpp"
#include <cstdio>

namespace cabin {
// An orthogonal two dimensional chart in the local frame of one room.
struct Patch {Vec origin,u,v,normal;};
struct Rect {int x,y,w,h;};
struct Job {int chart,first,last;};

inline float uniform(uint32_t& state){
    state=state*747796405u+2891336453u;
    uint32_t value=((state>>((state>>28u)+4u))^state)*277803737u;
    return ((value>>22u)^value)*(1.f/4294967296.f);
}
void sample(const Integrator& solver,const Vec* lit,
            int np,const Patch* patch,const Rect* rect,int size,
            float* output,int directions){
    const int count=solver.count;
    std::vector<Vec> previous(count);
    parallel(count,solver.threads,[&](int i){previous[i]=lit[i]*solver.rho[i];});
    auto samples=solver.hemisphere(directions,.13f);
    std::vector<Job> jobs;
    for(int i=0;i<np;i++){
        const int total=rect[i].w*rect[i].h;
        for(int j=0;j<total;j+=512)jobs.push_back({i,j,std::min(total,j+512)});
    }
    // Claim jobs individually here. The 384-wide batches in parallel()
    // would group many large panels on one core and make the tail slow.
    std::atomic<size_t> next{0};
    auto run=[&]{
        for(;;){
            const size_t j=next.fetch_add(1,std::memory_order_relaxed);
            if(j>=jobs.size())return;
            const Job task=jobs[j];
            const Patch& chart=patch[task.chart];
            const Rect& box=rect[task.chart];
            const Vec n=chart.normal;
            for(int i=task.first;i<task.last;i++){
                const int x=i%box.w,y=i/box.w,k=(box.y+y)*size+box.x+x;
                uint32_t state=k+3549u;
                const Vec jitter{uniform(state)*2,uniform(state)*2,0};
                const float theta=uniform(state)*2*pi;
                const Vec p=chart.origin+n*.00029f+chart.u*float(x)+chart.v*float(y);
                float visibility;
                Vec direct=solver.sources.direct(solver.scene,p,n,jitter);
                Vec bounce=solver.gather(previous.data(),p,n,samples,visibility,
                                         std::cos(theta),std::sin(theta));
                output[3*k]=direct.y709();
                output[3*k+1]=bounce.y709()+(solver.isolated?0.f:.003f+.021f*visibility);
                output[3*k+2]=visibility;
            }
        }
    };
    std::vector<std::thread> pool;
    for(int i=1;i<solver.threads;i++)pool.emplace_back(run);
    run();
    for(auto& worker:pool)worker.join();
}
}

extern "C" int illuminate_patches(int count,int nf,int lightCount,
    const cabin::Vec* points,const cabin::Face* faces,const cabin::Vec* reflectance,
    const cabin::Source* lights,const cabin::Vec* lit,int patchCount,
    const cabin::Patch* patches,const cabin::Rect* rects,int size,
    float* result,int threads,int directions,int quality,int isolated){
    using namespace cabin;
    try{
        Collision scene(points,count,faces,nf);
        Sources sources(lightCount,lights,quality);
        Integrator solver{count,threads,faces,points,nullptr,reflectance,sources,scene,nullptr,isolated!=0};
        sample(solver,lit,patchCount,patches,rects,size,result,directions);
        return 0;
    }catch(const std::exception& err){
        std::fprintf(stderr,"%s\n",err.what());
        return -1;
    }
}
