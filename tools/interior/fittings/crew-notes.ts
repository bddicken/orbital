import {CircleGeometry,Matrix4} from 'three'
import {Build,type XYZ} from '../mesh'
import {patch,tile} from '../atlas'
import {sheet} from './flexible'
import {metal as m} from './mechanical'

// A round patch has its own bound edge, even when the wall behind it is
// a different colour. Only the embroidered design uses the print sheet.
export function crewPatch(b:Build,at:XYZ,r:number,index:number){
  b.at(at,()=>{
    const shape=new CircleGeometry(r*.966,32)
    b.disc([0,0,.002],r,.006,0x242c39,'soft',32)
    const [x,y,w,h]=patch(index)
    b.piece(shape,new Matrix4().makeTranslation(0,0,.0058),0xffffff,'print',
      [x+.041*w,y+.041*h,.918*w,.918*h])
    b.hoop([0,0,.0048],r*.969,.0026,0x363744,'soft',32)
    shape.dispose()
  })
}

// Illustrative personal timetable and inventory. The clip, sheet edges
// and curling lower corners cast shadows separately from the printing.
function notes(inventory:boolean){
  return tile('N2 CQ '+(inventory?'stowage':'plan'),288,392,g=>{
    g.fillStyle='#eeeee7'
    g.fillRect(0,0,288,392)
    g.fillStyle=inventory?'#47645b':'#27445a'
    g.fillRect(14,21,260,39)
    g.fillStyle='#f9f8ee'
    g.font='bold 17px Helvetica'
    g.fillText(inventory?'CQ    STOWAGE':'CREW    /    DAILY PLAN',25,47)
    g.font='bold 12px Helvetica'
    g.fillStyle='#283140'
    g.fillText(inventory?'NODE 2    •    CREW QUARTERS':'GMT         ACTIVITY',22,81)
    const rows=inventory?[
      ['01','Sleep restraint'],['02','Headset'],['03','Personal computer'],['04','Power cord'],
      ['05','Camera'],['06','Spare batteries'],['07','Clothing'],['08','Crew care kit'],['09','Log book'],
    ]:[
      ['06 00','Wake'],['07 30','Planning conference'],['09 15','Lab work'],['11 10','Exercise'],
      ['12 30','Midday meal'],['14 00','Photography'],['15 30','Maintenance'],['18 30','Evening conference'],['21 30','Sleep'],
    ]
    for(const [i,[key,item]] of rows.entries()){
      const y=105+28*i
      g.fillStyle=i===3?'#eee3af':i%2?'#e5e6e1':'#f7f6ee'
      g.fillRect(15,y-15,258,27)
      g.fillStyle='#444847'
      g.font='bold 14px Helvetica'
      g.fillText(key,23,y+3)
      g.font='14px Helvetica'
      g.fillText(item,84,y+3)
      g.fillRect(15,y-16,258,1)
      if(inventory){
        g.strokeStyle='#323638';g.strokeRect(247,y-8,11,11)
      }
    }
    g.fillRect(14,341,260,1.7)
    g.font='bold 12px Helvetica'
    g.fillText('ISS    /    NODE 2',21,368)
    g.fillText('1   /   1',233,368)
  })
}

export function clippedNotes(b:Build,p:XYZ,w:number,h:number,inventory=false){
  b.at(p,()=>{
    b.box([0,0,.001],[w+.004,h+.005,.004],0xe5e1d9,'paint')
    const curl=(u:number,v:number):XYZ=>[w*(u-.5),h*(v-.5),
      .0039+.0015*u*(1-v)+.012*(1-v)**3*(.27+.73*u**3)]
    sheet(b,7,8,curl,0xffffff,'print',notes(inventory))
    const y=h*.5
    b.box([0,y,.002],[w*.35,.025,.009],m.iron,'metal')
    b.rod([-w*.166,y+.006,.008],[w*.166,y+.006,.008],.0058,m.aluminum,'metal',9)
    b.at([0,y,.011],()=>{
      b.box([0,0,0],[w*.279,.034,.004],inventory?0x768985:0xcaa45c,'metal')
      b.box([0,-.016,-.001],[w*.278,.004,.006],m.seal,'rubber')
      for(const s of [-1,1])b.rod([s*w*.104,.006,.002],[s*w*.104,.026,.006],.00134,m.nickel,'metal',6)
      b.rod([-w*.104,.026,.006],[w*.104,.026,.006],.00134,m.nickel,'metal',6)
    },[.19,0,0])
  },[0,0,inventory?-.021:.066])
}
