import {architecture} from './architecture.js';
// Purchased work has a literal physical counterpart, separate from base architectural tiers.
export function addDevelopmentGeometry(b,type,level,modules,a,C){
  if(!modules.length)return;
  const room=architecture(type,level);if(!room)return;
  if(modules.includes('extraHeater')){
    const data={tent:[-1.05,-.65,1.72,1.6],barrel:[-.5,-1.25,2.45,1.25],container:[1.8,-.6,2.83,1.17],cabin:[1.15,-1.4,2.9,1.4],floating:[1.2,-1.6,3.1,1.0],panorama:[-2.2,-1.4,3.15,.9],arena:[0,-2.1,4.8,1.4]};
    const [x,z,y,h]=data[type];
    b.box(.4,.18,.4,C.stoneDark,{x,y:y-.1,z});
    b.cyl(.115,.115,h,6,C.metal,{x,y,z});
    b.cyl(.21,.21,.12,6,C.metal,{x,y:y+h,z});
    a.extraChimney=[x,y+h+.16,z];
  }
  if(modules.includes('ritualStation')){
    const x=room.cx-room.w/2+.36,z=room.doorZ+.17,y=room.floor;
    b.box(.58,1.15,.34,C.woodDark,{x,y,z});
    for(const yy of [.36,.76,1.12])b.box(.63,.055,.41,C.wood,{x,y:y+yy,z:z+.03});
    for(let i=0;i<5;i++)b.box(.075,.22,.075,i%2?C.teal:C.terracotta,{x:x-.2+i*.1,y:y+.81,z:z+.2});
    b.box(.72,.1,.52,C.char,{x,y:y+1.5,z});
    for(const xx of [x-.31,x+.31])b.box(.055,1.45,.055,C.wood,{x:xx,y,z:z+.17});
    b.box(.4,.18,.025,C.brass,{x,y:y+1.23,z:z+.3});
  }
}
