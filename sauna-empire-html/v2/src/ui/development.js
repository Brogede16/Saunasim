import {h,icon} from './dom.js';
import {modal,closeModal} from './modals.js';
import {buildingThumb} from './thumbs.js';
import {BUILDINGS,levelInfo,buildingName} from '../data/buildings.js';
import {moduleOptions,moduleInfo,moduleUpkeep} from '../data/building-modules.js';
import {fmtMoney} from '../core/util.js';
import {fmtWait} from '../core/clock.js';
import {Sound} from '../core/audio.js';

export function showDevelopment(app,id){
  const game=app.game,b=game.venue.buildings.find(q=>q.id===id);if(!b)return;
  const def=BUILDINGS[b.type],installed=b.modules||[],options=moduleOptions(b.type).filter(m=>!b.parentId||m.id!=='saunaAnnex');
  const all=options.map(m=>m.id),info=levelInfo(def,b.level),annex=game.venue.buildings.find(q=>q.parentId===b.id);
  const next=def.levels[b.level];
  const futureSeats=levelInfo(def,3).seats+(all.includes('saunaAnnex')?def.seats:0);
  const cards=h('div',{class:'development-cards'});
  for(const option of options){
    const m=moduleInfo(option.id,def),status=game.moduleStatus(id,m.id),working=b.upgradeModule===m.id;
    const state=status.installed?(m.id==='saunaAnnex'&&!annex?.built?'Second sauna under construction':'Installed'):working?'Under construction':status.ok?'Ready to build':status.reason;
    const preview=[...new Set([...installed,m.id])];
    cards.appendChild(h('article',{class:'development-card'+(status.installed?' installed':'')},
      h('img',{src:buildingThumb(b.type,Math.max(b.level,m.minLevel),preview),alt:m.visual}),
      h('h3',{},m.name),h('p',{class:'development-visual'},m.visual),h('p',{},m.effect),
      h('div',{class:'development-cost'},fmtMoney(m.cost),h('small',{},m.upkeep?'+'+fmtMoney(m.upkeep)+' upkeep per day':`Second room: ${def.seats} seats and its own running costs`)),
      h('small',{class:'development-state'},`Level ${m.minLevel} required · `,state),
      h('button',{class:'btn primary',disabled:!status.ok,onclick:()=>{
        const result=game.develop(id,m.id);
        if(!result.ok){app.hud.toast({icon:'info',title:result.reason});return;}
        closeModal();Sound.play('build');app.hud.renderCtx();
        app.hud.toast({icon:'hammer',tone:'green',title:m.name+' is being built',sub:'Ready in '+fmtWait(result.b.progress,app.playSpeed)});
      }},icon('hammer'),status.installed?'Installed':working?'Building…':'Build '+m.name)
    ));
  }
  modal(app,h('div',{},
    h('div',{class:'development-heading'},h('div',{},h('div',{class:'label'},'Make it your own'),h('h2',{},'Develop your '+buildingName(b))),h('button',{class:'iconbtn','aria-label':'Close development',onclick:()=>closeModal()},icon('close'))),
    h('p',{class:'sub'},'Choose what this sauna becomes. These additions stay with the building and work alongside its three architectural levels.'),
    next&&!b.upgrading?h('div',{class:'development-next'},h('div',{},h('b',{},'Next architectural step: '+next.label),h('small',{},next.note||'Develop the building')),h('button',{class:'btn primary',disabled:game.state.cash<next.cost,onclick:()=>{const result=game.upgrade(id);if(result.ok){closeModal();Sound.play('build');app.hud.renderCtx();}else app.hud.toast({icon:'info',title:result.reason});}},icon('up'),'Build '+next.label+' · '+fmtMoney(next.cost))):b.upgrading?h('p',{class:'hint'},'Building work finishes in '+fmtWait(b.progress,app.playSpeed)):null,
    h('div',{class:'development-journey'},
      h('div',{},h('img',{src:buildingThumb(b.type,b.level,installed),alt:'Your current sauna'}),h('b',{},'Your sauna now'),h('small',{},`${info.seats} seats · level ${b.level}`)),
      h('div',{},h('img',{src:buildingThumb(b.type,3,all),alt:'Fully developed sauna with compatible additions'}),h('b',{},'A destination to build towards'),h('small',{},`${futureSeats} seats across ${all.includes('saunaAnnex')?'two rooms':'one room'} · all compatible additions`))
    ),cards,
    h('p',{class:'hint'},'Extra rooms need enough lockers, guests and staff to earn their keep. An extra stove supports heat; it does not replace a skilled master.')
  ),{cls:'development-modal'});
}
