import { CatmullRomCurve3, Vector3, MathUtils } from 'three';

// Each key is an eye position and a point of interest in the moving book's
// own coordinates. Each model owns one route, independent of chapter order.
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
  [ // Sweep along the manuals and climb between the pipes to the rose window.
    [3.32,2.51,5.81, 0,1.82,.21],
    [1.46,1.93,2.49, .16,1.56,.92],
    [.48,1.91,1.61, -.67,1.71,.44],
    [-.44,2.13,1.26, -1.49,2.53,-.44],
    [-1.18,2.88,1.06, -1.71,3.56,-.43],
    [-1.21,3.64,.75, -.36,3.79,-1.1],
    [-.4,3.93,.43, .11,3.66,-1.11],
    [.77,4.71,1.57, 0,3.46,-1.03],
    [2.24,5.38,4.45, 0,2.63,-.12]
  ],
  [ // Skim the pier, turn toward the mill, then rise with the balloon fleet.
    [-2.74,2.78,5.31, -.74,1.64,.7],
    [-.64,1.86,2.45, -.37,1.69,.52],
    [.31,1.91,1.48, -1.31,2.44,.03],
    [.44,2.42,.82, -1.96,2.72,-.16],
    [.09,2.69,1.33, -.52,2.87,-.16],
    [-.89,3.24,1.76, -.54,3.93,-.16],
    [-1.54,4.21,1.55, -.33,4.31,-.13],
    [-.43,5.35,2.26, .81,3.8,0],
    [2.83,5.77,4.51, .67,2.56,0]
  ],
  [ // Track the brass gears, circle the dial and clear the copper dome.
    [-3.21,2.76,5.74, -.42,2.06,.23],
    [-2.07,2.06,2.37, -.95,1.85,.47],
    [-.74,1.77,1.58, -.18,1.69,.45],
    [.67,2.02,1.53, .85,1.98,.46],
    [1.46,2.86,1.81, .13,3.18,.24],
    [.74,3.6,1.92, 0,3.46,.22],
    [-.58,4.27,1.96, 0,3.49,.21],
    [-1.85,5.32,2.34, 0,4.51,-.46],
    [-2.97,5.84,4.76, 0,2.91,-.4]
  ],
  [ // Sail past the stern lights and follow the topsails into the sun gate.
    [-4.34,2.81,5.13, -.62,1.93,.47],
    [-2.51,1.63,2.62, -.7,1.54,1],
    [-1.17,1.72,1.99, .34,1.78,.94],
    [.22,2.13,1.78, 1.06,2.58,.54],
    [1.71,2.83,1.69, .36,3.06,.53],
    [2.44,3.75,1.41, .18,3.87,.48],
    [1.64,4.86,2.17, -.13,4.11,.41],
    [.21,5.48,3.51, 0,3.53,-.37],
    [-1.23,4.67,5.43, 0,2.62,.1]
  ]
].map(keys=>[0,3].map(i=>new CatmullRomCurve3(keys.map(k=>new Vector3(...k.slice(i,i+3))))));

const eye=new Vector3(),aim=new Vector3();
export function fly(camera,book,world,phase,strength,focus){
  const [path,subject]=routes[world];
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
