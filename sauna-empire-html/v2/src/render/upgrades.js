// Cumulative details for legacy families. Crafted families author their complete development.
export function addUpgradeDetails(b,type,level,C) {
  if(level<2)return;
  if(['reception','changing','cafe','tent','barrel','hammock','firepit'].includes(type))return;
  const box=(w,h,d,c,x=0,y=0,z=0)=>b.box(w,h,d,c,{x,y,z});
  const posts=(xs,z,h,y=0)=>xs.forEach(x=>box(.1,h,.1,C.woodDark,x,y,z));
  const canopy=(w,d,y,z,c=C.wood)=>{posts([-w/2+.1,w/2-.1],z+d/2,y);box(w,.14,d,c,0,y,z);box(w,.07,.055,C.brass,0,y+.08,z+d/2+.01);};
  const railing=(x,z,d,y=.25)=>{for(let i=0;i<=4;i++)box(.055,.62,.055,C.woodDark,x,y,z-d/2+i*d/4);box(.09,.06,d,C.wood,x,y+.6,z);};
  switch(type){
    case 'reception':
      box(4.1,.08,.48,C.concrete,0,.22,1.6);
      for(let i=0;i<6;i++)box(.13,1.2,.08,C.wood,-2.05+i*.2,.3,1.24);
      if(level>=3){canopy(4.7,.9,2.5,1.55,C.char);box(4.6,.045,.08,C.linen,0,2.45,1.96);for(const x of [-1.8,1.8])box(.2,.5,.2,C.brass,x,.24,1.83);}
      break;
    case 'changing':
      for(const x of [-2.5,2.5])railing(x,1.35,.65,.2);
      box(4.7,.12,.6,C.wood,0,.22,1.5);
      if(level>=3){canopy(4.9,.9,2.4,1.5,C.char);for(let i=0;i<5;i++)box(.055,.1,1.7,C.woodDark,-2+i,3.25,0);}
      break;
    case 'kiosk':
      box(.56,1.32,.08,C.char,-.92,.2,1.08);
      for(let i=0;i<4;i++)box(.34,.025,.018,C.linen,-.92,.48+i*.2,1.13);
      box(.65,.12,.45,C.wood,1.17,.16,.4);
      if(level>=3){
        box(1.05,.42,.45,C.offwhite,.52,1.18,.78);
        box(1.02,.26,.46,'#a6bdb1',.52,1.57,.78);
        for(const x of [.2,.5,.8])b.blob(.11,x===.5?C.terracotta:C.linen,{x,y:1.87,z:.78,sy:.8});
        canopy(2.5,.95,2.63,.5,C.teal);
      }break;
    case 'cafe':
      // A complete fabric dining pergola at brunch level; an evening timber crown at level 3.
      for(let i=0;i<7;i++)box(.7,.055,2.05,i%2?C.linen:C.offwhite,-2.35+i*.78,2.54,1.2);
      for(const x of [-2.6,2.6]){box(.27,.34,1.4,C.woodDark,x,.2,1.1);box(.38,.07,1.5,C.wood,x,.54,1.1);}
      if(level>=3){
        for(let i=0;i<10;i++)box(.09,.38,.13,C.wood,-2.4+i*.53,2.84,-.4);box(5.1,.09,.16,C.wood,0,3.22,-.4);
        for(const x of [-2.6,2.6]){box(.12,2.4,.12,C.brass,x,0,2.16);box(.23,.35,.23,C.linen,x,2.08,2.16);}
        box(3,.08,.23,C.char,.45,2.07,-.32);
        for(let i=0;i<8;i++)box(.09,.24,.09,i%2?C.teal:C.terracotta,-.75+i*.3,2.15,-.3);
      }break;
    case 'tent':
      // Proper raised timber forecourt and visible pole structure.
      box(3.42,.18,.65,C.wood,0,.08,1.45);posts([-1.42,1.42],1.55,1.75,.22);
      box(2.95,.1,.16,C.woodDark,0,1.94,1.55);
      if(level>=3){
        for(let i=0;i<10;i++){const width=3.53-i*.23;box(width,.14,width,C.canvasDark,0,1.48+i*.12,0);}
        for(const x of [-1.48,1.48])railing(x,1.2,.8,.26);
        box(1.35,.12,.35,C.canvas,0,2.32,1.65);
      }break;
    case 'barrel':
      railing(-1.07,2.19,.7,.37);railing(1.07,2.19,.7,.37);
      if(level>=3){
        b.gable(2.92,.5,4.75,C.roofGreen,{y:3.02});
        box(2.95,.09,.1,C.wood,0,3.0,2.4);
        box(.08,.08,4.7,C.woodDark,0,3.51,0);
        for(const x of [-1.2,1.2])box(.08,.12,4.4,C.linen,x,2.9,0);
      }break;
    case 'pod':
      box(2.85,.14,.58,C.wood,0,.22,1.32);railing(-1.28,1.42,.48,.36);
      // Deep carved cedar portal outlines the entire capsule, rather than a tiny new prop.
      for(let i=-10;i<=10;i++){
        const x=i*.125,y=1.3+Math.sqrt(Math.max(0,1.32**2-x*x));
        box(.132,.17,.22,C.wood,x,y,1.31);
      }
      if(level>=3){
        for(const x of [-1.36,1.36])for(let i=0;i<14;i++)box(.07,1.22,.13,C.wood,x,.28,-1.22+i*.17);
        for(let i=-10;i<=10;i++){
          const x=i*.125,y=1.3+Math.sqrt(Math.max(0,1.32**2-x*x));
          box(.132,.11,.13,C.brass,x,y+.16,1.37);
        }
        posts([-1.28,1.28],1.34,1.7,.22);box(2.85,.12,.55,C.stoneDark,0,.08,1.35);
      }break;
    case 'cabin':
      for(const x of [-1.68,1.68])railing(x,1.6,.85,.48);
      box(3.6,.14,.13,C.wood,0,2.41,2.1);
      if(level>=3){
        for(const x of [-1.75,1.75])box(.14,2,.14,C.linen,x,.48,2.1);
        box(3.8,.16,.12,C.linen,0,2.7,2.25);
        box(.1,.12,4.45,C.char,0,4.18,-.15);
        for(const x of [-1.55,1.55])box(.12,.12,4.3,C.wood,x,3.08,-.15);
      }break;
    case 'floating':
      for(const x of [-2.45,2.45])railing(x,.55,2.8,.82);
      box(1.45,.12,.45,C.wood,-1.3,1.22,1.7);posts([-1.85,-.75],1.7,.4,.82);
      if(level>=3){
        box(3.7,.045,.065,C.brass,0,1.08,2.1);
        for(const x of [-2.3,2.3])box(.13,.9,.13,C.metal,x,.82,1.95);
      }break;
    case 'smoke':
      box(3.65,.18,.7,C.stoneDark,0,.1,1.72);posts([-1.48,1.48],1.85,1.85,.27);
      box(3.2,.16,.48,C.woodDark,0,2.12,1.74);
      if(level>=3){
        for(const x of [-1.55,1.55])box(.25,2.04,.25,C.stone,x,.25,1.82);
        box(3.5,.24,.7,C.char,0,2.29,1.74);
        for(let i=0;i<8;i++)box(.14,.22,.14,C.linen,-1.4+i*.4,2.55,1.74);
      }break;
    case 'panorama':
      for(const x of [-2.7,2.7])railing(x,1.65,.62,.27);
      box(3.7,.09,.38,C.wood,-.65,.65,1.83);
      posts([-2.35,1.05],1.83,.38,.27);
      if(level>=3){
        for(const x of [-2.88,2.88])box(.12,2.8,.12,C.brass,x,.25,1.5);
        box(5.9,.13,.14,C.wood,0,2.92,1.65);
        for(const x of [-2,-.4,1.2]){
          for(const z of [-.91,.11])box(1.08,.13,.075,C.brass,x,3.12,z);
          for(const xx of [x-.5,x+.5])box(.075,.13,1.08,C.brass,xx,3.12,-.4);
        }
      }break;
    case 'arena':
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8,x=Math.sin(a)*3.96,z=Math.cos(a)*3.96;
        if(z>3.6&&Math.abs(x)<1.6)continue;
        box(.12,2.7,.12,C.wood,x,.6,z);box(.24,.1,.24,C.brass,x,3.3,z);
      }
      if(level>=3){
        b.gable(3.65,.85,1.85,C.wood,{y:3.43,z:4.3});
        box(3.8,.18,.14,C.brass,0,3.43,5.15);
        for(const x of [-1.55,1.55])box(.3,3.05,.3,C.stone,x,.3,4.8);
        for(let i=0;i<3;i++)box(3.8-i*.35,.12,.35,C.stoneDark,0,.06+i*.12,5.1-i*.25);
      }break;
    case 'shower':
      box(1.8,.16,.18,C.wood,0,2.65,-.55);posts([-.82,.82],-.55,2.65);
      if(level>=3){for(const x of [-.8,.8])box(.2,.24,1.2,C.stone,x,0,0);box(.65,.045,.08,C.metal,0,2.49,-.45);}
      break;
    case 'plunge':
      for(const x of [-.68,.68]){box(.065,.9,.065,C.metal,x,.3,1.28);box(.065,.065,.7,C.metal,x,1.15,1.0);}
      if(level>=3){for(let i=0;i<6;i++)box(.035,.6,.52,C.woodDark,-1.65+i*.11,.12,-.4);box(.7,.1,.6,C.wood,-1.4,.77,-.4);}
      break;
    case 'jetty':
      for(const x of [-.8,.8])railing(x,-3.45,1.5,.67);
      if(level>=3){box(1.8,.15,1.5,C.char,0,1.45,-4.1);for(const x of [-.75,.75])box(.1,1.5,.1,C.wood,x,.65,-4.1);}
      break;
    case 'icepool':
      for(const z of [-1.45,1.45])box(4.15,.12,.22,C.stoneDark,0,.6,z);
      if(level>=3){
        for(const x of [-1.9,1.9])for(let i=0;i<5;i++)box(.46,.22,.62,i%2?C.stoneDark:C.stone,x,.2+i*.45,-1.48);
        for(let i=0;i<9;i++)box(.44,.15,.6,C.stone,-1.76+i*.44,2.75,-1.48);
      }break;
    case 'hammock':
      for(const z of [-.62,.62]){box(.95,.09,.74,C.linen,-.25,.84,z);box(.4,.13,.68,C.cushion,1.1,1.01,z);}
      if(level>=3){for(const z of [-1.17,1.17])box(3.9,.12,.1,C.wood,0,2.33,z);}
      break;
    case 'deck':
      for(const x of [-2.48,2.48])railing(x,-.2,2.7,.22);
      if(level>=3){for(const x of [-2.4,2.4])for(let i=0;i<5;i++)b.blob(.22,C.leaf,{x,y:1.3+i*.31,z:-1.55,sy:.65});box(5.1,.15,.12,C.wood,0,2.78,1.65);}
      break;
    case 'firepit':
      for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/2,x=Math.cos(a)*1.75,z=Math.sin(a)*1.75;b.box(.48,.09,.48,C.linen,{x,z,y:.43,ry:a});}
      if(level>=3){for(let i=0;i<14;i++){const a=i*Math.PI/7;box(.31,.24,.31,i%2?C.stone:C.stoneDark,Math.sin(a)*.75,.08,Math.cos(a)*.75);}box(.9,.55,.48,C.woodDark,-1.65,0,-1.1);}
      break;
    case 'hottub':
      box(.38,.65,.45,C.wood,1.3,.12,-.45);box(.55,.08,.55,C.linen,1.3,.77,-.45);
      if(level>=3){for(const x of [-1.25,1.25])box(.055,.055,1.8,C.brass,x,1.1,0);}
      break;
    case 'lounge':
      box(1.5,.68,.4,C.woodDark,0,.33,-1.78);box(1.6,.07,.48,C.linen,0,1.01,-1.78);
      for(const x of [-.45,0,.45])b.cyl(.08,.065,.12,7,C.terracotta,{x,y:1.09,z:-1.78});
      if(level>=3){
        for(const z of [-2.18,2.18]){box(6.15,.18,.12,C.brass,0,2.65,z);posts([-2.95,-1,1,2.95],z,2.3,.33);}
        for(const x of [-2.4,2.4]){box(.08,1.3,.08,C.wood,x,.8,-1.5);b.blob(.56,C.leaf,{x,y:2.05,z:-1.5,sy:1.15});for(let i=0;i<4;i++)b.blob(.08,'#bca763',{x:x+Math.sin(i*2)*.35,y:1.9+i*.1,z:-1.2});}
      }break;
  }
}
