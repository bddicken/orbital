import {Vector2,Vector3} from 'three'
import type {Simulation} from '../simulation'
import type {Sight,Topic} from '../discovery/discovery'
import {eggs} from '../discovery/eggs'
import {exhibits} from '../discovery/catalog'
import {outline} from '../discovery/finder'
import {eggTotal} from '../discovery/log'
import {modules} from '../station/layout'
import {el,icon} from './icons'

// Wait before naming something, and let the name go once it has been read.
const dwell=240,linger=4000

/** The label by the pointer, the corners around an exhibit and the card
 * that explains it. Flying continues underneath all three. */
export class FactSheet {
  private shown?:string
  private candidate?:string
  private since=0
  private moved=0
  private cursor=new Vector2()
  private visible=false
  private corners=[new Vector3(),new Vector3(),new Vector3(),new Vector3()]
  private middle=new Vector3()
  private label=''
  private path=''
  private coarse=matchMedia('(pointer:coarse)').matches
  constructor(private sim:Simulation,private notify:(message:string)=>void){
    sim.onInspect=sight=>this.open(sight)
    sim.discovery.onFound=k=>{
      const {log}=sim.discovery
      const {egg}=k
      if(!egg.seasonal&&log.found===eggTotal)this.notify('All '+eggTotal+' Easter eggs found')
      this.present(sim.discovery.topic({id:egg.id,name:egg.name,keepsake:k})!)
    }
  }
  toggle(){
    const {discovery}=this.sim,topic=discovery.topic()
    if(!topic){
      if(!this.close())this.notify(this.sim.mode==='orbit'?'Point at part of the station':'Nothing to read about here')
      return
    }
    if(this.shown===topic.id){this.close();return}
    this.open()
  }
  open(sight?:Sight){
    const topic=this.sim.discovery.topic(sight)
    if(!topic)return
    this.present(topic)
    this.sim.discovery.record(topic.id)
  }
  /** Open the card for a known entry after a jump from the guide. */
  show(id:string){
    const {discovery}=this.sim
    const keepsake=discovery.keepsakes.find(id),exhibit=exhibits.find(e=>e.id===id)
    if(keepsake)this.open({id,name:keepsake.egg.name,keepsake})
    if(exhibit)this.open(discovery.sightOf(exhibit))
  }
  private present(topic:Topic){
    this.shown=topic.id
    const {log}=this.sim.discovery
    const egg=topic.egg&&eggs.find(e=>e.id===topic.id)
    const known=log.has(topic.id)||topic.id.startsWith('module/')
    const count=log.read+(known||egg?0:1)
    const box=el('fact')
    const [source,url]=topic.source
    box.innerHTML=`<header><span class="kind">${icon(egg?'Sparkles':'Info',14)}${egg?'Easter egg':topic.place}</span>
        <button class="tool" data-action="close-fact" title="Close (Esc)" aria-label="Close">${icon('X',18)}</button></header>
      <h2 id="fact-title">${topic.name}</h2><p>${topic.text}</p>
      <footer><a href="${url}" target="_blank" rel="noreferrer">${source}${icon('ArrowUpRight',13)}</a>
        <button data-action="guide" title="Guide">${egg?icon('Sparkles',14)+log.found+' / '+eggTotal:icon('BookOpen',14)+count+' / '+exhibits.length}</button></footer>`
    box.classList.toggle('egg',!!egg)
    box.hidden=false
    document.body.classList.add('reading')
    // Restart the entrance when the contents are swapped.
    box.getAnimations().forEach(a=>{a.cancel();a.play()})
    box.scrollTop=0
  }
  /** True if there was a card to put away. */
  close(){
    if(!this.shown)return false
    this.shown=undefined
    el('fact').hidden=true
    document.body.classList.remove('reading')
    return true
  }
  update(now:number,hidden:boolean){
    const {sim}=this,{discovery,controls}=sim
    if(this.shown&&sim.passage)this.close()
    let sight=hidden?undefined:discovery.sight
    if(sight?.id!==this.candidate){
      this.candidate=sight?.id
      this.since=this.moved=now
    }
    if(!controls.cursor.equals(this.cursor)){
      this.cursor.copy(controls.cursor)
      this.moved=now
    }
    // Sweeping the view across a wall of racks should not flicker.
    if(sight&&now-this.since<dwell)sight=undefined
    const pointer=controls.hovering
    const read=!!sight&&discovery.log.has(sight.id)
    const tag=el('sight')
    // On touch screens and for a selected part in the overview, a button
    // next to the other actions takes the place of the label.
    const button=el('read-more')
    const docked=!!sight&&!pointer&&(this.coarse||sim.mode==='orbit')&&this.shown!==sight.id
    if(button.hidden===docked)button.hidden=!docked
    if(docked){
      if(button.title!==sight!.name){
        button.title=sight!.name
        button.setAttribute('aria-label',sight!.name)
      }
    }
    const recent=now-this.moved<linger
    const floating=!!sight&&!docked&&!this.coarse&&!this.shown&&recent&&!document.querySelector('#flight.dragging')
    if(floating!==this.visible){
      this.visible=floating
      tag.hidden=!floating
    }
    if(floating){
      const label=sight!.id+read
      if(label!==this.label){
        this.label=label
        tag.querySelector('i')!.innerHTML=icon(sight!.keepsake?'Sparkles':read?'CircleCheck':'Info',16)
        tag.querySelector('span')!.textContent=sight!.name
        tag.classList.toggle('read',read)
        tag.classList.toggle('egg',!!sight!.keepsake)
      }
      const x=pointer?controls.cursor.x:innerWidth/2,y=pointer?controls.cursor.y:innerHeight/2
      const w=tag.offsetWidth,h=tag.offsetHeight
      const left=x+18+w>innerWidth-10?x-w-14:x+18
      const top=Math.min(innerHeight-h-10,y+16)
      tag.style.transform=`translate(${Math.round(left)}px,${Math.round(top)}px)`
    }
    this.frame(sight,!!sight&&(recent||this.shown===sight.id))
  }
  // Corner marks on the face of the exhibit, in perspective.
  private frame(sight:Sight|undefined,on:boolean){
    const frame=el<HTMLElement>('sight-frame')
    let path=''
    if(on&&sight?.zone){
      const {camera}=this.sim,room=modules[sight.zone.room]
      outline(room,sight.zone,this.corners,this.sim.pilot.fixtures.get(room.id))
      this.middle.copy(this.corners[0]).add(this.corners[2]).multiplyScalar(.5)
      const depth=-this.middle.clone().applyMatrix4(camera.matrixWorldInverse).z
      const flat=this.corners.map(c=>{
        const z=-c.clone().applyMatrix4(camera.matrixWorldInverse).z
        c.project(camera)
        return z>.05?[(c.x+1)*innerWidth/2,(1-c.y)*innerHeight/2]:undefined
      })
      // Very close, the corners are behind the visitor. Leave them out.
      if(depth>.2&&flat.every(p=>p))for(let i=0;i<4;i++){
        const [px,py]=flat[i]!
        const arm=(j:number)=>{
          const [qx,qy]=flat[j%4]!,l=Math.hypot(qx-px,qy-py),t=l?Math.min(.32,26/l):0
          return (px+(qx-px)*t).toFixed(1)+' '+(py+(qy-py)*t).toFixed(1)
        }
        path+='M'+arm(i+1)+'L'+px.toFixed(1)+' '+py.toFixed(1)+'L'+arm(i+3)
      }
    }
    if(path===this.path)return
    this.path=path
    frame.classList.toggle('on',!!path)
    // Keep the last outline while it fades.
    if(path)frame.firstElementChild!.setAttribute('d',path)
  }
}
