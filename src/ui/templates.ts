import {shutterPanel} from './shutters'
import {power} from './power'
import {icon} from './icons'
import {station,type Explorer} from './destinations'
import {head,help,menu} from './panels'
import {graphicsPanel} from './graphics'
import {guide} from './guide'
import type {Simulation} from '../simulation'

export type Panel='help'|'about'|'station'|'time'|'track'|'power'|'menu'|'shutters'|'graphics'|'guide'

function about(sim:Simulation){
  const source=(text:string,url:string)=>`<a href="${url}" target="_blank" rel="noreferrer">${text} ${icon('ArrowUpRight',13)}</a>`
  return head('About')+`<div class="panel-inner about-text">
    <p class="intro">Follow the International Space Station, drift through its modules, or watch Earth pass beneath you from outside.</p>
    <h3>Station</h3>
    <p>The exterior is adapted from ${source('NASA IGOAL','https://science.nasa.gov/3d-resources/international-space-station-iss-d-igoal/')}. The interior is a reconstruction based on the ${source('ISS Guide','https://www.nasa.gov/wp-content/uploads/2022/06/508318main_iss_ref_guide_nov2010.pdf')}, NASA ${source('crew tours','https://www.nasa.gov/international-space-station/suni-iss-tour/')} and ${source('ESA panoramas','https://www.esa.int/About_Us/ESRIN/Highlights/International_Space_Station_panoramic_tour')}. Equipment, visiting vehicles, station attitude, array pointing and airlock transitions are approximate.</p>
    <h3>Orbit</h3>
    <p>Position is calculated for the time shown using ${source('CelesTrak','https://celestrak.org/NORAD/documentation/gp-data-formats.php')} orbital elements or ${source('NASA trajectories','https://www.nasa.gov/general/spaceflight-nasa-gov-has-been-retired/')}. Live follows your device clock. See Ground track for the data time. Astronomy Engine calculates the Sun, Moon and planets. Night lighting is amplified for visibility.</p>
    <h3>Imagery</h3>
    <p>NASA Blue Marble, Black Marble, LRO, ${source('NOAA ETOPO','https://doi.org/10.25921/fd45-gt74')} and ${source('Star Maps','https://science.nasa.gov/svs/deep-star-maps-2020/')}. Geographic names from Natural Earth. Bright stars adapted from the ${source('HYG catalog','https://codeberg.org/astronexus/hyg')} by David Nash under ${source('CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/')}.</p>
    <p>Night views use ${source('2024 VIIRS night lights','https://doi.org/10.5281/zenodo.17294744')} by T. Hengl, OpenGeoHub, based on Earth Observation Group data. Resampled, tiled and tone mapped under ${source('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')}. Lamp colors are simulated.</p>
    <h3>Weather</h3>
    <p>Landmark imagery © ${source('ESA WorldCover','https://esa-worldcover.org/en/data-access')} / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Cropped, resampled and color adjusted under ${source('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')}.</p>
    <p>${source('EUMETView','https://view.eumetsat.int/productviewer/productDetails/mumi%3Aworldcloudmap_ir108')} infrared imagery and ${source('NOAA GFS','https://registry.opendata.aws/noaa-gfs-bdp-pds/')} forecasts guide clouds, shadows, ocean reflections, snow and sea ice. Fine detail and cloud heights are simulated. The NOAA ${source('aurora forecast','https://www.swpc.noaa.gov/products/aurora-30-minute-forecast')} sets the location and strength of simulated auroral curtains. Changing time keeps the same weather. Ground track shows the data times.</p>
    <p class="caption">Contains modified EUMETSAT data ${new Date(sim.space.cloudTime).getUTCFullYear()} · ${source('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')}</p>
    <p class="caption">An independent simulation using NASA models and imagery. No agency endorsement is implied.</p>
    </div>`
}

function time(){
  return head('Time')+`<div class="panel-inner">
    <div class="time-date"><span id="time-label"></span><button data-action="live" id="back-live"><i></i>Go live</button></div>
    <input type="range" aria-label="Orbit time" id="scrub" min="-1000" max="1000" step="1" value="0"/>
    <div class="scrub-scale"><span>−1 orbit</span><span id="base-time">Now</span><span>+1 orbit</span></div>
    <div class="rate-pick">${[0,1,5,30,120,600].map(n=>`<button data-rate="${n}" aria-label="${n?n+'× speed':'Pause'}">${n?n+'×':icon('Pause',15)}</button>`).join('')}</div>
    <h3>Light</h3><div class="events">
      ${([['sunrise','Sunrise'],['day','Sun'],['sunset','Sunset'],['night','Moon']] as const).map(([id,glyph])=>`<button data-event="${id}">${icon(glyph,20)}<span>${id.charAt(0).toUpperCase()+id.slice(1)}</span></button>`).join('')}
    </div>
    <p class="caption" id="next-event"></p>
    <button class="aurora-view" data-place="aurora">
      <img src="./views/aurora.webp" alt="">
      <span><b>Aurora</b><small>Spacewalk</small></span>
      ${icon('ChevronRight',17)}
    </button>
    <button class="link" data-action="track">${icon('Globe2',16)}Ground track ${icon('ChevronRight',15)}</button>
    </div>`
}
function track(){
  return head('Ground track')+`<div class="panel-inner">
    <div class="track-bar"><strong id="track-place"></strong><span id="track-date"></span></div>
    <canvas width="1660" height="830" id="large-map" title="Choose location" role="img" aria-label="World map with the station’s current position and its path over one orbit"></canvas>
    <div class="track-controls"><div class="legend"><span>Past</span><span>Future</span><span>Night</span></div>
      <button class="link" data-action="observe">${icon('Search',15)}Passes${icon('ChevronRight',15)}</button></div>
    <div class="facts" id="facts"></div>
    <div class="data-status" id="status"></div>
    </div>`
}
export function content(panel:Panel,sim:Simulation,explorer:Explorer){
  switch(panel){
    case 'menu':return menu(sim)
    case 'graphics':return graphicsPanel()
    case 'station':return station(sim,explorer)
    case 'shutters':return shutterPanel()
    case 'time':return time()
    case 'track':return track()
    case 'guide':return guide(sim)
    case 'power':return head('Systems')+power()
    case 'help':return help(sim)
    case 'about':return about(sim)
  }
}
