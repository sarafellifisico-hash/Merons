/* Visual editor. Shared Studio state is deliberately sampled by the same
   deterministic timeline for preview, live recording and offline rendering. */
'use strict';
(()=>{
const layers=['IMC','MC','IMoC','MoC','IExC','ExC'],colors=['#fff','#438cff','#45df71','#ffe159','#ff9d46','#ff5050'];
let ttsJob=null,ttsVoice='en_US-ryan-medium',ttsStyle='alien',ttsIntensity=100;
try{const v=localStorage.getItem('tuidg-tts-voice');if(CSNarration.voices.some(x=>x[0]===v))ttsVoice=v;const style=localStorage.getItem('tuidg-tts-style');if(['alien','natural'].includes(style))ttsStyle=style;const n=localStorage.getItem('tuidg-tts-intensity');if(n!==null&&Number.isFinite(+n))ttsIntensity=Math.max(0,Math.min(150,+n));}catch{}
let tab='scene',library='scenes',zoomTimeline=0,history=[],future=[],lastSnapshot='',savedSnapshot='',projectId=null,projectName='',voiceSource=null,voiceVersion=0,initializing=true;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const btn=(name,fn,cls)=>{const b=el('button',cls,name);b.type='button';b.onclick=fn;return b;};
const grid=()=>el('div','field-grid');
const card=(title)=>{const c=el('div','editor-card');c.append(el('h3','',title));return c;};
const note=t=>el('p','note',t);
const local=()=>Math.max(0,Math.min(current().seconds-.001,position-startOf(selected)));
const round=x=>Math.round(x*100)/100;
const degrees=x=>Math.round((x||0)*180/Math.PI*10)/10;
const radians=x=>x*Math.PI/180;
const name=()=>$('project-name').value.trim()||'Novo documentário';
const payload=()=>({format:'TUIDG-Cinematic-Studio',version:3,name:name(),shots:copy(shots),resolution:resolution.value,fps:fps.value,exportMode:$('export-mode').value,exportFormat:$('export-format').value,narration:$('narration').checked,subtitles:$('subtitles').checked,titles:$('titles').checked});
const snapshot=()=>JSON.stringify({name:name(),shots});
function changed(){
 if(initializing||busy())return;
 const next=snapshot();if(lastSnapshot&&next!==lastSnapshot){history.push(lastSnapshot);if(history.length>20)history.shift();future=[];}lastSnapshot=next;saveLabel();
}
function saveLabel(){const dirty=snapshot()!==savedSnapshot;$('save-state').textContent=dirty?'Alterações não salvas':'Sem alterações';$('undo').disabled=busy()||!history.length;$('redo').disabled=busy()||!future.length;}
function restore(s){const q=JSON.parse(s);initializing=true;shots=q.shots;$('project-name').value=q.name;selected=Math.min(selected,shots.length-1);position=clamp(position,startOf(selected),startOf(selected)+current().seconds-.001);lastSnapshot=s;drawList();inspector();preview();initializing=false;saveLabel();}
$('undo').onclick=()=>{if(history.length&&!busy()){future.push(snapshot());restore(history.pop());}};
$('redo').onclick=()=>{if(future.length&&!busy()){history.push(snapshot());restore(future.pop());}};
const placeholder=el('option','','Escolher documentário pronto…');placeholder.value='';placeholder.disabled=true;sequence.prepend(placeholder);
function loaded(title,id=null,saved=true){initializing=true;projectId=id;projectName=title;sequence.value='';$('project-name').value=title;history=[];future=[];lastSnapshot=snapshot();savedSnapshot=saved?lastSnapshot:'';initializing=false;saveLabel();}
function jump(i,at=0,panel){
 if(busy())return;selected=i;position=startOf(i)+clamp(at,0,Math.max(0,shots[i].seconds-.001));if(panel)selectTab(panel);drawList();inspector();preview();
}
function selectTab(t){if(t==='objects'&&current()?.scene!=='free')t='scene';tab=t;document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==t);document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));document.querySelector('.screen').classList.toggle('camera-edit',t==='camera'&&current()?.scene!=='card');document.querySelector('.screen').classList.toggle('object-edit',t==='objects'&&current()?.scene==='free');$('free-marker').hidden=true;}
$('inspector-tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){selectTab(b.dataset.tab);renderInspector(current());preview();}};
function field(parent,label,val,def,fn){
 const box=el('div'),l=el('label','',label);let input;
 if(def.type==='bool'){
  l.className='inline-check';input=el('input');input.type='checkbox';input.checked=!!val;l.prepend(input);box.append(l);input.onchange=()=>fn(input.checked);
 }else if(def.type==='layers'){
  box.className='layers';box.append(el('span','note',label));layers.forEach((k,i)=>{const x=el('label'),c=el('input'),d=el('span','dot');d.style.background=colors[i];c.type='checkbox';c.checked=!!(val&(1<<i));x.append(c,d,document.createTextNode(k));box.append(x);c.onchange=()=>fn([...box.querySelectorAll('input')].reduce((v,cb,j)=>v|(cb.checked?1<<j:0),0));});
 }else{
  input=el(def.type==='select'?'select':'input');if(def.type==='select'){for(const [k,n] of def.options){const o=el('option','',n);o.value=k;input.append(o);}input.value=val;input.onchange=()=>fn(def.options.find(([v])=>String(v)===input.value)?.[0]);}
  else{input.type=def.type==='text'?'text':'number';if(def.type!=='text'){input.min=def.min;input.max=def.max;input.step=def.step??.1;}input.value=val;input.onchange=()=>{if(def.type==='text')fn(input.value);else {const v=+input.value;fn(clamp(Number.isFinite(v)?v:val,def.min,def.max));}};}
  l.append(input);box.append(l);
 }
 parent.append(box);return box;
}
const number=(p,label,v,min,max,step,f)=>field(p,label,v,{type:'number',min,max,step},f);
const choices=(p,label,v,options,f)=>field(p,label,v,{type:'select',options},f);
const set=(obj,key,v)=>{obj[key]=v;updateShot();};
function removeRow(list,i){list.splice(i,1);updateShot();}
const FM=StudioFreeModel,FR=StudioFreeRenderer;
let freeSelected=null,freeType='compalpha',freeDragAxis='free',freeDrag=null;
function freeObject(s){return s?.free?.objects.find(o=>o.id===freeSelected)||s?.free?.objects[0]||null;}
function freeId(){return crypto.randomUUID?.()||'obj-'+Date.now()+'-'+Math.random().toString(36).slice(2);}
function objectTime(){return Math.min(current().seconds,Math.round(local()*1000)/1000);}
function mutateObject(o,fn){
 try{const k=FM.keyAt(o,objectTime());fn(k.state);updateShot();}catch(e){status(e.message);}
}
function fitFree(s){Object.assign(s.free,FR.fit(s.free,local()));updateShot();}
function addFreeObject(s){
 if(s.free.objects.length>=80){status('Limite de 80 objetos por cena.');return;}
 const last=s.free.objects.at(-1),pos=last?FM.stateAt(last,local()).position.map((v,i)=>i===0?clamp(v+3,-2000,2000):v):[0,0,0];
 const o=FM.createObject(freeType,freeId(),pos);o.name=FM.types[freeType]+' '+(s.free.objects.filter(x=>x.type===freeType).length+1);s.free.objects.push(o);freeSelected=o.id;
 Object.assign(s.free,FR.fit(s.free,local()));updateShot();
}
function colorInput(h,label,value,apply){
 const row=el('label','free-color',label),input=el('input');input.type='color';input.value=value;input.setAttribute('aria-label',label);input.onchange=()=>apply(input.value);row.append(input);h.append(row);
}
function freeScenePanel(s,h){
 const f=s.free,c=card('Ambiente'),g=grid();colorInput(c,'Fundo',f.background,v=>set(f,'background',v));
 number(g,'Luz ambiente',f.ambient,0,3,.05,v=>set(f,'ambient',v));number(g,'Luz principal',f.light,0,4,.05,v=>set(f,'light',v));
 number(g,'Distância da câmera',f.distance,.05,5000,.1,v=>set(f,'distance',v));field(g,'Grade de referência',f.grid,{type:'bool'},v=>set(f,'grid',v));c.append(g);
 const row=el('div','free-vector');['X','Y','Z'].forEach((k,i)=>number(row,k,f.target[i],-2000,2000,.1,v=>{f.target[i]=v;updateShot();}));c.append(el('div','free-field-caption','Alvo da câmera (Md)'),row,btn('Enquadrar todos os objetos',()=>fitFree(s)),btn('Editar objetos',()=>{selectTab('objects');renderInspector(s);preview();},'primary'));h.append(c);
}
function selectionOverlay(s){
 const mark=$('free-marker'),o=freeObject(current());
 const p=s?.scene==='free'&&tab==='objects'&&!busy()&&o&&FR.project(o.id);
 if(!p||p.x<0||p.x>1||p.y<0||p.y>1){mark.hidden=true;return;}
 mark.style.left=100*p.x+'%';mark.style.top=100*p.y+'%';mark.firstElementChild.textContent=o.name;mark.hidden=false;
}
function freePanel(s){
 const h=$('free-editor');h.replaceChildren();if(s.scene!=='free')return;
 const f=s.free,o=freeObject(s);freeSelected=o?.id||null;
 const add=el('div','free-add');choices(add,'Objeto',freeType,Object.entries(FM.types),v=>freeType=v);add.append(btn('＋ Inserir',()=>addFreeObject(s),'primary'));h.append(add);
 const list=el('div','free-object-list');
 for(const a of f.objects){const b=btn(a.name,()=>{freeSelected=a.id;renderInspector(s);preview();},a.id===freeSelected?'on':'');b.append(el('small','',FM.types[a.type]));list.append(b);}
 h.append(list);
 if(!o){h.append(note('A cena está vazia. Escolha um objeto acima e clique em Inserir.'));return;}
 const c=card('Objeto selecionado');
 field(c,'Nome',o.name,{type:'text'},v=>set(o,'name',v.trim().slice(0,80)||FM.types[o.type]));
 const actions=el('div','row-buttons');actions.append(btn('Duplicar',()=>{if(f.objects.length>=80){status('Limite de 80 objetos.');return;}const x=copy(o);x.id=freeId();x.name=(o.name+' cópia').slice(0,80);x.base.position[0]=clamp(x.base.position[0]+2,-2000,2000);for(const k of x.keys)k.state.position[0]=clamp(k.state.position[0]+2,-2000,2000);f.objects.push(x);freeSelected=x.id;updateShot();}),btn('Excluir objeto',()=>{f.objects.splice(f.objects.indexOf(o),1);freeSelected=null;updateShot();},'danger'));c.append(actions);
 if(o.type==='meron')number(c,'Quantidade de Metalphas',o.mass,1,303,1,v=>{o.mass=Math.round(v);updateShot();});
 if(FM.ciAvailable(o))choices(c,'Meridianos',o.meridians,[[12,'12'],[18,'18'],[24,'24'],[36,'36']],v=>set(o,'meridians',v));
 if(o.type==='meron'&&o.mass>69)c.append(note('70–303 Metalphas: estrutura sem CI, como no Builder.'));
 h.append(c);
 const t=objectTime(),a=FM.stateAt(o,t),k=o.keys.find(k=>Math.abs(k.at-t)<.0005);
 const transform=card('Transformação · '+t.toFixed(2)+' s');transform.append(note(t===0?'Estado inicial.':'Alterações nesta posição criam ou atualizam um quadro-chave.'));
 for(const [key,label,min,max,step] of [['position','Posição (Md)',-2000,2000,.05],['rotation','Rotação (°)',-3600,3600,1],['scale','Escala',.005,100,.05]]){
  transform.append(el('div','free-field-caption',label));const row=el('div','free-vector');['X','Y','Z'].forEach((axis,i)=>(()=>{const box=number(row,axis,a[key][i],min,max,step,v=>mutateObject(o,state=>state[key][i]=v));box.querySelector('input').setAttribute('aria-label',label+' '+axis);})());transform.append(row);
 }
 choices(transform,'Arrastar no visor',freeDragAxis,[['free','Livre no plano da câmera'],['x','Eixo X'],['y','Eixo Y'],['z','Eixo Z']],v=>freeDragAxis=v);
 transform.append(note('Clique próximo ao centro do objeto para selecioná-lo; arraste para mover. Para orbitar, abra Câmera.'),btn('Enquadrar todos',()=>fitFree(s)));h.append(transform);
 const appearance=card('Aparência'),g=grid();
 colorInput(appearance,FM.meronic(o.type)?'Cor das faces':'Cor do objeto',a.color,v=>mutateObject(o,s=>s.color=v));
 field(g,'Visível',a.visible,{type:'bool'},v=>mutateObject(o,s=>s.visible=v));number(g,'Opacidade',a.opacity,0,1,.05,v=>mutateObject(o,s=>s.opacity=v));
 if(FM.meronic(o.type)){
  for(const [prop,label] of [['axes','Eixos Alpha'],['faces','Faces'],['edges','Arestas']])field(g,label,a[prop],{type:'bool'},v=>mutateObject(o,s=>s[prop]=v));
  if(FM.ciAvailable(o)){
   field(g,'Famílias de CI',a.layers,{type:'layers'},v=>mutateObject(o,s=>s.layers=v));
   number(g,'Opacidade geral dos CI',a.ciOpacity,0,1,.05,v=>mutateObject(o,s=>s.ciOpacity=v));
   const d=el('details');d.append(el('summary','','Opacidade por família'));for(let i=0;i<6;i++)number(d,layers[i],a.ciLevels[i],0,1,.05,v=>mutateObject(o,s=>s.ciLevels[i]=v));appearance.append(d);
  }
 }
 appearance.append(g);h.append(appearance);
 const keys=card('Animação do objeto');keys.append(el('p','free-current','Cursor · '+t.toFixed(2)+' s'+(k?' · quadro-chave':t===0?' · início':'')),btn('＋ Gravar quadro-chave no cursor',()=>{try{FM.keyAt(o,t);updateShot();}catch(e){status(e.message);}},'primary'));
 if(k)choices(keys,'Interpolação até este ponto',k.ease,[['smooth','Suave'],['linear','Linear'],['hold','Manter até o ponto']],v=>set(k,'ease',v));
 const points=el('div','free-points');points.append(btn('0.00 s · Estado inicial',()=>jump(selected,0,'objects'),t===0?'on':''));
 for(const x of o.keys){const row=el('div','free-point');row.append(btn(x.at.toFixed(2)+' s · '+({smooth:'Suave',linear:'Linear',hold:'Manter'}[x.ease]),()=>jump(selected,x.at,'objects'),x===k?'on':''),btn('×',()=>{o.keys.splice(o.keys.indexOf(x),1);updateShot();},'danger'));points.append(row);}
 keys.append(points,note('Mova o cursor e altere posição, rotação, escala ou aparência. O CS interpola entre pontos. Propriedades discretas mudam no instante do quadro-chave.'));h.append(keys);
}
canvas.addEventListener('pointerdown',e=>{
 if(tab!=='objects'||busy()||current().scene!=='free'||e.button!==0)return;
 const b=canvas.getBoundingClientRect(),id=FR.pick((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height,b.width/b.height);
 if(!id)return;freeSelected=id;const o=freeObject(current());freeDrag={x:e.clientX,y:e.clientY,o,position:FM.stateAt(o,objectTime()).position,key:null};canvas.setPointerCapture(e.pointerId);freePanel(current());selectionOverlay(shotSample());e.preventDefault();
});
canvas.addEventListener('pointermove',e=>{
 if(!freeDrag||busy())return;const d=freeDrag,dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.key&&Math.hypot(dx,dy)<3)return;
 try{d.key??=FM.keyAt(d.o,objectTime());const delta=FR.dragDelta(dx/canvas.clientWidth,dy/canvas.clientHeight,freeDragAxis);d.key.state.position=d.position.map((v,i)=>clamp(Math.round((v+delta[i])*1000)/1000,-2000,2000));preview();}catch(err){status(err.message);freeDrag=null;}
});
function endFreeDrag(){if(freeDrag){freeDrag=null;updateShot();}}
canvas.addEventListener('pointerup',endFreeDrag);canvas.addEventListener('pointercancel',endFreeDrag);

function sectionTitle(holder,title){holder.append(el('h3','',title));}
function initialPanel(s){
 const holder=$('edit-initial'),convert=$('convert-scene');holder.replaceChildren();convert.replaceChildren();
 if(s.scene==='free'){freeScenePanel(s,holder);return;}
 const defs=E.definitions(s),editable=s.editMode||Array.isArray(s.events);
 if(editable){
  $('parameters').hidden=true;const c=card('Estado inicial'),g=grid();
  for(const [key,d] of Object.entries(defs)){field(g,d.label,E.initial(s,key,d),d,v=>{s.initial??={};s.initial[key]=v;updateShot();});}
  if(Object.keys(defs).length){c.append(g);holder.append(c);}
 }else if(s.scene==='builder'||Object.keys(defs).length){
  const c=card('Transformar em cena editável');
  c.append(note('Preserve a cena original no documentário pronto. A conversão substitui a coreografia automática por parâmetros e eventos que você controla.'));
  const modes=s.scene==='builder'?[['growth','Crescimento com CI (1–69)'],['assembly','Montagem do Metalpha'],['structure','Estrutura (1–303)'],['compare','Comparar isômeros'],['magnet','Magnetismo e gravidade'],['bodies','Corpos']]:[[null,'Controles do simulador']];
  for(const [mode,label] of modes)c.append(btn(label,()=>{if(!confirm('Converter esta cópia da cena para edição livre? A coreografia pronta será substituída.'))return;shots[selected]=E.convert(s,mode);updateShot();}));
  convert.append(c);
 }
}
function atKey(s,at){const base=sample([s],Math.min(s.seconds,at));return {at:round(at),yaw:base.yaw??0,pitch:base.pitch??0,zoom:base.zoom??1,panX:base.panX??0,panY:base.panY??0,ease:'smooth'};}
function ensureCamera(s){if(!s.cameraKeys?.length){s.cameraKeys=[atKey(s,0),atKey(s,s.seconds)];}return s.cameraKeys;}
function materializeKey(s,at=local()){const keys=ensureCamera(s),t=round(at);let k=keys.find(k=>Math.abs(k.at-t)<.005);if(!k){k=atKey(s,t);keys.push(k);keys.sort((a,b)=>a.at-b.at);}return k;}
function cameraPanel(s){
 const h=$('camera-editor');h.replaceChildren();if(s.scene==='card'){h.append(note('Cartões de título não possuem câmera 3D.'));return;}
 if(s.scene==='diagrams')h.append(note('Diagrama 2D: ajuste distância e enquadramento. Órbita e inclinação não se aplicam.'));
 if(s.scene==='foundations')h.append(note('Nas cenas conceituais, os movimentos dependem da geometria escolhida.'));
 const c=card('Movimentos de câmera'),actions=el('div','row-buttons');
 for(const [label,type] of [['Fixa','fixed'],['Órbita','orbit'],['Aproximar','in'],['Afastar','out']].filter(x=>s.scene!=='diagrams'||x[1]!=='orbit'))actions.append(btn(label,()=>{
  const a=atKey(s,0),b={...a,at:s.seconds};if(type==='orbit')b.yaw=a.yaw+Math.PI/1.5;if(type==='in'){a.zoom=1.35;b.zoom=.65;}if(type==='out'){a.zoom=.65;b.zoom=1.35;}s.cameraKeys=[a,b];s.zoomAdjust=1;s.angleAdjust=0;updateShot();
 }));
 c.append(actions,note('Arraste a imagem para orbitar (ou Shift + arraste para enquadrar). Use a roda para aproximar/afastar. O ajuste cria um ponto no cursor.'),btn('＋ Ponto no cursor · '+local().toFixed(2)+' s',()=>{materializeKey(s);updateShot();},'primary'));h.append(c);
 const list=(s.cameraKeys||[]).slice().sort((a,b)=>a.at-b.at);
 for(const k of list){
  const d=card('Ponto · '+k.at.toFixed(2)+' s'),g=grid();d.querySelector('h3').append(btn('×',()=>{s.cameraKeys=s.cameraKeys.filter(x=>x!==k);if(!s.cameraKeys.length)delete s.cameraKeys;updateShot();}));
  d.append(btn('Ir para o ponto',()=>jump(selected,k.at,'camera')));
  number(g,'Tempo (s)',k.at,0,s.seconds,.1,v=>set(k,'at',round(v)));
  if(s.scene!=='diagrams'){number(g,'Órbita (°)',degrees(k.yaw),-1440,1440,1,v=>set(k,'yaw',radians(v)));number(g,'Inclinação (°)',degrees(k.pitch),-88,88,1,v=>set(k,'pitch',radians(v)));}
  number(g,'Distância ×',k.zoom,.1,8,.05,v=>set(k,'zoom',v));number(g,'Enquadrar X',k.panX,-1,1,.05,v=>set(k,'panX',v));number(g,'Enquadrar Y',k.panY,-1,1,.05,v=>set(k,'panY',v));
  choices(g,'Movimento',k.ease,[['smooth','Suave'],['linear','Linear'],['hold','Manter até o ponto']],v=>set(k,'ease',v));d.append(g);h.append(d);
 }
 if(list.length)h.append(btn('Restaurar trajetória original',()=>{delete s.cameraKeys;updateShot();}));
}
function eventsPanel(s){
 const h=$('events-editor');h.replaceChildren();const defs=E.definitions(s),entries=Object.entries(defs);
 if(!s.editMode&&!Array.isArray(s.events)){h.append(note('Para editar os eventos de uma cena pronta, transforme-a em cena editável na aba Cena.'),btn('Abrir aba Cena',()=>selectTab('scene')));return;}
 if(s.scene==='free'){h.append(note('Os eventos de uma cena livre são os quadros-chave dos objetos.'),btn('Abrir Objetos',()=>{selectTab('objects');renderInspector(s);preview();},'primary'));return;}
 if(!entries.length){h.append(note('Nesta cena, use os controles de câmera, voz e texto.'));return;}
 let kind=entries[0][0],value=E.initial(s,kind,defs[kind]),time=round(local()),span=0;
 const c=card('Adicionar evento'),g=grid(),opts=entries.map(([k,d])=>[k,d.label]),valHolder=el('div');valHolder.style.gridColumn='1 / -1';
 let durationHolder;
 function drawValue(){valHolder.replaceChildren();field(valHolder,defs[kind].label,value,defs[kind],v=>value=v);if(durationHolder)durationHolder.hidden=!defs[kind].animate;}
 choices(g,'Mudar',kind,opts,v=>{kind=v;value=E.initial(s,kind,defs[kind]);span=0;if(durationHolder)durationHolder.querySelector('input').value=0;drawValue();});
 number(g,'No instante (s)',time,0,Math.max(0,s.seconds-.01),.1,v=>time=v);durationHolder=number(g,'Transição (s)',span,0,s.seconds,.1,v=>span=v);g.append(valHolder);drawValue();
 c.append(g,note(s.scene==='builder'?'Ex.: câmera próxima aos 3 s, adicionar um Metalpha aos 4 s, mostrar dois novos CI aos 7 s.':'Escolha a propriedade, o instante da mudança e a duração da transição.'),btn('＋ Inserir evento',()=>{s.events??=[];s.events.push({kind,at:round(time),value,duration:defs[kind].animate?round(Math.min(span,s.seconds-time)):0});updateShot();},'primary'));h.append(c);
 (s.events||[]).slice().sort((a,b)=>a.at-b.at).forEach(e=>{
  const d=defs[e.kind];if(!d)return;const box=card(d.label+' · '+e.at.toFixed(2)+' s'),row=grid();box.querySelector('h3').append(btn('×',()=>removeRow(s.events,s.events.indexOf(e))));
  box.append(btn('Ir para o evento',()=>jump(selected,e.at,'events')));
  number(row,'Tempo (s)',e.at,0,Math.max(0,s.seconds-e.duration),.1,v=>set(e,'at',round(v)));if(d.animate)number(row,'Transição (s)',e.duration,0,s.seconds-e.at,.1,v=>set(e,'duration',round(v)));
  field(row,'Novo valor',e.value,d,v=>set(e,'value',v));box.append(row);h.append(box);
 });
}
function ownAudio(s){if(!s.audioClips){s.audioClips=copy(E.audioClips(s));delete s.audio;}return s.audioClips;}
function ownText(s){if(!s.textClips){s.textClips=copy(E.textClips(s));delete s.cue;}return s.textClips;}
function stopSample(){voiceVersion++;if(voiceSource){try{voiceSource.stop();}catch{}voiceSource=null;}}
async function listen(a){stopSample();const token=voiceVersion;try{await audioReady();const b=await bufferFor(a.src);if(token!==voiceVersion||busy())return;const src=audioCtx.createBufferSource(),gain=audioCtx.createGain();src.buffer=b;gain.gain.value=a.gain??1;src.connect(gain);gain.connect(audioBus);src.start(0,a.offset,Math.min(a.length,b.duration-a.offset));voiceSource=src;src.onended=()=>{if(voiceSource===src)voiceSource=null;gain.disconnect();};status('Ouvindo trecho da biblioteca · '+a.length.toFixed(1)+' s');}catch(e){status('Não foi possível ouvir: '+e.message);}}
function appendVoice(a,withText=true){
 const s=current(),at=round(local());if(at+a.length>600){status('A duração da cena ultrapassaria 600 s.');return;}
 ownAudio(s).push({src:a.src,offset:a.offset,length:a.length,at,gain:1,label:a.title||a.label||'Narração'});
 if(withText&&a.text)ownText(s).push({at,length:a.length,text:a.text,kind:'subtitle'});
 s.seconds=Math.max(s.seconds,Math.ceil(at+a.length));selectTab('voice');updateShot();
}
function markVoiceChanged(s){if(E.audioClips(s).length){ownAudio(s);s.voiceNeedsUpdate=true;}}
function ttsMessage(s){
 const n=CSNarration.subtitles(E.textClips(s)).length;
 if(!n)return 'Escreva primeiro uma legenda na aba Texto.';
 if(s.voiceNeedsUpdate&&E.audioClips(s).length)return '⚠ Legendas alteradas. Gere a voz novamente para atualizar a fala.';
 if(E.audioClips(s).some(a=>a.ttsVoice))return 'Voz sintetizada na trilha de áudio · '+(E.audioClips(s).some(a=>a.ttsStyle==='alien')?'Alien TUIDG':'Natural')+'. Use Ouvir para conferir.';
 return 'Gere um áudio novo a partir das legendas da cena.';
}
function refreshTtsState(s){for(const n of document.querySelectorAll('.tts-state-note')){n.textContent=ttsMessage(s);n.classList.toggle('tts-warning',!!s.voiceNeedsUpdate&&E.audioClips(s).length>0);}}
function ttsPanel(s){
 const c=card('Texto → voz'),g=grid(),box=el('div'),label=el('label','','Voz de síntese'),select=el('select');
 select.dataset.ttsVoice='1';for(const [id,title] of CSNarration.voices){const o=el('option','',title);o.value=id;select.append(o);}select.value=ttsVoice;
 select.onchange=()=>{ttsVoice=select.value;for(const item of document.querySelectorAll('[data-tts-voice]'))item.value=ttsVoice;try{localStorage.setItem('tuidg-tts-voice',ttsVoice);}catch{}};
 label.append(select);box.append(label);g.append(box);
 const styleBox=el('div'),styleLabel=el('label','','Estilo da voz'),style=el('select');style.dataset.ttsStyle='1';
 for(const [id,title] of [['alien','Alien TUIDG · grave e metálica'],['natural','Natural · sem efeito']]){const o=el('option','',title);o.value=id;style.append(o);}style.value=ttsStyle;styleLabel.append(style);styleBox.append(styleLabel);g.append(styleBox);c.append(g);
 const levelBox=el('div');levelBox.dataset.ttsIntensityBox='1';levelBox.hidden=ttsStyle!=='alien';const levelLabel=el('label','','Intensidade do efeito'),level=el('input');level.type='range';level.min=0;level.max=150;level.step=5;level.value=ttsIntensity;level.dataset.ttsIntensity='1';const readout=el('output','',ttsIntensity+'%');readout.dataset.ttsIntensityReadout='1';levelLabel.append(readout,level);levelBox.append(levelLabel);c.append(levelBox);
 style.onchange=()=>{ttsStyle=style.value;for(const item of document.querySelectorAll('[data-tts-style]'))item.value=ttsStyle;for(const item of document.querySelectorAll('[data-tts-intensity-box]'))item.hidden=ttsStyle!=='alien';try{localStorage.setItem('tuidg-tts-style',ttsStyle);}catch{}};
 level.oninput=()=>{ttsIntensity=+level.value;for(const item of document.querySelectorAll('[data-tts-intensity]'))item.value=ttsIntensity;for(const item of document.querySelectorAll('[data-tts-intensity-readout]'))item.textContent=ttsIntensity+'%';try{localStorage.setItem('tuidg-tts-intensity',String(ttsIntensity));}catch{}};
 const message=note(ttsMessage(s));message.classList.add('tts-state-note');message.classList.toggle('tts-warning',!!s.voiceNeedsUpdate&&E.audioClips(s).length>0);c.append(message);
 c.append(btn('Gerar / atualizar voz desta cena',()=>generateNarration(false),'primary'),btn('Gerar voz de todas as cenas com legendas',()=>generateNarration(true)));
 c.append(note('Alien TUIDG é um efeito de voz baseado no timbre original, ajustável em intensidade. A síntese ocorre no computador. A voz antiga é preservada até concluir; títulos não são falados.'));
 return c;
}
function ttsProgress(text,done,total){
 $('tts-progress').hidden=false;$('tts-stage').textContent=text;
 const p=$('tts-bar');p.max=Math.max(1,total);p.value=done;
 $('tts-count').textContent=done+' / '+total+' legendas';
}
$('cancel-tts').onclick=()=>{if(ttsJob){ttsJob.cancelled=true;CSNarration.cancel();$('cancel-tts').disabled=true;status('Cancelando geração de voz…');}};
async function generateNarration(all){
 if(busy()||ttsJob)return;
 const targets=(all?shots.map((s,i)=>({s,i})):[{s:current(),i:selected}]).map(x=>({...x,clips:copy(E.textClips(x.s||{}))})).filter(x=>x.s&&CSNarration.subtitles(x.clips).length);
 if(!targets.length){status('Adicione ou escreva uma legenda na aba Texto.');selectTab('text');return;}
 const existing=targets.filter(x=>E.audioClips(x.s).length).length;
 if(existing&&!confirm('Substituir a narração atual em '+existing+' cena(s)? As legendas serão sincronizadas com a nova voz; cenas poderão ser alongadas. É possível desfazer.'))return;
 if(all&&!existing&&!confirm('Gerar áudio para '+targets.length+' cenas com legendas?'))return;
 changed();stopSample();const voice=ttsVoice,style=ttsStyle,intensity=ttsIntensity,job=ttsJob={cancelled:false};preparing=true;viewVersion++;buttons();$('cancel-tts').disabled=false;
 const total=targets.reduce((n,x)=>n+CSNarration.subtitles(x.clips).length,0),updates=new Map();let done=0,size=0;
 ttsProgress('Preparando síntese de voz…',done,total);
 try{
  for(const {s,i,clips} of targets){
   const generated=[];
   for(const {c,index} of CSNarration.subtitles(clips)){
    if(job.cancelled)throw Error('Geração cancelada.');
    const title='Cena '+(i+1)+' de '+shots.length+' · ';
    ttsProgress(title+'Gerando fala…',done,total);
    const a=await CSNarration.synthesize(c.text,voice,msg=>{if(!job.cancelled)ttsProgress(title+msg,done,total);},style,intensity);
    if(job.cancelled)throw Error('Geração cancelada.');
    size+=a.src.length;if(size>60e6)throw Error('O áudio é muito grande para o projeto. Gere em partes.');
    generated.push({...a,index});done++;ttsProgress(title+'Fala gerada',done,total);
   }
   updates.set(i,CSNarration.align(s,clips,generated));
  }
  if(job.cancelled)throw Error('Geração cancelada.');
  const next=shots.map((s,i)=>updates.get(i)||s);
  if(JSON.stringify(next).length>65e6)throw Error('O projeto excederia o limite de importação. Gere em partes.');
  const localPosition=local();shots=next;position=startOf(selected)+Math.min(localPosition,current().seconds-.001);$('narration').checked=true;
  ttsJob=null;preparing=false;$('tts-progress').hidden=true;updateShot();status('Voz gerada e sincronizada · '+done+' legenda(s).');
 }catch(error){ttsJob=null;preparing=false;$('tts-progress').hidden=true;buttons();status('Narração preservada: '+error.message);}
}
function voicePanel(s){
 const h=$('voice-editor');h.replaceChildren();h.append(ttsPanel(s),note('Também é possível importar áudio ou usar gravações da biblioteca.'),btn('Selecionar narração na biblioteca',()=>{library='voices';drawLibrary();}));
 const clips=E.audioClips(s);
 clips.forEach((a,i)=>{
  const c=card(a.label?.slice(0,55)||'Narração '+(i+1)),g=grid(),access=()=>ownAudio(s)[i];
  c.querySelector('h3').append(btn('×',()=>removeRow(ownAudio(s),i)));const row=el('div','mini-actions');row.append(btn('Ouvir',()=>listen(a)),btn('Ir ao trecho',()=>jump(selected,a.at||0,'voice')),btn('Parar',stopSample));c.append(row);
  number(g,'Início na cena (s)',a.at||0,0,s.seconds-a.length,.1,v=>set(access(),'at',round(v)));
  number(g,'Início no áudio (s)',a.offset,0,Math.max(a.offset+a.length,600),.1,v=>set(access(),'offset',round(v)));
  number(g,'Duração (s)',a.length,.05,s.seconds-(a.at||0),.1,v=>set(access(),'length',round(v)));
  number(g,'Volume ×',a.gain??1,0,2,.05,v=>set(access(),'gain',v));c.append(g);h.append(c);
 });
}
function textPanel(s){
 const h=$('text-editor');h.replaceChildren();h.append(ttsPanel(s),note('Legendas são a fala da síntese; títulos aparecem apenas na imagem. Edite o texto em inglês ou português e gere a voz.'));
 h.append(btn('＋ Texto no cursor',()=>{const at=Math.min(round(local()),s.seconds-.01);markVoiceChanged(s);ownText(s).push({at,length:Math.min(4,s.seconds-at),text:'New subtitle',kind:'subtitle'});updateShot();},'primary'));
 E.textClips(s).forEach((a,i)=>{
  const c=card(a.kind==='title'?'Título':'Legenda'),g=grid(),access=()=>ownText(s)[i];
  const edit=(key,value)=>{if(a.kind==='subtitle'||(key==='kind'&&value==='subtitle'))markVoiceChanged(s);set(access(),key,value);};
  c.querySelector('h3').append(btn('×',()=>{if(a.kind==='subtitle')markVoiceChanged(s);removeRow(ownText(s),i);}));
  const t=el('textarea');t.value=a.text;t.maxLength=1800;
  t.oninput=()=>{if(a.kind==='subtitle')markVoiceChanged(s);access().text=t.value;refreshTtsState(s);};
  t.onchange=()=>{changed();drawList();refreshTtsState(s);preview();};
  c.append(t,btn('Ir ao texto',()=>jump(selected,a.at,'text')));
  const spoken=E.audioClips(s).find(v=>v.ttsText===a.text&&Math.abs((v.at||0)-a.at)<.011);
  if(spoken&&!s.voiceNeedsUpdate&&a.kind==='subtitle')c.append(btn('Ouvir a voz desta legenda',()=>listen(spoken)));
  number(g,'Início (s)',a.at,0,Math.max(0,s.seconds-a.length),.1,v=>edit('at',round(v)));
  number(g,'Duração (s)',a.length,.01,s.seconds-a.at,.1,v=>edit('length',round(v)));
  choices(g,'Tipo',a.kind,[['subtitle','Legenda'],['title','Título no vídeo']],v=>edit('kind',v));c.append(g);h.append(c);
 });
}
function renderInspector(s){if(!s)return;document.querySelector('[data-tab=objects]').hidden=s.scene!=='free';freePanel(s);initialPanel(s);cameraPanel(s);eventsPanel(s);voicePanel(s);textPanel(s);selectTab(tab);$('audio-info').textContent=E.audioClips(s).length+' trecho(s) de áudio';}
const editableScenes=[
 ['builder','growth','Méron · crescimento com CI','1–69 Metalphas, seis famílias de CI'],
 ['builder','assembly','Montagem do Metalpha','1–12 Compalphas, montagem progressiva'],
 ['builder','structure','Rede merônica','1–303 Metalphas, arquitetura sem CI'],
 ['builder','compare','Isômeros','Comparação de estruturas nativas'],
 ['builder','magnet','Magnetismo e gravidade','Dois corpos, CMD e CMC'],
 ['builder','bodies','Interação entre corpos','Duas placas, distância e CI'],
 ['rotating',null,'Interação Girante','Atração, repulsão e distâncias'],
 ['cyclical',null,'Interação Cíclica · laboratório','Amplitude e frequência'],
 ['diagrams',null,'Diagramas de IC','Compalphas, ímãs, tríades'],
 ['current',null,'Corrente Cíclica','Rotor, AC e DC'],
 ['slit',null,'Dupla Fenda','Pontos, fendas, oscilações'],
 ['card',null,'Cartão de abertura','Título e descrição']
];
const ready=()=>catalogue.map(s=>({s,title:s.name,desc:s.caption||sceneNames[s.scene]}));
function addScene(s){if(busy())return;shots.splice(selected+1,0,copy(s));selectShot(selected+1);}
const voiceList=E.voiceLibrary(presets);
$('new-free').onclick=()=>{addScene(E.sceneTemplate('free'));selectTab('objects');renderInspector(current());preview();};
function drawLibrary(){
 $('new-free').hidden=library!=='scenes';
 document.querySelectorAll('[data-library]').forEach(b=>b.classList.toggle('on',b.dataset.library===library));
 const h=$('library-items'),q=$('library-search').value.trim().toLowerCase();h.replaceChildren();let count=0;
 if(library==='scenes'){
  const entries=[...editableScenes.map(([scene,mode,title,desc])=>({s:E.sceneTemplate(scene,mode),title,desc})),...ready()];
  for(const {s,title,desc} of entries){if(q&&!(''+title+' '+desc).toLowerCase().includes(q))continue;const c=el('div','lib-card'),a=el('div','lib-actions');c.append(el('strong','',title),el('small','',desc));a.append(btn('＋ Adicionar cena',()=>addScene(s)));c.append(a);h.append(c);count++;}
  $('library-foot').textContent='Adicione depois da cena selecionada. Cenas prontas e cenas livres ficam disponíveis.';
 }else{
  for(const a of voiceList){if(q&&!(a.title+' '+a.text).toLowerCase().includes(q))continue;const c=el('div','lib-card'),r=el('div','lib-actions');c.append(el('strong','',a.title),el('small','',a.length.toFixed(1)+' s · English'),el('p','',a.text));r.append(btn('▶ Ouvir',()=>listen(a)),btn('＋ Inserir',()=>appendVoice(a)));c.append(r);h.append(c);count++;}
  $('library-foot').textContent='Voz padrão TUIDG. Inserir adiciona o áudio e a legenda correspondente ao cursor.';
 }
 if(!count)h.append(note('Nenhum resultado.'));
 lock(busy());
}
$('library-tabs').onclick=e=>{const b=e.target.closest('[data-library]');if(b){library=b.dataset.library;drawLibrary();}};
$('library-search').oninput=drawLibrary;
function timeline(){
 const h=$('timeline'),scroll=h.scrollLeft;h.replaceChildren();const total=duration(shots),fit=Math.max(1,(h.clientWidth-69)/Math.max(1,total)),px=Math.max(fit,zoomTimeline||fit),width=Math.max(1,total*px);
 const layout=el('div','tl-layout');layout.style.width=(width+69)+'px';const labels=el('div','tl-labels'),body=el('div','tl-body');body.style.width=width+'px';
 const tracks={};for(const [k,label] of [['ruler','Tempo'],['shot','Cenas'],['camera','Câmera'],...(shots.some(s=>s.scene==='free')?[['objects','Objetos']]:[]),['events','Eventos'],['audio','Voz'],['text','Texto']]){labels.append(el('div','',label));tracks[k]=el('div',k==='ruler'?'tl-ruler':'tl-track');body.append(tracks[k]);}
 const step=[1,2,5,10,15,30,60,120,300].find(x=>x*px>=52)||600;
 for(let t=0;t<=total;t+=step){const tick=el('span','tl-tick',fmt(t));tick.style.left=t*px+'px';tracks.ruler.append(tick);}
 let moving=null;
 function block(track,i,at,length,label,kind,j){const b=el('button','tl-block '+kind,label),t=startOf(i)+at;b.type='button';b.style.left=t*px+'px';if(length>0)b.style.width=Math.max(4,length*px-1)+'px';b.title=label+' · '+fmt(t)+' ('+at.toFixed(2)+' s na cena)';if(kind==='shot'&&i===selected)b.classList.add('selected');b.onclick=e=>{e.stopPropagation();if(track==='objects')freeSelected=j;jump(i,at,track==='shot'?'scene':track==='audio'?'voice':track);};if(kind==='shot'){b.draggable=true;b.ondragstart=e=>{moving=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(i));};b.ondragover=e=>{e.preventDefault();};b.ondrop=e=>{e.preventDefault();if(moving===null||moving===i||busy())return;const [s]=shots.splice(moving,1);shots.splice(i,0,s);moving=null;selectShot(i);};}tracks[track].append(b);}
 shots.forEach((s,i)=>{
  block('shot',i,0,s.seconds,s.name,'shot');
  for(const k of s.cameraKeys||[])block('camera',i,k.at,0,'Câmera','point');
  for(const o of s.free?.objects||[])for(const k of o.keys)block('objects',i,k.at,0,o.name,'object',o.id);
  for(const e of s.events||[])block('events',i,e.at,e.duration||Math.max(0.1,5/px),E.definitions(s)[e.kind]?.label||e.kind,'event');
  for(const a of E.audioClips(s))block('audio',i,a.at||0,a.length,a.label||'Voice','audio');
  for(const a of E.textClips(s))block('text',i,a.at,a.length,a.text,'text');
 });
 const head=el('div','tl-playhead');head.id='tl-playhead';body.append(head);body.onclick=e=>{if(busy())return;const t=clamp((e.clientX-body.getBoundingClientRect().left)/px,0,total-.001),i=sample(shots,t).index;jump(i,t-startOf(i));};
 layout.append(labels,body);h.append(layout);h.dataset.px=px;h.scrollLeft=scroll;clock();
}
function clock(){const h=$('tl-playhead');if(h)h.style.left=(position*(+$('timeline').dataset.px||1))+'px';}
$('timeline-less').onclick=()=>{zoomTimeline=Math.max(0,(+$('timeline').dataset.px||1)/1.65);timeline();};
$('timeline-more').onclick=()=>{zoomTimeline=Math.min(200,(+$('timeline').dataset.px||1)*1.65);timeline();};
$('timeline-fit').onclick=()=>{zoomTimeline=0;timeline();};
function lock(locked){
 for(const x of document.querySelectorAll('.projectbar button,.projectbar input,.library button,.library input,#timeline button,.timeline-panel>.section-head button'))x.disabled=locked;
 $('undo').disabled=locked||!history.length;$('redo').disabled=locked||!future.length;
 if(locked){$('free-marker').hidden=true;if(voiceSource)stopSample();}
}
let dbPromise;
function database(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const q=indexedDB.open('tuidg-cinematic-studio',1);q.onupgradeneeded=()=>q.result.createObjectStore('projects',{keyPath:'id'});q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});return dbPromise;}
async function dbOp(mode,fn){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('projects',mode),req=fn(tx.objectStore('projects'));tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
async function saveLocal(as=false){if(busy())return;try{changed();const p=payload();validateProject(p);if(as||!projectId)projectId=(crypto.randomUUID?.()||Date.now().toString(36));await dbOp('readwrite',store=>store.put({id:projectId,name:p.name,updated:Date.now(),project:p}));savedSnapshot=snapshot();saveLabel();status('Projeto salvo neste navegador: '+p.name);}catch(e){status('Não foi possível salvar: '+e.message+' · Exporte o JSON como cópia de segurança.');}}
function confirmOpen(){return snapshot()===savedSnapshot||confirm('Há alterações não salvas. Deseja continuar?');}
function applyProject(p,id){const valid=validateProject(p);initializing=true;shots=valid;selected=0;position=0;for(const [element,value] of [[resolution,p.resolution],[fps,p.fps],[$('export-mode'),p.exportMode],[$('export-format'),p.exportFormat]])if([...element.options].some(x=>x.value===value))element.value=value;for(const k of ['narration','subtitles','titles'])$(k).checked=p[k]!==false;loaded(p.name||'Projeto',id);drawList();inspector();resize();status('Projeto aberto: '+p.name);}
$('local-save').onclick=()=>saveLocal();$('local-save-as').onclick=()=>{const n=prompt('Nome da nova cópia',name());if(n?.trim()){$('project-name').value=n.trim();changed();saveLocal(true);}};
$('local-open').onclick=async()=>{const h=$('local-projects');if(!h.hidden){h.hidden=true;return;}h.hidden=false;h.replaceChildren(el('h2','','Projetos neste navegador'));try{const rows=await dbOp('readonly',s=>s.getAll());rows.sort((a,b)=>b.updated-a.updated);if(!rows.length)h.append(note('Nenhum projeto salvo ainda.'));for(const r of rows){const row=el('div','saved-row');row.append(btn(r.name,()=>{if(confirmOpen()){applyProject(r.project,r.id);h.hidden=true;}}),btn('Excluir',async()=>{if(confirm('Excluir esta cópia local?')){await dbOp('readwrite',s=>s.delete(r.id));h.hidden=true;$('local-open').click();}}));h.append(row);}h.append(btn('Fechar',()=>h.hidden=true));}catch(e){h.append(note(e.message));}};
$('new-project').onclick=()=>{if(!confirmOpen())return;initializing=true;shots=[E.sceneTemplate('free')];selected=0;position=0;freeSelected=null;selectTab('objects');loaded('Novo documentário',null,false);drawList();inspector();preview();};
const originalChoose=sequence.onchange;sequence.onchange=()=>{if(confirmOpen()){stopSample();initializing=true;originalChoose();}else{sequence.value='';status('Alterações preservadas.');}};
$('project-name').onchange=changed;
$('save-project').onclick=()=>{changed();downloadFile(name().replace(/[^\p{L}\p{N}._-]+/gu,'-')+'.json',JSON.stringify(payload(),null,2),'application/json');};
const originalImport=$('load-project').onclick;$('load-project').onclick=()=>{if(confirmOpen())originalImport();};
let drag=null;
canvas.addEventListener('pointerdown',e=>{if(tab!=='camera'||busy()||current().scene==='card'||e.button!==0)return;const s=current(),k=materializeKey(s);drag={x:e.clientX,y:e.clientY,k,shift:e.shiftKey||s.scene==='diagrams',yaw:k.yaw,pitch:k.pitch,panX:k.panX,panY:k.panY};canvas.setPointerCapture(e.pointerId);e.preventDefault();});
canvas.addEventListener('pointermove',e=>{if(!drag||busy())return;const dx=(e.clientX-drag.x)/canvas.clientWidth,dy=(e.clientY-drag.y)/canvas.clientHeight,k=drag.k;if(drag.shift){k.panX=clamp(drag.panX-dx*1.5,-1,1);k.panY=clamp(drag.panY+dy*1.5,-1,1);}else{k.yaw=clamp(drag.yaw-dx*Math.PI*2,-Math.PI*8,Math.PI*8);k.pitch=clamp(drag.pitch+dy*Math.PI,-1.53,1.53);}preview();});
function endDrag(){if(!drag)return;drag=null;updateShot();}
canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
let wheelTimer;canvas.addEventListener('wheel',e=>{if(tab!=='camera'||busy()||current().scene==='card')return;e.preventDefault();const k=materializeKey(current());k.zoom=clamp(k.zoom*Math.exp(e.deltaY*.001),.1,8);preview();clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>updateShot(),180);},{passive:false});
document.addEventListener('keydown',e=>{if(e.target.matches('input,textarea,select')||busy())return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();saveLocal();}if(e.code==='Space'){e.preventDefault();$('play').click();}});
window.CSEditor={changed,loaded,timeline,clock,inspector:renderInspector,lock,selectionOverlay};
loaded(presets[sequence.value]?.name||'Projeto');drawLibrary();drawList();inspector();buttons();
})();
