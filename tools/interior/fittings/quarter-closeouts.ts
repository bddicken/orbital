import {aisleHalf,quarterWidth,quarterZ} from '../../../src/station/berths'
import {modules} from '../../../src/station/layout'
import {Build,V,Z,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'

// The four standoffs continue behind the projecting berth doors. Each
// pair of adjacent walls shares a diagonal cover, a folded return into
// the aisle and a narrower padded seal where the two noses almost meet.
export function quarterCloseouts(b:Build){
  const {radius}=modules.harmony
  const low=quarterZ-quarterWidth/2-.006,high=quarterZ+quarterWidth/2+.034
  const rad=radius*.87,span=high-low
  for(const x of [-1,1])for(const y of [-1,1]){
    const inward=V([-x,-y,0]).normalize()
    b.face([x*rad,y*rad,(high+low)/2],inward,Z,()=>{
      b.box([0,0,-.023],[.556,span+.006,.043],m.iron,'metal')
      cover(b,[0,0,.012],.462,span-.003,.018,0x94a0a4,'metal')
      for(const s of [-1,1]){
        b.box([s*.195,0,.019],[.024,span-.024,.022],m.aluminum,'metal')
        b.rod([s*.149,-span/2,.042],[s*.149,span/2,.042],.011,s<0?0x285777:m.tungsten,'rubber',9)
        for(const v of [-.61,-.337,.114,.566]){
          b.box([s*.164,v,.044],[.083,.026,.027],m.bone)
          screw(b,s*.193,v,.057)
        }
      }
      const returnDepth=(rad-aisleHalf)*Math.SQRT2
      const step=quarterZ-(high+low)/2
      // A boxed end on each side of the rack closes the sightline
      // between the stepped acoustic blankets and the main raceway.
      for(const s of [-1,1]){
        const edge=step+s*(quarterWidth/2-.014)
        const ring=(v:number):XYZ[]=>[[-.244,v,-.008],[.244,v,-.008],
          [.062,v,returnDepth],[-.062,v,returnDepth]]
        const a=ring(edge-.014),d=ring(edge+.014)
        b.strip(a,d,m.shell,'soft')
        b.quad(a[0],a[1],a[2],a[3],m.bone,'soft')
        b.quad(d[3],d[2],d[1],d[0],m.bone,'soft')
        for(const k of [-1,1]){
          b.rod([k*.146,edge+s*.015,.113],[k*.046,edge+s*.015,returnDepth-.019],.01,m.tape,'soft',7)
          b.box([k*.101,edge+s*.02,.163],[.054,.008,.022],0xa4a398,'soft')
        }
      }
      b.box([0,step,returnDepth-.026],[.137,quarterWidth,.058],0x8b9495,'metal')
      b.box([0,step,returnDepth+.003],[.107,quarterWidth-.02,.025],m.deck,'soft',.01)
      for(const s of [-1,1])b.box([s*.05,step,returnDepth+.015],[.008,quarterWidth-.026,.006],m.bone,'soft')
      for(const k of [-.493,-.21,.223,.485])b.box([0,k+step,returnDepth+.017],[.089,.021,.008],0x9e9e94,'soft')
    })
  }
}
