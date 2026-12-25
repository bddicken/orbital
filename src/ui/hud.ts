import {Vector3} from 'three'
import {adjust,updateShutters} from './shutters'
import type {Site} from '../flight/site'
import {visiting} from '../station/visitors'
import type {Simulation,Destination} from '../simulation'
import {type RoomId} from '../station/layout'
import {tetherMax} from '../flight/pilot'
import {type Panel,content} from './templates'
import {layout} from './flight-bar'
import {briefAction,hardwareName} from './labels'
import {describeRoom,type StationTab,type Explorer} from './destinations'
import {powerDiagram,updatePower} from './power'
import type {Equipment} from '../flight/inspection'
import {Preferences} from './preferences'
import {GraphicsPanel} from './graphics'
import {ObservationPanel,mapPoint} from './observation-panel'
import {clock,coords,label,speed,Track} from './track'
import {el,icon,keys,type Glyph} from './icons'
import {FactSheet} from './fact-sheet'

const shortcut:Record<string,string>={
  Digit1:'mode-orbit',Digit2:'mode-inside',Digit3:'mode-eva',Digit4:'perspective',KeyM:'station',KeyG:'track',KeyJ:'observe',KeyU:'power',KeyN:'clouds',
  Comma:'menu',KeyH:'hide',KeyK:'pause',KeyR:'reset',KeyP:'picture',KeyV:'audio',KeyL:'lamp',KeyZ:'level',
  KeyY:'shutters',KeyF:'interact',KeyT:'clip',KeyB:'lock',KeyI:'inspect',KeyO:'time',Slash:'help',F1:'help',
}
const text=(id:string,value:string)=>{
  const node=el(id)
  if(node.textContent!==value)node.textContent=value
}
const actionButton=(name:string)=>document.querySelector<HTMLButtonElement>('[data-action="'+name+'"]')!
const replaceIcon=(button:HTMLElement,name:Glyph,hint:string,sz=19)=>{
  if(button.title===hint)return
  button.title=hint
  button.setAttribute('aria-label',hint)
  button.innerHTML=icon(name,sz)
}
const keyName=(action:string)=>action.replace('mode-','')
const makeHint=(data:string[][])=>data.map(([key,line])=>`<span>${key?keys(key):''}${line}</span>`).join('<i></i>')

