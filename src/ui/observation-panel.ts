import {PassFinder,horizonDays,type Target,type Pass} from '../flight/observation'
import type {Simulation} from '../simulation'
import {clock,date,coords,label} from './track'
import {el,icon} from './icons'
import {Gazetteer,landmarks,parseCoordinates} from './sites'
import type {Location} from '../earth'

const when=(t:number)=>date(t).slice(0,6)+' · '+clock(t).slice(0,5)
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const mapNames:Record<string,string>={
  bahamas:'Bahamas',gibraltar:'Gibraltar',patagonia:'Patagonia',richat:'Richat Structure',
  lagoon:'Coral Sea',uyuni:'Uyuni',sf:'SF Bay',nyc:'NY Harbor',baja:'Baja California',
  vesuvius:'Naples',canaveral:'Cape Canaveral',
}
const shortSite=(site:Target)=>site.id&&mapNames[site.id]||site.name
const siteCard=(site:Target,i:number)=>`<button data-site="${i}">
  <img src="./views/earth/${site.id}.webp" alt="" loading="lazy">
  <span>${esc(shortSite(site))}</span></button>`
const result=(site:Target,i:number)=>`<button data-site="${i}">
  ${site.id?`<img alt="" src="./views/earth/${site.id}.webp" />`:icon('MapPin',19)}
  <span><b>${esc(site.name)}</b><small>${esc(site.region)}</small></span>
  <span class="hit-position">${coords(site,2)}</span>${icon('ChevronRight',16)}</button>`
const sunAt=(p:Pass)=>p.sunlight>0?'Daylight':p.sunlight> -6?'Twilight':'Night'
const passTitle=(p:Pass)=>{
  const phase=sunAt(p)
  const glyph=phase==='Night'?'Moon':phase==='Twilight'?'Sunset':'Sun'
  return `<span class="pass-name">${icon(glyph,16)}<b>${when(p.when)}</b></span><span class="pass-kind">${phase}</span>`
}

function mark(canvas:HTMLCanvasElement,target:Target){
  const draw=canvas.getContext('2d')!
  const {width:w,height:h}=canvas
  const size=w/41
  const x=w*(.5+target.lon/360),y=h*(.5-target.lat/180)
  draw.save()
  draw.lineCap='round'
  draw.lineWidth=size*.17
  draw.shadowColor='#000c'
  draw.shadowBlur=7
  draw.strokeStyle='#ffda83'
  for(const a of [x,x-w,x+w]){
    if(a< -size||a>w+size)continue
    draw.beginPath()
    draw.arc(a,y,size*.61,0,Math.PI*2)
    for(let i=0;i<4;i++){
      const dx=Math.cos(Math.PI*.5*i)*size,dy=Math.sin(Math.PI*.5*i)*size
      draw.moveTo(a+dx*.51,y+dy*.51)
      draw.lineTo(a+dx,y+dy)
    }
    draw.stroke()
  }
  draw.restore()
}

export function mapPoint(canvas:HTMLCanvasElement,e:MouseEvent):Location{
  const box=canvas.getBoundingClientRect()
  const lon=Math.max(-180,Math.min(180,(e.clientX-box.left)/box.width*360-180))
  const lat=Math.max(-90,Math.min(90,90-(e.clientY-box.top)/box.height*180))
  return {lat,lon}
}
export class ObservationPanel {
  private readonly places=new Gazetteer()
  private readonly finder:PassFinder
  private entries:Target[]=[]
  private passes:Pass[]=[]
  private current?:Pass
  private previous?:Target
  private query=''
  private root?:HTMLElement
  private pending=0
  private sim:Simulation
  private close:()=>void
  private ground:()=>void
  private searchStart=0
  private clear=false
  constructor(sim:Simulation,close:()=>void,ground:()=>void){
    this.sim=sim
    this.finder=new PassFinder(sim.orbit,sim.pilot.hull)
    this.close=close
    this.ground=ground
  }

