/* Native 384 px canvas art. Buildings, visitors and effects share one pixel scale.
   Simulation remains in core.js; the renderer never changes game state. */
(function(global){
'use strict';
const W=384, C=global.SaunaGameCore;
let canvas,ctx,state,location,onRoom,onBuild,frame=0,last=0,raf=0,focus=-1;
const colors={outline:'#283c43',dark:'#344b50',grass:'#709b70',light:'#a5bf7c',path:'#c8b48a',water:'#508fa1'};
const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)};
function poly(points,c){ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));ctx.closePath();ctx.fill()}
function line(x,y,w,c){rect(x,y,w,1,c)}
function noise(i){let x=(i+1)|0;x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967296}
function tree(x,y,size=1,birch=false){
 const s=size;rect(x-3*s,y,6*s,15*s,birch?'#d6d4af':'#635950');rect(x+1*s,y,2*s,15*s,'#48554a');
 if(birch){[[0,-23,16],[-9,-13,16],[7,-10,13],[0,-3,14]].forEach(([dx,dy,r],i)=>{rect(x+dx*s-r*s/2,y+dy*s-r*s/2,r*s,r*s,['#497d65','#61936a','#86aa72','#759f69'][i]);});return}
 poly([[x,y-48*s],[x-14*s,y-24*s],[x-8*s,y-24*s],[x-20*s,y-6*s],[x-13*s,y-6*s],[x-24*s,y+8*s],[x+23*s,y+8*s],[x+13*s,y-6*s],[x+19*s,y-6*s],[x+8*s,y-24*s],[x+13*s,y-24*s]],'#365d55');
 poly([[x,y-44*s],[x-11*s,y-25*s],[x-5*s,y-25*s],[x-16*s,y-8*s],[x-8*s,y-8*s],[x-20*s,y+5*s],[x-2*s,y+5*s]],'#4e8061');
 line(x-9*s,y-24*s,8*s,'#77986a');line(x-15*s,y-7*s,12*s,'#719568');
}
function shrub(x,y){rect(x-7,y-3,14,8,'#426f5b');rect(x-5,y-6,9,7,'#639664');rect(x-3,y-6,5,2,'#98b66e')}
function flower(x,y){rect(x,y,1,4,'#4d7856');rect(x-1,y-2,3,3,'#e5c58b');rect(x,y-1,1,1,'#c17b71')}
function bench(x,y){rect(x+2,y+6,2,5,'#34494b');rect(x+20,y+6,2,5,'#34494b');rect(x,y,26,6,'#765953');line(x+1,y,24,'#d4a477');line(x+1,y+3,24,'#b48768');rect(x,y+7,26,3,'#ab8164')}
function lamp(x,y){rect(x,y-16,2,18,'#354d52');rect(x-3,y-20,8,5,'#354d52');rect(x-2,y-19,6,3,'#f6d78e');rect(x-4,y-22,10,2,'#40575a')}
function windowArt(x,y,w=12){rect(x-1,y-1,w+2,15,'#394950');rect(x,y,w,12,'#e4af6d');rect(x+1,y+1,w-2,5,'#f4d395');rect(x+Math.floor(w/2),y,1,12,'#876657');line(x,y+6,w,'#876657');line(x-2,y+13,w+4,'#cfb291')}
function roof(x,y,w,h,color='#4b626c',level=1){
 poly([[x+10,y],[x+w-10,y],[x+w,y+h],[x,y+h]],'#2c4149');
 poly([[x+11,y+1],[x+w-11,y+1],[x+w-3,y+h-3],[x+3,y+h-3]],color);
 for(let yy=4;yy<h-3;yy+=5){line(x+9-yy/5,y+yy,w-18+Math.floor(yy/5)*2,'#617780');for(let xx=13;xx<w-9;xx+=11)rect(x+xx+((yy%2)*4),y+yy,1,4,'#364e58')}
 line(x+12,y+1,w-24,'#8b9b93');rect(x-1,y+h-2,w+2,3,'#2b414a');line(x,y+h-2,w,'#879589');
 if(level>1){rect(x+9,y+8,14,10,'#d3a36b');rect(x+8,y+6,16,3,'#314953')}
}
function label(text,x,y){ctx.font='bold 6px monospace';ctx.textAlign='center';const w=ctx.measureText(text).width+10;rect(x-w/2,y-6,w,11,'#32464f');line(x-w/2+1,y-6,w-2,'#667776');ctx.fillStyle='#f4e4bd';ctx.fillText(text,x,y+2)}
function steam(x,y,seed){const phase=(frame/6+seed*9)%34;ctx.globalAlpha=(1-phase/36)*.6;[[0,0,5],[4,6,7],[-2,13,5]].forEach(([dx,dy,s])=>{rect(x+dx+Math.floor(Math.sin(phase/8)*2),y-phase-dy,s,4,'#f2ead8')});ctx.globalAlpha=1}
function building(room,x,y,index){
 const type=room.type,level=room.level;const wide=92,h=67;
 rect(x+3,y+10,wide,h,'#557a62');
 if(type==='cold'){
  rect(x,y+13,92,51,'#4e6566');rect(x+1,y+11,90,50,'#adab96');rect(x+4,y+14,84,44,'#ddd0af');
  rect(x+8,y+18,76,35,'#427486');rect(x+10,y+20,72,31,'#71b2bb');rect(x+12,y+22,68,2,'#b3d8c9');
  for(let i=0;i<12;i++){let xx=x+13+(i*19+Math.floor(frame/15))%64,yy=y+27+i*7%20;line(xx,yy,6,'#99c9c4')}
  rect(x+66,y+13,2,14,'#eee1bd');rect(x+73,y+13,2,14,'#eee1bd');line(x+66,y+20,9,'#eee1bd');
  rect(x+6,y+59,80,4,'#776c5d');label('COLD PLUNGE',x+46,y+75);return;
 }
 if(type==='garden'){
  rect(x,y+4,92,64,'#567e61');rect(x+3,y+7,86,58,'#90ad75');for(let i=0;i<5;i++){shrub(x+10+i*17,y+14);flower(x+10+i*17,y+11)}bench(x+10,y+38);bench(x+55,y+38);rect(x+39,y+30,14,14,'#656356');rect(x+41,y+32,10,10,'#e1ac6d');steam(x+45,y+29,index);label('STEAM GARDEN',x+46,y+75);return;
 }
 const wall={reception:'#c99574',sauna:'#ad795b',premium:'#9a6c5c',shower:'#8daba1',lounge:'#c4ae85',bar:'#bd9075',locker:'#969e8c',quiet:'#bdaf9c'}[type]||'#ad9375';
 rect(x+3,y+22,86,44,'#39494b');rect(x+5,y+23,82,40,wall);
 for(let yy=27;yy<62;yy+=5){line(x+5,y+yy,82,'#00000018');line(x+5,y+yy+1,82,'#fff7cd13')}
 rect(x+86,y+23,3,42,'#6e695d');rect(x+2,y+64,89,3,'#dfc39b');rect(x+3,y+67,87,3,'#7c7868');
 rect(x+37,y+36,19,29,'#38464b');rect(x+40,y+39,13,24,'#66554e');rect(x+42,y+41,9,11,'#e0ad6c');rect(x+49,y+54,2,2,'#efd89c');
 windowArt(x+13,y+38,type==='lounge'?17:12);windowArt(x+65,y+38,12);
 roof(x,y,92,31,type==='reception'?'#995f60':type==='lounge'?'#667967':type==='premium'?'#5c5667':'#4b626c',level);
 if(['sauna','premium'].includes(type)){rect(x+67,y-7,7,17,'#454b50');rect(x+65,y-8,11,3,'#737e7b');if(location.open)steam(x+68,y-10,index)}
 if(type==='reception'){rect(x+27,y+26,38,9,'#e3c795');ctx.font='bold 6px monospace';ctx.textAlign='center';ctx.fillStyle='#714e50';ctx.fillText('STEAMFOLK',x+46,y+33);rect(x+4,y+58,8,6,'#635951');shrub(x+8,y+57)}
 if(type==='shower'){rect(x+66,y+34,18,25,'#526c6d');for(let i=0;i<3;i++)rect(x+70+i*4,y+38+(Math.floor(frame/6)+i)%4,1,14,'#b4d2c3')}
 if(type==='bar'){rect(x+8,y+48,24,10,'#523f41');rect(x+7,y+46,26,3,'#e1bc83');rect(x+13,y+41,4,5,'#e9dab6');rect(x+24,y+42,4,4,'#ded3b1')}
 if(level===3){rect(x+84,y+34,7,10,'#e0b86c');rect(x+86,y+36,3,6,'#fff0a9')}
 label(C.ROOM_CATALOG[type].name.toUpperCase(),x+46,y+79);
}
function guest(x,y,i,walking=true){
 let step=walking?Math.floor(frame/9+i)%4:0;const skin=['#d6a080','#a97760','#e1b18a','#b78a6d'][i%4],hair=['#694f4b','#3d4148','#ba946b','#73594c'][i%4],towel=['#e7d6aa','#a9c6c1','#cc8f88','#c1b8c9'][i%4];
 rect(x-3,y+1,8,2,'#42655466');rect(x-2,y-12,6,5,hair);rect(x-2,y-9,6,5,skin);rect(x+3,y-8,1,1,'#344047');
 rect(x-3,y-4,8,6,towel);line(x-2,y-3,6,'#ffffff44');rect(x-4,y-4,1,4,skin);rect(x+5,y-4,1,3,skin);
 rect(x-2,y+2,2,step%2?3:2,'#6b5651');rect(x+2,y+2,2,step%2?2:3,'#6b5651');
}
function visibleSlots(){return Math.min(C.LOTS.find(l=>l.id===location.lotId).size,Math.max(6,Math.ceil((location.rooms.length+1)/3)*3))}
function positions(){return Array.from({length:visibleSlots()},(_,i)=>({x:32+(i%3)*108,y:65+Math.floor(i/3)*100,w:92,h:88,index:i}))}
function draw(){
 if(!canvas||!state||!location)return;
 const rows=Math.ceil(visibleSlots()/3),H=rows*100+164;
 if(canvas.height!==H){canvas.height=H;canvas.style.aspectRatio=W+' / '+H;}ctx.imageSmoothingEnabled=false;
 const coast=['DK','NO','IS','SE','FI'].includes(C.LOTS.find(l=>l.id===location.lotId).country);
 rect(0,0,W,H,coast?'#78996f':'#8e9c75');
 for(let i=0;i<850;i++){let x=Math.floor(noise(i+29)*W),y=Math.floor(noise(i*2+871)*H);rect(x,y,noise(i)>0.8?3:1,1,['#8baa78','#658967','#9aaf7c'][i%3])}
 // A forest edge frames the playable grounds. Open paths always align with doors.
 for(let i=0;i<19;i++)tree(i*24-15,24+(i%3)*7,.8,i%5===0);
 rect(17,49,350,9,'#5a6a5c');rect(18,46,348,6,'#c1b28c');line(18,46,348,'#e3ce9e');
 for(let x=19;x<365;x+=12)rect(x,44,3,16,'#d4bc8e');
 rect(20,59,10,rows*100+1,'#b8ab85');rect(355,58,11,rows*100+7,'#b8ab85');
 for(let row=0;row<rows;row++){let y=152+row*100;rect(26,y,331,14,'#d0ba91');line(26,y,331,'#ead0a0');line(26,y+13,331,'#ac9e7b');for(let i=0;i<25;i++)rect(29+i*13,y+5+i%3,4,1,'#b7a681')}
 positions().forEach(p=>{
  const room=location.rooms[p.index];
  if(room){building(room,p.x,p.y,p.index);if(focus===p.index){ctx.strokeStyle='#fce2a1';ctx.lineWidth=2;ctx.strokeRect(p.x-2,p.y-9,96,94)}}
  else{
   rect(p.x+4,p.y+15,82,45,'#6d8f69');for(let i=0;i<7;i++)line(p.x+8+i*11,p.y+16,5,'#9bac7d');
   [[6,14],[81,14],[6,57],[81,57]].forEach(([dx,dy])=>{rect(p.x+dx,p.y+dy,3,8,'#dac196');rect(p.x+dx-1,p.y+dy,5,2,'#f0d5a0')});
   rect(p.x+38,p.y+28,18,18,'#577c63');rect(p.x+46,p.y+32,2,10,'#b8c392');rect(p.x+42,p.y+36,10,2,'#b8c392');
  }
 });
 // Visitors follow horizontal walkways with short branches to building thresholds.
 if(location.open)for(let i=0;i<Math.min(location.occupancy,18);i++){
  const row=i%rows;const progress=(frame*.23+i*47)%312;const x=35+progress;const y=161+row*100+(i%3-1)*2;guest(x,y,i,!state.paused)
 }
 const shore=rows*100+84;
 rect(0,shore,W,H-shore,'#506f69');rect(0,shore+3,W,H-shore,'#478797');rect(0,shore+5,W,2,'#97b7a4');
 for(let i=0;i<90;i++){let x=(i*43+Math.floor(frame/22))%W,y=shore+10+(i*17)%(H-shore-13);rect(x,y,4+i%9,1,i%3?'#64a0aa':'#86b8b9')}
 // Timber jetty and waterside seating.
 rect(250,shore-9,55,47,'#3c5960');rect(245,shore-12,54,45,'#b29573');for(let y=shore-11;y<shore+32;y+=5){line(246,y,52,'#d1b187');line(246,y+4,52,'#826f5e')}
 [[248,shore-13],[295,shore-13],[248,shore+30],[295,shore+30]].forEach(([x,y])=>{rect(x,y,3,9,'#524f49');rect(x-1,y,5,2,'#d1b990')});
 bench(67,shore-15);bench(155,shore-15);lamp(49,shore-8);lamp(223,shore-8);
 if(location.open&&location.occupancy>2)guest(271,shore+19,3,false);
 for(let i=0;i<4;i++){tree(4+i%2*10,shore-15-i*45,.8);tree(376-i%2*6,shore-14-i*47,.65,i%2===0)}
 for(let i=0;i<18;i++)flower(43+(i*31)%290,shore-15-(i%2)*4);
 // Daylight changes smoothly without sacrificing readability.
 if(state.minute>1110){ctx.globalAlpha=Math.min(.20,(state.minute-1110)/1100);rect(0,0,W,H,'#393750');ctx.globalAlpha=1}
}
function animate(now){raf=requestAnimationFrame(animate);if(document.hidden||!canvas?.isConnected||now-last<60)return;last=now;if(!state?.settings?.reducedMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches)frame++;draw()}
function attach(el,s,l,roomAction,buildAction){
 state=s;location=l;onRoom=roomAction;onBuild=buildAction;
 if(canvas!==el){canvas=el;ctx=canvas.getContext('2d',{alpha:false});canvas.width=W;
 canvas.onclick=e=>{const bounds=canvas.getBoundingClientRect(),x=(e.clientX-bounds.left)*W/bounds.width,y=(e.clientY-bounds.top)*canvas.height/bounds.height;const p=positions().find(p=>x>=p.x&&x<p.x+p.w&&y>=p.y-8&&y<p.y+p.h);if(p){focus=p.index;const room=location.rooms[p.index];room?onRoom(room.id):onBuild()}};
 }
 draw();if(!raf)raf=requestAnimationFrame(animate);
}
global.SaunaPixelWorld={attach,draw};
})(globalThis);
