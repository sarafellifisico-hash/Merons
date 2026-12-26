/* Declarative editor: no code execution, no simulator DOM commands.
   All times are seconds relative to a shot, shared by preview and export. */
(function(root){
'use strict';
const F=root.StudioFreeModel||(typeof module!=='undefined'?require('./free-model.js'):null);
const clone=x=>JSON.parse(JSON.stringify(x)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const lerp=(a,b,t)=>a+(b-a)*t, smooth=t=>t*t*(3-2*t);
const bool=(label,def)=>({label,type:'bool',def}), num=(label,min,max,step,def,animate=true)=>({label,type:'number',min,max,step,def,animate}),
 opt=(label,options,def)=>({label,type:'select',options,def});
const fields={
 builder:{mass:num('Quantidade de Metalphas',1,69,1,1),layers:{label:'Círculos de interação (CI)',type:'layers',def:3},axes:bool('Eixos Alpha',true),faces:bool('Faces cuboctaédricas',true),edges:bool('Arestas',true),triads:bool('Tríades Alpha',true),opacity:num('Opacidade dos CI',0,1,.05,1),meridians:opt('Meridianos',[[12,'12'],[18,'18'],[24,'24'],[36,'36']],18)},
 rotating:{mode:opt('Interação',[['attraction','Atração'],['repulsion','Repulsão']],'attraction'),distance:num('Distância (Md)',1,96,.5,1),opacity:num('Opacidade dos CI',0,1,.05,1),axes:bool('Eixos Alpha',true),motion:bool('Giro aparente',true)},
 diagrams:{mode:opt('Diagrama',[['compalphas','Dois Compalphas'],['magnets','Ímãs'],['triad','Tríade Alpha']],'compalphas'),amplitude:num('Amplitude (°)',0,60,1,20),frequency:num('Frequência (Hz)',.1,8,.1,.6),motion:bool('Oscilação',true)},
 cyclical:{amplitude:num('Amplitude (°)',0,70,1,20),frequency:num('Frequência (Hz)',.1,8,.1,.6),motion:bool('Oscilação',true)},
 current:{mode:opt('Corrente',[['ac','AC'],['dc+','DC positiva'],['dc-','DC negativa']],'ac'),rpm:num('Rotação (RPM)',0,120,1,36),amplitude:num('Amplitude máxima (°)',0,90,1,45),motion:bool('Rotor em movimento',true)},
 slit:{mode:opt('Ponto na tela',[['1','1'],['2','2'],['3','3'],['all','Todos']],'all'),amplitude:num('Amplitude (°)',0,70,1,8),frequency:num('Frequência (Hz)',.1,8,.1,6),opacity:num('Opacidade dos CI',0,.7,.05,.30),axes:bool('Eixos Alpha',true),circles:bool('Círculos de interação',true),slit1:bool('Fenda S1 aberta',true),slit2:bool('Fenda S2 aberta',true),representation:opt('Representação',[['simple','Simples'],['realistic','Metalphas']],'simple'),motion:bool('Oscilação',true)},
 foundations:{},card:{}
};
const assemblyFields={count:num('Quantidade de Compalphas',1,12,1,1),layers:fields.builder.layers,axes:fields.builder.axes,faces:fields.builder.faces,edges:fields.builder.edges};
const structuralFields={mass:num('Quantidade de Metalphas',1,303,1,1,false),axes:fields.builder.axes,faces:fields.builder.faces,edges:fields.builder.edges,triads:fields.builder.triads};
const magnetFields={mode:opt('Campo',[['diffuse','CMD · difuso'],['aligned','CMC · alinhado']],'diffuse'),gap:num('Separação (cm)',.1,48,.1,12),opacity:num('Opacidade dos CI',0,1,.05,.1),bodyOpacity:num('Opacidade dos corpos',0,1,.05,1)};
const bodyFields={gap:num('Separação (Md)',0,120,1,44),opacity:num('Opacidade MC',0,1,.05,.8),exOpacity:num('Opacidade ExC',0,1,.05,.1),bodyOpacity:num('Opacidade dos corpos',0,1,.05,.15),circles:bool('CEx',true)};
function definitions(s){
 if(s.scene==='builder'){
  if(s.editMode==='assembly')return assemblyFields;
  if(s.editMode==='structure')return structuralFields;
  if(s.editMode==='magnet')return magnetFields;
  if(s.editMode==='bodies')return bodyFields;
  if(s.editMode==='growth')return fields.builder;
  if(s.editMode==='compare')return {mass:num('Quantidade de Metalphas',10,69,1,23,false),axes:bool('Eixos Alpha',true)};
  return {};
 }
 return fields[s.scene]||{};
}
function initial(s,k,def){
 if(s.initial&&Object.hasOwn(s.initial,k))return s.initial[k];
 if(k==='layers'&&Array.isArray(s.layers))return s.layers.reduce((n,i)=>n|(1<<i),0);
 if(k==='distance'&&Array.isArray(s.distance))return s.distance[0];
 if(k==='count'&&s.from)return s.from;
 return s[k]??def.def;
}
function validValue(v,d){
 if(d.type==='bool')return typeof v==='boolean';
 if(d.type==='layers')return Number.isInteger(v)&&v>=0&&v<=63;
 if(d.type==='select')return d.options.some(([x])=>x===v);
 return finite(v)&&v>=d.min&&v<=d.max&&(d.step!==1||Number.isInteger(v));
}
const sorted=a=>[...a].sort((a,b)=>a.at-b.at);
function keyState(s,local,base){
 if(!s.cameraKeys?.length)return base;
 const keys=sorted(s.cameraKeys); let a=keys[0],b=a;
 for(const k of keys){if(k.at<=local){a=k;b=k;}else{b=k;break;}}
 if(local<=keys[0].at)a=b=keys[0];
 let p=b.at>a.at?clamp((local-a.at)/(b.at-a.at),0,1):0;
 if(b.ease==='hold')p=0;else if(b.ease!=='linear')p=smooth(p);
 return {...base,yaw:lerp(a.yaw,b.yaw,p),pitch:lerp(a.pitch,b.pitch,p),zoom:lerp(a.zoom,b.zoom,p),panX:lerp(a.panX,b.panX,p),panY:lerp(a.panY,b.panY,p)};
}
// Numeric events tween from the state at the event time, not from a previous
// rendered frame; seeking backwards produces exactly the same geometry.
// For mass/count, expose an integer canonical target and arrival fraction.
function eventSample(s,local,base){
 if(!s.editMode&&!Array.isArray(s.events))return base;
 const defs=definitions(s),state={...base};let capacity=1,arrival=null;
 for(const [k,d] of Object.entries(defs)){
  const orig=initial(s,k,d);let value=orig,prev=null;
  const ev=sorted((s.events||[]).filter(e=>e.kind===k));
  const getAt=t=>{
   if(!prev)return orig;
   const p=prev.duration?clamp((t-prev.at)/prev.duration,0,1):1;
   return d.type==='number'&&d.animate&&prev.duration?lerp(prev.from,prev.value,smooth(p)):prev.value;
  };
  for(const e of ev){if(e.at>local)break;const from=getAt(e.at);prev={...e,from};}
  value=getAt(local);
  if(k==='mass'||k==='count'){
   capacity=Math.max(capacity,orig,...ev.map(e=>e.value));
   if(prev?.duration&&prev.value>prev.from&&local<prev.at+prev.duration&&d.animate){
    const x=lerp(prev.from,prev.value,clamp((local-prev.at)/prev.duration,0,1));
    const n=Math.min(prev.value,Math.floor(x)+1),p=clamp(x-(n-1),0,1);
    arrival={kind:k,from:n-1,to:n,progress:smooth(p)};value=n;
   }else value=Math.round(value);
  }
  if(k==='layers')state.layers=Array.from({length:6},(_,i)=>i).filter(i=>value&(1<<i));
  else state[k]=value;
 }
 // Deterministic phase integration across motion toggles and rate changes.
 if(Object.hasOwn(defs,'motion')){
  let phase=0,t0=0,on=initial(s,'motion',defs.motion);
  const rateKey=defs.frequency?'frequency':defs.rpm?'rpm':null;
  let rate=rateKey?initial(s,rateKey,defs[rateKey]):1, cycles=0;
  const rateEvents=sorted((s.events||[]).filter(e=>e.kind===rateKey));
  function integral(a,b){
   let area=0,j=0,cursor=a,prev=rate,ramp=null;
   function at(t){if(!ramp)return prev;const p=clamp((t-ramp.at)/ramp.duration,0,1);return lerp(ramp.from,ramp.value,smooth(p));}
   function segment(x,y){if(y<=x)return 0;if(!ramp)return prev*(y-x);
    const end=ramp.at+ramp.duration,stop=Math.min(y,end),F=t=>{const p=clamp((t-ramp.at)/ramp.duration,0,1);return ramp.duration*(ramp.from*p+(ramp.value-ramp.from)*(p*p*p-.5*p*p*p*p));};
    return (stop>x?F(stop)-F(x):0)+Math.max(0,y-Math.max(x,end))*ramp.value;}
   for(const e of rateEvents){if(e.at>b)break;if(e.at>cursor){area+=segment(cursor,e.at);cursor=e.at;}const from=at(e.at);prev=e.value;ramp=e.duration?{...e,from}:null;}
   return area+segment(cursor,b);
  }
  for(const e of sorted((s.events||[]).filter(x=>x.kind==='motion'))){if(e.at>local)break;if(on){phase+=Math.max(0,e.at-t0);cycles+=integral(t0,e.at);}t0=e.at;on=e.value;}
  if(on){phase+=Math.max(0,local-t0);cycles+=integral(t0,local);}
  state.motionTime=phase;state.motionCycles=cycles/(rateKey==='rpm'?60:1);
 }
 if(s.editMode==='growth'||s.editMode==='assembly'){state.capacity=capacity;state.arrival=arrival;}
 state.editMode=s.editMode;
 return state;
}
function audioClips(s){
 if(Array.isArray(s.audioClips))return s.audioClips;
 return s.audio?[{...s.audio,at:0,label:s.cue?.text||'Narration'}]:[];
}
function textClips(s){
 if(Array.isArray(s.textClips))return s.textClips;
 return s.cue?.text?[{at:s.cue.start,length:s.cue.end-s.cue.start,text:s.cue.text,kind:'subtitle'}]:[];
}
function audioPlan(rows,range){
 return rows.flatMap(({s,start,end})=>audioClips(s).flatMap(a=>{
  const begin=start+(a.at||0),from=Math.max(begin,range.start),skip=from-begin;
  const duration=Math.min(a.length-skip,end-from,range.end-from);
  const clip={src:a.src,offset:a.offset+skip,when:from-range.start,duration};
  if(a.gain!==undefined)clip.gain=a.gain;
  return duration>0?[clip]:[];
 }));
}
function activeText(s,t){
 const active=textClips(s).filter(c=>t>=c.at&&t<=c.at+c.length);
 return {subtitle:active.filter(c=>c.kind!=='title').map(c=>c.text).join('\n'),title:active.filter(c=>c.kind==='title').at(-1)?.text};
}
function validate(s,safeSrc){
 if(s.scene==='free')F.validate(s.free,s.seconds);else if(s.free!==undefined)throw Error('Cena livre inválida.');
 const d=definitions(s);
 if(s.editMode!==undefined){
  if(s.scene!=='builder'||!['growth','assembly','structure','compare','magnet','bodies'].includes(s.editMode)||s.growthFlight||s.ciExpansion||s.isomerComparison)throw Error('Modo de cena inválido.');
 }
 if(s.initial!==undefined){
  if(!s.initial||Array.isArray(s.initial)||typeof s.initial!=='object')throw Error('Estado inicial inválido.');
  for(const [k,v] of Object.entries(s.initial))if(!d[k]||!validValue(v,d[k]))throw Error('Parâmetro inicial inválido: '+k);
 }
 if(s.cameraKeys!==undefined){
  if(!Array.isArray(s.cameraKeys)||s.cameraKeys.length>100||!s.cameraKeys.length)throw Error('Pontos de câmera inválidos.');
  for(const k of s.cameraKeys){
   if(!finite(k.at)||k.at<0||k.at>s.seconds||!finite(k.yaw)||Math.abs(k.yaw)>Math.PI*8||!finite(k.pitch)||Math.abs(k.pitch)>1.56||!finite(k.zoom)||k.zoom<.1||k.zoom>8||!finite(k.panX)||Math.abs(k.panX)>1||!finite(k.panY)||Math.abs(k.panY)>1||!['smooth','linear','hold'].includes(k.ease))throw Error('Ponto de câmera inválido.');
  }
 }
 if(s.events!==undefined){
  if(!Array.isArray(s.events)||s.events.length>200)throw Error('Eventos inválidos.');
  for(const e of s.events){
   const f=d[e.kind];
   if(!f||!validValue(e.value,f)||!finite(e.at)||!finite(e.duration)||e.at<0||e.duration<0||e.at+e.duration>s.seconds+.001||(!f.animate&&e.duration>0))throw Error('Evento inválido: '+e.kind);
  }
 }
 if(s.audioClips!==undefined){
  if(!Array.isArray(s.audioClips)||s.audioClips.length>100)throw Error('Trilha de narração inválida.');
  for(const a of s.audioClips)if(!safeSrc(a.src)||!finite(a.at)||!finite(a.offset)||!finite(a.length)||a.at<0||a.offset<0||a.length<=0||a.at+a.length>s.seconds+.001||(a.gain!==undefined&&(!finite(a.gain)||a.gain<0||a.gain>2)))throw Error('Trecho de narração inválido.');
 }
 if(s.textClips!==undefined){
  if(!Array.isArray(s.textClips)||s.textClips.length>100)throw Error('Trilha de texto inválida.');
  for(const c of s.textClips)if(!finite(c.at)||!finite(c.length)||c.at<0||c.length<=0||c.at+c.length>s.seconds+.001||typeof c.text!=='string'||c.text.length>1800||!['subtitle','title'].includes(c.kind))throw Error('Trecho de texto inválido.');
 }
 return s;
}
function sceneTemplate(scene,mode){
 const camera={yaw:[.72,1.1],pitch:[.32,.32],zoom:[1,1]};
 const s={scene,name:'New scene',caption:'',seconds:10,transition:'cut',...camera};
 if(scene==='builder'){
  s.editMode=mode||'growth';s.mass=1;s.from=1;s.count=1;
  s.name={growth:'Meronic growth',assembly:'Build a Metalpha',structure:'Meronic structure · up to 303',compare:'Compare Meronic isomers',magnet:'Magnetism and gravity',bodies:'Interaction between bodies'}[s.editMode];
 }
 if(scene==='rotating')Object.assign(s,{name:'Rotating Interaction',mode:'attraction',distance:[1,1]});
 if(scene==='diagrams')Object.assign(s,{name:'Cyclical Interaction diagram',mode:'compalphas',frequency:.6,amplitude:20});
 if(scene==='cyclical')Object.assign(s,{name:'Cyclical Interaction laboratory',frequency:.6,amplitude:20});
 if(scene==='current')Object.assign(s,{name:'Cyclic Current',mode:'ac',rpm:36});
 if(scene==='slit')Object.assign(s,{name:'Double Slit',mode:'all'});
 if(scene==='free')Object.assign(s,{name:'Cena livre',free:F.defaults(),yaw:[.65,.65],pitch:[.28,.28],zoom:[1,1]});
 if(scene==='card')s.name='TUIDG — The Universe as Immaterial Geometry';
 s.initial=Object.fromEntries(Object.entries(definitions(s)).map(([key,d])=>[key,initial(s,key,d)]));
 if(scene==='builder'&&mode==='compare')s.initial.mass=23;
 s.events=[];return s;
}
function convert(s,mode){
 const t=sceneTemplate(s.scene,mode),next={...t,seconds:s.seconds,name:s.name,caption:s.caption,transition:s.transition,yaw:s.yaw||t.yaw,pitch:s.pitch||t.pitch,zoom:s.zoom||t.zoom};
 for(const k of ['audio','cue','audioClips','textClips','cameraKeys','zoomAdjust','angleAdjust','voiceNeedsUpdate'])if(s[k]!==undefined)next[k]=clone(s[k]);
 for(const [k,d] of Object.entries(definitions(next))){let v=initial(s,k,d);if(k==='mass'&&s.growthFlight)v=s.mass;if(validValue(v,d))next.initial[k]=v;}
 return next;
}
function voiceLibrary(presets){
 const list=[],keys=new Set();
 for(const p of Object.values(presets))for(const s of p.shots)for(const a of audioClips(s)){
  const key=[a.src,a.offset,a.length].join(':');if(keys.has(key))continue;keys.add(key);
  list.push({...a,text:s.cue?.text||a.label||s.name,title:s.name,source:p.name});
 }
 return list;
}
function shotMin(s){
 return Math.max(2,Math.ceil(Math.max(F.minTime(s.free),...audioClips(s).map(a=>(a.at||0)+a.length),...(s.textClips||[]).map(c=>c.at+c.length),...(s.cameraKeys||[]).map(k=>k.at),...(s.events||[]).map(e=>e.at+e.duration))));
}
const api={clone,clamp,definitions,initial,validValue,keyState,eventSample,audioClips,textClips,audioPlan,activeText,validate,sceneTemplate,convert,voiceLibrary,shotMin};
if(typeof module!=='undefined')module.exports=api;else root.StudioEditor=api;
})(typeof window!=='undefined'?window:globalThis);
