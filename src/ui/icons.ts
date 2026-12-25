import {
  Orbit,Menu,VolumeX,Volume2,Maximize,Minimize,Compass,SlidersHorizontal,Box,
  Clock3,RotateCcw,MapPin,DoorOpen,Map,Keyboard,Info,Moon,Globe2,Pause,Play,Scan,Camera,Eye,
  EyeOff,X,Sunset,Sunrise,Sun,Cloud,ArrowUp,ArrowDown,ChevronDown,ChevronUp,Focus,
  Navigation,Cable,Move3D,CircleDot,Hand,Flashlight,Lightbulb,ArrowUpRight,ArrowDownRight,
  ChevronRight,Wind,Gauge,Joystick,Ellipsis,CircleQuestionMark,Crosshair,MapPinned,
  Satellite,Route,RefreshCw,MousePointer2,Radio,Plus,Minus,SquareDashedMousePointer,
  MoveHorizontal,RotateCw,Timer,Check,Expand,Move,Mouse,MousePointerClick,Search,ChevronLeft,PersonStanding,CloudOff,List,Waypoints,PanelsTopLeft,Headphones,SwitchCamera,ArrowLeft,ArrowRight,Footprints,PanelTop,
  Aperture,Sparkles,BookOpen,CircleCheck,type IconNode,
} from 'lucide'

const Helmet:IconNode=[
  ['path',{d:'M4.1 16.7C.7 9.2 5.5 2 12 2s11.3 7.2 7.9 14.7l.6 2.3-3.7 2.3H7.2L3.5 19z'}],
  ['path',{d:'M7.6 7h8.8c1.4 0 2.1 2.1 2.1 3.5 0 4.1-2.1 6.3-6.5 6.3s-6.5-2.2-6.5-6.3C5.5 9.1 6.2 7 7.6 7Z'}],
  ['path',{d:'M9 10.2h1.8M2 11v3m20-3v3'}],
]
// An attitude indicator with its horizon level.
const Level:IconNode=[
  ['circle',{cx:12,cy:12,r:9.4}],['circle',{cx:12,cy:12,r:1.7}],
  ['path',{d:'M5.6 12h3.6m5.6 0h3.6M12 5.6v1.6'}],
]
const symbols={Sparkles,BookOpen,CircleCheck,Aperture,Level,Orbit,Menu,VolumeX,Volume2,Maximize,Minimize,Compass,SlidersHorizontal,Box,Helmet,
  Clock3,RotateCcw,MapPin,DoorOpen,Map,Keyboard,Info,Moon,Globe2,Pause,Play,Scan,Camera,Eye,
  EyeOff,X,Sunset,Sunrise,Sun,Cloud,ArrowUp,ArrowDown,ChevronDown,ChevronUp,Focus,
  Navigation,Cable,Move3D,CircleDot,Hand,Flashlight,Lightbulb,ArrowUpRight,ArrowDownRight,
  ChevronRight,Wind,Gauge,Joystick,Ellipsis,CircleQuestionMark,Crosshair,MapPinned,
  Satellite,Route,RefreshCw,MousePointer2,Radio,Plus,Minus,SquareDashedMousePointer,
  MoveHorizontal,RotateCw,Timer,Check,Expand,Move,Mouse,MousePointerClick,Search,ChevronLeft,PersonStanding,CloudOff,List,Waypoints,PanelsTopLeft,Headphones,SwitchCamera,ArrowLeft,ArrowRight,Footprints,PanelTop}
export type Glyph=keyof typeof symbols
export function icon(name:Glyph,size=18) {
  const paths=symbols[name].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([key,value])=>key+'="'+value+'"').join(' ')+'/>').join('')
  return '<svg class="glyph" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>'
}
export function tool(action:string,name:Glyph,hint:string,extra='') {
  return '<button type="button" class="tool '+extra+'" data-action="'+action+'" title="'+hint+'" aria-label="'+hint+'">'+icon(name,19)+'</button>'
}
export function keys(keys:string) {
  return keys.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')
}
export const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
