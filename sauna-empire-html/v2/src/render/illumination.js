import * as THREE from 'three';

export function collectLights(group){
  group.updateMatrixWorld(true);const sources=[];
  group.traverse(o=>{
    for(const q of o.userData.lightSources||[]){
      const p=new THREE.Vector3(...q.position).applyMatrix4(o.matrixWorld);
      sources.push({position:p,color:'#ffd2a0',fire:false});
    }
  });
  return sources;
}

// A fixed light budget avoids shader recompiles or hundreds of dynamic point lights.
// Every source has a ground pool; the closest sources also illuminate real 3D surfaces.
export class LocalLighting{
  constructor(scene){
    this.scene=scene;
    this.lights=Array.from({length:8},()=>{
      const light=new THREE.PointLight('#ffd2a0',0,5,2);scene.add(light);return light;
    });
  }
  update(sources,night,focus,time){
    const ordered=sources.map(q=>({...q,score:(q.position.x-focus.x)**2+(q.position.z-focus.z)**2})).sort((a,b)=>a.score-b.score);
    for(let i=0;i<this.lights.length;i++){
      const light=this.lights[i],source=ordered[i];
      if(!source){light.intensity=0;continue;}
      const flicker=source.fire ? .9+Math.sin(time*13+source.position.x)*.08 : 1;
      light.position.copy(source.position);light.color.set(source.fire?'#ffb16b':source.color);
      light.distance=source.fire?6+(source.scale||1):4.5;
      light.intensity=(source.fire?12*(source.scale||1)*(night*.7+.3):14*night)*flicker;
    }
  }
}
