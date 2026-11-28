// Standalone review: shared camera, aligned tiers and no access to player saves.
import { build } from 'esbuild';
import { writeFileSync, mkdirSync } from 'node:fs';
const result=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as THREE from 'three';
import {buildModel} from './src/render/models.js';
import {MAT} from './src/render/builder.js';
import {collectLights,LocalLighting} from './src/render/illumination.js';
import {BUILDINGS} from './src/data/buildings.js';
import {moduleOptions} from './src/data/building-modules.js';
import {buildSaunaInterior} from './src/render/interior.js';
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const main=document.querySelector('main');main.appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#d4dfc8');
const camera=new THREE.PerspectiveCamera(35,1,.1,180);
scene.add(new THREE.HemisphereLight(0xfff5df,0x47563e,2));
const sun=new THREE.DirectionalLight(0xffe8be,3);sun.position.set(-6,12,8);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12});sun.shadow.mapSize.set(2048,2048);scene.add(sun);
const ground=new THREE.Mesh(new THREE.BoxGeometry(40,.25,40),new THREE.MeshStandardMaterial({color:'#9baa83',roughness:1}));ground.position.y=-.15;ground.receiveShadow=true;scene.add(ground);
const localLights=new LocalLighting(scene);
const query=new URLSearchParams(location.search);
let evening=query.get('light')==='evening';const lightToggle=document.querySelector('#light');
let dirty=true,lastAngle=null,lastW=0,lastH=0;
let models=[],inside=query.get('inside')==='1',compare=query.get('compare')==='1',angle=.65,radius=12,height=1.5;
const select=document.querySelector('select'),toggle=document.querySelector('#inside'),comparison=document.querySelector('#compare'),captions=document.querySelector('#captions'),development=document.querySelector('#development');
let developmentMode=query.get('development')||'tiers';
for(const [type,def] of Object.entries(BUILDINGS))for(let level=1;level<=def.levels.length;level++){
 const option=document.createElement('option');option.value=type+':'+level;option.textContent=def.name+' · level '+level;select.appendChild(option);
}
function dispose(group){group.traverse(m=>{if(m.geometry&&!m.userData.shared)m.geometry.dispose();if(m.material?.map){m.material.map.dispose();m.material.dispose();}});scene.remove(group);}
function choose(){
 dirty=true;captions.style.color=evening?'#f1e9d9':'#253c2f';lightToggle.textContent=evening?'Daylight':'Evening light';
 for(const model of models)dispose(model.group);models=[];captions.replaceChildren();
 const [type,tier]=select.value.split(':'),def=BUILDINGS[type];
 toggle.disabled=def.kind!=='sauna';if(toggle.disabled)inside=false;
 comparison.disabled=def.levels.length===1;if(comparison.disabled)compare=false;
 toggle.textContent=inside?'View exterior':'Look inside';comparison.textContent=compare?'Single model':'Compare upgrades';comparison.setAttribute('aria-pressed',String(compare));
 const options=moduleOptions(type);development.replaceChildren();
 for(const [value,label] of [['tiers','Architectural levels'],['full','Full development'],...options.map(m=>[m.id,m.name])]){
   if(value!=='tiers'&&!options.length)continue;
   const o=document.createElement('option');o.value=value;o.textContent=label;development.appendChild(o);
 }
 if(![...development.options].some(o=>o.value===developmentMode))developmentMode='tiers';development.value=developmentMode;development.disabled=!options.length;
 const selectedModules=developmentMode==='full'?options.map(m=>m.id):developmentMode==='tiers'?[]:[developmentMode];
 const plans=compare&&selectedModules.length?[{level:1,modules:[]},{level:3,modules:[]},{level:3,modules:selectedModules}]:
   (compare?def.levels.map((_,i)=>i+1):[+tier]).map(level=>({level,modules:selectedModules}));
 let span=0;const common=new THREE.Box3();
 for(const {level,modules} of plans){
  const exterior=buildModel(type,level,modules,{annexPreview:true});
  const room=inside?buildSaunaInterior(def,type,level,exterior.anchors):null;
  const group=room?room.group:exterior.group;if(room)dispose(exterior.group);
  if(room&&modules.includes('saunaAnnex')){const second=buildSaunaInterior(def,type,1);second.group.position.x=-(def.fp[0]+1.2);group.add(second.group);room.walls.push(...second.walls);}
  // Readable threshold marker belongs to the review room itself, matching its actual exterior door.
  const bounds=new THREE.Box3().setFromObject(group),center=bounds.getCenter(new THREE.Vector3());group.position.x-=center.x;group.position.z-=center.z;
  scene.add(group);
  const sources=collectLights(group);if(exterior.anchors.fire&&!inside)sources.push({position:new THREE.Vector3(...exterior.anchors.fire).add(group.position),color:'#ffb16b',fire:true,scale:exterior.anchors.fireScale});
  models.push({group,room,sources});common.union(new THREE.Box3().setFromObject(group));
  const caption=document.createElement('section');const title=document.createElement('strong'),desc=document.createElement('span');
  title.textContent=modules.length?'Level '+level+' + '+(developmentMode==='full'?'full development':options.find(m=>m.id===developmentMode)?.name):'Level '+level+' · '+def.levels[level-1].label;desc.textContent=modules.includes('saunaAnnex')?'Two real rooms · independent gus schedules':modules.includes('extraHeater')?'Another working stove and chimney':modules.length?'Less material waste · a prepared ritual station':level===1?'Starting building':def.levels[level-1].note||'Developed building';caption.append(title,desc);captions.append(caption);
 }
 const size=common.getSize(new THREE.Vector3());span=Math.max(size.x,size.z,size.y);radius=span*2.4;height=common.min.y+size.y*.44;
 document.querySelector('p').textContent=def.desc;
 const params=new URLSearchParams({model:select.value});if(compare)params.set('compare','1');if(inside)params.set('inside','1');if(developmentMode!=='tiers')params.set('development',developmentMode);if(evening)params.set('light','evening');history.replaceState(null,'','?'+params);
}
select.value=[...select.options].some(o=>o.value===query.get('model'))?query.get('model'):'pod:1';
lightToggle.onclick=()=>{evening=!evening;dirty=true;lightToggle.textContent=evening?'Daylight':'Evening light';choose()};
development.onchange=()=>{developmentMode=development.value;choose()};select.onchange=choose;toggle.onclick=()=>{inside=!inside;choose()};comparison.onclick=()=>{compare=!compare;choose()};choose();
let drag=false,last=0;renderer.domElement.onpointerdown=e=>{drag=true;last=e.clientX;renderer.domElement.setPointerCapture(e.pointerId)};
renderer.domElement.onpointermove=e=>{if(drag){angle-=(e.clientX-last)*.01;last=e.clientX}};renderer.domElement.onpointerup=()=>drag=false;
function frame(){
 requestAnimationFrame(frame);const w=main.clientWidth,h=main.clientHeight,count=models.length,columns=w>=850?count:1,rows=columns===1?count:1;
 if(document.hidden||(!dirty&&angle===lastAngle&&w===lastW&&h===lastH))return;dirty=false;lastAngle=angle;lastW=w;lastH=h;
 renderer.setSize(w,h,false);renderer.setScissorTest(true);captions.style.gridTemplateColumns='repeat('+columns+',1fr)';captions.style.gridTemplateRows='repeat('+rows+',1fr)';
 for(let i=0;i<count;i++){
  const cw=w/columns,ch=h/rows,x=(i%columns)*cw,y=h-(Math.floor(i/columns)+1)*ch;
  renderer.setViewport(x,y,cw,ch);renderer.setScissor(x,y,cw,ch);
  camera.aspect=cw/ch;camera.updateProjectionMatrix();const r=radius*Math.max(1,.65/camera.aspect);
  camera.position.set(Math.sin(angle)*r,r*.65,Math.cos(angle)*r);camera.lookAt(0,height,0);
  for(let j=0;j<count;j++)models[j].group.visible=j===i;
  const room=models[i].room;if(room)for(const wall of room.walls)wall.visible=({back:Math.cos(angle)>=0,front:Math.cos(angle)<0,left:Math.sin(angle)>=0,right:Math.sin(angle)<0})[wall.userData.wallSide];
  scene.background.set(evening?'#273c4c':'#d4dfc8');sun.intensity=evening?.4:3;scene.children.find(q=>q.isHemisphereLight).intensity=evening?.65:2;MAT.glow.emissiveIntensity=evening?2.45:.05;localLights.update(models[i].sources,evening?1:0,new THREE.Vector3(),0);renderer.render(scene,camera);
 }
 renderer.setScissorTest(false);
}
window.render_game_to_text=()=>JSON.stringify({review:true,model:select.value,inside,compare,evening,lamps:models.map(m=>m.sources.length),tiers:models.length,entrances:models.map(m=>m.room?.entry||null)});
window.advanceTime=()=>{};frame();
`},bundle:true,format:'iife',minify:true,write:false});
mkdirSync('dist',{recursive:true});
writeFileSync('dist/voxel-gallery.html',`<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sauna Empire model review</title><style>*{box-sizing:border-box}body{margin:0;font:14px system-ui;background:#d4dfc8;color:#253c2f;height:100vh;display:flex;flex-direction:column}header{padding:12px 20px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}select,button{font:inherit;padding:10px;border-radius:8px;max-width:85vw;border:1px solid #6f806b;background:#f4f1e8;color:#253c2f}button[aria-pressed=true]{background:#253c2f;color:#f4f1e8}button:disabled{opacity:.4}p{margin:0;font-size:12px;width:100%}main{position:relative;flex:1;min-height:0}canvas{display:block;width:100%;height:100%;touch-action:none}#captions{position:absolute;inset:0;display:grid;pointer-events:none}section{padding:12px 20px;border:1px solid #6f806b33;display:flex;flex-direction:column;gap:3px;font-size:12px}section strong{font-size:14px}section span{opacity:.8}</style><header><b>Voxel model review</b><select aria-label="Building model"></select><select id="development" aria-label="Development preview"></select><button id="inside">Look inside</button><button id="compare">Compare upgrades</button><button id="light">Evening light</button><p></p></header><main><div id="captions"></div></main><script>${result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script></html>`);
console.log('Built dist/voxel-gallery.html');
