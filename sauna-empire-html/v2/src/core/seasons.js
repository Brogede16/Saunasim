// A game year takes four game weeks. Shared game day, never the visitor's device date.
export const SEASONS=[
  {id:'spring',name:'Spring',sunrise:6.5,sunset:19.5},
  {id:'summer',name:'Summer',sunrise:5,sunset:21.5},
  {id:'autumn',name:'Autumn',sunrise:7,sunset:18},
  {id:'winter',name:'Winter',sunrise:8.5,sunset:16},
];
export function seasonAt(day){return SEASONS[Math.floor((Math.max(1,day)-1)%28/7)];}
export function solarHour(hour,season){
  if(!season)return hour;
  const h=((hour%24)+24)%24,{sunrise,sunset}=season;
  if(h>=sunrise&&h<=sunset)return 5.2+(h-sunrise)/(sunset-sunrise)*16;
  const elapsed=(h-sunset+24)%24;
  return (21.2+elapsed/(24-sunset+sunrise)*8)%24;
}
