// Run with node --test harness/worlds.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { island } from '../web/world/islands.js';
import { fly } from '../web/world/flight.js';

const web=file=>readFileSync(new URL('../web/'+file,import.meta.url));
const landing=web('landing.html').toString();
const scenes=Array.from(landing.matchAll(/data-scene="(\d+)"/g),match=>Number(match[1]));

test('the cover, five chapters and epilogue have distinct scenes and fallback covers',()=>{
  assert.deepEqual(scenes,[0,1,2,3,4,5,6]);
  const css=web('world/style.css').toString();
  for(const id of scenes){
    const file='cover'+id+'.webp';
    assert.ok(css.includes('url('+file+')'));
    assert.equal(web('world/'+file).toString('ascii',8,12),'WEBP');
  }
});

// Material stand-ins keep geometry and route checks independent of WebGL and canvas.
const mat=Object.fromEntries(['masonry','metal','cloth','sail','gold','light','blue'].map(key=>[key,new T.MeshStandardMaterial()]));
for(const id of scenes)test('scene '+id+' builds, animates and supports the entire camera path',()=>{
  const book=new T.Group();
  const {root,move}=island(book,mat,id);
  for(const t of [0,1.3,10]){
    move(t);
    book.updateMatrixWorld();
  }
  const parts=root.children.filter(child=>child.isInstancedMesh);
  assert.ok(parts.some(p=>p.material===mat.masonry&&p.count>1));
  assert.ok(parts.some(p=>p.material===mat.light));
  const bounds=new T.Box3().setFromObject(root);
  assert.ok(bounds.max.y>4&&bounds.max.y<6.5);
  const camera=new T.PerspectiveCamera();
  const start=new T.Vector3();
  for(let i=0;i<=40;i++){
    fly(camera,book,id,.213+.39*i/40,1,2);
    camera.updateMatrixWorld();
    assert.ok(camera.matrixWorld.elements.every(Number.isFinite));
    assert.ok(camera.position.y>1);
    if(i===0)start.copy(camera.position);
  }
  assert.ok(start.distanceTo(camera.position)>1);
});
