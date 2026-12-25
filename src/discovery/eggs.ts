import type {RoomId,XYZ} from '../station/layout'
import type {Exhibit} from './catalog'

export interface Berth {
  /** Undefined for something drifting outside. */
  room?:RoomId
  at:XYZ
  /** Euler angles in the same frame as the position. */
  turn:XYZ
  /** Parts that would push through the surroundings here. */
  hide?:string[]
}
export interface Egg extends Pick<Exhibit,'id'|'name'|'text'|'source'> {
  /** Where to start looking, without giving it away. */
  hint:string
  /** What F or a click does to it. */
  action:string
  model:string
  spots:Berth[]
  /** Only on board around the turn of the year. */
  seasonal?:boolean
}

// Every one of these is based on something that happened in orbit. The
// hiding places are ours.
export const eggs:Egg[]=[
  {id:'gorilla',name:'Gorilla suit',model:'gorilla',action:'Boo',
    hint:'Something in the cargo hold is watching you.',
    spots:[
      {room:'leonardo',at:[.02,.12,2.47],turn:[0,Math.PI,0],hide:['wave','lean','legs']},
      {room:'harmony',at:[1.34,.38,-2.1],turn:[0,-Math.PI/2,0]},
      {room:'zarya',at:[.55,.1,4.35],turn:[.1,-2.6,.2]},
      {room:'beam',at:[.05,-.1,.62],turn:[-.12,Math.PI,.2]},
    ],
    text:'In 2016, Scott Kelly put on a gorilla suit and filmed a chase with fellow astronaut Tim Peake, who was in on the joke. His twin brother Mark had sent it. It was the second try: the first suit was lost when a cargo rocket broke apart in 2015. Kelly also hid in the sleeping quarters to surprise people. This one moves too, so keep looking.',
    source:['IFLScience','https://www.iflscience.com/this-is-the-actual-truth-behind-the-gorilla-in-space-prank-62300']},
  {id:'guitar',name:'Space guitar',model:'guitar',action:'Strum',
    hint:'Somebody left their music in a bedroom.',
    spots:[{room:'harmony',at:[.05,-1.6,-2.1],turn:[-1.42,.05,-1.27]}],
    text:'A small Larrivée guitar has been on the station since 2001. NASA’s psychological support team picked it to lift the crew’s spirits. Chris Hadfield played it in his 2013 version of “Space Oddity”, the first music video filmed in space.',
    source:['Smithsonian','https://www.smithsonianmag.com/smithsonian-institution/sixty-years-ago-when-instruments-were-played-in-space-for-the-first-time-it-was-jingle-bells-all-the-way-180987851/']},
  {id:'bell',name:'Ship’s bell',model:'bell',action:'Ring bell',
    hint:'Listen for a naval tradition near the crossroads.',
    spots:[{room:'unity',at:[.83,.93,2.11],turn:[0,-2.4,0]}],
    text:'Bill Shepherd, the first station commander, was a Navy captain and started the tradition of the ship’s bell. Crews ring it when visitors arrive or leave and when a new commander takes over, as sailors do on ships. It hung here in Unity in December 2000, when the first shuttle crew to meet residents came aboard.',
    source:['NASA','https://www.nasa.gov/history/space-station-20th-sts-97-brings-power-to-the-international-space-station/']},
  {id:'tomatoes',name:'Lost tomatoes',model:'tomatoes',action:'Squeeze',
    hint:'Check the floor of Harmony for some missing produce.',
    spots:[{room:'harmony',at:[.93,-.99,1.9],turn:[-1.1,.5,.4]}],
    text:'Frank Rubio harvested two small tomatoes in 2022, bagged them and lost them. He spent hours searching while crewmates joked that he had eaten the evidence. The bag turned up in Harmony about a year later, after Rubio had gone home. The tomatoes were dried out and squashed. He was finally in the clear.',
    source:['NASA','https://www.nasa.gov/missions/station/iss-research/nasa-lets-ketchup-on-international-space-station-tomato-research/']},
  {id:'int-ball',name:'Int-Ball',model:'int-ball',action:'Say hello',
    hint:'A round robot in the Japanese lab is keeping an eye on you.',
    spots:[{room:'kibo',at:[.52,.66,2.72],turn:[0,Math.PI,0]}],
    text:'Meet Kibo’s flying camera. Int-Ball is a 20 cm robot that moves with small fans and is steered by controllers in Japan. It takes photos and video so that the crew does not have to. The two ring-shaped lights beside its camera give it a face.',
    source:['JAXA','https://humans-in-space.jaxa.jp/en/biz-lab/news/detail/004595.html']},
  {id:'brick-station',name:'Brick station',model:'bricks',action:'Spin',
    hint:'Look for a station inside the station, up in Kibo’s attic.',
    spots:[{room:'logistics',at:[-.18,.42,.72],turn:[2.45,.35,.25]}],
    text:'Satoshi Furukawa built a LEGO model of the station while living on it in 2011. Loose bricks could get into equipment, so he worked in a sealed glovebox. The plastic was also a fire risk, and the finished model could only stay out in the open cabin for two hours.',
    source:['collectSPACE','http://www.collectspace.com/news/news-022412a.html']},
  {id:'chess',name:'Velcro chess',model:'chess',action:'Next move',
    hint:'A very long game is still in progress in Columbus.',
    spots:[{room:'columbus',at:[-.2,1.08,.45],turn:[Math.PI,0,0]}],
    text:'In 2008, Greg Chamitoff played White against the people of Earth. A school chess club in Washington state picked the candidate moves and the public voted. He used a Velcro board so that the pieces stayed put. The game outlasted his mission and Earth won. This board replays the first five moves.',
    source:['Washington Chess','https://www.wachess.com/blog/earth-vs-space-chess-match']},
  {id:'little-earth',name:'Little Earth',model:'plush',action:'Hug',
    hint:'A small blue passenger is waiting by the front door.',
    spots:[{room:'harmony',at:[-.55,.5,2.42],turn:[0,2.7,.2]}],
    text:'Crews hang a toy in the cockpit at launch. When it starts to float, they have reached space. This plush Earth rode on the first Crew Dragon in March 2019 with a test dummy as its only companion. The capsule went home without it. Anne McClain and then Christina Koch looked after it on the station.',
    source:['Space.com','https://www.space.com/spacex-crew-dragon-left-celestial-buddy-earth-behind.html']},
  {id:'water-ball',name:'Water ball',model:'water',action:'Poke',
    hint:'Somebody spilled a drink in Unity.',
    spots:[{room:'unity',at:[.56,.52,-1.05],turn:[0,0,0]}],
    text:'Spill a drink in orbit and it does not splash. Surface tension pulls it into a wobbling ball that floats until it touches something. Then it clings and spreads. Astronauts play with them, and once even dropped a fizzy tablet inside one. They also mop up quickly, because water and electronics do not mix.',
    source:['NASA','https://science.nasa.gov/eclips/videos/surface-tension-on-board-the-international-space-station/']},
  {id:'spatula',name:'Lost spatula',model:'spatula',action:'Nudge',
    hint:'A kitchen tool is caught on the hull near Quest.',
    spots:[{at:[-3.494,-5.475,5.952],turn:[1.705,.11,-2.458]}],
    text:'In July 2006, Piers Sellers was testing heat shield repairs on a spacewalk when a 36 cm spatula floated away. “That was my favorite spatch,” he reportedly said. “Don’t tell the other spatulas.” People tracking space junk named it Spatsat. It burned up a few months later.',
    source:['NBC News','https://www.nbcnews.com/id/wbna14839475']},
  {id:'tool-bag',name:'Tool bag',model:'toolbag',action:'Wave',
    hint:'Search the sky just ahead of the station.',
    spots:[{at:[31,-7,7],turn:[0,0,0]}],
    text:'Jasmin Moghbeli and Loral O’Hara were finishing a spacewalk in November 2023 when a white tool bag got loose. It orbited just ahead of the station, bright enough to spot from the ground with binoculars. The bag burned up in the atmosphere the following summer. The tools were not needed for the job.',
    source:['EarthSky','https://earthsky.org/human-world/orbital-oopsy-a-tool-bag-is-now-orbiting-earth/']},
  {id:'suitsat',name:'SuitSat',model:'suitsat',action:'Wave',
    hint:'Look far behind the station. Is that person all right?',
    spots:[{at:[-61,5,-13],turn:[0,0,0]}],
    text:'Nobody is inside. In February 2006, Valery Tokarev and Bill McArthur stuffed a worn-out Russian spacesuit with old clothes and a radio, then pushed it off into space. SuitSat broadcast greetings in several languages to radio amateurs and schools. Its batteries lasted two weeks, and the suit burned up that September.',
    source:['collectSPACE','https://www.collectspace.com/news/news-020306a.html']},
  {id:'stockings',name:'Station stockings',model:'stockings',action:'Peek',seasonal:true,
    hint:'It is that time of year again in Unity.',
    spots:[{room:'unity',at:[0,.79,2.16],turn:[0,Math.PI,0]}],
    text:'Every December the crew hangs up stockings, even though there is no chimney and the front door opens onto a vacuum. In 2012, each member of Expedition 34 had one here at Unity’s hatch. Presents arrive early by cargo ship. These appear only in the last days of the year.',
    source:['Space.com','https://www.space.com/19104-space-station-expedition-34-mission-photos/2.html']},
]
export const festive=(when:number)=>{
  const date=new Date(when),month=date.getUTCMonth(),day=date.getUTCDate()
  return month===11&&day>=15||month===0&&day<=6
}
