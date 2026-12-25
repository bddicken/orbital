// Flight telemetry names from the ISSLive public parameter catalog.
// Joint angles are degrees. Convert to the IGOAL frame only at a bearing.
export const angleIds={
  port:'S0000004',starboard:'S0000003',
  P1:'S0000002',S1:'S0000001',
  '2A':'P4000007','4A':'P4000008','4B':'P6000007','2B':'P6000008',
  '1A':'S4000007','3A':'S4000008','3B':'S6000007','1B':'S6000008',
} as const
export type Joint=keyof typeof angleIds
export type Wing=Exclude<Joint,'port'|'starboard'|'P1'|'S1'>
export type JointAngles=Record<Joint,number>
export const joints=Object.keys(angleIds) as Joint[]
const lookup=new Map<string,Joint>(joints.map(k=>[angleIds[k],k]))
export function isRadiator(key:Joint):key is 'P1'|'S1'{return key==='P1'||key==='S1'}
export function isWing(key:Joint):key is Wing{
  return key!=='port'&&key!=='starboard'&&!isRadiator(key)
}
export const radians=Math.PI/180
const hour=3600_000
const day=24*hour
// ISSLive uses fractional hours, with day one starting at hour 24.
// Resolve the missing year at the December/January rollover.
export function measurementTime(hours:number,now:number){
  if(!Number.isFinite(hours)||hours<24||hours>=367*24)return NaN
  const year=new Date(now).getUTCFullYear()
  for(const y of [year,year-1,year+1]){
    const time=Date.UTC(y,0,0)+hours*hour
    if(time<Date.UTC(y+1,0,1)&&Math.abs(time-now)<day)return time
  }
  return NaN
}

// Publish a complete frame only. A handful of cached or old channels
// must never make the rest of a simulated pose appear to be measured.
export class JointBuffer {
  private times=new Map<Joint,number>()
  private values={} as JointAngles
  private pose?:JointAngles
  private oldest=0
  static readonly maxAge=45_000
  static readonly maxSkew=15_000
  read(id:string,timestamp:string|null,input:string|null,now:number){
    const joint=lookup.get(id)
    if(!joint||!timestamp?.trim()||!input?.trim())return false
    const time=measurementTime(Number(timestamp),now)
    const value=Number(input)
    if(!Number.isFinite(time)||!Number.isFinite(value))return false
    if(time>now+3000||time<now-JointBuffer.maxAge||time<=(this.times.get(joint)??0))return false
    if(isRadiator(joint)?Math.abs(value)>105:value<0||value>360)return false
    this.times.set(joint,time)
    this.values[joint]=value
    if(this.times.size<joints.length)return false
    let oldest=Infinity,newest=0
    for(const t of this.times.values()){
      oldest=Math.min(oldest,t)
      newest=Math.max(newest,t)
    }
    if(newest-oldest>JointBuffer.maxSkew)return false
    this.pose={...this.values}
    this.oldest=oldest
    return true
  }
  get epoch(){return this.oldest}
  snapshot(now:number){
    if(now<this.oldest-3000||now-this.oldest>JointBuffer.maxAge)return
    return this.pose
  }
}
