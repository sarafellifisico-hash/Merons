/* Geometric Foundations: mathematical illustrations, independent of the native
 * Meronic simulators. Canvas projects actual 3D coordinates; no WebGL required.
 * The points and reference marks do not represent material objects or a
 * physical boundary. A horn torus here illustrates R=r, not a Compalpha. */
(function(root){
'use strict';
const TAU=2*Math.PI, clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const add=(a,b)=>a.map((x,i)=>x+b[i]),scale=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
const AXES=[[1,0,0],[0,1,0],[0,0,1]], colors=['#ff839a','#70f3cc','#71c8ff'], cyan='#81e4ed', violet='#c3a3ff', white='#eafaff';
const modes={
 space:{name:'Space',caption:'Absolute emptiness · the void',blocks:[['Absolute emptiness','Space is the void itself, not a material substance.'],['Dimensionless','No intrinsic size or outer boundary.']]},
 infinite:{name:'Infinite and eternal',caption:'No boundary · no intrinsic dimensions',blocks:[['Dimensionless','No intrinsic structural size or outer boundary.'],['Atemporal','No beginning, end or intrinsic temporal structure.']]},
 multi:{name:'Multidirectional space',caption:'Infinitely many directions from a reference point',blocks:[['Multidirectional','Infinitely many possible directions.'],['Tridirectional','At most three mutually perpendicular axes in one reference frame.']]},
 tri:{name:'Three perpendicular directions',caption:'One orthogonal reference frame',blocks:[['Tridirectional','Three mutually perpendicular axes.'],['Reference frame','The frame may have any orientation in space.']]},
 hexa:{name:'Directions and orientations',caption:'A point as a spatial reference',blocks:[['Multidirectional','Infinitely many possible directions.'],['Tridirectional','Three mutually perpendicular axes.'],['Hexaoriented','Two opposite senses on each axis.']]},
 relations:{name:'Geometric relationships',caption:'Points, lines, planes and circles',blocks:[['Points and relations','A point has position but no extent.'],['Geometric forms','Lines and surfaces describe relationships in space.']]},
 forms:{name:'Immaterial geometric forms',caption:'Size, position and orientation are properties of the form',blocks:[['Geometry','Points and their relationships.'],['Immaterial','In TUIDG, a geometric form does not make space material.']]},
 horn:{name:'Horn torus',caption:'R = r · the generating circle',blocks:[['R = r','The generating circle touches the axis of revolution.'],['Circular meridians','Every rotated meridian passes through the shared point.']]}
};
function torusPoint(r,a,t){const d=r*(1+Math.cos(t));return [d*Math.cos(a),d*Math.sin(a),r*Math.sin(t)];}
function directions(n){
 // Equal-area Fibonacci sample of a continuum; visualization only.
 const v=[],gold=Math.PI*(3-Math.sqrt(5));for(let i=0;i<n;i++){const z=1-2*(i+.5)/n,a=gold*i,q=Math.sqrt(1-z*z);v.push([q*Math.cos(a),q*Math.sin(a),z]);}return v;
}
const rays=directions(128);
function projection(yaw,pitch,zoom,cx,cy,unit,perspective=true){
 const right=[Math.cos(yaw),-Math.sin(yaw),0],up=[-Math.sin(yaw)*Math.sin(pitch),-Math.cos(yaw)*Math.sin(pitch),Math.cos(pitch)],front=[Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)];
 const z=clamp(zoom,.65,4.5),dist=10*z;
 return v=>{const dep=dot(v,front),factor=perspective?dist/Math.max(dist-dep,dist*.35):1;return {x:cx+dot(v,right)*unit*factor/z,y:cy-dot(v,up)*unit*factor/z,depth:dep};};
}
function renderAt(s,ctx){
 const w=ctx.canvas.width,h=ctx.canvas.height,u=h/1080,p=clamp(s.local/Math.max(.01,s.seconds)),v=s.mode;
 const titles=s.showTitles!==false,x0=titles?.40*w:0,cx=titles?.70*w:w*.5,cy=h*.46,unit=Math.min(w*.071,h*.139), yaw=Number.isFinite(s.yaw)?s.yaw:.70,pitch=Number.isFinite(s.pitch)?s.pitch:.34,zoom=Number.isFinite(s.zoom)?s.zoom:1;
 const project=projection(yaw,pitch,zoom,cx-(s.panX||0)*w*.36,cy+(s.panY||0)*h*.36,unit);
 ctx.save();ctx.textBaseline='middle';ctx.lineCap='round';ctx.lineJoin='round';
 const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,h*.68);bg.addColorStop(0,'#122942');bg.addColorStop(.48,'#0a1426');bg.addColorStop(1,'#040911');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 // Preserve the caption zone and keep geometry independent of the left text column.
 ctx.save();ctx.beginPath();ctx.rect(x0,0,w-x0,h*.865);ctx.clip();
 function stroke(points,color,width=2,alpha=1,glow=true,close=false){
  if(points.length<2||alpha<=0)return;
  ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);if(close)ctx.closePath();
  ctx.strokeStyle=color;
  if(glow){ctx.globalAlpha=alpha*.12;ctx.lineWidth=(width+8)*u;ctx.stroke();ctx.globalAlpha=alpha*.24;ctx.lineWidth=(width+3)*u;ctx.stroke();}
  ctx.globalAlpha=alpha;ctx.lineWidth=width*u;ctx.stroke();ctx.globalAlpha=1;
 }
 function line(a,b,color,width,alpha,glow=true,proj=project){stroke([proj(a),proj(b)],color,width,alpha,glow);}
 function curve(fn,n,color,width,alpha,glow=true,proj=project){const points=[];for(let j=0;j<=n;j++)points.push(proj(fn(j/n*TAU)));stroke(points,color,width,alpha,glow);}
 function point(pos,color=white,r=4.5,alpha=1,proj=project){
  const q=proj(pos);ctx.globalAlpha=alpha*.12;ctx.fillStyle=color;ctx.beginPath();ctx.arc(q.x,q.y,r*3.5*u,0,TAU);ctx.fill();ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(q.x,q.y,r*u,0,TAU);ctx.fill();ctx.globalAlpha=1;
 }
 function label(text,q,color=white,size=23,alpha=1,align='center'){
  ctx.save();ctx.globalAlpha=alpha;ctx.font='600 '+size*u+'px system-ui';ctx.fillStyle=color;ctx.strokeStyle='#040911';ctx.lineWidth=5*u;ctx.textAlign=align;
  const x=clamp(q.x,x0+38*u,w-38*u),y=clamp(q.y,36*u,h*.835);ctx.strokeText(text,x,y);ctx.fillText(text,x,y);ctx.restore();
 }
 function lineLabel(text,pos,dy,color,proj=project){const q=proj(pos);label(text,{x:q.x,y:q.y+dy*u},color,20);}
 function arrow(a,b,color,alpha=1,showLabel){
  const q=project(a),r=project(b),dx=r.x-q.x,dy=r.y-q.y,len=Math.hypot(dx,dy);if(len<1||alpha<=0)return;
  const ux=dx/len,uy=dy/len,length=Math.min(18*u,len*.2),half=length*.48;
  stroke([q,r],color,2.2,alpha,true);
  ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(r.x-ux*length-uy*half,r.y-uy*length+ux*half);ctx.lineTo(r.x-ux*length+uy*half,r.y-uy*length-ux*half);ctx.closePath();ctx.fill();ctx.restore();
  if(showLabel)label(showLabel,{x:r.x+ux*24*u,y:r.y+uy*24*u},color,25,alpha);
 }
 function axes(reveal=1,oriented=true,alpha=1){
  const len=2.25*reveal;if(len<.02)return;
  AXES.forEach((axis,i)=>{
   const a=scale(axis,-len),b=scale(axis,len),c=colors[i],name='XYZ'[i];
   if(oriented){arrow([0,0,0],b,c,alpha,'+'+name);arrow([0,0,0],a,c,alpha,'−'+name);}
   else{line(a,b,c,2.1,alpha);const q=project(b);label(name,{x:q.x+10*u,y:q.y-15*u},c,25,alpha);}
  });
  point([0,0,0],white,5,alpha);
 }
 function fan(alpha,count=128){
  for(let i=0;i<Math.max(1,Math.round(count));i++){
   const dir=rays[i%rays.length],length=1.45+1.1*((i*37)%113)/113;
   line([0,0,0],scale(dir,length),'#80a8c9',1,alpha*(.45+.55*((i*19)%37)/37),false);
  }
 }
 function rings(){
  // Logarithmically spaced reference markers. The expanding set is sampled
  // continuously, not a shell defining a finite boundary.
  const shift= v==='infinite'?p*1.5:p*.45;
  for(let k=-2;k<=8;k++){
   const r=.42*Math.pow(1.43,k+shift);
   const opacity=clamp((r-.15)/.4)*clamp((5.2-r)/2.5)*(.20+.025*k);
   if(opacity>0)curve(a=>[r*Math.cos(a),r*Math.sin(a),0],96,'#638eb8',1.0,opacity,false);
  }
 }
 function relations(proj,alpha=1){
  const A=[-1.4,-.7,0],B=[1.3,-.7,0],quad=[[-1.5,-1.05,0],[1.5,-1.05,0],[1.5,1.05,0],[-1.5,1.05,0]];
  const q=quad.map(proj);
  ctx.globalAlpha=.075*alpha;ctx.fillStyle='#83cddd';ctx.beginPath();q.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();ctx.globalAlpha=1;
  stroke([...q,q[0]],cyan,1.3,.4*alpha,false);
  curve(a=>[.80*Math.cos(a),.80*Math.sin(a),.005],80,violet,2,alpha,true,proj);
  line(A,B,white,2,alpha,true,proj);point(A,white,5,alpha,proj);point(B,white,5,alpha,proj);
  lineLabel('A',A,22,white,proj);lineLabel('B',B,22,white,proj);lineLabel('Circle',[0,0,0],-22,violet,proj);
 }
 function wire(points,edgePairs,proj,color,t){
  let k=0;for(const [i,j] of edgePairs){
   const f=smooth(clamp(t*edgePairs.length-k++));if(f>0)line(points[i],add(points[i],scale(add(points[j],scale(points[i],-1)),f)),color,2.1,1,true,proj);
  }
  for(const q of points)point(q,color,3,1,proj);
 }
 function solids(t){
  const P=projection(yaw+.15,pitch+.1,zoom,cx-(titles?.125:.16)*w,cy-22*u,unit*.90),Q=projection(yaw-.43,pitch+.14,zoom,cx+(titles?.135:.16)*w,cy+45*u,unit*.90);
  const cube=[];for(let i=0;i<8;i++)cube.push([i&1?1:-1,i&2?1:-1,i&4?1:-1]);
  const edges=[];for(let i=0;i<8;i++)for(const bit of [1,2,4])if((i&bit)===0)edges.push([i,i|bit]);
  const tet=[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]].map(q=>scale(q,.91));const pairs=[];for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)pairs.push([i,j]);
  wire(cube,edges,P,cyan,t);wire(tet,pairs,Q,violet,t);
  label('Cube',{x:cx-(titles?.125:.16)*w,y:cy+unit*1.72},cyan,24);label('Tetrahedron',{x:cx+(titles?.135:.16)*w,y:cy+unit*1.72+45*u},violet,24);
 }
 if(v==='space'||v==='infinite'){
  rings();
  // A representative frame appears out of the void; the origin is arbitrary.
  const fade=smooth(p*3+.25),length=2.35;
  for(let i=0;i<3;i++)arrow([0,0,0],scale(AXES[i],length),colors[i],fade*.77);
  point([0,0,0],white,5,fade);
  label('Reference point', {x:project([0,0,0]).x,y:project([0,0,0]).y+34*u},white,18,fade);
 }else if(v==='multi'){
  fan(.22+.12*smooth(p*2),24+104*smooth(p*2.7));
  point([0,0,0],white,5);
  const f=smooth((p-.43)/.43);if(f>0)axes(.35+.65*f,false,f);
 }else if(v==='tri'){
  fan(.08,128);axes(.94+.06*smooth(p*2),false,1);
 }else if(v==='hexa'){
  fan(.12,128);axes(.92+.08*smooth(p*2),true,1);
 }else if(v==='relations'){
  relations(projection(yaw,pitch,zoom,cx,cy,unit*1.1));
 }else if(v==='forms'){
  // Illustrate geometric relations, then connect points into two solids.
  if(p<.28){
   const local=projection(yaw,pitch,zoom,cx,cy,unit*1.1);
   relations(local,1-smooth((p-.19)/.09));
  }
  if(p>=.24){
   ctx.globalAlpha=1;solids(.10+.90*smooth((p-.24)/.43));
  }
 }else if(v==='horn'){
  const r=1.0;
  const hproj=projection(yaw,pitch,zoom,cx,cy,unit*1.18);
  line([0,0,-2.2],[0,0,2.2],'#7393b8',1.6,.70,false,hproj);
  const sweep=TAU*smooth((p-.06)/.73),n=36;
  // Same generating circle swept around the z axis. Its inner point stays at origin.
  for(let j=0;j<n;j++){
   const angle=j*TAU/n;if(angle>sweep+.0001)break;
   curve(t=>torusPoint(r,angle,t),88,cyan,1.25,.30,true,hproj);
  }
  curve(t=>torusPoint(r,sweep,t),96,'#eefbff',2.75,.95,true,hproj);
  const C=[r*Math.cos(sweep),r*Math.sin(sweep),0],top=add(C,[0,0,r]);
  line([0,0,0],C,colors[0],1.7,.95,true,hproj);line(C,top,violet,1.7,.95,true,hproj);
  point(C,white,3.4,1,hproj);point([0,0,0],white,5,1,hproj);
  const mid=hproj(scale(C,.5));label('R',{x:mid.x,y:mid.y+20*u},colors[0],23);
  const rr=hproj(add(C,[0,0,.5*r]));label('r',{x:rr.x+17*u,y:rr.y},violet,23);
  lineLabel('Axis of revolution',[0,0,2.2],-15,'#a8c6e5',hproj);
  lineLabel('Shared point',[0,0,0],34,white,hproj);
 }
 ctx.restore();
 if(titles){
  const left=w*.045,max=w*.347, top=h*.055;
  ctx.textBaseline='top';ctx.textAlign='left';
  function text(t,x,y,font,color,width,advance){
   ctx.font=font;ctx.fillStyle=color;const lines=[];let line='';for(const word of String(t).split(/\s+/)){if(!word)continue;const test=line?line+' '+word:word;if(line&&ctx.measureText(test).width>width){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);
   for(const l of lines){ctx.fillText(l,x,y,width);y+=advance;}return y;
  }
  ctx.font='600 '+26*u+'px system-ui';ctx.fillStyle='#72c9f4';ctx.fillText('TUIDG',left,top);
  const name=s.name||modes[v]?.name||'Geometric Foundations';
  let y=text(name,left,top+51*u,'650 '+49*u+'px system-ui','#f1f7ff',max,55*u);
  y=text(s.caption||modes[v]?.caption||'',left,y+9*u,'400 '+25*u+'px system-ui','#9eb2ca',max,32*u);
  const blocks=modes[v]?.blocks||[];
  y+=44*u;const remaining=h*.815-y;
  const blockSpacing=Math.min(148*u, remaining/Math.max(1,blocks.length));
  for(const [i,block] of blocks.entries()){
   const base=y+i*blockSpacing;
   const yy=text(block[0],left,base,'650 '+30*u+'px system-ui',i===1&&v==='infinite'?violet:'#74d2f8',max,35*u);
   text(block[1],left,yy+7*u,'400 '+23*u+'px system-ui','#b7c5d7',max,29*u);
  }
  if(v==='space'||v==='infinite'||v==='multi'||v==='tri'||v==='hexa'){
   ctx.textAlign='center';ctx.font='400 '+20*u+'px system-ui';ctx.fillStyle='#96aabe';
   ctx.fillText('Reference geometry · no material substance is implied',cx,h*.848,w*.57);
  }
 }
 ctx.restore();
}
const api={renderAt,modes,torusPoint,directions,projection,AXES};
if(typeof module!=='undefined')module.exports=api;else root.GeometricFoundations=api;
})(typeof window!=='undefined'?window:globalThis);
