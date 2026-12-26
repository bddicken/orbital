import {MathUtils,Vector3} from 'three'
import {modules,type Opening,type Passage} from '../station/layout'

const junctions=[modules.zarya,modules.zvezda,modules.harmony,modules.kibo,modules.tranquility].flatMap(room=>
  room.sides.map(door=>({door,room})))
const offset=new Vector3()
const {clamp,smoothstep}=MathUtils

/** The short transfer compartments between two axial rings don't have
 * room for a rigid turn. Rotate around the bend as the pelvis reaches
 * the centre line, with both legs trailing into the axial opening. */
export class TransferTurn {
  private port?:Opening
  private side=1
  private backing=false
  hip=0
  knee=0

  reset(){
    this.port=undefined
    this.backing=false
    this.hip=this.knee=0
  }

  private pike(u:number){
    const t=smoothstep(u,.18,.847)*(1-smoothstep(u,1.067,1.69))
    this.hip=.96*t
    this.knee=-.143*t
  }

  align(eye:Vector3,velocity:Vector3,axis:Vector3,route:Passage|undefined,approach:Opening|undefined,out:Vector3){
    for(const {room,door} of junctions){
      const n=door.normal
      // Backing out of Rassvet also points the head along n. The
      // short Zarya junction needs a full turn into the axial aisle.
      // The opposite wall in Tranquility needs only a pike either way.
      const direct=!this.port&&door.face==='floor'&&axis.dot(n)>.72&&
        (room===modules.tranquility||room===modules.zarya&&velocity.dot(n)>=-.03)
      if(!direct&&this.port!==door&&route!==door.connection)continue
      offset.subVectors(eye,door.axisPoint)
      const u=offset.dot(n),z=offset.dot(room.axis)
      if(u<-.15||u>1.746||Math.abs(z)>(room.isRussian?.76:2.37))continue
      offset.addScaledVector(n,-u).addScaledVector(room.axis,-z)
      if(offset.lengthSq()>.413**2)continue
      // On a manual approach from directly above a deck hatch the
      // torso is aligned already. Draw up the feet clear of the rack
      // opposite the port without taking control of the player's roll.
      if(direct&&Math.abs(z)<.47){
        this.pike(u)
        return false
      }
      if(!room.isRussian&&approach!==door)continue
      if(door!==this.port){
        // Approaching from a radial module head first, the legs can
        // stay in the hatch. In Zvezda the two radial ports align.
        if(axis.dot(n)<-.62||room===modules.zvezda&&axis.dot(n)>.76)continue
        if(u>1){
          if(axis.dot(n)<.6||room!==modules.zarya)continue
          this.side=-1
        }else this.side=axis.dot(room.axis)>0?1:-1
        this.backing=u>1
        this.port=door
      }
      // In Tranquility the three radial ports share a narrow gap
      // between racks. Pike through that gap, or under the far rack
      // when backing into Zarya. In Zvezda the transfer ring sits
      // closer to the bend, so curl the heels up under the hips.
      if(this.backing||room===modules.tranquility){
        this.pike(u)
      }else if(room===modules.zvezda){
        const t=smoothstep(u,.13,.807)*(1-smoothstep(u,1.06,1.71))
        this.hip=.86*t
        this.knee=.92*t
      }else this.hip=this.knee=0
      const lead=clamp(.136*velocity.dot(n),-.212,.224)
      // When the feet trail into PMA-1 the adapter slopes down away
      // from the junction. Spread the turn over a full body length so
      // the heels clear the stowage and handrails before they rise.
      const inAdapter=room===modules.zarya&&this.side>0
      const radiansPerMetre=inAdapter?1:room.isRussian?1.65:1.4
      const angle=clamp((u+lead)*radiansPerMetre,0,Math.PI/2)
      out.copy(room.axis).multiplyScalar(Math.cos(angle)*this.side)
        .addScaledVector(n,Math.sin(angle))
      return true
    }
    this.reset()
    return false
  }
}