  open(){
    const root=this.root=el('observer')
    root.addEventListener('click',e=>this.click(e))
    this.searchStart=this.sim.frame.when
    const active=this.sim.pilot.tracking?.pass
    this.clear=!!active?.clear
    if(active){
      this.searchStart=Math.min(this.searchStart,active.when-1000)
      void this.choose(active.target,active)
    }else this.browse()
  }
  dispose(){
    this.pending++
    this.root=undefined
    this.current=undefined
  }
  pinpoint(point:Location){
    const name=this.sim.geography.place(point.lat,point.lon)
    return {...point,name,region:coords(point,3)}
  }

  private browse(){
    this.pending++
    const box=this.root!
    box.innerHTML=`<div class="search-field">${icon('Search',19)}
      <input type="search" id="find-site" enterkeyhint="search" spellcheck="false" autocapitalize="off" autocomplete="off"
        placeholder="Search locations" aria-label="Search locations">
      <button id="ground-choice" class="link" title="Ground track">${icon('Map',16)}<span>Map</span></button></div>
      <div id="site-list" aria-live="polite"></div>`
    const input=el<HTMLInputElement>('find-site')
    input.value=this.query
    input.addEventListener('input',()=>{
      this.query=input.value
      this.suggest()
    })
    input.addEventListener('keydown',e=>{
      if(e.isComposing)return
      if(e.key==='Enter'&&this.entries[0]&&input.value.trim()){
        e.preventDefault()
        void this.choose(this.entries[0])
      }
      if(e.key==='ArrowDown'){
        e.preventDefault()
        box.querySelector<HTMLElement>('[data-site]')?.focus()
      }
    })
    this.suggest()
    void this.places.load().then(()=>{
      if(input.isConnected&&this.query)this.suggest()
    })
    el('panel').scrollTop=0
  }

  private suggest(){
    const list=el('site-list')
    if(!this.query.trim()){
      this.entries=[...landmarks]
      let recent=''
      if(this.previous)recent=`<button id="last-site" class="link">${icon('RotateCcw',15)}${esc(shortSite(this.previous))}</button>`
      list.innerHTML=`<div class="site-caption"><p>Search by city, landmark or coordinates for passes in the next 48 hours.</p>${recent}</div>
        <div class="site-cards">${landmarks.map(siteCard).join('')}</div>
        <p class="caption">Landmark previews use 2021 Sentinel-2 imagery. Light and clouds change the view from orbit.</p>`
      return
    }
    const point=parseCoordinates(this.query)
    this.entries=point?[this.pinpoint(point)]:this.places.search(this.query)
    const none=this.places.failed?'City data could not load. You can still use coordinates and landmarks.':
      'No matching places. Try a city, select a point on the map or enter coordinates such as 36.15, −112.12.'
    list.innerHTML=this.entries.length?`<div class="site-hits">${this.entries.map(result).join('')}</div>`:`<p class="caption">${none}</p>`
  }

