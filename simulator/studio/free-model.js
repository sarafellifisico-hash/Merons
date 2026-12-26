/* Declarative free-scene state: deterministic, portable, independent of the GPU. */
(function(root){
'use strict';
const types={compalpha:'Compalpha',triad:'Tríade Alpha',metalpha:'Metalpha',meron:'Méron',sphere:'Esfera',cube:'Cubo',plate:'Placa',cylinder:'Cilindro',cone:'Cone',plane:'Plano',torus:'Toro',point:'Ponto',arrow:'Seta'};
const meronic=t=>['compalpha','triad','metalpha','meron'].includes(t);
const clone=x=>JSON.parse(JSON.stringify(x)), clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const vec=(x=0,y=x,z=x)=>[x,y,z], color=v=>typeof v==='string'&&/^#[\da-f]{6}$/i.test(v);
const range=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const defaults=()=>({background:'#050b17',ambient:0.65,light:1.25,grid:false,distance:12,target:[0,0,0],objects:[]});
function createObject(type,id,position=[0,0,0]){
 if(!Object.hasOwn(types,type))throw Error('Tipo de objeto inválido.');
 return {id,type,name:types[type],mass:5,meridians:12,base:{position:[...position],rotation:vec(),scale:type==='plate'?[2,2,.12]:vec(1),opacity:1,ciOpacity:1,ciLevels:[1,1,1,1,1,1],layers:meronic(type)?3:0,axes:meronic(type),faces:type!=='compalpha'&&type!=='triad',edges:true,visible:true,color:meronic(type)?'#ffffff':'#81bce4'},keys:[]};
}
const interpolate=(a,b,t)=>a+(b-a)*t;
function stateAt(o,time){
 let a={at:0,state:o.base},b=a;
 for(const k of [...o.keys].sort((x,y)=>x.at-y.at)){
  if(k.at<=time){a=k;b=k;}else{b=k;break;}
 }
 let p=b.at>a.at?clamp((time-a.at)/(b.at-a.at),0,1):0;
 if(b.ease==='hold')p=0;else if(b.ease!=='linear')p=p*p*(3-2*p);
 const result=clone(a.state);
 for(const k of ['position','rotation','scale','ciLevels'])result[k]=a.state[k].map((v,i)=>interpolate(v,b.state[k][i],p));
 for(const k of ['opacity','ciOpacity'])result[k]=interpolate(a.state[k],b.state[k],p);
 return result;
}
function keyAt(o,time,create=true){
 const t=Math.round(Math.max(0,time)*1000)/1000;
 if(!t)return {at:0,state:o.base,ease:'linear'};
 let k=o.keys.find(x=>Math.abs(x.at-t)<.0005);
 if(!k&&create){if(o.keys.length>=100)throw Error('Limite de 100 pontos por objeto.');k={at:t,ease:'smooth',state:stateAt(o,t)};o.keys.push(k);o.keys.sort((a,b)=>a.at-b.at);}
 return k;
}
function validateState(s){
 if(!s||!['position','rotation','scale'].every(k=>Array.isArray(s[k])&&s[k].length===3&&s[k].every(v=>range(v,...(k==='position'?[-2000,2000]:k==='rotation'?[-3600,3600]:[.005,100])))))throw Error('Transformação inválida.');
 if(!range(s.opacity,0,1)||!range(s.ciOpacity,0,1)||!Array.isArray(s.ciLevels)||s.ciLevels.length!==6||!s.ciLevels.every(v=>range(v,0,1))||!Number.isInteger(s.layers)||s.layers<0||s.layers>63||!color(s.color)||!['axes','faces','edges','visible'].every(k=>typeof s[k]==='boolean'))throw Error('Aparência de objeto inválida.');
}
function validate(f,seconds){
 if(!f||!color(f.background)||!range(f.ambient,0,3)||!range(f.light,0,4)||typeof f.grid!=='boolean'||!range(f.distance,.05,5000)||!Array.isArray(f.target)||f.target.length!==3||!f.target.every(v=>range(v,-2000,2000))||!Array.isArray(f.objects)||f.objects.length>80)throw Error('Configuração da cena livre inválida.');
 const ids=new Set();
 for(const o of f.objects){
  if(!o||typeof o.id!=='string'||o.id.length>100||ids.has(o.id)||!Object.hasOwn(types,o.type)||typeof o.name!=='string'||o.name.length>80||!Number.isInteger(o.mass)||o.mass<1||o.mass>303||![12,18,24,36].includes(o.meridians)||!Array.isArray(o.keys)||o.keys.length>100)throw Error('Objeto inválido.');
  ids.add(o.id);validateState(o.base);const times=new Set();
  for(const k of o.keys){if(!k||!range(k.at,.001,seconds)||times.has(k.at)||!['linear','smooth','hold'].includes(k.ease))throw Error('Ponto de animação inválido.');times.add(k.at);validateState(k.state);}
 }
 return f;
}
const minTime=f=>Array.isArray(f?.objects)?Math.max(0,...f.objects.flatMap(o=>Array.isArray(o?.keys)?o.keys.map(k=>Number.isFinite(k?.at)?k.at:0):[])):0;
function ciAvailable(o){return meronic(o.type)&&(o.type!=='meron'||o.mass<=69);}
function extent(o,s){
 let r=o.type==='point'?.1:o.type==='arrow'?1.2:o.type==='meron'?Math.max(2,Math.cbrt(o.mass)*2):o.type==='metalpha'?1:o.type==='triad'?1:o.type==='compalpha'?.3:1.8;
 if(ciAvailable(o))for(let i=0;i<6;i++)if(s.layers&(1<<i)&&s.ciOpacity*s.ciLevels[i]>0)r=Math.max(r,2*[.464,1,12,24,48,96][i]+(o.type==='meron'?Math.cbrt(o.mass)*2:o.type==='compalpha'?0:1));
 return r*Math.max(...s.scale);
}
const api={types,meronic,defaults,createObject,stateAt,keyAt,minTime,validate,ciAvailable,extent};
if(typeof module!=='undefined')module.exports=api;else root.StudioFreeModel=api;
})(typeof window!=='undefined'?window:globalThis);
