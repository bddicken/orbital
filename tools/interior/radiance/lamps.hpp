#pragma once
#include <array>
#include "scene.hpp"
#include "rectangle.hpp"

namespace cabin {
// Power is the on-axis intensity. At a Lambertian rectangular diffuser
// it falls with the cosine of the emission angle. The sample direction
// includes the aperture, so the penumbra follows the actual fixture.
struct Source {Vec center,u,v,intensity;};
struct Lamp:Source {
    Vec normal;
    float radius2,extent2,area;
    bool rectangle;
    explicit Lamp(Source s):Source(s){
        rectangle=u.sqr()>0;
        normal=u.cross(v).unit();
        extent2=u.sqr()+v.sqr();
        area=4.f*std::sqrt(u.cross(v).sqr());
        radius2=rectangle?.032f*extent2:.013f+.044f*intensity.peak();
    }
};

struct Axes {
    Vec x,y;
    explicit Axes(Vec n){
        const Vec up=std::abs(n.z)<.83f?Vec{0,0,1}:Vec{0,1,0};
        x=up.cross(n).unit();
        y=n.cross(x);
    }
    Vec along(float a,float b) const {return x*a+y*b;}
};

// Smoothly varying low-discrepancy sequences reduce the noise on tiny
// fasteners. Opposite offsets integrate a grazing edge symmetrically.
struct Pattern {
    static constexpr int limit=64;
    std::array<Vec,limit> points;
    Pattern(){
        for(int i=0;i<limit;i+=2){
            float x=std::fmod(.5f+float(i/2+1)*.75487767f,1.f)*2-1;
            float y=std::fmod(.5f+float(i/2+1)*.569840296f,1.f)*2-1;
            points[i]={x,y,0};
            points[i+1]=-points[i];
        }
    }
};

struct Sources {
    std::vector<Lamp> lamps;
    int quality;
    Pattern pattern;
    Sources(int count,const Source* data,int quality):quality(quality){
        for(int j=0;j<count;j++)lamps.emplace_back(data[j]);
    }
    Vec direct(const Collision& scene,Vec p,Vec n,Vec jitter={})const {
        Vec answer;
        for(const Lamp& l:lamps){
            const Vec mid=l.center-p;
            const float r2=mid.sqr();
            if(r2>46.f||r2<1.e-11f)continue;
            const float h=mid.dot(n);
            if(h < -std::abs(l.u.dot(n))-std::abs(l.v.dot(n)))continue;
            if(l.rectangle&&mid.dot(l.normal)>=0)continue;
            const float inv=1/std::sqrt(r2);
            const float angle=l.rectangle?-mid.dot(l.normal)*inv:1.f;
            float estimate=std::max(.066f,h*inv)*angle*l.intensity.peak()/(r2+l.radius2);
            if(l.rectangle&&r2<9.f*l.extent2&&l.area>1.e-10f){
                const float flux=projectedAngle(mid,l.u,l.v,n)/(pi*l.area);
                if(flux*l.intensity.peak()<.0001f)continue;
                // Analytic irradiance for the clear opening. The rays
                // estimate only the fraction left after shadowing.
                const SphericalPanel shape(mid,l.u,l.v,l.normal);
                const int initial=std::min(Pattern::limit,quality*2+2);
                int steps=initial;
                float total=0,clear=0;
                for(int j=0;j<steps;j++){
                    Vec uv=pattern.points[j]+jitter;
                    if(uv.x>=1)uv.x-=2;
                    if(uv.y>=1)uv.y-=2;
                    const Vec d=shape.towards(.5f+.5f*uv.x,.5f+.5f*uv.y);
                    const float cosIn=std::max(0.f,d.unit().dot(n));
                    if(cosIn>0&&scene.clear(p,d,.99993f))clear+=cosIn;
                    total+=cosIn;
                    // Spend extra samples along a shadow edge. Most of a
                    // wall sees the full panel or is completely shielded.
                    if(j+1==initial&&(total<.01f||(clear>0&&clear<total)))
                        steps=std::min(Pattern::limit,initial*3);
                }
                if(total>0)answer+=l.intensity*(flux*clear/total);
                continue;
            }
            if(estimate<.00031f)continue;
            // Integrate large contributors more densely. A single ray is
            // sufficient for very distant fixtures behind other bays.
            const int steps=std::min(Pattern::limit,2*int(quality*std::sqrt(std::min(1.f,estimate))+.14f));
            if(!steps){
                if(h>0&&scene.clear(p,mid,.99991f))
                    answer+=l.intensity*(angle*h*inv/(pi*(r2+l.radius2)));
                continue;
            }
            Vec u=l.u,v=l.v;
            if(!l.rectangle){
                const Axes basis(mid*inv);
                const float w=std::sqrt(l.radius2)*.69f;
                u=basis.x*w;
                v=basis.y*w;
            }
            float sum=0;
            for(int j=0;j<steps;j++){
                Vec uv=pattern.points[j]+jitter;
                if(uv.x>=1)uv.x-=2;
                if(uv.y>=1)uv.y-=2;
                const Vec d=mid+u*uv.x+v*uv.y;
                const float height=d.dot(n);
                if(height<=0)continue;
                const float r=d.sqr();
                const float cosOut=l.rectangle?-d.dot(l.normal)/std::sqrt(r):1.f;
                if(cosOut<=0)continue;
                if(scene.clear(p,d,.99993f))
                    sum+=height*cosOut/(std::sqrt(r)*(r+l.radius2));
            }
            answer+=l.intensity*(sum/(pi*steps));
        }
        return answer;
    }
};
}
