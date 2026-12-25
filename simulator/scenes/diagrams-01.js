
(() => {
  const root=document.getElementById('ic2d-lab');
  const canvas=document.getElementById('ic2d-canvas');
  const ctx=canvas.getContext('2d');
  const amp=document.getElementById('ic2d-amplitude');
  const freq=document.getElementById('ic2d-frequency');
  const ampValue=document.getElementById('ic2d-amp-value');
  const ampLabel=document.getElementById('ic2d-amp-label');
  const freqValue=document.getElementById('ic2d-freq-value');
  const playButton=document.getElementById('ic2d-play');
  const resetButton=document.getElementById('ic2d-reset');
  const stateValue=document.getElementById('ic2d-state-value');
  const stateCopy=document.getElementById('ic2d-state-copy');
  const caption=document.getElementById('ic2d-mode-caption');
  const panelToggle=root.querySelector('.ic2d-panel-toggle');
  const modes=[...root.querySelectorAll('.ic2d-mode')];
  const strobeSection=document.getElementById('ic2d-strobe-section');
  const strobeToggle=document.getElementById('ic2d-strobe-toggle');
  const strobeControls=document.getElementById('ic2d-strobe-controls');
  const strobePlay=document.getElementById('ic2d-strobe-play');
  const frameCounter=document.getElementById('ic2d-frame-counter');
  const framePrev=document.getElementById('ic2d-frame-prev');
  const frameNext=document.getElementById('ic2d-frame-next');
  let mode='compalphas',playing=true,tabActive=true,time=0,last=performance.now();
  const STROBE_FRAMES=9, STROBE_HOLD_SECONDS=.8;
  let strobeActive=false,strobePlaying=false,strobeWasPlaying=true,strobeFrame=0,strobeDirection=1,strobeElapsed=0;
  const settings={compalphas:{amp:20,freq:.6},magnets:{amp:20,freq:.6},triad:{amp:45,freq:.6}};
  const modeMeta={
    compalphas:{title:'Compalphas A–B · Common Interaction Circle',aria:'Cyclical Interaction between Compalphas A and B'},
    magnets:{title:'Magnets A–B · Toroidal magnetic fields',aria:'Cyclical Interaction between magnets A and B'},
    triad:{title:'Alpha Triad A–B–C · 120° geometric fission',aria:'Cyclical Interaction and geometric fission of Alpha Triad A B C'}
  };
  const interactionCircleRadii=[28,44,62,83,108,138,172,211,255];
  const interactionCircleOpacity=.33; // 0 = invisible; 1 = fully opaque

  function line(x1,y1,x2,y2,color,width=2,dash=[]){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.restore()}
  function infiniteLine(x,y,angle,color,width=2){const L=1500;line(x-Math.cos(angle)*L,y-Math.sin(angle)*L,x+Math.cos(angle)*L,y+Math.sin(angle)*L,color,width)}
  function point(x,y,label,color='#fff',side=1){ctx.save();ctx.fillStyle='#020208';ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=color;ctx.font='600 17px Fragment Mono, monospace';ctx.textAlign=side<0?'right':'left';ctx.fillText(label,x+side*14,y-12);ctx.restore()}
  function arrowAxis(x,y,angle,length,label){const dx=Math.cos(angle)*length/2,dy=Math.sin(angle)*length/2;line(x-dx,y-dy,x+dx,y+dy,'#ff5050',3);const tx=x+dx,ty=y+dy,s=14;ctx.save();ctx.fillStyle='#ff5050';ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(tx-s*Math.cos(angle-.48),ty-s*Math.sin(angle-.48));ctx.lineTo(tx-s*Math.cos(angle+.48),ty-s*Math.sin(angle+.48));ctx.closePath();ctx.fill();ctx.font='600 13px Fragment Mono, monospace';ctx.fillText(label,tx+8,ty+4);ctx.restore()}
  function circle(x,y,r,color='#3a9bff',width=3){if(!Number.isFinite(r)||r>5000)return;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.shadowColor=color;ctx.shadowBlur=16;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.restore()}
  function interactionCircles(x,y,planeAngle){
    const ux=Math.cos(planeAngle),uy=Math.sin(planeAngle);
    ctx.save();
    ctx.strokeStyle=`rgba(211,225,230,${interactionCircleOpacity})`;
    ctx.lineWidth=1.15;
    ctx.setLineDash([3,6]);
    for(const direction of [-1,1]){
      for(const radius of interactionCircleRadii){
        ctx.beginPath();
        ctx.arc(...MeronicCore.tangentCircleCenter(x,y,ux,uy,radius,direction),radius,0,Math.PI*2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function grid(){ctx.save();ctx.strokeStyle='rgba(255,255,255,.045)';ctx.lineWidth=1;for(let p=0;p<=1040;p+=80){line(p,0,p,1040,'rgba(255,255,255,.045)',1);line(0,p,1040,p,'rgba(255,255,255,.045)',1)}ctx.restore()}
  function info(lines,warning=false){ctx.save();ctx.fillStyle='rgba(5,8,14,.82)';ctx.fillRect(16,16,700,92);ctx.strokeStyle='rgba(122,168,255,.18)';ctx.strokeRect(16,16,700,92);ctx.font='600 16px Fragment Mono, monospace';lines.forEach((text,i)=>{ctx.fillStyle=i===0?(warning?'#ffe06b':'#7aa8ff'):i===1?'#dde6f6':'#8d9bb7';ctx.fillText(text,28,43+i*25)});ctx.restore()}
  function drawMagnet(x,y,angle){const length=126,width=30;ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle='#ef4343';ctx.fillRect(0,-width/2,length/2,width);ctx.fillStyle='#2387df';ctx.fillRect(-length/2,-width/2,length/2,width);ctx.strokeStyle='#e9f0ff';ctx.lineWidth=3;ctx.strokeRect(-length/2,-width/2,length,width);line(0,-width/2,0,width/2,'#e9f0ff',2);ctx.fillStyle='#fff';ctx.font='700 14px Fragment Mono, monospace';ctx.textAlign='center';ctx.fillText('N',length/4,5);ctx.fillText('S',-length/4,5);ctx.restore()}

  function frameAngle(index){return (+amp.value)*Math.PI/180*(2*index/(STROBE_FRAMES-1)-1)}
  function drawStrobeGhosts(Ax,Bx,cy){
    const cx=(Ax+Bx)/2,halfDistance=(Bx-Ax)/2;
    for(let i=0;i<STROBE_FRAMES;i++){
      if(i===strobeFrame)continue;
      const theta=frameAngle(i),tan=Math.tan(theta),circleY=cy-halfDistance*tan;
      const circleRadius=Math.hypot(halfDistance,circleY-cy);
      const strength=1-Math.abs(i-strobeFrame)/(STROBE_FRAMES-1);
      ctx.save();ctx.globalAlpha=.09;
      for(const [x,planeAngle] of [[Ax,-theta],[Bx,theta]]){
        const ux=Math.cos(planeAngle),uy=Math.sin(planeAngle);
        for(const radius of [83,172])for(const direction of [-1,1]){
          ctx.beginPath();ctx.strokeStyle='#d3e1e6';ctx.lineWidth=1;
          ctx.arc(x+direction*ux*radius,cy+direction*uy*radius,radius,0,Math.PI*2);ctx.stroke();
        }
      }
      ctx.restore();
      ctx.save();ctx.globalAlpha=.19+.09*strength;
      ctx.strokeStyle='#71b5ff';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.arc(cx,circleY,circleRadius,0,Math.PI*2);ctx.stroke();
      ctx.restore();
      ctx.save();ctx.globalAlpha=.105+.055*strength;
      infiniteLine(Ax,cy,-theta,'#00df82',1.4);
      infiniteLine(Bx,cy,theta,'#00df82',1.4);
      ctx.restore();
      ctx.save();ctx.globalAlpha=.19+.08*strength;
      arrowAxis(Ax,cy,Math.atan2(-1,-tan),390,'');
      arrowAxis(Bx,cy,Math.atan2(1,-tan),390,'');
      ctx.restore();
    }
  }
  function drawStrobeTimeline(){
    ctx.save();ctx.textAlign='left';ctx.fillStyle='#9baacc';ctx.font='600 15px Fragment Mono, monospace';
    ctx.fillText('NINE STATIC CONFIGURATIONS  ·  ALPHA AXES A / B',51,845);
    for(let i=0;i<STROBE_FRAMES;i++){
      const x=51+i*105,y=865,w=97,h=98,selected=i===strobeFrame,theta=frameAngle(i),tan=Math.tan(theta);
      ctx.fillStyle=selected?'rgba(37,73,111,.78)':'rgba(12,22,37,.82)';ctx.fillRect(x,y,w,h);
      ctx.strokeStyle=selected?'#7aa8ff':'#32445e';ctx.lineWidth=selected?2:1;ctx.strokeRect(x,y,w,h);
      ctx.fillStyle=selected?'#e5efff':'#7e8fae';ctx.font='700 14px Fragment Mono, monospace';
      ctx.fillText(String(i+1).padStart(2,'0'),x+8,y+18);
      for(const [px,axisAngle] of [[x+28,Math.atan2(-1,-tan)],[x+69,Math.atan2(1,-tan)]]){
        const vx=Math.cos(axisAngle)*22,vy=Math.sin(axisAngle)*22;
        line(px-vx,y+50-vy,px+vx,y+50+vy,selected?'#ff7373':'#ac5b63',2);
        ctx.beginPath();ctx.fillStyle=selected?'#fff':'#91a4bd';ctx.arc(px,y+50,2.5,0,Math.PI*2);ctx.fill();
      }
      const degrees=theta*180/Math.PI;
      ctx.fillStyle=selected?'#e5efff':'#8999b3';ctx.textAlign='center';ctx.font='600 13px Fragment Mono, monospace';
      ctx.fillText(`${degrees>0?'+':''}${degrees.toFixed(0)}°`,x+w/2,y+87);ctx.textAlign='left';
    }
    ctx.restore();
  }

  function drawPair(isMagnet){
    const cx=520,cy=545,D0=430,theta=strobeActive&&!isMagnet?frameAngle(strobeFrame):(+amp.value)*Math.PI/180*Math.sin(time),tan=Math.tan(theta);
    const Ax=cx-D0/2,Bx=cx+D0/2,Py=cy-D0/2*tan,r=Math.hypot(D0/2,Py-cy);
    interactionCircles(Ax,cy,-theta);interactionCircles(Bx,cy,theta);
    if(strobeActive&&!isMagnet)drawStrobeGhosts(Ax,Bx,cy);
    line(0,cy,1040,cy,'#2a6a8a',2.5,[12,10]);circle(cx,Py,r);
    infiniteLine(Ax,cy,-theta,'#00df82',2.5);infiniteLine(Bx,cy,theta,'#00df82',2.5);
    const angleA=Math.atan2(-1,-tan),angleB=Math.atan2(1,-tan);
    if(isMagnet){drawMagnet(Ax,cy,angleA);drawMagnet(Bx,cy,angleB)}else{arrowAxis(Ax,cy,angleA,390,'αA');arrowAxis(Bx,cy,angleB,390,'αB');point(Ax,cy,'Compalpha A','#fff',-1);point(Bx,cy,'Compalpha B')}
    ctx.save();ctx.fillStyle='#ffe06b';ctx.beginPath();ctx.arc(cx,Py,5,0,Math.PI*2);ctx.fill();ctx.restore();
    const deg=theta*180/Math.PI;
    if(strobeActive&&!isMagnet){
      drawStrobeTimeline();
      info([`STATIC CONFIGURATION  ${strobeFrame+1} / ${STROBE_FRAMES}`,`AXES  A ${(-deg).toFixed(1)}°  ·  B ${deg.toFixed(1)}°`,`APPARENT OSCILLATION  ·  NO MATERIAL MOTION`]);
      stateValue.textContent=`Static frame ${strobeFrame+1} of ${STROBE_FRAMES} · apparent motion`;
      stateCopy.textContent='The Alpha Points remain fixed while the axes, planes and interaction circles are shown in distinct geometric configurations. Playing the frames creates an appearance of oscillation, not the travel of a substantial body.';
      return;
    }
    info([`AMPLITUDE  A ${(-deg).toFixed(1)}°  ·  B ${deg.toFixed(1)}°`,`CIC DIAMETER  ${(r*2).toFixed(0)} px  =  D₀ / cos θ`,isMagnet?'Fixed polarity · red North · blue South':'Equal oscillation · opposite directions · conserved CIC center']);
    stateValue.textContent=isMagnet?'Constant magnetic polarity':'Coupled oscillation';
    stateCopy.textContent=isMagnet?'The two magnetic axes oscillate without reversing their North–South polarity. Their toroidal field geometry follows the same Cyclical Interaction rule.':'Alpha Axes A and B oscillate by equal angles in opposite directions while conserving the center of the Common Interaction Circle.';
  }

  function drawTriad(){
    const baseX=355,cy=520,D0=400,excursion=+amp.value;
    const displacement=playing?excursion*Math.sin(time):excursion;
    const thetaDeg=30+displacement,theta=thetaDeg*Math.PI/180;
    const safeCos=Math.abs(Math.cos(theta))<.018?Math.sign(Math.cos(theta)||1)*.018:Math.cos(theta);
    const centerX=baseX+D0/2*Math.tan(theta),r=Math.abs(D0/2/safeCos),Cx=centerX+r;
    const Ay=cy-D0/2,By=cy+D0/2;
    const vertices=[[baseX,Ay,'A'],[baseX,By,'B']];if(Cx<1800&&Cx>-600)vertices.push([Cx,cy,'C']);
    vertices.forEach(([x,y])=>interactionCircles(x,y,Math.atan2(y-cy,x-centerX)));
    circle(centerX,cy,r);
    line(baseX,Ay,baseX,By,'rgba(255,255,255,.5)',1.5,[8,8]);
    if(Cx<1800&&Cx>-600){line(baseX,Ay,Cx,cy,'rgba(255,255,255,.55)',1.4,[8,8]);line(baseX,By,Cx,cy,'rgba(255,255,255,.55)',1.4,[8,8])}
    vertices.forEach(([x,y,label])=>{const radial=Math.atan2(y-cy,x-centerX);infiniteLine(x,y,radial,'#00df82',1.8);arrowAxis(x,y,radial+Math.PI/2,220,`α${label}`);point(x,y,label,label==='C'?'#ffe06b':'#fff')});
    ctx.save();ctx.fillStyle='#7aa8ff';ctx.beginPath();ctx.arc(centerX,cy,5,0,Math.PI*2);ctx.fill();ctx.restore();
    const fission=excursion>=59.5&&(!playing||displacement>59);
    if(Cx>=1030||!Number.isFinite(Cx)){ctx.save();ctx.fillStyle='#ffe06b';ctx.font='700 18px Fragment Mono, monospace';ctx.textAlign='right';ctx.fillText('C  →  ∞',1005,cy-18);ctx.beginPath();ctx.moveTo(1000,cy);ctx.lineTo(978,cy-12);ctx.lineTo(978,cy+12);ctx.closePath();ctx.fill();ctx.restore()}
    info([`AXIS DISPLACEMENT  αA ${displacement.toFixed(1)}°  ·  αB ${(-displacement).toFixed(1)}°`,`RANGE  −${excursion.toFixed(1)}° ↔ +${excursion.toFixed(1)}°  ·  PEAK-TO-PEAK ${(2*excursion).toFixed(1)}°`,`θ TOTAL  ${thetaDeg.toFixed(1)}°  ·  C ${Cx>1800?'→ ∞':`x = ${Cx.toFixed(0)} px`}`],fission);
    stateValue.textContent=fission?'120° peak-to-peak · meronic fission':excursion<.5?'0° oscillation · structural equilibrium':displacement<0?'Negative excursion·compression':'Positive excursion·expansion';
    stateCopy.textContent=fission?'At the positive +60° extreme, θ reaches 90°, the Common Interaction Circle tends to infinite radius and Compalpha C is projected to the right.':excursion<.5?'Each axis has zero displacement from its own equilibrium direction, while the three structural directions remain separated by 120°.':displacement<0?'The axes are in the negative half-cycle. In this chosen projection the Triad contracts; the singular fission limit lies at the opposite, positive extreme.':'The axes are in the positive half-cycle. Compalpha C moves horizontally to the right as the Common Interaction Circle expands.';
    if(fission){ctx.save();ctx.fillStyle='rgba(2,2,8,.78)';ctx.fillRect(320,470,650,100);ctx.strokeStyle='rgba(255,224,107,.45)';ctx.strokeRect(320,470,650,100);ctx.fillStyle='#ffe06b';ctx.font='700 32px Fragment Mono, monospace';ctx.textAlign='center';ctx.fillText('FISSION  ·  C → ∞',645,530);ctx.restore()}
  }

  function draw(){ctx.clearRect(0,0,1040,1040);grid();if(mode==='triad')drawTriad();else drawPair(mode==='magnets')}
  function syncStrobeControls(){
    frameCounter.textContent=`Frame ${strobeFrame+1} / ${STROBE_FRAMES}`;
    framePrev.disabled=strobeFrame===0;
    frameNext.disabled=strobeFrame===STROBE_FRAMES-1;
    strobePlay.textContent=strobePlaying?'Pause sequence':'Play sequence';
    canvas.setAttribute('aria-label',`Static geometric configuration ${strobeFrame+1} of ${STROBE_FRAMES} for Compalphas A and B`);
  }
  function stopStrobe(){
    if(!strobeActive)return;
    strobeActive=false;strobePlaying=false;playing=strobeWasPlaying;
    strobeControls.hidden=true;strobeToggle.textContent='How Can Immaterial Geometry Oscillate If It Is Nothing?';
    strobeToggle.classList.remove('active');strobeToggle.setAttribute('aria-expanded','false');strobeToggle.setAttribute('aria-pressed','false');
    playButton.disabled=false;playButton.textContent=playing?'Pause':'Play';freq.disabled=false;
    caption.querySelector('.ic2d-caption-text').textContent=modeMeta[mode].title;
    canvas.setAttribute('aria-label',modeMeta[mode].aria);draw();
  }
  function startStrobe(){
    if(mode!=='compalphas')return;
    strobeWasPlaying=playing;playing=false;strobeActive=true;strobePlaying=true;
    strobeFrame=0;strobeDirection=1;strobeElapsed=0;
    playButton.disabled=true;playButton.textContent='Play';freq.disabled=true;
    strobeControls.hidden=false;strobeToggle.textContent='Return to Continuous View';
    strobeToggle.classList.add('active');strobeToggle.setAttribute('aria-expanded','true');strobeToggle.setAttribute('aria-pressed','true');
    caption.querySelector('.ic2d-caption-text').textContent='Compalphas A–B · static geometric frames';
    syncStrobeControls();draw();
  }
  function animate(now){
    const dt=Math.min((now-last)/1000,.05);last=now;
    if(tabActive){
      if(strobeActive){
        if(strobePlaying){
          strobeElapsed+=dt;
          if(strobeElapsed>=STROBE_HOLD_SECONDS){
            strobeElapsed=0;
            if(strobeFrame===STROBE_FRAMES-1)strobeDirection=-1;
            else if(strobeFrame===0)strobeDirection=1;
            strobeFrame+=strobeDirection;syncStrobeControls();draw();
          }
        }
      }else{if(playing)time+=dt*(+freq.value)*Math.PI*.9;draw()}
    }
    requestAnimationFrame(animate);
  }
  function sync(){const value=+amp.value;ampValue.textContent=mode==='triad'?`±${value.toFixed(1)}° · ${(2*value).toFixed(1)}° p-p`:`${value.toFixed(0)}°`;freqValue.textContent=`${(+freq.value).toFixed(2)} Hz`;settings[mode]={amp:value,freq:+freq.value};if(strobeActive){strobeElapsed=0;draw()}}
  function selectMode(next){stopStrobe();settings[mode]={amp:+amp.value,freq:+freq.value};mode=next;strobeSection.hidden=mode!=='compalphas';modes.forEach(button=>button.classList.toggle('active',button.dataset.mode===mode));amp.max=mode==='triad'?60:70;amp.step=mode==='triad'?.5:1;ampLabel.textContent=mode==='triad'?'Maximum individual excursion':'Oscillatory amplitude';amp.value=settings[mode].amp;freq.value=settings[mode].freq;caption.querySelector('.ic2d-caption-text').textContent=modeMeta[mode].title;canvas.setAttribute('aria-label',modeMeta[mode].aria);time=mode==='triad'?Math.PI/2:0;sync();draw()}
  modes.forEach(button=>button.addEventListener('click',()=>selectMode(button.dataset.mode)));
  amp.addEventListener('input',sync);freq.addEventListener('input',sync);
  strobeToggle.addEventListener('click',()=>strobeActive?stopStrobe():startStrobe());
  strobePlay.addEventListener('click',()=>{strobePlaying=!strobePlaying;strobeElapsed=0;syncStrobeControls()});
  for(const [button,delta] of [[framePrev,-1],[frameNext,1]])button.addEventListener('click',()=>{
    strobePlaying=false;strobeElapsed=0;strobeFrame=Math.max(0,Math.min(STROBE_FRAMES-1,strobeFrame+delta));
    syncStrobeControls();draw();
  });
  playButton.addEventListener('click',()=>{playing=!playing;playButton.textContent=playing?'Pause':'Play';if(!playing&&mode==='triad')time=Math.PI/2});
  resetButton.addEventListener('click',()=>{stopStrobe();settings[mode]=mode==='triad'?{amp:45,freq:.6}:{amp:20,freq:.6};amp.value=settings[mode].amp;freq.value=settings[mode].freq;time=mode==='triad'?Math.PI/2:0;playing=true;playButton.textContent='Pause';sync()});
  function setPanelCollapsed(collapsed){
    root.classList.toggle('panel-collapsed',collapsed);
    if(collapsed){panel.classList.remove('ui-pinned');pin.textContent='Pin';pin.setAttribute('aria-pressed','false')}
    panelToggle.textContent=collapsed?'+':'−';panelToggle.setAttribute('aria-label',collapsed?'Expand control panel':'Minimize control panel');panelToggle.setAttribute('aria-expanded',String(!collapsed));
  }
  const panel=root.querySelector('.ic2d-panel');
  const pin=document.createElement('button');pin.id='uiPanelPin';pin.type='button';pin.textContent='Pin';pin.title='Keep controls open';
  pin.setAttribute('aria-label','Keep controls open');pin.setAttribute('aria-pressed','false');panel.appendChild(pin);
  pin.addEventListener('click',()=>{const pinned=panel.classList.toggle('ui-pinned');pin.textContent=pinned?'Unpin':'Pin';pin.setAttribute('aria-pressed',String(pinned));pin.setAttribute('aria-label',pinned?'Allow controls to auto-hide':'Keep controls open');if(!pinned)holdPanel(1300)});
  panelToggle.addEventListener('click',()=>{const wasHidden=root.classList.contains('panel-collapsed');setPanelCollapsed(!wasHidden);if(wasHidden)holdPanel(5000)});
  function autoHide(element,hide,initialDelay){
    let timer=0,holdUntil=0;const fine=matchMedia('(hover:hover) and (pointer:fine)');
    const cancel=()=>clearTimeout(timer);
    const schedule=delay=>{cancel();delay=Math.max(delay,holdUntil-Date.now());timer=setTimeout(()=>{if(!element.classList.contains('ui-pinned')&&!element.matches(':hover')&&!element.contains(document.activeElement))hide()},delay)};
    element.addEventListener('pointerenter',cancel);
    element.addEventListener('pointerleave',()=>schedule(950));
    element.addEventListener('focusin',cancel);
    element.addEventListener('focusout',()=>schedule(750));
    document.addEventListener('pointerdown',event=>{if(!fine.matches&&!element.contains(event.target)&&!element.classList.contains('ui-pinned'))hide()},true);
    schedule(initialDelay);
    return delay=>{holdUntil=Date.now()+delay;schedule(delay)};
  }
  const holdPanel=autoHide(panel,()=>setPanelCollapsed(true),3400);
  const captionToggle=caption.querySelector('.ic2d-caption-toggle');
  function setCaptionHidden(hidden){caption.classList.toggle('auto-hidden',hidden);captionToggle.setAttribute('aria-expanded',String(!hidden))}
  captionToggle.addEventListener('click',()=>{setCaptionHidden(false);holdCaption(6500)});
  const holdCaption=autoHide(caption,()=>setCaptionHidden(true),4500);
  addEventListener('message',event=>{if(event.data?.type==='TUIDG_TAB_ACTIVE'){tabActive=!!event.data.active;if(tabActive&&strobeActive)draw()}});
  sync();
  if(new URLSearchParams(location.search).has('cinema')){
    window.MeronicCinema={
      renderAt(shot,out){
        if(mode!==shot.mode)selectMode(shot.mode);
        playing=true;amp.value=shot.amplitude;freq.value=shot.frequency;
        time=(shot.motionCycles??(shot.time*(+freq.value)))*Math.PI*.9;
        // Keep the original logical 1040² diagram, rendered at export resolution.
        const h=out.canvas.height, w=out.canvas.width, side=Math.round(h*.96);
        if(canvas.width!==side||canvas.height!==side){canvas.width=side;canvas.height=side;}
        ctx.setTransform(side/1040,0,0,side/1040,0,0);
        draw();
        const scale=shot.cameraKeys?.length?1/shot.zoom:1, size=side*scale;
        out.drawImage(canvas, Math.round((w-size)/2-(shot.panX||0)*w*.5),Math.round((h-size)/2+(shot.panY||0)*h*.5),size,size);
      }
    };
  }else requestAnimationFrame(animate);
})();
