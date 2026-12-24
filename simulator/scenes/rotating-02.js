
  // The reading controls remain usable even when a device cannot create a 3D context.
  (()=>{
    const fine=matchMedia('(hover:hover) and (pointer:fine)');
    function autoCollapse(element,collapse,delay){
      let timer=0,holdUntil=0;
      const cancel=()=>clearTimeout(timer);
      const schedule=wait=>{cancel();wait=Math.max(wait,holdUntil-Date.now());timer=setTimeout(()=>{if(!element.classList.contains('ui-pinned')&&!element.matches(':hover')&&!element.contains(document.activeElement))collapse()},wait)};
      element.addEventListener('pointerenter',cancel);
      element.addEventListener('pointerleave',()=>schedule(950));
      element.addEventListener('focusin',cancel);
      element.addEventListener('focusout',()=>schedule(750));
      document.addEventListener('pointerdown',event=>{if(!fine.matches&&!element.contains(event.target)&&!element.classList.contains('ui-pinned'))collapse()},true);
      schedule(delay);
      return ms=>{holdUntil=Date.now()+ms;schedule(ms)};
    }
    function setPanel(id,buttonId,hidden){
      const panel=document.getElementById(id),button=document.getElementById(buttonId);
      panel.classList.toggle('collapsed',hidden);
      if(hidden){panel.classList.remove('ui-pinned');const pin=panel.querySelector('.ui-panel-pin');if(pin){pin.textContent='Pin';pin.setAttribute('aria-pressed','false')}}
      button.setAttribute('aria-expanded',String(!hidden));
      button.setAttribute('aria-label',hidden?(id==='control-panel'?'Expand control panel':'Expand explanation'):(id==='control-panel'?'Collapse control panel':'Minimize explanation'));
      if(id==='theory-panel')document.getElementById('theory-panel-body').setAttribute('aria-hidden',String(hidden));
    }
    const controls=document.getElementById('control-panel'),theory=document.getElementById('theory-panel');
    function addPin(panel){
      const pin=document.createElement('button');pin.type='button';pin.className='ui-panel-pin';pin.textContent='Pin';
      pin.title='Keep panel open';pin.setAttribute('aria-label','Keep panel open');pin.setAttribute('aria-pressed','false');
      panel.appendChild(pin);
      pin.addEventListener('click',()=>{
        const pinned=panel.classList.toggle('ui-pinned');
        pin.textContent=pinned?'Unpin':'Pin';pin.setAttribute('aria-pressed',String(pinned));
        pin.setAttribute('aria-label',pinned?'Allow panel to auto-hide':'Keep panel open');
      });
    }
    addPin(controls);addPin(theory);
    const holdControls=autoCollapse(controls,()=>setPanel('control-panel','collapse-panel',true),3200);
    const holdTheory=autoCollapse(theory,()=>setPanel('theory-panel','theory-collapse-button',true),3600);
    if(!window.__ri3dControlsReady){
      document.getElementById('collapse-panel').addEventListener('click',()=>{
        const hidden=!controls.classList.contains('collapsed');
        setPanel('control-panel','collapse-panel',hidden);
        if(!hidden&&innerWidth<=760)setPanel('theory-panel','theory-collapse-button',true);
      });
      document.getElementById('theory-collapse-button').addEventListener('click',()=>{
        const hidden=!theory.classList.contains('collapsed');
        setPanel('theory-panel','theory-collapse-button',hidden);
        if(!hidden&&innerWidth<=760)setPanel('control-panel','collapse-panel',true);
      });
    }
    document.getElementById('collapse-panel').addEventListener('click',()=>{if(controls.classList.contains('collapsed'))setPanel('control-panel','collapse-panel',true);else holdControls(5000)});
    document.getElementById('theory-collapse-button').addEventListener('click',()=>{if(theory.classList.contains('collapsed'))setPanel('theory-panel','theory-collapse-button',true);else holdTheory(8000)});
    const hud=document.querySelector('.distance-hud'),hudToggle=hud.querySelector('.distance-hud-toggle');
    function setHud(hidden){
      hud.classList.toggle('auto-hidden',hidden);
      hudToggle.textContent=hidden?'◉ Distance':'−';
      hudToggle.setAttribute('aria-expanded',String(!hidden));
      hudToggle.setAttribute('aria-label',hidden?'Show distance readout':'Hide distance readout');
    }
    const holdHud=autoCollapse(hud,()=>setHud(true),4400);
    hudToggle.addEventListener('click',()=>{const wasHidden=hud.classList.contains('auto-hidden');setHud(!wasHidden);if(wasHidden)holdHud(5000)});
    const tip=document.querySelector('.camera-tip'),tipToggle=tip.querySelector('.camera-tip-toggle');
    function setTip(hidden){
      tip.classList.toggle('auto-hidden',hidden);
      tipToggle.textContent=hidden?'ⓘ Camera':'−';
      tipToggle.setAttribute('aria-expanded',String(!hidden));
      tipToggle.setAttribute('aria-label',hidden?'Show camera hint':'Hide camera hint');
    }
    const holdTip=autoCollapse(tip,()=>setTip(true),5000);
    tipToggle.addEventListener('click',()=>{const wasHidden=tip.classList.contains('auto-hidden');setTip(!wasHidden);if(wasHidden)holdTip(6000)});
  })();
  