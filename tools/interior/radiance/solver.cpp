#include "scene.hpp"

extern "C" int version(){
    RTCDevice device=rtcNewDevice(nullptr);
    const int major=rtcGetDeviceProperty(device,RTC_DEVICE_PROPERTY_VERSION_MAJOR);
    rtcReleaseDevice(device);
    return major;
}

#include "radiosity.hpp"
#include <cstdio>

extern "C" int solve(int count,int nf,int lightCount,
    const cabin::Vec* points,const cabin::Vec* normals,const cabin::Face* faces,
    const cabin::Vec* reflectance,const cabin::Source* lights,
    const std::uint8_t* active,const std::uint8_t* fine,const cabin::Vec* initial,cabin::Vec* result,float* visibility,
    int threads,int passes,int directions,int quality,int isolated){
    using namespace cabin;
    try{
        if(count<1||nf<1||directions<=0||passes<1||(!initial&&active))return -1;
        Collision scene(points,count,faces,nf);
        Sources sources(lightCount,lights,quality);
        Integrator solver{count,threads,faces,points,normals,reflectance,sources,scene,active,isolated!=0};
        solver.solve(result,initial,passes,directions,visibility,fine);
        return 0;
    }catch(const std::exception& err){
        std::fprintf(stderr,"%s\n",err.what());
        return -1;
    }
}