export class Hud {
  private sim:Simulation
  private track:Track
  private prefs:Preferences
  private tuning?:GraphicsPanel
  private observer:ObservationPanel
  private facts:FactSheet
  private active?:Panel
  private explorer:Explorer={tab:'rooms',glide:false}
  private fromMenu?:string
  private lastUpdate=-Infinity
  private mapTime=-Infinity
  private noticeId?:number
  private showUntil=0
  private dismissed=false
  private hinted=new Set<string>()
  private hintTime=0
  private revealAt?:number
  private activityTime=0
  private focus?:HTMLElement
  private base=0
  private scrubSpeed=0
  private scrubbing=false
  private eventTime=0
  private rise?:number|null
  private set?:number|null
  private coarse=matchMedia('(pointer:coarse)').matches
  private selection?:Site
  private markUntil=0
  private markAt=new Vector3()
  private lastStatus=''
  private lastAction=''
  private lastPhase=''
  private lastRate=-1
  private wasLive?:boolean
  constructor(sim:Simulation){
    this.sim=sim
    document.body.insertAdjacentHTML('beforeend',layout(this.sim.graphics.finest))
    this.prefs=new Preferences(sim)
    this.graphics()
    this.track=sim.track
    this.observer=new ObservationPanel(sim,()=>this.close(),()=>this.open('track'))
    this.facts=new FactSheet(sim,message=>this.notify(message,4200))
    sim.announcements=(s)=>this.notify(s)
    sim.updated=(t,drawn)=>{
      if(drawn)this.tuning?.frame(t)
      this.update(t)
    }
    sim.onEnter=()=>this.enter()
    sim.controls.onAction=key=>this.key(key)
    sim.controls.onActivity=()=>{
      this.activityTime=performance.now()
      if(this.activityTime-this.hintTime>2800)el('hint').classList.add('dim')
    }
    document.addEventListener('click',this.click)
    document.addEventListener('input',this.input)
    document.addEventListener('change',e=>{
      if((e.target as HTMLElement).id==='scrub')this.releaseScrub()
    })
    window.addEventListener('pointerup',()=>this.releaseScrub())
    window.addEventListener('pointercancel',()=>this.releaseScrub())
    window.addEventListener('pointermove',e=>{
      if(this.dismissed&&!document.pointerLockElement&&!(e.buttons&1))this.reveal()
    })
    window.addEventListener('pointerdown',e=>{
      if(this.dismissed&&!document.pointerLockElement)this.reveal()
      if((e.target as HTMLElement).id==='scrub')this.grabScrub()
    })
    window.addEventListener('keydown',e=>{
      if(e.key==='Tab'&&this.active)this.trap(e)
      if(this.active==='shutters')adjust(sim.exterior.shutters,e)
      if(e.key==='F1')e.preventDefault()
    })
    for(const button of document.querySelectorAll<HTMLElement>('[data-hold]')){
      const key=button.dataset.hold!
      button.addEventListener('pointerdown',e=>{
        e.preventDefault()
        if(this.active)this.close()
        button.setPointerCapture(e.pointerId)
        sim.controls.down.add(key)
      })
      const release=()=>sim.controls.down.delete(key)
      button.addEventListener('lostpointercapture',release)
      button.addEventListener('pointercancel',release)
      button.addEventListener('pointerup',release)
    }
    el('panel').addEventListener('mouseover',this.describe)
    el('panel').addEventListener('focusin',this.describe)
    this.enter()
  }
  private describe=(e:Event)=>{
    const item=(e.target as HTMLElement).closest<HTMLElement>('[data-room]')
    if(item)describeRoom(el('panel'),item.dataset.room as RoomId)
  }
  private trap(e:KeyboardEvent){
    const controls=Array.from(el('panel').querySelectorAll<HTMLElement>('button:not(:disabled),a,input:not(:disabled),select:not(:disabled),summary')).filter(el=>el.getClientRects().length>0)
    const item=document.activeElement
    if(!el('panel').contains(item)||(e.shiftKey&&item===controls[0])||(!e.shiftKey&&item===controls.at(-1))){
      e.preventDefault()
      controls[e.shiftKey?controls.length-1:0].focus()
    }
  }
  private key(code:string){
    if(!document.body.classList.contains('ready'))return
    if(code==='Escape'){
      if(this.active)this.close()
      else if(this.facts.close()){/* One thing at a time. */}
      else if(this.sim.passage)this.sim.skipPassage()
      else if(this.dismissed)this.dismiss()
      else if(this.sim.mode==='orbit'&&(this.sim.overview.site||this.sim.inspected))this.sim.reset()
      else if(this.sim.pilot.traveling||this.sim.pilot.tracking)this.sim.pilot.stop()
      return
    }
    const action=shortcut[code]
    if(!action)return
    if(this.active){
      const earth=this.active==='station'&&this.explorer.tab==='earth'
      if(action===this.active||action==='observe'&&earth)this.close()
      else if(action==='observe')this.run(action)
      else if(['station','track','help','time','power','menu'].includes(action))this.open(action as Panel)
      else if(action.startsWith('mode-')||action==='perspective'){this.close();this.run(action)}
      return
    }
    this.run(action)
  }
  private click=(event:MouseEvent)=>{
    const target=event.target as HTMLElement
    const sim=this.sim
    if(target.id==='shade'){this.close();return}
    if(target.id==='large-map'){
      const point=mapPoint(target as HTMLCanvasElement,event)
      this.open('station','earth')
      void this.observer.choose(this.observer.pinpoint(point))
      return
    }
    const b=target.closest<HTMLButtonElement>('button')
    if(!b)return
    const d=b.dataset
    if(d.quality){
      this.prefs.apply('quality',d.quality)
      this.prefs.save()
      this.graphics()
    }
    else if(this.active&&b.closest('#hud')){
      const toggle=this.active===d.action
      this.close()
      if(toggle)return
    }
    if(d.action)this.run(d.action)
    else if(d.visit){
      this.close()
      void sim.discovery.visit(d.visit).then(()=>this.facts.show(d.visit!))
    }
    else if(d.systems){
      powerDiagram(sim,d.systems==='modules')
      if(event.detail===0)el('module-toggle').focus()
    }
    else if(d.joint){
      this.close()
      void sim.showEquipment(d.joint as Equipment)
    }
    else if(d.ship){
      const ship=visiting.find(s=>s.id===d.ship)
      if(ship){this.close();void sim.inspect(ship)}
    }
    else if(d.place){
      this.close()
      if(this.explorer.glide&&!sim.passage&&sim.mode==='inside'&&d.room){
        if(sim.pilot.tracking)sim.pilot.stop()
        sim.pilot.glide(d.room as RoomId)
      }
      else void sim.go(d.place as Destination)
    }
    else if(d.pane!==undefined)sim.exterior.shutters.toggle(Number(d.pane))
    else if(d.angle!==undefined)sim.exterior.shutters.all(Number(d.angle)/150)
    else if(d.rate!==undefined){sim.time.setRate(+d.rate);this.lastUpdate=-Infinity}
    else if(d.event)this.jump(d.event)
    if(!this.active&&event.detail>0)sim.renderer.domElement.focus({preventScroll:true})
  }
  private run(action:string){
    const sim=this.sim
    if(this.active==='menu'&&['reset','picture','hide'].includes(action))this.close()
    switch(action){
      case 'mode-orbit':void sim.switchTo('orbit');break
      case 'mode-inside':
        if(sim.mode==='inside'&&!sim.waiting)this.open('station')
        else void sim.switchTo('inside')
        break
      case 'mode-eva':
        if(sim.mode==='eva'&&!sim.waiting)this.open('station')
        else void sim.switchTo('eva')
        break
      case 'perspective':void sim.perspective();break
      case 'pause':sim.pause();break
      case 'live':
        if(sim.pilot.tracking)sim.pilot.stop()
        sim.time.reset()
        this.base=sim.time.read()
        sim.frame=sim.orbit.frame(this.base)
        if(sim.mode==='orbit'&&sim.overview.watchingSun)sim.overview.home(sim.frame)
        this.eventTime=0
        if(this.active==='time')this.close()
        this.notify(sim.frame.source==='Estimate'?'Following current time with estimated position':'Following current time')
        break
      case 'shutters':
        if(sim.mode==='inside'&&!sim.pilot.tracking&&!sim.passage&&sim.pilot.room.id==='cupola')this.open('shutters')
        break
      case 'close':this.close();break
      case 'back':this.open('menu');break
      case 'graphics':case 'menu':case 'station':case 'help':case 'track':case 'time':case 'about':case 'power':case 'guide':this.open(action);break
      case 'observe':this.open('station','earth');break
      case 'park':case 'track-sun':
        sim.exterior.radiators.auto=action==='track-sun'
        updatePower(sim)
        break
      case 'downlink':
        if(sim.downlink.active)sim.downlink.disconnect()
        else void sim.downlink.connect()
        updatePower(sim)
        break
      case 'clouds':{
        const pass=sim.pilot.tracking?.pass
        if(pass){
          pass.clear=!pass.clear
          this.notify(pass.clear?'Clouds hidden for this pass':'Clouds restored')
        }
        break
      }
      case 'room-tab':case 'window-tab':case 'walk-tab':case 'vehicle-tab':
        this.open('station',action==='walk-tab'?'walk':action==='vehicle-tab'?'vehicles':action==='window-tab'?'windows':'rooms')
        break
      case 'glide':case 'direct':
        this.explorer.glide=action==='glide'
        actionButton('glide').setAttribute('aria-pressed',String(this.explorer.glide))
        actionButton('direct').setAttribute('aria-pressed',String(!this.explorer.glide))
        break
      case 'interact':sim.interact();break
      case 'inspect':this.facts.toggle();break
      case 'close-fact':this.facts.close();break
      case 'enter-focus':{
        const room=sim.overview.site?.component.room
        if(room&&sim.mode==='orbit')void sim.go(room)
        break
      }
      case 'reset':sim.reset();this.notify('View reset');break
      case 'hide':this.dismiss();break
      case 'level':if(sim.mode!=='orbit')sim.pilot.level();break
      case 'cabin-light':case 'lamp':
        if(sim.mode==='eva'){
          sim.pilot.lamp=!sim.pilot.lamp
          actionButton('lamp').setAttribute('aria-pressed',String(sim.pilot.lamp))
          this.notify('Helmet lamp '+(sim.pilot.lamp?'on':'off'))
        }else if(sim.mode==='inside'){
          this.notify(sim.interior.lighting.next())
          this.prefs.save()
        }
        break
      case 'clip':sim.attach();break
      case 'lock':
        if(sim.mode!=='orbit'){
          if(typeof sim.renderer.domElement.requestPointerLock==='function')sim.controls.lock()
          else this.notify('Drag on the view to look around')
        }
        break
      case 'picture':sim.capture=true;break
      case 'audio':void this.audio();break
    }
    this.lastUpdate=-Infinity
  }
  private async audio(){
    const {audio,mode}=this.sim
    try{
      await audio.toggle()
      this.notify(!audio.enabled?'Audio off':mode==='orbit'?'Audio on for interior and spacewalk':'Audio on')
    }catch{this.notify('Audio unavailable in this browser')}
    if(this.active==='menu'){
      const b=actionButton('audio')
      replaceIcon(b,audio.enabled?'Volume2':'VolumeX',audio.enabled?'Mute (V)':'Sound (V)')
      b.insertAdjacentHTML('beforeend','<span>Sound</span>')
      b.setAttribute('aria-pressed',String(audio.enabled))
    }
  }
  private graphics(){
    const custom=Object.keys(this.sim.graphics.overrides).length>0
    for(const b of document.querySelectorAll<HTMLElement>('[data-quality]'))
      b.setAttribute('aria-pressed',String(!custom&&b.dataset.quality===this.sim.quality))
    actionButton('graphics').setAttribute('aria-pressed',String(custom))
    this.tuning?.sync()
  }
  private dismiss(){
    this.dismissed=!this.dismissed
    document.body.classList.toggle('immersive',this.dismissed)
    el('hud').inert=this.dismissed
    if(this.dismissed)this.reveal()
  }
  private reveal(){
    document.body.classList.add('show-reveal')
    this.showUntil=performance.now()+2100
  }
  notify(message:string,duration=2250){
    const box=el('notice')
    box.textContent=message
    el('hint').classList.add('dim')
    box.classList.add('visible')
    window.clearTimeout(this.noticeId)
    this.noticeId=window.setTimeout(()=>box.classList.remove('visible'),duration)
  }

