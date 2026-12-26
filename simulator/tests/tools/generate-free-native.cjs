const fs=require('node:fs'),path=require('node:path'),THREE=require('../../vendor/three-r128.js');
require('../../core/meronic-core.js');
const src=fs.readFileSync(path.join(__dirname,'../../scenes/builder-04.js'),'utf8');
const base=src.slice(src.indexOf('const rawVertices ='),src.indexOf('// Single source of truth for the six conceptual IC diameters.'));
const plan=src.slice(src.indexOf('function growthPositionKey('),src.indexOf('// === STABLE MERONIC ISOMERS'));
const native=new Function('THREE','MeronicCore',base+'\nconst MAX_MERON_COUNT=303;\n'+plan+'\nreturn {triades,cuboFaces,MERON_GROWTH,simulateGrowthPlan};')(THREE,globalThis.MeronicCore);
const round=x=>Math.round(x*1e8)/1e8;
const data={triads:native.triades.map(t=>t.indices),faces:native.cuboFaces.map(f=>f.indices),growth:native.simulateGrowthPlan(native.MERON_GROWTH).map(s=>[...s.position.toArray(),...s.quaternion.toArray()].map(round))};
const output='/* Generated from the native Builder by simulator/tests/tools/generate-free-native.cjs. */\n(function(root){const data='+JSON.stringify(data)+';if(typeof module!==\'undefined\')module.exports=data;else root.StudioFreeNative=data;})(typeof window!==\'undefined\'?window:globalThis);\n';
const dest=path.join(__dirname,'../../studio/free-native.js');
if(process.argv.includes('--check')){if(fs.readFileSync(dest,'utf8')!==output)throw Error('Native geometry snapshot needs regeneration.');}
else fs.writeFileSync(dest,output);
