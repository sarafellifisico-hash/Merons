
  (()=>{"use strict";
    const $=id=>document.getElementById(id),canvas=$("viewport"),ctx=canvas.getContext("2d",{alpha:false});
    const cinemaMode=new URLSearchParams(location.search).has("cinema");
    const app=document.querySelector(".app"),ui={play:$("play"),resetView:$("resetView"),panelToggle:$("panelToggle"),controlPanel:$("controlPanel"),point1:$("point1"),point2:$("point2"),point3:$("point3"),pointAll:$("pointAll"),outcomeBox:$("outcomeBox"),count:$("count"),countOut:$("countOut"),amplitude:$("amplitude"),ampOut:$("ampOut"),frequency:$("frequency"),freqOut:$("freqOut"),caSimple:$("caSimple"),caRealistic:$("caRealistic"),representationInfo:$("representationInfo"),explainOpen:$("explainOpen"),explainClose:$("explainClose"),explanation:$("explanation"),ciOpacity:$("ciOpacity"),opacityOut:$("opacityOut"),showCI:$("showCI"),showEA:$("showEA"),showGrid:$("showGrid"),showWalls:$("showWalls"),autoOrbit:$("autoOrbit"),resetRows:$("resetRows"),topView:$("topView"),tip:$("tip"),statusBadge:$("statusBadge")};
    const C={white:"#e8f5fa",cyan:"#35d9ff",blue:"#58a7ff",red:"#ff5262",violet:"#bd5cff",coral:"#ff8b72",yellow:"#ffe361",green:"#79f4ad"};
    const V=(x=0,y=0,z=0)=>({x,y,z}),add=(a,b)=>V(a.x+b.x,a.y+b.y,a.z+b.z),sub=(a,b)=>V(a.x-b.x,a.y-b.y,a.z-b.z),mul=(a,s)=>V(a.x*s,a.y*s,a.z*s),dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,cross=(a,b)=>V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x),length=a=>Math.hypot(a.x,a.y,a.z),norm=a=>{const l=length(a)||1;return mul(a,1/l)},lerp=(a,b,t)=>add(a,mul(sub(b,a),t)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),hexRgb=h=>{const n=parseInt(h.slice(1),16);return[n>>16,(n>>8)&255,n&255]},rgba=(h,a)=>{const q=hexRgb(h);return`rgba(${q[0]},${q[1]},${q[2]},${a})`};
    const screenTargets={"1":V(9.4,0,-3.8),"2":V(9.4,0,0),"3":V(9.4,0,3.8)},slitS1=V(-4,0,-1.5),slitS2=V(-4,0,1.5);
    function straightPoints(start,end,segments){const points=[];for(let i=0;i<=segments;i++)points.push(lerp(start,end,i/segments));return points}
    function routeCounts(key,base=4){const target=screenTargets[key],d1=length(sub(target,slitS1)),d2=length(sub(target,slitS2));if(Math.abs(d1-d2)<.001)return[base,base];return d1>d2?[base+1,base]:[base,base+1]}
    function makeRouteRows(key,amplitude=8,frequency=6,base=4){const target=screenTargets[key],[n1,n2]=routeCounts(key,base);return[
      {id:`s1p${key}`,name:`S1 — point ${key}`,color:C.blue,amplitude,frequency,points:straightPoints(slitS1,target,n1)},
      {id:`s2p${key}`,name:`S2 — point ${key}`,color:C.red,amplitude,frequency,points:straightPoints(slitS2,target,n2)}
    ]}
    const initialRows=(key="2",amplitude=8,frequency=6,base=4)=>[{id:"source",name:"S0 → intermediate Ca",color:C.yellow,amplitude,frequency,points:[V(-10.7,0,0),lerp(V(-10.7,0,0),V(-4,0,0),.5)]},...makeRouteRows(key,amplitude,frequency,base)];
    const slitOpen={s1:true,s2:true};
    let pointMode="2",caMode="simple",baseCount=4,rows=initialRows(pointMode,Number(ui.amplitude.value),Number(ui.frequency.value),baseCount),running=true,tabVisible=true,time=0,last=performance.now(),dpr=1,W=1,H=1,pointer={down:false,x:0,y:0,moved:false};
    const camera={yaw:2.20,pitch:.38,distance:26,target:V(-.3,0,0),focal:900,orthographic:false};
    function resize(){const r=canvas.getBoundingClientRect();dpr=cinemaMode?1:Math.min(devicePixelRatio||1,2);W=Math.max(320,Math.round(r.width));H=Math.max(300,Math.round(r.height));const pw=Math.round(W*dpr),ph=Math.round(H*dpr);if(canvas.width!==pw)canvas.width=pw;if(canvas.height!==ph)canvas.height=ph;ctx.setTransform(dpr,0,0,dpr,0,0);camera.focal=Math.max(500,Math.min(W,H)*1.25)}
    function basis(){if(camera.orthographic)return{pos:add(camera.target,V(0,camera.distance,0)),forward:V(0,-1,0),right:V(1,0,0),up:V(0,0,-1)};const cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch),cy=Math.cos(camera.yaw),sy=Math.sin(camera.yaw),pos=add(camera.target,V(camera.distance*cp*cy,camera.distance*sp,camera.distance*cp*sy)),forward=norm(sub(camera.target,pos)),right=norm(cross(forward,V(0,1,0))),up=norm(cross(right,forward));return{pos,forward,right,up}}
    function project(p,B=basis()){const rel=sub(p,B.pos),z=dot(rel,B.forward);if(z<.2)return null;if(camera.orthographic){const panelWidth=W>820?(ui.controlPanel.classList.contains("minimized")?72:330):0,bottomPanel=W<=820&&!ui.controlPanel.classList.contains("minimized")?332:0,usableW=W-panelWidth,usableH=H-bottomPanel,s=Math.min(usableW/24,usableH/17)*(26/camera.distance);return{x:panelWidth+usableW*.5+dot(rel,B.right)*s,y:usableH*.5-dot(rel,B.up)*s,z,s}}const s=camera.focal/z;return{x:W*.5+dot(rel,B.right)*s,y:H*.5-dot(rel,B.up)*s,z,s}}
    function line3(a,b,color,alpha=1,width=1,B=basis(),dash=[]){const A=project(a,B),D=project(b,B);if(!A||!D)return;ctx.save();ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(D.x,D.y);ctx.strokeStyle=rgba(color,alpha);ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.restore()}
    function poly3(points,color,alpha=.18,fillAlpha=.03,B=basis()){const ps=points.map(p=>project(p,B));if(ps.some(p=>!p))return;ctx.save();ctx.beginPath();ctx.moveTo(ps[0].x,ps[0].y);ps.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));ctx.closePath();ctx.fillStyle=rgba(color,fillAlpha);ctx.fill();ctx.strokeStyle=rgba(color,alpha);ctx.lineWidth=1;ctx.stroke();ctx.restore()}
    function circle3(center,u,v,r,color,alpha,width,B,segments=52){let prev=null;for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2,p=add(center,add(mul(u,Math.cos(a)*r),mul(v,Math.sin(a)*r)));if(prev)line3(prev,p,color,alpha,width,B);prev=p}}
    function label3(text,p,color,B,align="center"){const q=project(p,B);if(!q)return;ctx.save();ctx.font="700 12px system-ui";ctx.textAlign=align;ctx.fillStyle=rgba(color,.88);ctx.shadowColor="#000";ctx.shadowBlur=5;ctx.fillText(text,q.x,q.y);ctx.restore()}
    function drawGrid(B){if(!ui.showGrid.checked)return;const y=-1.7;for(let x=-12;x<=10;x++)line3(V(x,y,-8),V(x,y,8),C.cyan,x===0?.20:.07,x===0?1.2:.7,B);for(let z=-8;z<=8;z++)line3(V(-12,y,z),V(10,y,z),C.cyan,z===0?.20:.07,z===0?1.2:.7,B)}
    function drawWalls(B){if(!ui.showWalls.checked)return;const wall=(x,z0,z1,y0=-2.6,y1=2.7)=>poly3([V(x,y0,z0),V(x,y1,z0),V(x,y1,z1),V(x,y0,z1)],C.white,.45,.055,B);wall(-10.7,-5,-.55);wall(-10.7,.55,5);wall(-4,-5,slitS1.z-.55);wall(-4,slitS1.z+.55,slitS2.z-.55);wall(-4,slitS2.z+.55,5);if(!slitOpen.s1)wall(-4,slitS1.z-.55,slitS1.z+.55);if(!slitOpen.s2)wall(-4,slitS2.z-.55,slitS2.z+.55);wall(screenTargets["2"].x,-7,7,-3.2,3.3);label3("S0",V(-10.72,2.95,0),C.yellow,B);label3("S1",V(-4.02,2.95,slitS1.z),C.blue,B);label3("S2",V(-4.02,2.95,slitS2.z),C.red,B);label3("SCREEN",V(screenTargets["2"].x+.05,3.6,0),C.white,B)}
    function rowDirection(row,i){if(row.points.length<2)return V(1,0,0);const a=row.points[Math.max(0,i-1)],b=row.points[Math.min(row.points.length-1,i+1)],d=sub(b,a);d.y=0;return norm(d)}
    const METALPHA_VERTICES=MeronicCore.cuboctahedronVertices("cyclic").map(v=>norm(V(...v)));
    function rotateAround(v,axis,angle){const c=Math.cos(angle),s=Math.sin(angle),n=norm(axis);return add(add(mul(v,c),mul(cross(n,v),s)),mul(n,dot(n,v)*(1-c)))}
    function torusFrame(axis,hint){let u=sub(hint,mul(axis,dot(hint,axis)));if(length(u)<.001)u=cross(axis,V(0,0,1));if(length(u)<.001)u=cross(axis,V(1,0,0));u=norm(u);return{u,v:norm(cross(axis,u))}}
    function drawHornTorus(center,axis,hint,R,color,alpha,width,B,meridians=12,segments=24){const frame=torusFrame(axis,hint);ctx.save();ctx.strokeStyle=rgba(color,alpha);ctx.lineWidth=width;ctx.lineCap="round";for(let k=0;k<meridians;k++){const longitude=k/meridians*Math.PI*2,radial=add(mul(frame.v,Math.cos(longitude)),mul(frame.u,Math.sin(longitude)));ctx.beginPath();let started=false;for(let j=0;j<=segments;j++){const latitude=j/segments*Math.PI*2,q=project(add(center,add(mul(radial,MeronicCore.hornRadial(R,latitude)),mul(axis,R*Math.sin(latitude)))),B);if(!q){started=false;continue}if(!started){ctx.moveTo(q.x,q.y);started=true}else ctx.lineTo(q.x,q.y)}ctx.stroke()}ctx.restore()}
    function drawMetalphaMesh(p,row,i,B){
      const along=rowDirection(row,i),up=V(0,1,0),side=norm(cross(along,up)),rowAngle=mirroredAngle(row,i),color=row.id.startsWith("s1")?C.blue:row.id.startsWith("s2")?C.red:C.yellow,opacity=Number(ui.ciOpacity.value),alpha=Math.min(.30,opacity*.65);
      const compSpacing = row.points.length>1 ? length(sub(row.points[1], row.points[0])) : 2.4;
      const offset = 0.24;
      const ciRadius = compSpacing * 0.5;
      const meronCenters = METALPHA_VERTICES.map(vertex=>{
        const baseAxis=norm(add(add(mul(along,vertex.x),mul(up,vertex.y)),mul(side,vertex.z)));
        return add(p,mul(baseAxis,offset));
      });
      const meronAxes = METALPHA_VERTICES.map(v=>norm(add(add(mul(along,v.x),mul(up,v.y)),mul(side,v.z))));
      meronCenters.forEach((center, idx)=>{
        const baseAxis = meronAxes[idx];
        const sign = (i+idx)%2===0?1:-1;
        const axis = rotateAround(baseAxis, side, mirroredAngle(row,i)*sign);
        // Keep each Compalpha's own oscillating toroidal orientation.
        // Size follows adjacent PA spacing without dividing by axial projection.
        if(ui.showCI.checked)drawHornTorus(center,axis,along,ciRadius,color,alpha*.45,.65,B,12,48);
      });
    }
    function drawCIToPA(a,b,color,opacity,B,axis=V(0,1,0)){const delta=sub(b,a),distance=length(delta);if(distance<.001)return;let rho=length(sub(delta,mul(axis,dot(delta,axis))));if(rho<.001){axis=norm(cross(norm(delta),V(0,1,0)));if(length(axis)<.001)axis=V(0,0,1);rho=distance;}const radius=distance*distance/(2*rho);drawHornTorus(a,axis,delta,radius,color,opacity*.65,.75,B,12,48);}
    function drawPathCI(row,opacity,B){if(!ui.showCI.checked||caMode==="realistic")return;for(let i=0;i<row.points.length-1;i++)drawCIToPA(row.points[i],row.points[i+1],row.color,opacity,B,eaDirection(row,i))}
    function drawBranchCI(B){if(!ui.showCI.checked||caMode==="realistic")return;const intermediate=rows[0].points[1],s1=rows[1].points[0],s2=rows[2].points[0],opacity=Number(ui.ciOpacity.value)*.82;if(slitOpen.s1)drawCIToPA(s1,intermediate,C.blue,opacity,B,eaDirection(rows[1],0));if(slitOpen.s2)drawCIToPA(s2,intermediate,C.red,opacity,B,eaDirection(rows[2],0))}
    function drawTorus(p,row,i,B){if(caMode!=="realistic"&&ui.showCI.checked&&i===row.points.length-1&&i>0)drawCIToPA(p,row.points[i-1],row.color,Number(ui.ciOpacity.value)*.52,B,eaDirection(row,i));if(caMode==="realistic")drawMetalphaMesh(p,row,i,B);const q=project(p,B);if(q){const rad=clamp(2.1*q.s,1.92,4.5);ctx.save();ctx.beginPath();ctx.arc(q.x,q.y,rad,0,Math.PI*2);ctx.fillStyle=row.color;ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=8;ctx.fill();ctx.restore()}}
    function mirroredAngle(row,i){const master=rows[0],base=master.amplitude*Math.PI/180*Math.sin(time*Math.PI*2*master.frequency);return(i%2?-1:1)*base}
    function eaDirection(row,i,along=rowDirection(row,i)){const angle=mirroredAngle(row,i),sign=i%2?-1:1;const oscillationDirection=along;return mul(norm(add(mul(V(0,1,0),Math.cos(angle)),mul(oscillationDirection,Math.sin(angle)))),sign)}
    function drawEAArrow(p,d,alpha,width,B,len=.81,color=C.red){if(!ui.showEA.checked)return;const a=add(p,mul(d,-len)),b=add(p,mul(d,len)),qa=project(a,B),qb=project(b,B);if(!qa||!qb)return;ctx.save();ctx.beginPath();ctx.moveTo(qa.x,qa.y);ctx.lineTo(qb.x,qb.y);ctx.strokeStyle=rgba(color,alpha);ctx.lineWidth=width;ctx.lineCap="round";ctx.shadowColor=rgba(color,.8);ctx.shadowBlur=7;ctx.stroke();const angle=Math.atan2(qb.y-qa.y,qb.x-qa.x),head=Math.max(8,width*3.5);ctx.beginPath();ctx.moveTo(qb.x,qb.y);ctx.lineTo(qb.x-Math.cos(angle-.48)*head,qb.y-Math.sin(angle-.48)*head);ctx.lineTo(qb.x-Math.cos(angle+.48)*head,qb.y-Math.sin(angle+.48)*head);ctx.closePath();ctx.fillStyle=rgba(color,alpha);ctx.fill();ctx.restore()}
    function drawEA(p,row,i,B){drawEAArrow(p,eaDirection(row,i),.72,2.2,B,.81,row.color)}
    function sameParity(s1=rows[1],s2=rows[2]){return((s1.points.length-1)&1)===((s2.points.length-1)&1)}
    function drawResultEA(B,s1=rows[1],s2=rows[2]){const p=s1.points.at(-1),i1=s1.points.length-1,i2=s2.points.length-1,dir1=rowDirection(s1,i1),dir2=rowDirection(s2,i2),d1=eaDirection(s1,i1,dir1),d2=eaDirection(s2,i2,dir2);if(sameParity(s1,s2))drawEAArrow(p,norm(add(d1,d2)),1,3.6,B,.945,C.violet);else{drawEAArrow(p,d1,1,2.8,B,.918,C.blue);drawEAArrow(p,d2,1,2.8,B,.918,C.red)}}
    function nodeLabel(row,ri,i){if(ri===0)return i===0?"S0":"I";return String(i)}
    function drawOutcome(B,s1,s2,key){
      const target=s1.points.at(-1),title=project(add(target,V(0,1.75,0)),B),number=project(add(target,V(0,2.18,0)),B);
      if(!title||!number) return;
      ctx.save();ctx.textAlign="center";ctx.shadowColor="#000";ctx.shadowBlur=8;
      ctx.font="700 9px Fragment Mono, monospace";ctx.fillStyle="rgba(255,227,97,.9)";/* Point title is an accessible, camera-tracked DOM button. */
      ctx.font="700 10.5px Instrument Sans, system-ui";ctx.fillStyle=sameParity(s1,s2)?"rgba(255,120,241,.88)":"rgba(143,180,255,.88)";
      ctx.fillText(!slitOpen.s1&&!slitOpen.s2?"BOTH SLITS CLOSED":!slitOpen.s1||!slitOpen.s2?"SINGLE OPEN SLIT":sameParity(s1,s2)?"AMPLIFICATION":"ATTENUATION",title.x,title.y);
      ctx.restore();
    }
    function displayRouteSets(){if(pointMode!=="all")return[{key:pointMode,s1:rows[1],s2:rows[2],interactive:true}];const master=rows[0],p1=makeRouteRows("1",master.amplitude,master.frequency,baseCount),p3=makeRouteRows("3",master.amplitude,master.frequency,baseCount);return[{key:"1",s1:p1[0],s2:p1[1],interactive:false},{key:"2",s1:rows[1],s2:rows[2],interactive:true},{key:"3",s1:p3[0],s2:p3[1],interactive:false}]}
    function drawSource(B){const row=rows[0],opacity=Number(ui.ciOpacity.value)*.62;drawPathCI(row,opacity,B);row.points.forEach((p,i)=>{const nodeRow=row;drawTorus(p,nodeRow,i,B);drawEA(p,nodeRow,i,B);label3(nodeLabel(row,0,i),add(p,V(0,.72,0)),nodeRow.color,B)});line3(row.points[0],row.points[1],row.color,.18,.85,B,[3,5])}
    function drawRouteSet(B,set){const routeRows=[set.s1,set.s2].filter(row=>slitOpen[row.id.slice(0,2)]);routeRows.forEach(row=>{const opacity=Number(ui.ciOpacity.value)*.52;drawPathCI(row,opacity,B);for(let i=0;i<row.points.length-1;i++)line3(row.points[i],row.points[i+1],row.color,.16,.8,B,[3,5])});const objects=[];routeRows.forEach((row,index)=>row.points.forEach((p,i)=>{const q=project(p,B);if(q)objects.push({row,ri:row.id.startsWith("s1")?1:2,p,i,depth:q.z})}));objects.sort((a,b)=>b.depth-a.depth);objects.forEach(o=>{if(pointMode==="all"&&set.key!=="2"&&o.i===0)return;const shared=slitOpen.s1&&slitOpen.s2&&o.ri===2&&o.i===o.row.points.length-1;if(shared)return;drawTorus(o.p,o.row,o.i,B);drawEA(o.p,o.row,o.i,B);label3(String(o.i),add(o.p,V(0,.72,0)),o.row.color,B)});const i2=set.s2.points.length-1;if(slitOpen.s2&&slitOpen.s1){drawTorus(set.s2.points[i2],set.s2,i2,B);drawEA(set.s2.points[i2],set.s2,i2,B);}if(slitOpen.s1&&slitOpen.s2)drawResultEA(B,set.s1,set.s2);drawOutcome(B,set.s1,set.s2,set.key)}
    function drawRows(B){drawSource(B);drawBranchCI(B);displayRouteSets().forEach(set=>drawRouteSet(B,set));if(slitOpen.s1)line3(rows[0].points[1],rows[1].points[0],C.blue,.32,1,B,[3,5]);if(slitOpen.s2)line3(rows[0].points[1],rows[2].points[0],C.red,.32,1,B,[3,5])}
    function draw(){ctx.setTransform(dpr,0,0,dpr,0,0);const g=ctx.createRadialGradient(W*.48,H*.43,20,W*.48,H*.43,Math.max(W,H)*.72);g.addColorStop(0,"#081722");g.addColorStop(.48,"#02070b");g.addColorStop(1,"#000102");ctx.fillStyle=g;ctx.fillRect(0,0,W,H);const B=basis();drawGrid(B);drawWalls(B);drawRows(B);updateExplanatoryArrows(B);}
    function updateExplanatoryArrows(B){
      const visible=new Set(displayRouteSets().map(set=>set.key));
      const lines=document.getElementById('arrowLines');lines.innerHTML='';
      ['1','2','3'].forEach(key=>{
        const box=document.getElementById('expBox'+key),q=project(add(screenTargets[key],V(0,2.18,0)),B);
        box.hidden=!visible.has(key)||!q;if(box.hidden)return;
        box.style.left=clamp(q.x,150,Math.max(150,W-150))+'px';box.style.top=clamp(q.y-35,20,H-45)+'px';
        const content=box.querySelector('.auto-content');
        content.style.maxHeight=Math.max(80,H-parseFloat(box.style.top)-65)+'px';
        if(!slitOpen.s1||!slitOpen.s2)content.querySelector('p').textContent=!slitOpen.s1&&!slitOpen.s2?'Both slits are closed. No route reaches this point.':'Only one slit is open. No two-route concordance or opposition is displayed at this point.';
        else content.querySelector('p').textContent=box.dataset.originalText;
      });
    }
    ['1','2','3'].forEach(key=>{const box=document.getElementById('expBox'+key),button=box.querySelector('.auto-indicator');box.dataset.originalText=box.querySelector('p').textContent;box.classList.add('auto-hidden');button.textContent='POINT '+key;button.onclick=()=>{box.classList.remove('auto-hidden');button.setAttribute('aria-expanded','true');};box.addEventListener('pointerleave',()=>{box.classList.add('auto-hidden');button.setAttribute('aria-expanded','false');});});
    ['s1','s2'].forEach(key=>document.getElementById(key==='s1'?'openS1':'openS2').addEventListener('change',e=>{slitOpen[key]=e.target.checked;updateOutcomeUI();}));
    function animate(now){const dt=Math.min(.04,(now-last)/1000);last=now;if(tabVisible){if(running)time+=dt;if(ui.autoOrbit.checked&&!pointer.down)camera.yaw+=dt*.12;draw()}requestAnimationFrame(animate)}
    function syncRowUI(){const master=rows[0];ui.count.value=baseCount;ui.countOut.value=baseCount;ui.amplitude.value=master.amplitude;ui.ampOut.value=Math.round(master.amplitude)+"°";ui.frequency.value=master.frequency;ui.freqOut.value=master.frequency.toFixed(2)+" Hz"}
    function updateOutcomeUI(){if(!slitOpen.s1||!slitOpen.s2){ui.outcomeBox.textContent=!slitOpen.s1&&!slitOpen.s2?"Both slits closed: no active route to the screen.":"Only "+(slitOpen.s1?"S1":"S2")+" is open: no two-route interference.";return;}if(pointMode==="all")ui.outcomeBox.textContent="Points 1 and 3: oscillatory opposition → attenuation · Point 2: oscillatory concordance → amplification.";else{const n1=rows[1].points.length-1,n2=rows[2].points.length-1,amp=sameParity();ui.outcomeBox.textContent=`Point ${pointMode} · ${amp?"Oscillatory concordance → amplification":"Oscillatory opposition → attenuation"}: S1 No. ${n1} meets S2 No. ${n2}.`;}[[ui.point1,"1"],[ui.point2,"2"],[ui.point3,"3"],[ui.pointAll,"all"]].forEach(([button,key])=>button.classList.toggle("active",pointMode===key))}
    function setPointMode(next){const master=rows[0]||{amplitude:8,frequency:6},key=next==="all"?"2":next;pointMode=next;rows=initialRows(key,master.amplitude,master.frequency,baseCount);syncRowUI();updateOutcomeUI()}
    function setCaMode(next){caMode=next;ui.caSimple.classList.toggle("active",caMode==="simple");ui.caRealistic.classList.toggle("active",caMode==="realistic");ui.representationInfo.textContent=caMode==="simple"?"The oscillating toroid is shown with twelve local meridians.":"Each numbered position becomes one translucent Metalpha mesh: 12 cuboctahedrally oriented Compalphas, blue in S1 and red in S2."}
    document.getElementById('slitGap').addEventListener('input',e=>{const gap=Number(e.target.value);slitS1.z=-gap/2;slitS2.z=gap/2;document.getElementById('slitGapOut').value=gap.toFixed(1);setPointMode(pointMode);});
    document.getElementById('screenDistance').addEventListener('input',e=>{const distance=Number(e.target.value);Object.values(screenTargets).forEach(p=>p.x=-4+distance);document.getElementById('screenDistanceOut').value=distance.toFixed(1);setPointMode(pointMode);});
    function resetCamera(top=false){camera.target=V(-.3,0,0);camera.distance=26;camera.orthographic=top;if(top){camera.yaw=Math.PI/2;camera.pitch=Math.PI/2}else{camera.yaw=2.20;camera.pitch=.38}}
    canvas.addEventListener("contextmenu",e=>e.preventDefault());
    canvas.addEventListener("pointerdown",e=>{pointer={down:true,button:e.button,x:e.clientX,y:e.clientY,moved:false};e.preventDefault();canvas.setPointerCapture(e.pointerId);canvas.classList.add("dragging")});
    canvas.addEventListener("pointermove",e=>{if(!pointer.down)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer.x=e.clientX;pointer.y=e.clientY;if(Math.abs(dx)+Math.abs(dy)>1)pointer.moved=true;if(pointer.button===2){const B=basis(),scale=camera.orthographic?camera.distance/Math.min(W,H):camera.distance/camera.focal;camera.target=add(camera.target,add(mul(B.right,-dx*scale),mul(B.up,dy*scale)));return;}if(camera.orthographic)camera.orthographic=false;camera.yaw+=dx*.006;camera.pitch=clamp(camera.pitch+dy*.005,-1.35,1.48)});
    const release=e=>{pointer.down=false;canvas.classList.remove("dragging");try{canvas.releasePointerCapture(e.pointerId)}catch(_){}};canvas.addEventListener("pointerup",release);canvas.addEventListener("pointercancel",release);canvas.addEventListener("wheel",e=>{e.preventDefault();camera.distance=clamp(camera.distance*Math.exp(e.deltaY*.001),9,48)},{passive:false});
    ui.play.addEventListener("click",()=>{running=!running;ui.play.textContent=running?"Pause CI":"Resume CI";ui.play.classList.toggle("active",running);ui.statusBadge.textContent=running?"CI running":"CI paused"});ui.resetView.addEventListener("click",()=>resetCamera(false));ui.topView.addEventListener("click",()=>resetCamera(true));ui.caSimple.addEventListener("click",()=>setCaMode("simple"));ui.caRealistic.addEventListener("click",()=>setCaMode("realistic"));
    ui.point1.addEventListener("click",()=>setPointMode("1"));ui.point2.addEventListener("click",()=>setPointMode("2"));ui.point3.addEventListener("click",()=>setPointMode("3"));ui.pointAll.addEventListener("click",()=>setPointMode("all"));ui.count.addEventListener("input",()=>{baseCount=Number(ui.count.value);ui.countOut.value=baseCount;setPointMode(pointMode)});ui.amplitude.addEventListener("input",()=>{const value=Number(ui.amplitude.value);rows.forEach(row=>row.amplitude=value);ui.ampOut.value=value+"°"});ui.frequency.addEventListener("input",()=>{const value=Number(ui.frequency.value);rows.forEach(row=>row.frequency=value);ui.freqOut.value=value.toFixed(2)+" Hz"});ui.ciOpacity.addEventListener("input",()=>{ui.opacityOut.value=Math.round(Number(ui.ciOpacity.value)*100)+"%"});
    ui.resetRows.addEventListener("click",()=>setPointMode(pointMode));addEventListener("message",event=>{if(event.data&&event.data.type==="TUIDG_TAB_ACTIVE"){tabVisible=Boolean(event.data.active);last=performance.now()}});
    new ResizeObserver(resize).observe(canvas);resize();syncRowUI();updateOutcomeUI();setCaMode("simple");
    if(cinemaMode){
      window.MeronicCinema={renderAt(shot,out){
        if(pointMode!==shot.mode)setPointMode(shot.mode);
        if(caMode!==(shot.representation||'simple'))setCaMode(shot.representation||'simple');
        rows.forEach(row=>{row.amplitude=shot.amplitude??8;row.frequency=shot.frequency??6;});
        ui.ciOpacity.value=shot.opacity??.50;ui.showEA.checked=shot.axes!==false;ui.showCI.checked=shot.circles!==false;slitOpen.s1=shot.slit1!==false;slitOpen.s2=shot.slit2!==false;
        time=shot.motionCycles!==undefined?shot.motionCycles/(rows[0].frequency||1):shot.time;camera.yaw=shot.yaw;camera.pitch=shot.pitch;
        camera.distance=26*shot.zoom;camera.orthographic=false;camera.target=V(-.3,0,0);
        if(shot.panX||shot.panY){const B=basis();camera.target=add(camera.target,add(mul(B.right,(shot.panX||0)*camera.distance*.7),mul(B.up,(shot.panY||0)*camera.distance*.7)));}
        draw();out.drawImage(canvas,0,0,out.canvas.width,out.canvas.height);
      }};
    }else requestAnimationFrame(animate);
  })();
  