import {Vector3} from 'three'

// Centre lines of the six struts in the modification kit. Fit only the
// exposed run between the two padded shoulders. The ends turn toward the
// pad on the mast canister and are considerably wider than the tube.
// The legs are not mirror images. One of the two lower feet sits 39 mm
// closer to the centre on half the wings.
const {PI,cos,sin}=Math
const upper=[
  [-.088,.026,.042],[-.073,.053,.072],[-.055,.061,.087],[-.042,.056,.083],
  [-.006,.061,.079],[.018,.057,.078],[.063,.061,.075],[.074,.049,.069],
  [.128,.054,.056],[.154,.044,.045],[.181,.041,.043],
  // Let the cloth reach inside the four handrail saddles.
  [.296,.044,.045],[.372,.045,.045],[.556,.045,.045],[.649,.042,.041],
  [.93,.043,.041],[1.132,.042,.042],[1.337,.041,.043],[1.597,.042,.042],
  [1.715,.046,.046],[1.804,.043,.042],[1.939,.046,.046],[2.004,.041,.043],
  [2.047,.044,.045],[2.095,.055,.053],[2.145,.052,.054],[2.169,.058,.056],
  [2.181,.053,.054],[2.22,.059,.057],[2.243,.051,.054],[2.278,.028,.034],
]
const lower=[
  [-.014,.04,.047],[.002,.045,.053],[.05,.042,.049],[.079,.049,.049],
  [.102,.045,.046],[.12,.045,.047],[.19,.043,.043],[.27,.045,.045],
  [.378,.046,.046],[.446,.043,.044],[.6,.046,.045],[.72,.043,.043],
  // Loose overlap at the centre of each two-piece lower cover.
  [.752,.045,.045],[.775,.057,.056],[.81,.06,.064],[.84,.057,.056],
  [.85,.047,.045],[.882,.043,.044],[1.09,.043,.043],[1.25,.044,.042],
  [1.34,.043,.043],[1.399,.047,.046],[1.421,.045,.049],[1.46,.053,.059],
  [1.488,.05,.054],[1.506,.052,.062],[1.533,.055,.057],[1.55,.033,.036],
]
const diagonal=[
  [-.054,.026,.037],[-.021,.049,.058],[.005,.052,.057],[.029,.049,.056],
  [.062,.056,.057],[.082,.051,.054],[.121,.048,.05],[.163,.043,.044],
  [.21,.041,.041],[.34,.042,.041],[.449,.041,.042],[.584,.042,.042],
  [.702,.042,.041],[.732,.044,.043],[.768,.052,.062],[.784,.052,.056],
  [.831,.066,.065],[.845,.058,.066],[.894,.068,.068],[.918,.061,.069],
  [.949,.067,.068],[.976,.043,.05],
]

export function covers(leg){
  const points=[],normals=[],uv=[],faces=[]
  // The cross section breathes near the fastenings and tightens in the
  // long runs between collars. Leave the angle unwrapped along the seam.
  function sleeve(a,b,side,profile,phase){
    const start=new Vector3(...a),axis=new Vector3(...b).sub(start).normalize()
    const radial=new Vector3(...side).projectOnPlane(axis).normalize()
    const tangent=axis.clone().cross(radial)
    const steps=16,pitch=steps+1,base=points.length
    const vertex=(s,i)=>base+pitch*s+i
    for(const [k,[s,rx,ry]] of profile.entries())for(let i=0;i<=steps;i++){
      const t=(i%steps)*2*PI/steps
      const gather=Math.max(0,(rx-.042)*43)
      const ripple=sin(3*t+phase+.42*k)+.67*sin(5*t-k*.91)+.53*cos(7*t+.63*k)
      const d=(.00064+.00183*gather)*ripple
      const h=s+(.0014+.003*gather)*sin(3*t-.8*k+phase)
      points.push(start.clone().addScaledVector(axis,h)
        .addScaledVector(radial,(rx+d)*cos(t)).addScaledVector(tangent,(ry+d)*sin(t)))
      uv.push([.635+.042*(s-profile[0][0]),.761+.1*i/steps])
    }
    const last=profile.length-1
    for(let k=0;k<=last;k++)for(let i=0;i<=steps;i++){
      const j=vertex(k,i)
      const along=points[vertex(Math.min(k+1,last),i)].clone().sub(points[vertex(Math.max(k-1,0),i)])
      const around=points[vertex(k,(i+1)%steps)].clone().sub(points[vertex(k,(i+steps-1)%steps)])
      normals.push(around.cross(along).normalize())
      if(k<last&&i<steps)faces.push(j,j+1,j+pitch,j+1,j+pitch+1,j+pitch)
    }
    for(const k of [0,last]){
      const base=points.length,sign=k?1:-1
      for(let i=0;i<steps;i++){
        points.push(points[vertex(k,i)])
        normals.push(axis.clone().multiplyScalar(sign))
        uv.push([.65625,.84375])
        if(i>1)faces.push(base,base+i-(k?1:0),base+i-(k?0:1))
      }
    }
  }
  for(const s of [-1,1]){
    const dy=s<0?leg:0
    sleeve([-2.275,.2825*s+.0006,-.347],[-.1205,.649*s+.0006,.1546],[0,s,.55],upper,1.5+s)
    sleeve([-.5902,.7021*s+dy-.0003,-1.5319],[-.1715,.7162*s+dy-.0003,-.0703],[.47,s,0],lower,3+s)
    sleeve([.0142,.1158*s-.0007,-.7187],[-.1062,.6873*s-.0012,-.0112],[-1,s*.4,0],diagonal,4.2+s)
  }
  return {points,normals,uv,faces}
}
