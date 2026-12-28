import {grappleSwaps,registerGrapples} from './grapple-mounts.mjs'
import {components} from '../islands.mjs'
import {compactPrimitive} from '@gltf-transform/functions'

// Connected pieces in the unmodified JSC assembly, before the handholds
// are separated. Keep all the adjacent hardware, including the selectable
// rails. Each replacement in worksites.glb carries the original element ID.
const range=(i,j)=>Array.from({length:j-i+1},(_,k)=>i+k)
// Preserve the extrusions for EVA grabs. Replace the four pairs
// of standoffs and the flat end blocks around them.
const feet=first=>Array.from({length:4},(_,i)=>[0,1,2,3,5,6].map(j=>first+7*i+j)).flat()
const swaps=new Map([
  ...grappleSwaps,
  // Quest's five insulated pressure vessels and two toolbox pairs.
  // The handholds, including the toolbox handles, stay in the rail bank.
  ['1/ELC_Payloads_03',[30,range(0,29)]],
  ['1/Airlock',[12,[8,9]]],
  // CETA decks, cargo restraints, extendible handles and their bearings.
  ['273/Truss',[251,[...feet(23),127,128,...range(139,154),181,182,184,185,
    ...range(190,193),199,200,...range(206,217),...range(220,224),226,...range(230,242)]]],
  ['274/Truss',[46,range(0,45)]],
  ['275/Truss',[253,[39,40,...range(41,56),...range(69,81),...feet(82),
    ...range(206,209),212,213,...range(216,226),...range(229,235),238,...range(249,252)]]],
  ['276/Truss',[74,range(28,73)]],
  // Closed boxes and blank attachment blocks on Kibo's exposed facility.
  ['175/JEM_EF.Payload',[1,[0]]],
  ['175/JEM_EF.Payload02',[1,[0]]],
  ['184/ELC_Base',[13,range(0,4)]],
  ['184/JEM_EF.Payload',[2,[0,1]]],
  ['189/JEM_EF.Payload',[1,[0]]],
  ['189/JEM_EF_GEDI',[22,[0,1,3,6,7,8]]],
  ['191/JEM_EF.Payload',[1,[0]]],
  ['192/JEM_EF.Payload',[2,[0,1]]],
  ['193/JEM_EF.Payload',[4,[1,2,3]]],
  ['194/JEM_EF.Payload',[1,[0]]],
  ['194/JEM_EF_Payload03',[12,[2,3,8,10,11]]],
  // The eight replaceable units, their sockets and lower guides.
  // Preserve the base plates, spare berth and handholds on element 181.
  ['195/ELC_Base',[320,[...range(0,151),...range(168,319)]]],
  ['195/JEM_EF_Diffuse',[232,range(8,231)]],
  ['196/JEM_EF_Diffuse',[17,range(1,8).map(i=>2*i)]],
  ['208/STP-H9',[44,[36,38,39,43]]],
  ['186/ISS_iSEEP2',[9,[0]]],
  ['188/ISS_iSEEP2',[9,[0]]],
  // Kibo's port bulkhead. Keep the pressure shell, berthing mechanism
  // and all of element 215, including the short grips on the airlock.
  ['218/ELC_Base',[1,[0]]],
  ['218/JEM_EF_Diffuse',[1,[0]]],
  ['219/MLI.Generic',[1,[0]]],
  ['220/MLI.Generic',[1,[0]]],
  ['240/MLI.Generic',[31,[12,13]]],
  ['240/JEM_PM',[11,[0,6]]], // Experiment airlock and the faceted forward fairing.
  // The spare radiator: printed edges on a closed box.
  ['115/ELC4_Payloads',[20,[5,6,10,13,14,18]]],
  // Covered equipment beside the spacewalk routes.
  ['281/Truss',[2,[1]]],
  ['281/MLI.Generic',[4,range(0,3)]],
  ['300/MLI.Generic',[4,range(0,3)]],
  // Flat straps and corner strips that belonged to the old bags.
  ['299/MLI.Generic',[78,[70,71,74,75,77]]],
  ['299/ELC_Base',[108,[66,67,...range(88,91)]]],
  ['505/ELC3_Payloads',[16,[3,8,11]]],
  ['520/ELC3_Payloads',[16,[3,8,11]]],
  // Sensors, dipoles, the dish drum and the flat array on Zvezda.
  ['572/Zvezda.SM',[86,[26,27,28]]],
  ['579/Zvezda.SM',[21,[...range(1,8),...range(11,16),18,19,20]]],
  ['581/Zvezda.SM',[475,range(428,449)]],
  // Plates of Nauka's deployed radiator.
  ['251/Node.MLM1',[4,range(0,2)]],
  // Both EVA hatches and the handholds carried by their frames. Keep
  // the pressure shell, with the two openings cut into its insulation.
  ['272/Node.MRM2',[23,range(18,21)]],
  // Keep all 21 straight EVA spans and their order in the rail bank.
  // The hoop rails, four curved legs and their mounts form a separate
  // set of holds, including the arcs around the two pressure doors.
  ['265/Node.MRM2',[133,[29,34,38,39,40,42,...range(44,96),
    98,99,100,...range(102,132)]]],
  // Target plates and masts above the two EVA hatches. The three
  // lower pieces at the service module end belong to another fixture.
  ['264/Node.MRM2',[18,[...range(0,3),...range(7,17)]]],
  ['264/Truss',[2,[0,1]]],
  // Both carriers on the lower rail, hatch paddles, open hoop, four
  // equipment mounts, the upper forward mount, both boom sockets and
  // the adapter above hatch 2. The telescoping crane has its own ID.
  ['266/Node.MRM2',[237,[...range(13,62),...range(69,132),...range(158,236)]]],
  ['269/Node.MRM2',[89,range(0,88)]],
  ['270/Node.MRM2',[15,range(0,14)]],
  // Alignment cards, two antennas and the valve covers on Zarya.
  ['559/MLI.Generic',[15,[1,2]]],
  ['562/MLI.Generic',[9,[0,3,5,7,8]]],
  ['569/Truss',[5,range(0,4)]],
  ['571/Zarya',[109,[13,43]]],
  // Zarya carries the retracted copy of the telescoping Strela.
  ['567/Truss',[114,range(0,113)]],
  // End-ring connector bases, blanking caps and plugs on the three
  // nodes. Remove the flat ID quads floating above the Harmony sockets.
  // Quest's curved exit rail, five standoffs, diagonal strap and two Unity plates.
  ['0/ELC_Base',[1179,[4,6,7,16,276,1087,1172,1173,1174]]],
  ['296/ELC_Base',[144,[28,29,30,...range(63,126),...range(132,138)]]],
  ['307/ELC_Base',[93,[...range(0,86),91,92]]],
  ['310/ELC_Base',[694,[...range(122,129),...range(133,136)]]],
  // The circular covers on Harmony nadir and Tranquility zenith.
  // Keep the original on Unity under the berthed cargo vehicle.
  ['311/Node 2_3',[1,[0]]],
  ['318/Node 2_3',[1,[0]]],
  ['314/ELC_Base',[69,[49,50,51]]],
  ['317/ELC_Base',[1189,[...range(98,119),...range(1047,1052),1096,1098]]],
  ['320/ELC_Base',[23,range(0,15)]],
  // S0 grapple, forward avionics panels, umbilical trays and launch pins.
  ['512/Truss',[549,[0,1,2,19,...range(22,32),45,...range(48,52),...range(138,177),...range(330,339),354,376,377,...range(540,547)]]],
  ['513/Truss',[1043,[
    ...range(891,894),...range(896,899),...range(901,903),...range(905,908),
    1035,...range(1038,1040),
  ]]],
  ['514/Truss',[1995,[
    ...range(10,31),...range(33,46),...range(108,111),278,
    464,466,470,...range(473,480),484,
    ...range(694,697),...range(932,934),...range(1217,1225),...range(1230,1234),
    895,1642,1649,...range(1657,1664),1695,1697,...range(1751,1753),1755,...range(1776,1788),...range(1793,1814),...range(1824,1833),
  ]]],
  ['514/ELC_Base',[21,[19,20]]],
  // The first piece is the heat pipe radiator on the aft face of S0.
  ['515/Truss',[460,[0,66,120,237,240,242,243,244,246,247,248,...range(358,363),...range(373,378)]]],
  // The two connector banks on the lab. Several cylinders run
  // through to the centre of the module and share vertices down there.
  ['538/ELC_Base',[80,[
    ...range(2,10),...range(16,20),...range(22,30),34,35,36,41,...range(44,58),60,61,...range(64,79),
  ]]],
  ['541/ELC_Base',[237,range(194,197)]],
  // PDGF rigid umbilical, including the four stowage connectors.
  ['544/ELC_Base',[246,range(0,245)]],
  ['544/MLI.Generic',[4,range(0,3)]],
  ['545/MLI.Generic',[13,[12]]],
  // The US Lab window has a separate optical port and hinged shield.
  ['548/ELC_Base',[1,[0]]],
  ['548/MLI.Generic',[1,[0]]],
  ['549/ELC_Base',[2,[0,1]]],
  ['553/ELC_Base',[509,[36,37,...range(260,302),330,334,...range(355,384),400,...range(405,407),...range(409,412)]]],
  // The channels, bores, clevises and claw on top of Z1, its forward
  // berthing ring and bracket, the visual targets and both Ku-band boxes.
  ['555/MLI.Generic',[2,[0]]],
  ['555/ELC_Base',[78,[76,77]]],
  ['555/Truss',[12,range(0,10)]],
  // Reflectors, feeds, tripods and hubs of the three Ku-band dishes.
  ['173/ELC_Base',[18,[8,...range(12,17)]]],
  ['558/ELC_Base',[220,[...range(0,10),12,14,17,19,20,23,24,26,...range(28,38),40,41,42,43,...range(45,49),52,...range(55,58),62,63,64,...range(122,130),174,175]]],
  ['558/Truss',[98,[...range(2,18),22,23,29,32,33,39,43,44,50,52,53,67,70,73,75,76,83,87,89,90,92]]],
  ['558/MLI.Generic',[36,[3]]],
  ['557/ELC_Base',[22,range(5,20)]],
])

export function removeRebuiltParts(prim,nodeId){
  const key=nodeId+'/'+prim.getMaterial()?.getName()
  const replacement=swaps.get(key)
  if(!replacement)return false
  const [expected,removed]=replacement,omit=new Set(removed)
  const keep=[]
  let count=0
  const pieces=[...components(prim)]
  for(const {vertices} of pieces){
    if(!omit.delete(count))for(const i of vertices)keep.push(i)
    count++
  }
  if(count!==expected||omit.size)throw Error('Unexpected worksite assembly '+key)
  registerGrapples(nodeId,prim,pieces)
  if(!keep.length)return true
  prim.setIndices(prim.getIndices().clone().setArray(new Uint32Array(keep)))
  compactPrimitive(prim)
  return false
}
