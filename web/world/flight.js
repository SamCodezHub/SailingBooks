import { CatmullRomCurve3, Vector3, MathUtils } from 'three';

// Each key is an eye position and a point of interest in the moving book's
// own coordinates. The return visits take a different path through the set.
const routes=[
  [ // Follow the waterfall to the bridge, then climb beside the battlements.
    [-.6,2.4,6.1, -.55,1.64,.54],
    [-.75,1.53,3.35, -.6,1.53,.22],
    [-.54,1.47,1.86, -.42,1.84,.08],
    [-.68,1.98,1.02, .11,2.64,-.29],
    [-.86,2.52,.36, .53,3.05,-.53],
    [-1.13,3.04,-.08, .48,3.42,-.76],
    [-1.33,3.95,-.22, .72,3.81,-.86],
    [-1.03,5.05,.91, .72,3.79,-.86],
    [.35,5.79,3.42, .34,2.23,-.16]
  ],
  [ // Approach the sails from starboard and arc around the lantern.
    [3.65,2.46,5.57, .76,1.64,.61],
    [2.59,1.46,2.47, .92,1.36,.86],
    [1.23,1.53,2.01, -.17,1.95,.12],
    [.39,2.13,1.64, -1.14,2.88,-.28],
    [.19,2.68,.96, -1.28,3.48,-.42],
    [-.36,3.69,.63, -1.28,4.14,-.42],
    [-1.48,4.47,.99, -1.28,4.28,-.42],
    [-2.99,5.04,.95, -1.11,3.93,-.21],
    [-4.12,5.72,2.16, -.63,2.68,.1]
  ],
  [ // Skim the steps, track the spines, then look back into the orrery.
    [-1.5,2.79,5.8, .12,2.13,.24],
    [-.36,1.76,2.42, .55,1.84,-.88],
    [.59,1.74,.55, .81,1.92,-1.63],
    [1.25,2.12,-.48, .61,2.33,-1.82],
    [1.64,2.81,-.47, .13,2.69,-1.58],
    [1.91,3.11,.53, .26,3.05,-.08],
    [1.92,3.74,1.62, .02,3.09,.49],
    [.81,4.56,2.27, .34,2.96,.33],
    [-.4,5.5,4.7, 0,2.45,.27]
  ],
  [ // Second pass above the village and around the tallest spire.
    [4.7,3.53,5.63, 1.77,1.92,.53],
    [3.17,2.11,2.31, 1.13,1.89,.56],
    [1.62,2.12,1.44, .19,2.33,.25],
    [.45,2.76,1.16, .46,3.32,-.26],
    [-.31,3.65,.68, .51,4.02,-.88],
    [-.19,4.72,.21, .74,4.31,-.94],
    [.97,5.39,.38, .83,4.36,-.96],
    [2.75,5.88,1.2, .84,3.63,-.61],
    [3.67,6.12,3.93, .12,2.23,-.12]
  ],
  [ // Start up at the beacon and descend toward the harbor.
    [-3.2,5.86,4.45, -1.28,4.18,-.42],
    [-2.63,4.53,.53, -1.28,4.37,-.42],
    [-1.67,4.16,.94, -1.17,3.53,-.29],
    [-.66,3.78,.94, -.15,2.65,-.58],
    [.21,2.85,1.14, 1.66,1.68,-.47],
    [1.04,2.24,.67, 2.04,1.65,-.51],
    [2.15,2.26,.71, 2.05,1.63,-.68],
    [3.6,2.6,1.29, 2.19,1.64,.09],
    [4.62,4.36,3.94, .34,2.15,0]
  ],
  [ // Circle the other side of the rings at gallery height.
    [-3.7,4.81,5.1, -.43,2.67,.48],
    [-2.14,3.59,1.96, .03,3.11,.31],
    [-1.89,3.09,.78, -.2,3.25,-.1],
    [-1.77,3.62,-.39, 0,3.39,-.92],
    [-1.16,4.09,-1.12, .64,3.24,-1.56],
    [.14,3.48,-1.26, 1.32,2.74,-1.95],
    [1.59,2.58,-.58, 1.89,2.16,-1.94],
    [2.02,2.34,1.33, 1.24,2.54,-.35],
    [1.14,3.06,5.52, -.22,2.91,.25]
  ]
].map(keys=>[0,3].map(i=>new CatmullRomCurve3(keys.map(k=>new Vector3(...k.slice(i,i+3))))));

const eye=new Vector3(),aim=new Vector3();
export function fly(camera,book,world,leg,phase,strength,focus){
  const [path,subject]=routes[world+(leg>=3?3:0)];
  const u=MathUtils.clamp((phase-.213)/.39,0,1);
  path.getPoint(u,eye).applyMatrix4(book.matrixWorld);
  subject.getPoint(u,aim).applyMatrix4(book.matrixWorld);
  camera.position.lerp(eye,strength);
  aim.x*=strength;
  aim.y=MathUtils.lerp(focus,aim.y,strength);
  aim.z*=strength;
  camera.lookAt(aim);
  camera.rotateZ(.048*Math.sin(u*Math.PI*3)*strength);
}
