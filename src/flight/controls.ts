import {Vector2} from 'three'

export type Mode='orbit'|'inside'|'eva'
const controlKeys=new Set(['KeyW','KeyS','KeyA','KeyD','Space','ControlLeft','ControlRight','KeyC','KeyQ','KeyE','ShiftLeft','ShiftRight','KeyX','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Equal','Minus'])
export class Controls {
  readonly down=new Set<string>()
  private points=new Map<number,Vector2>()
  private gestures=new Set<number>()
  private start=new Vector2()
  private priorPinch=0
  private thumb?:number
  private pad?:number
  private anchor=new Vector2()
  readonly cursor=new Vector2()
  hovering=false
  readonly look=new Vector2()
  readonly pan=new Vector2()
  readonly stick=new Vector2()
  zoom=0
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
      const p=new Vector2(e.clientX,e.clientY)
      this.start.copy(p)
      this.points.set(e.pointerId,p)
      if(e.pointerType==='touch'&&this.mode!=='orbit'&&this.pad===undefined&&e.clientX<innerWidth*.39&&e.clientY>innerHeight*.44){
        // A short tap in the movement area can still select a hatch
        // or a laptop. Commit to thrust only after a deliberate drag.
        if(this.points.size===1){
          this.thumb=e.pointerId
          this.anchor.copy(p)
        }
      }
      if(this.points.size===2){
        this.thumb=undefined
        const pts=[...this.points.values()]
        this.priorPinch=pts[0].distanceTo(pts[1])
        for(const key of this.points.keys())this.gestures.add(key)
      }
      canvas.classList.add('dragging')
      this.onActivity()
    })
    canvas.addEventListener('pointermove',e=>{
      if(!this.enabled)return
      const prior=this.points.get(e.pointerId)
      if(!prior){
        this.hovering=e.pointerType==='mouse'&&!document.pointerLockElement
        this.cursor.set(e.clientX,e.clientY)
        return
      }
      const dx=e.clientX-prior.x,dy=e.clientY-prior.y
      prior.set(e.clientX,e.clientY)
      if(this.thumb===e.pointerId){
        if(prior.distanceTo(this.anchor)<6)return
        this.pad=e.pointerId
        this.thumb=undefined
        this.gestures.add(e.pointerId)
      }else if(prior.distanceTo(this.start)>4)this.gestures.add(e.pointerId)
      if(this.pad===e.pointerId){
        this.stick.copy(prior).sub(this.anchor).divideScalar(47).clampLength(0,1)
        this.showStick(true)
      }else if(this.points.size===2&&this.pad===undefined){
        const [a,b]=this.points.values()
        const current=a.distanceTo(b)
        if(current>0&&this.priorPinch>0)this.zoom+=Math.log(this.priorPinch/current)
        this.priorPinch=current
        if(this.mode==='orbit'||this.following){
          this.pan.x+=dx/2
          this.pan.y+=dy/2
        }
      }else{
        const free=this.mode==='orbit'&&(e.shiftKey||e.buttons===2)||this.following&&(e.altKey||e.buttons===2)
        const target=free?this.pan:this.look
        target.x+=dx
        target.y+=dy*(this.invertY?-1:1)
      }
      this.onActivity()
    })
    canvas.addEventListener('pointerleave',()=>this.hovering=false)
    const end=(e:PointerEvent)=>{
      if(!this.points.has(e.pointerId))return
      this.points.delete(e.pointerId)
      if(this.thumb===e.pointerId)this.thumb=undefined
      if(this.pad===e.pointerId){
        this.pad=undefined
        this.stick.set(0,0)
        this.showStick(false)
      }
      if(this.points.size===0)canvas.classList.remove('dragging')
      const moved=this.gestures.delete(e.pointerId)
      if(!moved&&e.type==='pointerup'&&e.button===0&&this.enabled)this.onTap(e.clientX,e.clientY)
    }
    canvas.addEventListener('pointerup',end)
    canvas.addEventListener('pointercancel',end)
    canvas.addEventListener('lostpointercapture',end)
    document.addEventListener('mousemove',e=>{
      if(this.enabled&&document.pointerLockElement===canvas){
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
  private showStick(visible:boolean){
    const stick=document.getElementById('joystick')
    if(!stick)return
    stick.hidden=!visible
    stick.style.left=this.anchor.x+'px'
    stick.style.top=this.anchor.y+'px'
    stick.style.setProperty('--dx',this.stick.x*39+'px')
    stick.style.setProperty('--dy',this.stick.y*39+'px')
  }
  lock(){
    if(document.pointerLockElement){document.exitPointerLock();return}
    if(!this.canvas.requestPointerLock)return
    try{void this.canvas.requestPointerLock()?.catch(()=>{})}catch{/* Dragging is always available. */}
  }
  key(...keys:string[]){return keys.some(key=>this.down.has(key))?1:0}
  afterFrame(){
    this.look.set(0,0)
    this.pan.set(0,0)
    this.zoom=0
  }
  clear(){
    this.down.clear()
    this.points.clear()
    this.hovering=false
    this.gestures.clear()
    this.thumb=undefined
    this.pad=undefined
    this.stick.set(0,0)
    this.showStick(false)
    this.afterFrame()
  }
}
