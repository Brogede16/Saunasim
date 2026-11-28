// Optional development branches beyond the three architectural levels.
export const BUILDING_MODULES={
  extraHeater:{id:'extraHeater',name:'Extra wood stove',minLevel:2,cost:9000,build:35,upkeep:90,
    types:['tent','barrel','container','cabin','floating','panorama','arena'],
    visual:'Another stove inside and another working chimney outside.',
    effect:'Progressive rounds, rhythmic pulses and hot finales gain up to 10 venue-fit points. Your master still needs the skill to deliver them.'},
  ritualStation:{id:'ritualStation',name:'Ritual station',minLevel:2,cost:6500,build:25,upkeep:20,
    types:['tent','barrel','pod','container','cabin','floating','smoke','panorama','arena'],
    visual:'A sheltered preparation cabinet, aroma shelves and a proper water station.',
    effect:'Gus material costs fall by 20%. Classic rituals and show journeys gain up to 5 venue-fit points.'},
  saunaAnnex:{id:'saunaAnnex',name:'Second sauna & covered link',minLevel:3,cost:0,build:70,upkeep:0,
    types:['tent','pod','cabin','container'],
    visual:'A complete matching sauna beside this one, joined by a covered timber walkway.',
    effect:'A real second room with its own seats and gus schedule. Hire another master to run sessions in parallel. Needs clear land beside this sauna.'},
};
export function moduleOptions(type){return Object.values(BUILDING_MODULES).filter(m=>m.types.includes(type));}
export function moduleInfo(id,def){const m=Object.prototype.hasOwnProperty.call(BUILDING_MODULES,id)?BUILDING_MODULES[id]:null;return m?{...m,cost:id==='saunaAnnex'?Math.round(def.cost*1.25):m.cost}:null;}
export function moduleUpkeep(b){return (b.modules||[]).reduce((n,id)=>n+(BUILDING_MODULES[id]?.upkeep||0),0);}
export function investedIn(def,b){
  let total=b.costBasis??def.cost;
  for(let i=1;i<b.level;i++)total+=def.levels[i].cost||0;
  for(const id of [...(b.modules||[]),...(b.upgradeModule?[b.upgradeModule]:[])])if(id!=='saunaAnnex')total+=moduleInfo(id,def)?.cost||0;
  return total;
}
export function materialCost(base,building){return Math.max(0,Math.round(base*((building.modules||[]).includes('ritualStation') ? 0.8 : 1)));}
