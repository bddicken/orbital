#pragma once
#include <embree4/rtcore.h>
#include "math.hpp"
#include <cstring>
#include <stdexcept>

namespace cabin {
struct Collision {
    RTCScene scene;
    RTCDevice device;
    Collision(const Vec* points,int nv,const Face* faces,int nf){
        device=rtcNewDevice(nullptr);
        if(!device)throw std::runtime_error("Could not create Embree device");
        scene=rtcNewScene(device);
        auto mesh=rtcNewGeometry(device,RTC_GEOMETRY_TYPE_TRIANGLE);
        // Embree can fetch 16 bytes even for a three-component vertex.
        auto* dst=rtcSetNewGeometryBuffer(mesh,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,sizeof(Vec),nv);
        std::memcpy(dst,points,sizeof(Vec)*nv);
        rtcSetSharedGeometryBuffer(mesh,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,faces,0,sizeof(Face),nf);
        rtcCommitGeometry(mesh);
        rtcAttachGeometry(scene,mesh);
        rtcReleaseGeometry(mesh);
        rtcCommitScene(scene);
        if(rtcGetDeviceError(device)!=RTC_ERROR_NONE)throw std::runtime_error("Invalid triangle mesh");
    }
    Collision(const Collision&)=delete;
    ~Collision(){rtcReleaseScene(scene);rtcReleaseDevice(device);}
    static RTCRay beam(Vec at,Vec d,float limit){
        return {at.x,at.y,at.z,.000046f,d.x,d.y,d.z,0,limit,~0u,0,0};
    }
    bool clear(Vec at,Vec dir,float limit) const {
        RTCRay ray=beam(at,dir,limit);
        rtcOccluded1(scene,&ray);
        return ray.tfar>=0;
    }
    RTCRayHit hit(Vec at,Vec dir,float limit) const {
        RTCRayHit result{};
        result.ray=beam(at,dir,limit);
        result.hit.geomID=RTC_INVALID_GEOMETRY_ID;
        rtcIntersect1(scene,&result);
        return result;
    }
};
}
