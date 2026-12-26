const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),cp=require('node:child_process');
const F=require('../studio/free-model.js'),E=require('../studio/editor-model.js'),T=require('../studio/timeline.js'),native=require('../studio/free-native.js'),THREE=require('../vendor/three-r128.js');
require('../core/meronic-core.js');
test('free shot starts empty, integrates into Studio validation and timeline, preserves old presets',()=>{
 const s=E.sceneTemplate('free');assert.deepEqual(s.free.objects,[]);assert.equal(T.sceneNames.free,'Cena livre');assert.doesNotThrow(()=>E.validate(s,()=>true));
 const a=F.createObject('metalpha','a');s.free.objects.push(a);F.keyAt(a,5).state.position=[10,0,0];F.keyAt(a,8).state.rotation=[0,180,0];
 assert.equal(F.stateAt(a,2.5).position[0],5);assert.equal(F.stateAt(a,5).position[0],10);assert.equal(F.stateAt(a,0).position[0],0);assert.equal(F.stateAt(a,6.5).rotation[1],90);
 assert.equal(E.shotMin(s),8);assert.equal(T.sample([s],3).local,3);assert.doesNotThrow(()=>E.validate(JSON.parse(JSON.stringify(s)),()=>true));
 assert.throws(()=>F.validate({...s.free,objects:[a,a]},10));assert.throws(()=>F.validate(s.free,7));
 a.keys[0].ease='hold';assert.equal(F.stateAt(a,4.9).position[0],0);assert.equal(F.stateAt(a,5).position[0],10);
 assert.equal(T.duration(T.presetShots('meronicGrowthLong')),476);
});
test('native topology snapshot matches Builder and uses 303 actual placements',()=>{
 cp.execFileSync(process.execPath,[path.join(__dirname,'tools/generate-free-native.cjs'),'--check']);
 assert.equal(native.growth.length,303);assert.equal(native.faces.length,14);assert.equal(native.triads.flat().length,12);
});
test('free renderer creates exact native CI families, independent objects and deterministic camera frames',()=>{
 let frame,draws=0;
 class Renderer{
  constructor(){this.domElement={width:0,height:0};} setPixelRatio(){} setSize(w,h){this.domElement.width=w;this.domElement.height=h;} render(scene,camera){scene.updateMatrixWorld(true);frame={scene,camera};}
 }
 const root={StudioFreeModel:F,StudioFreeNative:native,MeronicCore:globalThis.MeronicCore,THREE:{...THREE,WebGLRenderer:Renderer}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../studio/free-render.js'),'utf8'),{window:root});
 const R=root.StudioFreeRenderer,ctx={canvas:{width:960,height:540},drawImage(){draws++;}};
 const s=E.sceneTemplate('free');const ca=F.createObject('compalpha','ca'),meron=F.createObject('meron','m',[3,0,0]);meron.mass=2;
 s.free.objects.push(ca,meron);F.keyAt(ca,5).state.position=[2,3,4];F.keyAt(ca,5).state.rotation=[0,90,0];
 R.renderAt(T.sample([s],2.5),ctx);assert.equal(draws,1);
 const groups=frame.scene.children.filter(x=>x.isGroup);assert.equal(groups.length,2);assert.deepEqual(groups[0].position.toArray(),[1,1.5,2]);assert.equal(groups[0].children.filter(x=>x.isLineSegments).length,4);
 const ci=groups[0].children.slice(-2);assert.equal(ci[0].geometry.attributes.position.count,12*40*2);ci[1].geometry.computeBoundingSphere();assert.ok(ci[1].geometry.boundingSphere.radius>1.9);
 const points=groups[1].children.find(x=>x.isPoints);assert.equal(points.geometry.attributes.position.count,21);
 R.renderAt(T.sample([s],0),ctx);assert.deepEqual(groups[0].position.toArray(),[0,0,0]);R.renderAt(T.sample([s],2.5),ctx);assert.deepEqual(groups[0].position.toArray(),[1,1.5,2]);
 assert.ok(R.project('ca'));assert.ok(R.fit(s.free,2.5).distance>0);
 s.free.objects.pop();R.renderAt(T.sample([s],0),ctx);assert.equal(frame.scene.children.filter(x=>x.isGroup).length,1);
 const primitive=F.createObject('sphere','sphere');s.free.objects.push(primitive);R.renderAt(T.sample([s],0),ctx);assert.equal(frame.scene.children.filter(x=>x.isGroup).length,2);
});
