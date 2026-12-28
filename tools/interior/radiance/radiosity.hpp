#pragma once
#include "lamps.hpp"

namespace cabin {
struct Integrator {
    const int count,threads;
    const Face* faces;
    const Vec *points,*normals,*rho;
    const Sources& sources;
    const Collision& scene;
    const uint8_t* active;
    // Equipment-only passes omit ambient light from adjacent hatches
    // and the low residual of higher-order bounces in the rest of the room.
    bool isolated=false;

    // The samples are distributed with cosine-weighted solid angle.
    // The returned values are incident diffuse irradiance divided by pi.
    std::vector<Vec> hemisphere(int n,float offset)const {
        std::vector<Vec> sample;
        for(int i=0;i<n;i++){
            const float t=(i+.5f)/n;
            const float angle=2.39996323f*i+offset;
            sample.push_back({std::cos(angle)*std::sqrt(t),std::sin(angle)*std::sqrt(t),std::sqrt(1-t)});
        }
        return sample;
    }
    Vec origin(int i) const {return points[i]+normals[i]*.00029f;}
    void incident(Vec* result) const {
        parallel(count,threads,[&](int i){
            if(!active||active[i])result[i]=sources.direct(scene,origin(i),normals[i]);
        });
    }

    // Gather from the actual material reached by a ray. Interpolation of
    // the previous pass gives a continuous indirect field on curved parts.
    // A miss represents an open hatch, not an unlit black wall.
    Vec gather(const Vec* previous,Vec p,Vec n,const std::vector<Vec>& sample,float& visible,float x=1.f,float y=0.f) const {
        const Axes tangent(n);
        Vec bounce;
        float sum=0;
        for(auto d:sample){
            const Vec dir=tangent.along(x*d.x-y*d.y,x*d.y+y*d.x)+n*d.z;
            auto hit=scene.hit(p,dir,12.f);
            if(hit.hit.geomID==RTC_INVALID_GEOMETRY_ID){
                sum+=1;
                if(!isolated)bounce+=Vec{.074f,.09f,.116f};
                continue;
            }
            const Face& f=faces[hit.hit.primID];
            const float u=hit.hit.u,v=hit.hit.v,w=1-u-v;
            const Vec col=previous[f.a]*w+previous[f.b]*u+previous[f.c]*v;
            // Spread very small overbright hits into the indirect field
            // without letting them become visible as isolated white dots.
            const float peak=col.peak();
            bounce+=col*(peak>1.18f?1.18f/peak:1.f);
            const float s=std::min(1.f,hit.ray.tfar/.441f);
            sum+=s*(2-s);
        }
        visible=sum/sample.size();
        return bounce*(1.f/sample.size());
    }
    void solve(Vec* out,const Vec* initial,int passes,int directions,float* access,const uint8_t* fine=nullptr)const {
        std::vector<Vec> direct(count),previous(count);
        incident(direct.data());
        parallel(count,threads,[&](int i){
            const bool fixed=active&&!active[i];
            out[i]=fixed?initial[i]:direct[i];
            previous[i]=rho[i]*out[i];
        });
        for(int step=0;step<passes;step++){
            const auto sample=hemisphere(directions,step*1.71f+.159f);
            // A broad, closely tessellated liner makes the pattern of a
            // few shared directions visible as clouds. Resolve its final
            // bounce with enough rays for neighbouring points to agree.
            const auto dense=fine&&step==passes-1?hemisphere(directions*12,.159f):sample;
            parallel(count,threads,[&](int i){
                if(active&&!active[i])return;
                auto indirect=gather(previous.data(),origin(i),normals[i],fine&&fine[i]?dense:sample,access[i]);
                // Only the short solves estimate missing reflections.
                // After six bounces that boost would count them twice.
                const float tail=step+1==passes&&passes<=2?(passes==2?1.21f:1.49f):1.f;
                out[i]=direct[i]+indirect*tail;
                if(!isolated)out[i]+=white*(.003f+.021f*access[i]);
            });
            if(step+1<passes)parallel(count,threads,[&](int i){previous[i]=out[i]*rho[i];});
        }
    }
};
}
