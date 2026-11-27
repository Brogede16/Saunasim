// Build a separate model review page without touching any player saves.
import { build } from 'esbuild';
import { writeFileSync, mkdirSync } from 'node:fs';
const result = await build({ stdin: { resolveDir: process.cwd(), contents: `
import * as THREE from 'three';
import { buildModel } from './src/render/models.js';
import { BUILDINGS } from './src/data/buildings.js';
import { buildSaunaInterior } from './src/render/interior.js';
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.querySelector('main').appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#d4dfc8');
const camera=new THREE.PerspectiveCamera(35,1,.1,100);
scene.add(new THREE.HemisphereLight(0xfff5df,0x47563e,2));
const sun=new THREE.DirectionalLight(0xffe8be,3);sun.position.set(-6,12,8);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12});sun.shadow.mapSize.set(2048,2048);scene.add(sun);
const ground=new THREE.Mesh(new THREE.BoxGeometry(40,.25,40),new THREE.MeshStandardMaterial({color:'#9baa83',roughness:1}));ground.position.y=-.15;ground.receiveShadow=true;scene.add(ground);
let group,room,inside=false,angle=.65,radius=12,height=1.5;
const select=document.querySelector('select');
const toggle=document.querySelector('button');
toggle.onclick=()=>{inside=!inside;choose()};
for(const [type,def] of Object.entries(BUILDINGS)) for(let level=1;level<=(def.levels?.length||1);level++){
 const option=document.createElement('option');option.value=type+':'+level;option.textContent=def.name+' · level '+level;select.appendChild(option);
}
function choose(){
 if(group){scene.remove(group);group.traverse(m=>{if(m.geometry&&!m.userData.shared)m.geometry.dispose()});}
 const [type,level]=select.value.split(':');
 toggle.disabled=BUILDINGS[type].kind!=='sauna';
 if(toggle.disabled)inside=false;
 toggle.textContent=inside?'View exterior':'Look inside';
 room=inside?buildSaunaInterior(BUILDINGS[type],type,+level):null;
 group=room?room.group:buildModel(type,+level).group;scene.add(group);
 const bounds=new THREE.Box3().setFromObject(group),size=bounds.getSize(new THREE.Vector3());
 radius=Math.max(size.x,size.y,size.z)*2.7;height=size.y*.45;
 document.querySelector('p').textContent=(BUILDINGS[type].levels?.[+level-1]?.label||BUILDINGS[type].name)+' · '+BUILDINGS[type].desc;
}
select.value='barrel:1';select.onchange=choose;choose();
let drag=false,last=0;renderer.domElement.onpointerdown=e=>{drag=true;last=e.clientX;renderer.domElement.setPointerCapture(e.pointerId)};
renderer.domElement.onpointermove=e=>{if(drag){angle-=(e.clientX-last)*.01;last=e.clientX}};
renderer.domElement.onpointerup=()=>drag=false;
function frame(){requestAnimationFrame(frame);const w=innerWidth,h=innerHeight-100;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();camera.position.set(Math.sin(angle)*radius,radius*.65,Math.cos(angle)*radius);camera.lookAt(0,height,0);if(room)for(const wall of room.walls)wall.visible=({back:Math.cos(angle)>=0,front:Math.cos(angle)<0,left:Math.sin(angle)>=0,right:Math.sin(angle)<0})[wall.userData.wallSide];renderer.render(scene,camera)}frame();
` }, bundle:true, format:'iife', minify:true, write:false });
mkdirSync('dist',{recursive:true});
writeFileSync('dist/voxel-gallery.html',`<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sauna Empire model review</title><style>*{box-sizing:border-box}body{margin:0;font:16px system-ui;background:#d4dfc8;color:#253c2f}header{height:100px;padding:12px 20px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}select,button{padding:10px;border-radius:8px;max-width:80vw}button{border:1px solid #6f806b;background:#f4f1e8;color:#253c2f}p{margin:0;font-size:12px;max-width:470px}main,canvas{display:block;width:100%;height:calc(100vh - 100px);touch-action:none}</style><header><b>Voxel model review</b><select aria-label="Building model"></select><button>Look inside</button><p></p></header><main></main><script>${result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script></html>`);
console.log('Built dist/voxel-gallery.html');