  private click(e:MouseEvent){
    const source=e.target as HTMLElement
    if(source.id==='pass-map'){
      void this.choose(this.pinpoint(mapPoint(source as HTMLCanvasElement,e)))
      return
    }
    const button=source.closest('button')
    if(!button)return
    if(button.dataset.site!==undefined)void this.choose(this.entries[+button.dataset.site])
    if(button.dataset.pass!==undefined)this.show(this.passes[+button.dataset.pass])
    if(button.id==='ground-choice')this.ground()
    if(button.id==='last-site'&&this.previous)void this.choose(this.previous)
    if(button.id==='browse-sites'){
      this.browse()
      if(!matchMedia('(pointer:coarse)').matches){
        const input=el<HTMLInputElement>('find-site')
        input.focus()
        input.select()
      }
    }
    if(button.id==='watch-pass'&&this.current){
      const pass={...this.current,clear:this.clear}
      this.close()
      void this.sim.go(pass)
    }
  }
  async choose(site:Target,want?:Pass){
    const root=this.root!
    const token=++this.pending
    this.previous=site
    this.current=undefined
    root.innerHTML=`<div class="site-title">
      <button class="link" id="browse-sites">${icon('ChevronLeft',15)}Places</button>
      <div><h3>${esc(site.name)}</h3><small>${esc(site.region)}</small></div>
    </div><div id="site-content" aria-live="polite"><p class="caption">Checking views from the Cupola…</p></div>`
    el('panel').scrollTop=0
    const sim=this.sim
    try{
      await sim.pilot.hull.prepare(sim.exterior.meshes)
      if(token!==this.pending)return
      this.passes=this.finder.find(site,this.searchStart)
    }catch{
      if(token===this.pending)el('site-content').textContent='Could not calculate a pass. Try another location.'
      return
    }
    const content=el('site-content')
    const polar=Math.abs(site.lat)>60
    const none=polar?'This point is too far north or south for a view through the main Cupola window.':
      'No unobstructed view through the main window in the next '+horizonDays*24+' hours.'
    const cloud=sim.space.clouds.coverage(site.lat,site.lon)
    const cover=cloud<.18?'Mostly clear':cloud<.51?'Scattered clouds':cloud<.82?'Partly cloudy':'Mostly cloudy'
    content.innerHTML=`<div class="pass-layout">
      <div class="pass-preview">
        <canvas id="pass-map" width="1136" height="568" role="img" aria-label="Predicted orbit in blue and selected ground point in gold"
          title="Choose location"></canvas>
        <div class="pass-geo"><span>${icon('Crosshair',15)}${coords(site,2)}</span><span id="pass-source"></span></div>
        <div id="pass-facts"></div>
      </div>
      <div class="pass-options">
        <div class="pass-bar">${this.passes.length===1?'1 pass':this.passes.length+' passes'} · 48 h <span>UTC</span></div>
        ${this.passes.length?`<div class="pass-list">${this.passes.map((p,i)=>
          `<button data-pass="${i}" aria-pressed="false">${passTitle(p)}</button>`).join('')}</div>`:
          `<p>${none} Choose another place on the map.</p><button class="link" id="ground-choice">${icon('Map',16)}Ground track</button>`}
      </div></div>
      ${this.passes.length?`<div class="panel-actions pass-actions">
        <div class="cloud-condition">
          <label><input type="checkbox" id="pass-clouds" ${this.clear?'':'checked'}> Clouds</label>
          <small>${cover} · ${when(sim.space.cloudTime)} UTC</small>
        </div>
        <button class="primary" id="watch-pass">${icon('Eye',17)}Watch</button></div>
        <p class="caption">Watch the pass from the Cupola. Weather stays at the time shown above.</p>`:''}`
    if(this.passes.length){
      // Prefer a close look in daylight. Offer every visible interval in
      // chronological order, including twilight and night passes.
      const score=(p:Pass)=>p.angle+(p.sunlight>=3?0:p.sunlight>=0?20:80)
      const preferred=want?this.passes.find(p=>Math.abs(p.when-want.when)<1000):undefined
      const best=preferred??this.passes.reduce((a,b)=>score(a)<score(b)?a:b)
      this.show(best)
      el<HTMLInputElement>('pass-clouds').onchange=e=>{this.clear=!(e.target as HTMLInputElement).checked}
      const button=el('site-content').querySelector<HTMLElement>('[aria-pressed=true]')!
      const list=button.parentElement!
      if(button.offsetTop+button.clientHeight>list.clientHeight)
        list.scrollTop=button.offsetTop+button.offsetHeight-list.clientHeight
    }else this.map(site,this.searchStart)
  }

  private map(site:Target,ms:number){
    const canvas=el<HTMLCanvasElement>('pass-map')
    this.sim.track.draw(canvas,this.sim.orbit.frame(ms),true)
    mark(canvas,site)
  }
  private show(pass:Pass){
    this.current=pass
    for(const b of el('site-content').querySelectorAll<HTMLButtonElement>('[data-pass]'))
      b.setAttribute('aria-pressed',String(this.passes[+b.dataset.pass!]===pass))
    this.map(pass.target,pass.when)
    el('pass-source').textContent=pass.source
    el('pass-facts').innerHTML=`<div><span>${label(pass.when)}</span><strong>${Math.round(pass.range)} km</strong></div>
      <div><span>Sun ${Math.round(pass.sunlight)}°</span><span>${Math.round(pass.angle)}° tilt</span></div>`
  }
}
