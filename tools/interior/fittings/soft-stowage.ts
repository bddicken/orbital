import {Build,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {seatTrack,stowageCard} from './closeout'
import {pockets} from './overhead'
import {cargoBag,foamBlock} from './cargo-bag'
import {page} from './pages'
import {pen} from './stationery'
import {scissors} from './tool-board'
import {line} from './lines'
import {legend} from './markings'

const pair=[-1,1]

// Full-height stowage in the science racks. Columbus has a cloth-fronted
// rack that doubles as a pin board. Kibo keeps large bags on open shelves.
export function softStowage(b:Build,w:number,h:number,kibo:boolean){
  b.fitting('Soft stowage rack',[0,0,.1],w,h,()=>{
    cover(b,[0,0,-.02],w-.008,h-.01,.03,0x6b7070,'metal')
    for(const s of pair){
      cover(b,[s*(w*.5-.018),0,.03],.03,h-.012,.05,m.aluminum,'metal',.004)
      seatTrack(b,[s*(w*.5-.018),0,.0345],h-.04,true,.024)
    }
    if(kibo)shelves(b,w)
    else pinboard(b,w,h)
  })
}

function pinboard(b:Build,w:number,h:number){
  b.at([0,0,0],()=>pockets(b,w+.05,h+.05,.035,9,undefined,3,6))
  // A crate of seed trays rides on the front under one elastic cord.
  foamBlock(b,[.1,.09,.05],.47,.38,.2,0xe6e2d4,['Veggie','this side out'],.0)
  stowageCard(b,[.255,-.03,.2505],33,.03,.09)
  for(const s of pair)b.rod([.1+s*.05,.281,.12],[.1+s*.05,.281,.18],.018,0x4a4f52,'rubber',16)
  foamBlock(b,[-.225,.02,.05],.17,.2,.13,0xdedbd0,['Spares'],-.03)
  line(b,[[-w*.5+.02,.07,.045],[-.325,.05,.17],[-.306,.048,.1865],[-.225,.05,.1865],[-.15,.055,.189],[-.139,.06,.225],[-.128,.063,.257],[-.05,.07,.257],[.1,.085,.2565],[.32,.11,.257],[.342,.113,.245],[.358,.12,.17],[w*.5-.02,.13,.045]],.0044,
    {jacket:'braid',color:0x2c2f33,ties:[.06,.94]})
  for(const s of pair)b.box([s*(w*.5-.02),s<0?.07:.13,.042],[.03,.02,.016],m.nickel,'metal',.004)
  page(b,[-.21,.5,.082],'activation',{w:.2,angle:.04,hold:'tape',curl:.03,spare:2})
  page(b,[.24,-.4,.084],'notes',{w:.18,angle:-.05,hold:'tape',curl:.034})
  b.box([.02,.52,.079],[.1,.2,.005],0xc9c4b2,'soft')
  pen(b,[-.004,.53,.0875],0x1b1d20,1.55,true)
  pen(b,[.024,.525,.0875],0xa62a20,1.6)
  scissors(b,[.054,.52,.086],.05)
  b.box([-.27,-.22,.092],[.24,.125,.05],0xf0efe9,'soft',.012)
  b.box([-.27,-.22,.118],[.13,.028,.003],0x6f7d86,'rubber',.001)
  b.loft([[-.042,.0],[-.036,.018],[-.012,.03],[.014,.027],[.04,.012]].map(([x,q]):XYZ[]=>
    [[-.27+x,-.226-q*.2,.117+q],[-.27+x,-.214+q*.3,.117+q],[-.27+x,-.213+q*.3,.118+q],[-.27+x,-.227-q*.2,.118+q]]),0xf7f7f3,'soft')
  legend(b,[-.27,-.262,.1175],.115,.016,'DRY WIPES','blue')
}

function shelves(b:Build,w:number){
  const W=w-.07,rows:[number,number,number,number][]=[[.565,.4,.235,0],[.12,.42,.25,1],[-.3,.36,.225,2],[-.68,.3,.2,3]]
  for(const y of [.785,.35,-.105,-.495,-.838]){
    cover(b,[0,y,.05],W,.022,.075,m.aluminum,'metal',.004)
    b.detail(()=>{for(let i=-5;i<=5;i++)screw(b,i*W*.093,y,.05,.004)})
  }
  for(const [y,rh,d,k] of rows){
    const split=[[1],[.56,.44],[.4,.6],[.34,.33,.33]][k],tint=[undefined,0xe4e1d5,undefined,0x5f7f9b][k]
    let x=-W*.5
    for(const [i,share] of split.entries()){
      const bw=W*share-.012,cx=x+W*share*.5;x+=W*share
      cargoBag(b,[cx,y,-.012],bw,rh*.97,d-.012*i,{seed:k*7+i+40,tint:k===3&&i===1?0xdedacd:tint,quilt:.085,angle:(i-.5)*.012,
        marks:[[['Crew clothing','J0412']],[['Return','0977'],['Filters']],[['Camera'],['Lamps','0650']],[['1201'],['Socks'],['1187']]][k][i],
        bands:(share>.5?[-.28,.27]:[i%2?.3:-.3]).map(f=>({x:f*bw,tint:(k+i)%2?0x2b5488:0xcbb27c,reach:rh*.515,foot:.056}))})
    }
    stowageCard(b,[-W*.5+.075,y-rh*.53,.0505],k*13+5,0,.05)
  }
}
