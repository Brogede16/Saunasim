// Authored envelope and actual entrance of each enclosed exterior, before footprint fitting.
// Kept separate from simulation approach points, which intentionally sit outside the building.
export function architecture(type, level=1) {
  const len=level>=2?4.1:3.6;
  const shapes={
    reception:[4.4,2.9,0,-.35,.24,2.7,.55,1.13,.95,2.9],
    changing:[5.2,3,0,-.2,.22,2.4,-1.2,1.43,.88,2.55],
    kiosk:[2.2,1.5,0,-.25,.16,2.1,0,.5,.9,2.2],
    cafe:[4.8,1.9,0,-1.4,.18,2.6,0,-.43,.9,2.7],
    tent:[2.88,2.88,0,0,level>=2?.22:.08,1.85,0,1.52,.72,1.05+(level>=2?.22:.08)],
    barrel:[2.04,len-.15,0,0,.4,2.1,0,len/2+.08,.68,1.42],
    pod:[2.4,2.4,0,-.1,.22,2.2,.56,1.24,.75,1.3],
    cabin:[3.56,2.96,0,-.45,.48,2.12,0,1.09,.88,2.55],
    floating:[3.06,2.46,0,-.8,.8,2.2,.9,.54,.76,2.8],
    smoke:[3.16,3.16,0,0,.27,1.98,0,1.69,.82,2.2],
    panorama:[5.52,3.46,0,-.3,.27,2.65,2.2,1.55,.84,2.9],
    arena:[7.4,7.4,0,0,.42,3.1,0,3.92,1.5,3.5],
    lounge:[5.84,4.24,0,0,.33,2.3,0,2.24,.7,2.6],
  };
  const s=shapes[type];if(!s)return null;
  const [w,d,cx,cz,floor,height,doorX,doorZ,doorWidth,roofMin]=s;
  return {w,d,cx,cz,floor,height,doorX,doorZ,doorWidth,roofMin};
}

export function fitArchitecture(shape,sx=1,sz=1) {
  if(!shape)return null;
  return {...shape,w:shape.w*sx,d:shape.d*sz,cx:shape.cx*sx,cz:shape.cz*sz,
    doorX:shape.doorX*sx,doorZ:shape.doorZ*sz,doorWidth:shape.doorWidth*sx};
}
