#pragma once
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <thread>
#include <vector>

namespace cabin {
constexpr float pi=3.14159265358979323846f;
struct Vec {
    float x=0,y=0,z=0;
    Vec operator-() const {return {-x,-y,-z};}
    Vec operator+(Vec q) const {return {x+q.x,y+q.y,z+q.z};}
    Vec operator-(Vec q) const {return {x-q.x,y-q.y,z-q.z};}
    Vec operator*(Vec q) const {return {x*q.x,y*q.y,z*q.z};}
    Vec operator*(float a) const {return {x*a,y*a,z*a};}
    Vec& operator+=(Vec q){x+=q.x;y+=q.y;z+=q.z;return *this;}
    float dot(Vec q) const {return x*q.x+y*q.y+z*q.z;}
    Vec cross(Vec q) const {return {y*q.z-z*q.y,z*q.x-x*q.z,x*q.y-y*q.x};}
    float sqr() const {return dot(*this);}
    Vec unit() const {return *this*(1.f/std::sqrt(std::max(1.e-22f,sqr())));}
    float y709() const {return .2126f*x+.7152f*y+.0722f*z;}
    float peak() const {return std::max({x,y,z});}
};
struct Face {int a,b,c;};
constexpr Vec white{1,1,1};
static_assert(sizeof(Vec)==12&&sizeof(Face)==12);

template<class Fn> void parallel(int count, int workers, Fn action){
    std::atomic<int> next{0};
    auto run=[&]{
        for(;;){
            int start=next.fetch_add(384,std::memory_order_relaxed);
            if(start>=count)return;
            int end=std::min(count,start+384);
            for(int i=start;i<end;i++)action(i);
        }
    };
    std::vector<std::thread> queue;
    for(int j=1;j<workers;j++)queue.emplace_back(run);
    run();
    for(auto& t:queue)t.join();
}
}
