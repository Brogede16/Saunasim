// Model-space voxel detail. Dimensions are metres; cells are at most 12.5 cm.
import * as THREE from 'three';

export const VOXEL_SIZE = 0.125;
const cache = new Map();
const faces = [
  [1,0,0,[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]],
  [-1,0,0,[[0,0,1],[0,1,1],[0,1,0],[0,0,0]]],
  [0,1,0,[[0,1,1],[1,1,1],[1,1,0],[0,1,0]]],
  [0,-1,0,[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]],
  [0,0,1,[[1,0,1],[1,1,1],[0,1,1],[0,0,1]]],
  [0,0,-1,[[0,0,0],[0,1,0],[1,1,0],[1,0,0]]],
];

export function modelVoxels(kind, width, height, depth) {
  return voxelGeometry(kind, [width,height,depth].map(size => Math.max(2, Math.ceil(Math.abs(size) / VOXEL_SIZE))));
}

export function voxelGeometry(kind, resolution = 5) {
  const dims = Array.isArray(resolution) ? resolution : [resolution, kind === 'gable' ? 4 : resolution, resolution];
  const [nx,ny,nz] = dims.map(n => Math.max(2, Math.min(160, Math.ceil(n))));
  const key = [kind,nx,ny,nz].join(':');
  if (cache.has(key)) return cache.get(key);
  const cells = new Uint8Array(nx*ny*nz);
  const at = (x,y,z) => x>=0&&y>=0&&z>=0&&x<nx&&y<ny&&z<nz ? cells[(y*nz+z)*nx+x] : 0;
  for (let y=0;y<ny;y++) for(let z=0;z<nz;z++) for(let x=0;x<nx;x++) {
    const X=(x+.5)/nx*2-1,Y=(y+.5)/ny*2-1,Z=(z+.5)/nz*2-1;
    let inside;
    if(kind==='gable') inside=(y+.5)/ny<=1-Math.abs(X);
    else if(kind==='cone') inside=Math.hypot(X,Z)<=Math.max(0.5/Math.min(nx,nz),(1-Y)/2);
    else if(kind==='cylinder'||kind==='barrel') inside=Math.hypot(X,Z)<=1;
    else if(kind.startsWith('torus@')) { const t=Number(kind.split('@')[1]); inside=((Math.hypot(X,Y)-(1-t))/t)**2+Z*Z<=1; }
    else if(kind==='torus') inside=(Math.hypot(X,Y)-.72)**2+Z**2<.22**2;
    else inside=X*X+Y*Y+Z*Z<=1.02;
    cells[(y*nz+z)*nx+x]=inside?1:0;
  }
  const positions=[],normals=[],ao=[],counts=[nx,ny,nz];
  const sampleAO=(p,normal,vertex,tangents)=>{
    const q=p.map((v,i)=>v+normal[i]);
    const a=q.slice(),b=q.slice(),c=q.slice();
    const [u,v]=tangents,du=vertex[u]?1:-1,dv=vertex[v]?1:-1;
    a[u]+=du;b[v]+=dv;c[u]+=du;c[v]+=dv;
    const sideA=at(...a),sideB=at(...b),corner=at(...c);
    return 1-.085*(sideA&&sideB?3:sideA+sideB+corner);
  };
  // Greedily merge coplanar unoccluded cells. AO corners retain their individual faces.
  for(const [dx,dy,dz,vertices] of faces) {
    const normal=[dx,dy,dz],axis=normal.findIndex(Boolean),tangents=[0,1,2].filter(a=>a!==axis);
    const [u,v]=tangents,nu=counts[u],nv=counts[v];
    for(let slice=0;slice<counts[axis];slice++) {
      const mask=new Uint8Array(nu*nv);
      for(let j=0;j<nv;j++) for(let i=0;i<nu;i++) {
        const p=[0,0,0];p[axis]=slice;p[u]=i;p[v]=j;
        if(!at(...p)||at(p[0]+dx,p[1]+dy,p[2]+dz)) continue;
        mask[j*nu+i]=vertices.every(vertex=>sampleAO(p,normal,vertex,tangents)===1)?1:2;
      }
      for(let j=0;j<nv;j++) for(let i=0;i<nu;i++) {
        const value=mask[j*nu+i];if(!value)continue;
        let w=1,h=1;
        if(value===1){
          while(i+w<nu&&mask[j*nu+i+w]===1)w++;
          rows: while(j+h<nv){for(let k=0;k<w;k++)if(mask[(j+h)*nu+i+k]!==1)break rows;h++;}
        }
        const p=[0,0,0];p[axis]=slice;p[u]=i;p[v]=j;
        const corners=vertices.map(vertex=>{
          const q=p.map((n,a)=>n+vertex[a]*(a===u?w:a===v?h:1));
          return q.map((n,a)=>a===1&&kind==='gable'?n/counts[a]:n/counts[a]*2-1);
        });
        const shade=vertices.map(vertex=>value===1?1:sampleAO(p,normal,vertex,tangents));
        for(const k of [0,1,2,0,2,3]){positions.push(...corners[k]);normals.push(...normal);ao.push(shade[k]);}
        for(let b=0;b<h;b++)for(let a=0;a<w;a++)mask[(j+b)*nu+i+a]=0;
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geo.setAttribute('voxelAO',new THREE.Float32BufferAttribute(ao,1));
  geo.userData={voxelSize:VOXEL_SIZE,resolution:[nx,ny,nz]};
  cache.set(key,geo);
  return geo;
}
