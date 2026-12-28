import {shutterPanel} from './shutters'
import {power} from './power'
import {icon,tool} from './icons'
import {station,type Explorer} from './destinations'
import {head,help,menu,section} from './panels'
import {graphicsPanel} from './graphics'
import {guide} from './guide'
import type {Simulation} from '../simulation'

export type Panel='help'|'about'|'station'|'time'|'track'|'power'|'menu'|'shutters'|'graphics'|'guide'

function about(sim:Simulation){
  const source=(text:string,url:string)=>`<a href="${url}" target="_blank" rel="noreferrer">${text} ${icon('ArrowUpRight',13)}</a>`
  return head('About')+`<div class="panel-inner manual about-text">
    <p class="intro">An independent simulation of the International Space Station, built on NASA models and imagery. No agency endorsement is implied.</p>
    ${section('Station','Satellite',`
      <p>Exterior adapted from ${source('NASA IGOAL','https://science.nasa.gov/3d-resources/international-space-station-iss-d-igoal/')}. Interior reconstructed from the ${source('ISS Guide','https://www.nasa.gov/wp-content/uploads/2022/06/508318main_iss_ref_guide_nov2010.pdf')}, NASA ${source('crew tours','https://www.nasa.gov/international-space-station/suni-iss-tour/')} and ${source('ESA panoramas','https://www.esa.int/About_Us/ESRIN/Highlights/International_Space_Station_panoramic_tour')}.</p>
      <p>Equipment, visiting vehicles, attitude, array pointing and airlock transitions are approximate.</p>`)}
    ${section('Orbit','Orbit',`
      <p>Position comes from ${source('CelesTrak','https://celestrak.org/NORAD/documentation/gp-data-formats.php')} orbital elements or ${source('NASA trajectories','https://www.nasa.gov/general/spaceflight-nasa-gov-has-been-retired/')}. Live follows your device clock. Astronomy Engine places the Sun, Moon and planets.</p>`)}
    ${section('Imagery','Globe2',`
      <p>NASA Blue Marble, Black Marble, LRO, ${source('NOAA ETOPO','https://doi.org/10.25921/fd45-gt74')} and ${source('Star Maps','https://science.nasa.gov/svs/deep-star-maps-2020/')}. Geographic names from Natural Earth. Bright stars adapted from the ${source('HYG catalog','https://codeberg.org/astronexus/hyg')} by David Nash under ${source('CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/')}.</p>
      <p>${source('2024 VIIRS night lights','https://doi.org/10.5281/zenodo.17294744')} by T. Hengl, OpenGeoHub, based on Earth Observation Group data. Resampled, tiled and tone mapped under ${source('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')}. Brightness is amplified and lamp colors are simulated.</p>
      <p>Landmark imagery © ${source('ESA WorldCover','https://esa-worldcover.org/en/data-access')} / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Cropped, resampled and color adjusted under ${source('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')}.</p>`)}
    ${section('Weather','Cloud',`
      <p>${source('EUMETView','https://view.eumetsat.int/productviewer/productDetails/mumi%3Aworldcloudmap_ir108')} infrared imagery and ${source('NOAA GFS','https://registry.opendata.aws/noaa-gfs-bdp-pds/')} forecasts guide clouds, snow and sea ice. Regional haze follows the ${source('NOAA aerosol forecast','https://registry.opendata.aws/noaa-gefs/')} when available. Cloud heights, fine detail and lightning inside thunderstorms are simulated. Reduced motion turns off lightning. Auroras follow the NOAA ${source('aurora forecast','https://www.swpc.noaa.gov/products/aurora-30-minute-forecast')}. Changing time keeps the same weather. Ground track lists the data times.</p>
      <p>Contains modified EUMETSAT data ${new Date(sim.space.cloudTime).getUTCFullYear()} · ${source('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')}</p>`)}
    </div>`
}

function time(){
  return `<div class="panel-header"><h2 id="panel-title" class="sr">Time</h2><span id="time-label"></span>
    <button data-action="live" id="back-live"><i></i>Go live</button>${tool('close','X','Close (Esc)')}</div>
  <div class="panel-inner">
    <input type="range" aria-label="Orbit time" id="scrub" min="-1000" max="1000" step="1" value="0"/>
    <div class="scrub-scale"><span>−1 orbit</span><span>+1 orbit</span></div>
    <div class="rate-pick">${[0,1,5,30,120,600].map(n=>`<button data-rate="${n}" aria-label="${n?n+'× speed':'Pause'}">${n?n+'×':icon('Pause',15)}</button>`).join('')}</div>
    <div class="events">
      ${([['sunrise','Sunrise'],['day','Sun'],['sunset','Sunset'],['night','Moon']] as const).map(([id,glyph])=>`<button data-event="${id}">${icon(glyph,20)}<span>${id.charAt(0).toUpperCase()+id.slice(1)}</span></button>`).join('')}
      <button data-place="aurora">${icon('Sparkles',20)}<span>Aurora</span></button>
    </div>
    </div>`
}
function track(){
  return head('<span id="track-place">Earth</span>')+`<div class="panel-inner">
    <canvas width="1660" height="830" id="large-map" title="Choose location" role="img" aria-label="World map with the station’s current position and its path over one orbit"></canvas>
    <div class="track-controls"><div id="facts"></div>
      <button class="link" data-action="observe">${icon('Search',15)}Passes</button></div>
    <details class="sources"><summary>Data${icon('ChevronDown',14)}</summary><div class="data-status" id="status"></div></details>
    </div>`
}
export function content(panel:Panel,sim:Simulation,explorer:Explorer){
  switch(panel){
    case 'menu':return menu(sim)
    case 'graphics':return graphicsPanel(sim)
    case 'station':return station(sim,explorer)
    case 'shutters':return shutterPanel()
    case 'time':return time()
    case 'track':return track()
    case 'guide':return guide(sim)
    case 'power':return head('Systems','<span id="angle-mode"></span>')+power()
    case 'help':return help()
    case 'about':return about(sim)
  }
}