  private enter(){
    const sim=this.sim
    this.facts.close()
    for(const button of document.querySelectorAll<HTMLButtonElement>('.modes button'))
      button.setAttribute('aria-pressed',String(keyName(button.dataset.action!)===sim.mode))
    const eva=sim.mode==='eva'
    if(el('notice').textContent?.startsWith('Third person'))el('notice').classList.remove('visible')
    if(sim.mode==='orbit')text('local-title','Explore')
    actionButton('station').setAttribute('aria-label',sim.mode==='orbit'?'Station':'Location')
    el('eva-tools').hidden=!eva
    el('cabin-tools').hidden=sim.mode!=='inside'
    actionButton('lamp').setAttribute('aria-pressed',String(sim.pilot.lamp))
    this.hints()
    document.body.classList.toggle('visor',eva&&!sim.avatar.active&&sim.pilot.visor)
    this.lastAction=this.lastStatus='?'
    this.lastUpdate=-Infinity
    this.mapTime=-Infinity
    el('veil').getAnimations().forEach(a=>a.cancel())
    this.revealAt=sim.mode!=='orbit'&&!sim.passage&&!matchMedia('(prefers-reduced-motion: reduce)').matches
      ?this.hintTime:undefined
  }
  private hints(){
    const sim=this.sim,eva=sim.mode==='eva'
    const select=this.coarse?'Tap':'Click',zoom=this.coarse?'Pinch':'Scroll'
    const hints=sim.mode==='orbit'
      ?[['Drag','Orbit'],[zoom,'Zoom'],[select,'Inspect']]
      :this.coarse?[['Drag','Look'],['Twist','Roll']]:[['W A S D','Move'],['Drag','Look']]
    if(sim.mode==='inside')hints.push([select,this.coarse?'Explore':'Hatches'])
    if(!this.coarse&&sim.mode!=='orbit')hints.push(['I','Info'])
    if(eva){
      if(this.coarse)hints.push([select,'Handrails'])
      else hints.push(['Q E','Roll'],['T','Tether'])
    }
    const ride=this.coarse?[['Drag','Look'],['Release','Float']]:[['Drag','Look'],['T','Pause'],['Z','Center']]
    const observation=this.coarse?[[zoom,'Zoom'],['Drag','Look']]:[[zoom,'Zoom'],['N','Clouds'],['K','Pause'],['P','Photo']]
    el('hint').innerHTML=makeHint(sim.pilot.tracking?observation:sim.pilot.ride?ride:hints)
    const event=sim.pilot.tracking?'observe':sim.pilot.ride?'ride':sim.mode
    el('hint').classList.toggle('dim',this.hinted.has(event)||!!sim.passage)
    if((document.body.classList.contains('ready')||sim.mode==='orbit')&&!sim.passage)this.hinted.add(event)
    this.hintTime=performance.now()
  }
  open(panel:Panel,tab:StationTab=this.sim.mode==='eva'?'walk':this.sim.inspected?'vehicles':'rooms'){
    this.releaseScrub()
    el('notice').classList.remove('visible')
    el('hint').classList.add('dim')
    if(!this.active)this.focus=document.activeElement as HTMLElement
    const sim=this.sim
    if(document.pointerLockElement)document.exitPointerLock()
    sim.controls.clear()
    sim.controls.enabled=false
    this.observer.dispose()
    const prior=this.active
    const back=panel==='menu'?this.fromMenu:undefined
    const last=prior===panel?(document.activeElement as HTMLElement)?.dataset?.action:undefined
    if(panel==='menu')this.fromMenu=undefined
    else if(prior==='menu')this.fromMenu=panel
    this.active=panel
    this.explorer.tab=tab
    this.facts.close()
    const box=el('panel')
    el('shade').hidden=box.hidden=false
    const floating=panel==='menu'||panel==='time'||panel==='shutters'||panel==='graphics'
    el('hud').inert=this.dismissed||!floating
    box.setAttribute('aria-modal',String(!floating))
    document.body.dataset.panel=panel
    box.innerHTML=content(panel,sim,this.explorer)
    actionButton('graphics').setAttribute('aria-expanded',String(panel==='graphics'))
    this.tuning=panel==='graphics'?new GraphicsPanel(sim,()=>{
      this.prefs.save()
      this.graphics()
    }):undefined
    if(this.fromMenu)box.querySelector<HTMLElement>('[data-action="back"]')!.hidden=false
    if(panel==='station'&&tab==='earth')this.observer.open()
    if(panel==='time'){
      this.base=sim.time.read()
      this.eventTime=0
    }
    this.lastUpdate=-Infinity
    this.mapTime=-Infinity
    this.update(performance.now())
    const button=(name?:string)=>name?box.querySelector<HTMLElement>('[data-action="'+name+'"]'):null
    const focus=button(back)??button(last)??button(panel==='menu'?'audio':'close')
    focus?.focus({preventScroll:true})
    box.scrollTop=0
  }
  close(){
    this.releaseScrub()
    this.active=undefined
    this.tuning=undefined
    actionButton('graphics').setAttribute('aria-expanded','false')
    this.fromMenu=undefined
    this.observer.dispose()
    this.sim.controls.enabled=true
    this.sim.controls.clear()
    el('shade').hidden=el('panel').hidden=true
    el('panel').innerHTML=''
    el('hud').inert=this.dismissed
    delete document.body.dataset.panel
    if(this.focus&&this.focus!==document.body)this.focus.focus({preventScroll:true})
    else this.sim.renderer.domElement.focus({preventScroll:true})
    this.focus=undefined
    this.mapTime=-Infinity
    this.lastUpdate=-Infinity
  }
  private grabScrub(){
    if(this.scrubbing)return
    this.scrubbing=true
    this.scrubSpeed=this.sim.time.rate
  }
  private releaseScrub(){
    if(!this.scrubbing)return
    this.scrubbing=false
    this.sim.time.setRate(this.scrubSpeed)
    this.eventTime=0
  }
  private input=(e:Event)=>{
    const target=e.target as HTMLInputElement
    if(target.id==='scrub'){
      this.grabScrub()
      this.sim.time.seek(this.base+(+target.value*.001)*this.sim.orbit.period,0)
      this.lastUpdate=-Infinity
      return
    }
    const pref=target.dataset.pref
    if(!pref)return
    if(target.type==='range')
      target.style.setProperty('--fill',100*(+target.value- +target.min)/(+target.max- +target.min)+'%')
    this.prefs.apply(pref,target.type==='checkbox'?target.checked:target.value)
    this.prefs.save()
  }
  private jump(type:string){
    const sim=this.sim
    let when:number|undefined
    const crossing=type==='sunrise'?this.rise:type==='sunset'?this.set:null
    if(crossing){
      const lead=sim.time.rate===0?0:type==='sunrise'?13_000:19_000
      when=Math.max(sim.frame.when,crossing-lead)
    }
    else if(type==='day'||type==='night'){
      let best=-Infinity
      const sign=type==='day'?1:-1
      for(let i=0;i<72;i++){
        const t=sim.frame.when+i*sim.orbit.period/72
        const elevation=sim.orbit.frame(t).solarElevation
        if(elevation*sign>best){best=elevation*sign;when=t}
      }
      if(best<0)when=undefined
    }
    if(when===undefined){this.notify('No such light during this orbit');return}
    sim.time.seek(when,sim.time.rate===0?0:1)
    sim.frame=sim.orbit.frame(when)
    if(sim.mode==='orbit'&&sim.overview.following){
      if(crossing)sim.overview.watchSun(sim.orbit.frame(crossing))
      else sim.overview.home(sim.frame)
    }
    this.close()
    this.notify('Simulation · '+clock(when)+' UTC')
  }
  private timePanel(){
    const {time,frame,orbit}=this.sim
    const t=frame.when
    const input=el<HTMLInputElement>('scrub')
    if(!this.scrubbing){
      if(Math.abs(t-this.base)>orbit.period)this.base=t
      input.value=String((t-this.base)*1000/orbit.period)
    }
    text('time-label',label(t))
    text('base-time',clock(this.base)+' UTC')
    const back=el<HTMLButtonElement>('back-live')
    back.disabled=time.live
    if(back.dataset.live!==String(time.live)){
      back.innerHTML='<i></i>'+(time.live?'Live':'Go live')
      back.dataset.live=String(time.live)
    }
    for(const b of document.querySelectorAll<HTMLButtonElement>('[data-rate]'))b.setAttribute('aria-pressed',String(+b.dataset.rate! ===time.rate))
    if(!this.scrubbing&&(Math.abs(this.eventTime-t)>180_000||
      (this.rise&&this.rise<t)||(this.set&&this.set<t))){
      this.eventTime=t
      this.rise=orbit.crossing(t,true)
      this.set=orbit.crossing(t,false)
      for(const b of document.querySelectorAll<HTMLButtonElement>('[data-event]')){
        b.disabled=!(this.rise&&this.set)&&b.dataset.event!==(frame.illumination>.5?'day':'night')
      }
      const next=frame.illumination>.5?this.set:this.rise
      text('next-event',next?'Next '+(frame.illumination>.5?'sunset':'sunrise')+' at '+clock(next)+' UTC.':'No terminator crossing on this orbit.')
    }
  }
  private trackPanel(place:string){
    const {frame,space}=this.sim
    text('track-place',place)
    text('track-date',label(frame.when))
    const facts=[['Subpoint',coords(frame)],['Altitude',frame.km.toFixed(1)+' km'],['Speed',speed(frame)+' km/h'],['Period',(frame.period/60_000).toFixed(2)+' min']]
    el('facts').innerHTML=facts.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')
    const src=frame.source==='CelesTrak'?'CelesTrak · SGP4':frame.source==='NASA'?'NASA · JSC trajectory':'Estimated from older elements'
    const forecast=space.aurora.forecast
    text('status',src+' · '+label(frame.epoch)+'\n'+space.clouds.source+' · '+label(space.cloudTime)+
      '\nAurora forecast · '+label(forecast.forecast))
  }
  private local(){
    const sim=this.sim,p=sim.pilot
    const eva=sim.mode==='eva'
    const quarters=p.berth?.berth.name
    const tracking=p.tracking
    const id=tracking?'watch/'+tracking.pass.target.name:sim.passage?'crossing':eva?'eva/'+sim.sortie+(p.ride?'/riding':''):quarters||p.room.id
    if(id!==this.lastStatus){
      if(eva&&this.lastStatus.startsWith('eva/')&&this.lastStatus.endsWith('/riding')!==!!p.ride)this.hints()
      if(!tracking&&this.lastStatus.startsWith('watch/'))this.hints()
      this.lastStatus=id
      text('local-title',tracking?tracking.pass.target.name:sim.passage?'Quest':eva?hardwareName(sim.label):quarters?quarters+' quarters':hardwareName(p.room.name))
      el('tether-meter').hidden=!eva||!!sim.passage||!!p.ride
    }
    // With assist on, letting go already stops you. Level is more useful
    // there, and Brake takes its place when drifting freely.
    const brake=document.querySelector<HTMLElement>('[data-hold=KeyX]')!
    brake.hidden=p.assist
    actionButton('level').hidden=!p.assist
    const d=p.distance
    const velocity=p.velocity.length().toFixed(1)+' m/s'
    const ride=p.ride
    const riding=ride?.paused?'Arm paused':ride&&ride.speed<.001?'Arm holding':ride?Math.round(ride.speed*100)+' cm/s · Secured':''
    const pov=el('perspective')
    if(pov.getAttribute('aria-pressed')!==String(sim.avatar.active)){
      const active=sim.avatar.active
      replaceIcon(pov,active?'PersonStanding':'Eye',active?'First person':'Third person',18)
      pov.insertAdjacentHTML('beforeend',active?'<span>3rd person</span>':'<span>1st person</span>')
      pov.setAttribute('aria-pressed',String(active))
    }
    const cloud=el('view-clouds')
    const lid=actionButton('shutters')
    const available=!eva&&p.room.id==='cupola'&&!sim.passage&&!tracking
    if(lid.hidden===available)lid.hidden=!available
    cloud.hidden=!tracking
    if(tracking){
      const hidden=tracking.pass.clear
      replaceIcon(cloud,hidden?'CloudOff':'Cloud',hidden?'Show clouds':'Hide clouds')
    }
    const slant=tracking?Math.round(tracking.range)+' km · '+Math.round(tracking.angle)+'° off nadir':''
    text('local-sub',tracking?slant:ride?riding:sim.passage?(sim.passage.outbound?'Going outside':'Returning to the station'):eva?'Tether '+d.toFixed(1)+' / '+tetherMax+' m':p.destination?'To '+p.destination.name:p.velocity.length()>.065||!p.assist?velocity+(p.assist?'':' · Free drift'):'')
    if(eva){
      if(ride)replaceIcon(actionButton('clip'),ride.paused?'Play':'Pause',ride.paused?'Resume (T)':'Pause (T)')
      else replaceIcon(actionButton('clip'),'Cable','Tether (T)')
      const meter=el('tether-meter')
      meter.style.setProperty('--fill',(100*d/tetherMax)+'%')
      meter.classList.toggle('tight',d>tetherMax-2.4)
    }
    this.action(tracking?'Crosshair':eva?'Helmet':'DoorOpen')
  }
  private action(glyph:Glyph){
    const action=this.sim.action
    if(action!==this.lastAction){
      this.lastAction=action
      const b=el('context')
      b.hidden=!action
      if(action){
        if(action==='Grab handrail'||action==='Push off')glyph='Hand'
        if(/^(Open|Close) W[1-7]$/.test(action))glyph='Aperture'
        if(action==='Change display')glyph='PanelsTopLeft'
        if(action==='Stop glide')glyph='X'
        b.innerHTML=(this.coarse?icon(glyph,16):keys('F'))+briefAction(action)
      }
    }
  }
  private timer(){
    const {time,frame}=this.sim
    const live=time.live&&frame.source!=='Estimate'
    if(this.wasLive!==live||this.lastRate!==time.rate||el('signal').dataset.source!==frame.source){
      const b=el('signal')
      this.wasLive=live
      b.dataset.source=frame.source
      b.classList.toggle('simulated',!live)
      const status=time.live?live?'Live':'Est.':time.rate===0?'Paused':time.rate===1?'Sim':time.rate+'×'
      b.querySelector('span')!.textContent=status
      b.title=live?'Live':time.live?'Estimated position':'Simulation'
      this.lastRate=time.rate
      replaceIcon(el('play'),time.rate===0?'Play':'Pause',time.rate===0?'Resume (K)':'Pause (K)',16)
    }
    text('utc',clock(frame.when))
    const elev=frame.solarElevation
    const phase=elev< -1.12?'Night':elev>13?'Daylight':frame.sun.x>0?'Sunrise':'Sunset'
    if(phase!==this.lastPhase){
      this.lastPhase=phase
      const glyph=phase==='Daylight'?'Sun':phase==='Night'?'Moon':phase
      el('phase').innerHTML=icon(glyph,17)
      el('phase').title=phase
    }
  }
  private pointMarker(now:number){
    const {camera,mode,overview}=this.sim
    const site=mode==='orbit'?overview.site:undefined
    const mark=el('focus-mark')
    if(this.selection!==site){
      this.selection=site
      mark.hidden=!site
      if(!site)return
      this.markUntil=now+3800
      el('notice').classList.remove('visible')
    }
    if(!site||mark.hidden)return
    const left=this.markUntil-now
    if(left<0){mark.hidden=true;return}
    const pixel=site.position(this.markAt).project(camera)
    const x=(pixel.x+1)*innerWidth*.5,y=(1-pixel.y)*innerHeight*.5
    mark.style.transform=`translate(${x}px, ${y}px)`
    mark.style.opacity=Math.abs(pixel.z)>1?'0':String(Math.min(1,left/800))
  }
  private update(now:number){
    this.pointMarker(now)
    this.facts.update(now,this.dismissed||!!this.active)
    if(this.revealAt!==undefined){
      // A cold shader compile can consume the whole transition. Only
      // fade for the time left once the first new frame is on screen.
      const elapsed=performance.now()-this.revealAt
      this.revealAt=undefined
      if(elapsed<355)el('veil').animate([{opacity:.62},{opacity:0}],{duration:355,delay:-elapsed,easing:'ease-out'})
    }
    if(now-this.lastUpdate<84)return
    this.lastUpdate=now
    if(now>this.showUntil)document.body.classList.remove('show-reveal')
    if(now-this.hintTime>6400||this.activityTime-this.hintTime>2800)el('hint').classList.add('dim')
    const {frame,mode,time,geography}=this.sim
    if(this.dismissed&&!this.active)return
    this.timer()
    const focus=mode==='orbit'?this.sim.overview.site?.component:undefined
    const ship=this.sim.inspected??focus?.ship
    const label=el('focus-label')
    label.hidden=!(focus||ship)
    el('hint').hidden=!label.hidden
    el('step-inside').hidden=!focus?.room
    if(!label.hidden){
      const title=ship?ship.name:hardwareName(focus!.name)
      if(label.firstElementChild!.textContent!==title)label.firstElementChild!.textContent=title
    }
    if(mode!=='orbit')this.local()
    else this.action('Helmet')
    if(mode==='orbit'||this.active==='track'){
      const place=geography.place(frame.lat,frame.lon)
      text('place',place)
      text('altitude',Math.round(frame.km).toString())
      text('speed',speed(frame))
      if(this.active==='track')this.trackPanel(place)
      if(Math.abs(frame.when-this.mapTime)>(this.active==='track'?420:1700)||time.rate>30&&frame.when!==this.mapTime){
        this.mapTime=frame.when
        this.track.draw(el<HTMLCanvasElement>(this.active==='track'?'large-map':'minimap'),frame,this.active==='track')
      }
    }
    if(this.active==='shutters'){
      if(mode==='inside'&&this.sim.pilot.room.id==='cupola')updateShutters(this.sim.exterior.shutters)
      else this.close()
    }
    if(this.active==='time')this.timePanel()
    if(this.active==='power')updatePower(this.sim)
  }
}
