import {CanvasTexture,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace,type Vector3,type WebGLRenderer} from 'three'
import type {LabFeed} from './lab-feed'
import {checkSeconds,minimumSpeed,type TreadmillDrive} from './treadmill-drive'

type Context=CanvasRenderingContext2D
const white='#e9f7ff',blue='#91b9cf',green='#80e6c2',amber='#ffc780'
const digits='Menlo, Consolas, monospace'
const pad=(n:number)=>String(n).padStart(2,'0')

// An illustrative no-load instrument page. Time, distance, the speed
// indicator and the control at the foot of the panel share the drive.
function panel(c:Context,drive:TreadmillDrive,time:number){
  const {elapsed,active,coasting,fraction}=drive
  const running=active&&!coasting
  const accent=coasting?amber:green
  function rect(x:number,y:number,w:number,h:number,color:string){
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function type(t:string,x:number,y:number,size:number,color=white,align:CanvasTextAlign='left',mono=false){
    c.fillStyle=color
    c.textAlign=align
    c.font='bold '+size+'px '+(mono?digits:'Arial, sans-serif')
    c.fillText(t,x,y)
  }
  rect(0,0,640,480,'#0c1923')
  rect(0,0,640,58,'#1c394d')
  type('T2',23,40,32)
  rect(82,13,2,32,'#608296')
  type('COLBERT',103,39,26)
  type(new Date(time).toISOString().slice(11,19)+' UTC',618,37,21,blue,'right',true)
  type('BELT SPEED',28,101,21,blue)
  type((minimumSpeed*fraction).toFixed(1),22,209,112,white,'left',true)
  type('MPH',240,207,27,blue)
  // Graduations at tenths of a mile per hour.
  for(let i=0;i<15;i++){
    const x=30+19*i
    rect(x,232,15,21,'#2d495b')
    rect(x,232,Math.round(15*Math.max(0,Math.min(1,15*fraction-i))),21,accent)
  }
  rect(345,81,2,177,'#2d4859')
  type('ELAPSED',377,104,20,blue)
  type('00:'+pad(Math.floor(elapsed))+'.'+Math.floor(elapsed*10)%10,374,154,48,white,'left',true)
  type('TRAVEL',377,199,20,blue)
  type(drive.distance.toFixed(2),374,248,48,white,'left',true)
  type('m',506,248,29,blue)
  rect(0,285,640,2,'#39576b')
  rect(0,287,640,77,'#142b3a')
  rect(0,361,640*elapsed/checkSeconds,4,accent)
  rect(27,317,14,14,accent)
  type(coasting?'COASTING':active?'DRIVE CHECK':elapsed?'STOPPED':'STANDBY',56,333,24,accent)
  type('NO LOAD   /   '+checkSeconds+' SEC',613,333,21,blue,'right')
  rect(25,390,590,66,running?'#9b372b':coasting?'#403d37':'#126052')
  rect(25,388,590,3,running?'#eb8473':accent)
  c.fillStyle=white
  if(running)rect(208,411,22,22,white)
  else if(!coasting){
    c.beginPath()
    c.moveTo(211,408);c.lineTo(233,422);c.lineTo(211,436)
    c.fill()
  }
  type(coasting?'STOPPING':running?'STOP BELT':'RUN BELT',coasting?320:342,433,30,white,'center')
}

export class Treadmill implements LabFeed{
  readonly monitor:Mesh<PlaneGeometry,MeshBasicMaterial>
  private ctx:Context
  private image:CanvasTexture
  private stamp=-Infinity
  private utc=NaN
  private elapsed=NaN
  private active=false
  constructor(private drive:TreadmillDrive,limited:boolean){
    const canvas=document.createElement('canvas')
    canvas.width=limited?320:640
    canvas.height=limited?240:480
    this.ctx=canvas.getContext('2d',{alpha:false})!
    if(limited)this.ctx.scale(.5,.5)
    this.image=new CanvasTexture(canvas)
    this.image.colorSpace=SRGBColorSpace
    this.monitor=new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:this.image}))
  }
  get label(){return this.drive.coasting?'Stopping':this.drive.active?'Stop belt':'Run belt'}
  next(){
    this.drive.toggle()
    this.stamp=-Infinity
    this.elapsed=NaN
    return this.drive.coasting?'Stopping belt':'T2 drive check'
  }
  update(_renderer:WebGLRenderer,_eye:Vector3,visible:boolean,time:number,now:number,fast:boolean){
    if(!visible)return
    const utc=Math.floor(time/1000)
    const {active,elapsed}=this.drive
    if(active===this.active&&((this.utc===utc&&this.elapsed===elapsed)||now-this.stamp<(fast?140:75)))return
    this.stamp=now
    this.utc=utc
    this.elapsed=elapsed
    this.active=active
    panel(this.ctx,this.drive,time)
    this.image.needsUpdate=true
  }
}
