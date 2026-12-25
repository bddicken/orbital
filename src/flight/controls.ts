import {Vector2} from 'three'

export type Mode='orbit'|'inside'|'eva'
const controlKeys=new Set(['KeyW','KeyS','KeyA','KeyD','Space','ControlLeft','ControlRight','KeyC','KeyQ','KeyE','ShiftLeft','ShiftRight','KeyX','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Equal','Minus'])
// Pixels of thumb movement for full thrust, and of the knob on screen.
const stickReach=48,stickTravel=38
interface Touch {
  point:Vector2
  start:Vector2
  finger:boolean
  moved:boolean
  role:'look'|'thumb'|'stick'
}
export class Controls {
  readonly down=new Set<string>()
  private points=new Map<number,Touch>()
  private priorPinch=0
  private priorAngle=0
  private turned=0
  private turning=false
  private knob=new Vector2()
  private anchor=new Vector2()
  readonly cursor=new Vector2()
  hovering=false
  readonly look=new Vector2()
  /** Time of the last look event in this batch and the previous one,
   * on the same clock as requestAnimationFrame. Zero means no event. */
  lookTime=0
  priorLookTime=0
  readonly pan=new Vector2()
  readonly stick=new Vector2()
  /** Pushing the stick past its ring asks for extra speed. */
  boost=false
  zoom=0
  /** Radians of clockwise two-finger rotation this frame. */
  twist=0
  sensitivity=1
  invertY=false
  following=false
  enabled=true
  mode:Mode='orbit'
  onAction:(key:string)=>void=()=>{}
  onTap:(x:number,y:number)=>void=()=>{}
  onActivity:()=>void=()=>{}
  private canvas:HTMLCanvasElement
  constructor(canvas:HTMLCanvasElement){
    this.canvas=canvas
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('wheel',e=>{
      if(!this.enabled)return
      e.preventDefault()
      const unit=e.deltaMode===1?16:1
      this.zoom+=Math.min(160,Math.max(-160,e.deltaY*unit))*(e.ctrlKey?.008:.00145)
      this.onActivity()
    },{passive:false})
    canvas.addEventListener('pointerdown',e=>{
      this.hovering=false
      if(!this.enabled||document.pointerLockElement)return
      canvas.focus({preventScroll:true})
      canvas.setPointerCapture(e.pointerId)
      const point=new Vector2(e.clientX,e.clientY)
      const touch:Touch={point,start:point.clone(),finger:e.pointerType==='touch',moved:false,role:'look'}
      if(touch.finger&&this.mode!=='orbit'&&![...this.points.values()].some(t=>t.role!=='look')){
        const ring=this.ring(point)
        if(ring){
          // The visible stick always means movement, even while the
          // other thumb is already looking around.
          touch.role='stick'
          touch.moved=true
          this.anchor.copy(ring)
        }else if(this.points.size===0&&point.x<innerWidth*.39&&point.y>innerHeight*.44)
          // A short tap elsewhere in the movement area can still select
          // a hatch or a laptop. Commit to thrust after a deliberate drag.
          touch.role='thumb'
      }
      this.points.set(e.pointerId,touch)
      if(touch.role==='stick')this.push(point)
      else{
        // A second finger turns an undecided thumb into a pinch.
        const thumb=[...this.points.values()].find(t=>t.role==='thumb')
        if(thumb&&this.points.size>1)thumb.role='look'
        this.pair()
      }
      canvas.classList.add('dragging')
      this.onActivity()
    })
    canvas.addEventListener('pointermove',e=>{
      if(!this.enabled)return
      const touch=this.points.get(e.pointerId)
      if(!touch){
        this.hovering=e.pointerType==='mouse'&&!document.pointerLockElement
        this.cursor.set(e.clientX,e.clientY)
        return
      }
      const {point}=touch
      const dx=e.clientX-point.x,dy=e.clientY-point.y
      point.set(e.clientX,e.clientY)
      if(!touch.moved){
        const distance=point.distanceTo(touch.start)
        if(touch.finger){
          // Fingers wobble. A tap should neither turn the view nor
          // interrupt a glide on its way through a hatch.
          if(distance<7)return
          if(touch.role==='thumb'){
            touch.role='stick'
            this.anchor.copy(touch.start)
          }
        }
        if(distance>4)touch.moved=true
      }
      const fingers=this.looking()
      if(touch.role==='stick')this.push(point)
      else if(fingers.length>1)this.pinch(fingers,dx,dy)
      else{
        const free=this.mode==='orbit'&&(e.shiftKey||e.buttons===2)||this.following&&(e.altKey||e.buttons===2)
        const target=free?this.pan:this.look
        // A small screen leaves little room to turn. Give a thumb the
        // same reach a mouse has, without changing the orbit camera.
        const gain=touch.finger&&this.mode!=='orbit'?Math.min(1.5,Math.max(1,600/Math.min(innerWidth,innerHeight))):1
        if(target===this.look)this.lookTime=e.timeStamp
        target.x+=dx*gain
        target.y+=dy*gain*(this.invertY?-1:1)
      }
      this.onActivity()
    })
    canvas.addEventListener('pointerleave',()=>this.hovering=false)
    const end=(e:PointerEvent)=>{
      const touch=this.points.get(e.pointerId)
      if(!touch)return
      this.points.delete(e.pointerId)
      if(touch.role==='stick')this.release()
      if(this.points.size===0)canvas.classList.remove('dragging')
      if(e.type==='pointerup'&&e.pointerType==='mouse'){
        // The pointer is still there after a click or a drag.
        this.hovering=true
        this.cursor.set(e.clientX,e.clientY)
      }
      if(touch.role!=='stick')this.pair()
      if(!touch.moved&&e.type==='pointerup'&&e.button===0&&this.enabled)this.onTap(e.clientX,e.clientY)
    }
    canvas.addEventListener('pointerup',end)
    canvas.addEventListener('pointercancel',end)
    canvas.addEventListener('lostpointercapture',end)
    // Safari ignores user-scalable=no and would zoom the whole page.
    for(const type of ['gesturestart','gesturechange'])
      document.addEventListener(type,e=>e.preventDefault(),{passive:false})
    document.addEventListener('mousemove',e=>{
      if(this.enabled&&document.pointerLockElement===canvas){
        this.lookTime=e.timeStamp
        this.look.x+=e.movementX
        this.look.y+=e.movementY*(this.invertY?-1:1)
        this.onActivity()
      }
    })
    document.addEventListener('pointerlockchange',()=>{
      document.body.classList.toggle('locked',document.pointerLockElement===canvas)
      this.clear()
    })
    window.addEventListener('keydown',e=>{
      const target=e.target as HTMLElement|null
      if(e.code==='Escape'){this.onAction(e.code);return}
      if(e.metaKey||e.altKey||e.ctrlKey&&e.code!=='ControlLeft'&&e.code!=='ControlRight'&&!controlKeys.has(e.code)||
         target?.matches('input,select,textarea,[contenteditable]'))return
      if(['Enter','Space'].includes(e.code)&&target?.matches('button,[role=button]'))return
      if(this.enabled&&controlKeys.has(e.code)){
        e.preventDefault()
        this.down.add(e.code)
        this.onActivity()
      }else if(!e.repeat)this.onAction(e.code)
    })
    window.addEventListener('keyup',e=>this.down.delete(e.code))
    window.addEventListener('blur',()=>this.clear())
    document.addEventListener('visibilitychange',()=>this.clear())
  }
  private looking(){return [...this.points.values()].filter(t=>t.role==='look')}
  /** Start measuring a pinch from wherever the two fingers are now. */
  private pair(){
    const fingers=this.looking()
    // Start a fresh drag even if the other thumb stayed on the stick.
    if(fingers.length)this.priorLookTime=0
    this.turned=0
    this.turning=false
    if(fingers.length<2)return
    const [a,b]=fingers
    a.moved=b.moved=true
    this.priorPinch=a.point.distanceTo(b.point)
    this.priorAngle=Math.atan2(b.point.y-a.point.y,b.point.x-a.point.x)
  }
  private pinch([a,b]:Touch[],dx:number,dy:number){
    const span=a.point.distanceTo(b.point)
    const angle=Math.atan2(b.point.y-a.point.y,b.point.x-a.point.x)
    if(span>0&&this.priorPinch>0)this.zoom+=Math.log(this.priorPinch/span)
    const change=angle-this.priorAngle,turn=Math.atan2(Math.sin(change),Math.cos(change))
    // Fingers rarely pinch along a perfectly straight line. Wait for a
    // clear twist, then roll from there without a jump.
    if(this.turning)this.twist+=turn
    else{
      this.turned+=turn
      this.turning=span>60&&Math.abs(this.turned)>.21
    }
    this.priorPinch=span
    this.priorAngle=angle
    if(this.mode==='orbit'||this.following){
      this.pan.x+=dx/2
      this.pan.y+=dy/2
    }
  }
  /** Center of the resting stick when a touch lands on it. */
  private ring(point:Vector2){
    const box=document.getElementById('joystick')?.getBoundingClientRect()
    if(!box?.width)return
    const center=new Vector2(box.left+box.width/2,box.top+box.height/2)
    return center.distanceTo(point)<box.width/2+6?center:undefined
  }
  private push(point:Vector2){
    this.knob.copy(point).sub(this.anchor).divideScalar(stickReach)
    const reach=this.knob.length()
    // Past the ring means hurry. Let go of the extra speed a little
    // later than it starts so a thumb on the edge does not flicker.
    this.boost=reach>(this.boost?1.3:1.5)
    this.knob.clampLength(0,1)
    this.stick.copy(this.knob).setLength(reach>.1?((Math.min(1,reach)-.1)/.9)**1.25:0)
    this.showStick(true)
  }
  private release(){
    this.stick.set(0,0)
    this.knob.set(0,0)
    this.boost=false
    this.showStick(false)
  }
  private showStick(active:boolean){
    const stick=document.getElementById('joystick')
    if(!stick)return
    stick.classList.toggle('active',active)
    stick.classList.toggle('boost',this.boost)
    // At rest the stylesheet returns the stick to its home position.
    stick.style.left=active?this.anchor.x+'px':''
    stick.style.top=active?this.anchor.y+'px':''
    stick.style.setProperty('--dx',this.knob.x*stickTravel+'px')
    stick.style.setProperty('--dy',this.knob.y*stickTravel+'px')
  }
  lock(){
    if(document.pointerLockElement){document.exitPointerLock();return}
    if(!this.canvas.requestPointerLock)return
    try{void this.canvas.requestPointerLock()?.catch(()=>{})}catch{/* Dragging is always available. */}
  }
  key(...keys:string[]){return keys.some(key=>this.down.has(key))?1:0}
  afterFrame(){
    if(this.lookTime)this.priorLookTime=this.lookTime
    this.lookTime=0
    this.look.set(0,0)
    this.pan.set(0,0)
    this.zoom=0
    this.twist=0
  }
  clear(){
    this.down.clear()
    this.points.clear()
    this.hovering=false
    this.turning=false
    this.release()
    this.afterFrame()
    this.priorLookTime=0
  }
}
