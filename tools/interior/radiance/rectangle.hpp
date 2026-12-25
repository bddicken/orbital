#pragma once
#include "math.hpp"

namespace cabin {
// Integrate cos(theta) over a spherical polygon by summing the arcs
// around its boundary. Clip against the receiver's horizon first, so a
// nearby rail can be lit even if the panel centre is below the tangent.
inline float projectedAngle(Vec mid,Vec u,Vec v,Vec n){
    const Vec corners[4]={mid-u-v,mid-u+v,mid+u+v,mid+u-v};
    Vec prev=corners[3],clip[8];
    int count=0;
    float h=prev.dot(n);
    for(Vec end:corners){
        const float g=end.dot(n);
        if((h>0)!=(g>0))clip[count++]=prev+(end-prev)*(h/(h-g));
        if(g>0)clip[count++]=end;
        prev=end;
        h=g;
    }
    if(count<3)return 0;
    Vec first=clip[count-1].unit(),sum;
    for(int i=0;i<count;i++){
        const Vec last=clip[i].unit(),axis=first.cross(last);
        const float sine=std::sqrt(axis.sqr());
        if(sine>1.e-8f)sum+=axis*(std::atan2(sine,first.dot(last))/sine);
        first=last;
    }
    return std::clamp(.5f*n.dot(sum),0.f,pi);
}

// For visibility, distribute rays uniformly over solid angle, not over
// the area of the luminous sheet (Ureña, Fajardo & King, EGSR 2013).
// In coordinates on the panel, the area swept up to X is the difference
// asin(X*Y1) - asin(X*Y0), where X=x/hypot(x,z), likewise for Y.
// Invert it, then sample the conditional distribution along the column.
struct SphericalPanel {
    Vec mid,a,b;
    double x,y,z2,x0,x1,y0,y1,b0,b1,start,sweep;
    static double relative(double v,double k){return v/std::sqrt(v*v+k);}
    static double inverse(double t,double k){
        return t*std::sqrt(k/std::max(1.e-20,1.-t*t));
    }
    double area(double x)const{
        const double t=relative(x,z2);
        return std::asin(t*b1)-std::asin(t*b0);
    }
    SphericalPanel(Vec center,Vec u,Vec v,Vec normal):mid(center),a(u.unit()),b(v.unit()){
        x=center.dot(a);y=center.dot(b);
        const double z=center.dot(normal),du=std::sqrt(u.sqr()),dv=std::sqrt(v.sqr());
        z2=std::max(1.e-16,z*z);
        x0=x-du;x1=x+du;y0=y-dv;y1=y+dv;
        b0=relative(y0,z2);b1=relative(y1,z2);
        start=area(x0);
        sweep=area(x1)-start;
    }
    Vec towards(float r,float s)const{
        const double alpha=start+r*sweep;
        const double d=b1-b0;
        const double q=std::max(1.e-26,d*d+2*b1*b0*(1.-std::cos(alpha)));
        const double X=std::sin(alpha)/std::sqrt(q);
        const double col=std::clamp(inverse(X,z2),x0,x1);
        const double k=z2+col*col;
        const double h0=relative(y0,k),h1=relative(y1,k);
        const double row=std::clamp(inverse(h0+(h1-h0)*s,k),y0,y1);
        return mid+a*float(col-x)+b*float(row-y);
    }
};
}
