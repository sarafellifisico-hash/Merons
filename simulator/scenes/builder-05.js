
// Auto-collapse the pair explanation and keep the mobile control-panel handle available.
(()=>{
  const notes=document.getElementById('pairNotes');
  const panel=document.getElementById('panel');
  const fine=matchMedia('(hover:hover) and (pointer:fine)');
  const zone=document.getElementById('panelEdgeZone'),toggle=document.getElementById('toggleBtn');
  let edgeTimer=0;
  function reveal(){
    clearTimeout(edgeTimer);
    panel.classList.remove('edge-hidden');
    panel.inert=false;
    document.body.classList.remove('panel-edge-hidden');
    zone.setAttribute('aria-expanded','true');
  }
  function hidePanel(ignoreHover=false){
    if(panel.classList.contains('ui-pinned')||(!ignoreHover&&(panel.matches(':hover')||panel.contains(document.activeElement))))return;
    if(fine.matches){panel.classList.add('edge-hidden');panel.inert=true}
    else if(!panel.classList.contains('minimized'))toggle.click();
    document.body.classList.add('panel-edge-hidden');
    zone.setAttribute('aria-expanded','false');
  }
  function schedulePanel(delay=900){clearTimeout(edgeTimer);edgeTimer=setTimeout(()=>hidePanel(),delay)}
  window.revealControlPanel=reveal;
  if(!window.__meronicMainPanelReady){
    toggle.addEventListener('click',()=>{
      reveal();const hidden=panel.classList.toggle('minimized');
      document.body.classList.toggle('pair-panel-minimized',hidden);
      toggle.textContent=hidden?'+':'−';
      toggle.setAttribute('aria-expanded',String(!hidden));
      toggle.setAttribute('aria-label',hidden?'Open control panel':'Minimize control panel');
    });
  }
  toggle.addEventListener('click',()=>{
    if(panel.classList.contains('minimized')){
      panel.classList.remove('ui-pinned');document.body.classList.add('panel-edge-hidden');
      zone.setAttribute('aria-expanded','false');
    }
  });
  zone.addEventListener('click',()=>{
    if(panel.classList.contains('minimized'))toggle.click();
    reveal();schedulePanel(6500);
  });
  panel.addEventListener('pointerenter',()=>clearTimeout(edgeTimer));
  panel.addEventListener('pointerleave',()=>schedulePanel());
  panel.addEventListener('focusin',()=>clearTimeout(edgeTimer));
  panel.addEventListener('focusout',()=>schedulePanel(1300));
  const pin=document.createElement('button');
  pin.id='uiPanelPin';pin.type='button';pin.textContent='Pin';pin.title='Keep controls open';
  pin.setAttribute('aria-label','Keep controls open');pin.setAttribute('aria-pressed','false');
  toggle.after(pin);
  pin.addEventListener('click',()=>{
    const pinned=panel.classList.toggle('ui-pinned');
    pin.textContent=pinned?'Unpin':'Pin';pin.setAttribute('aria-pressed',String(pinned));
    pin.setAttribute('aria-label',pinned?'Allow controls to auto-hide':'Keep controls open');
    if(pinned)clearTimeout(edgeTimer);else schedulePanel(1800);
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!panel.classList.contains('edge-hidden')&&!panel.classList.contains('minimized')){
      panel.classList.remove('ui-pinned');pin.setAttribute('aria-pressed','false');pin.textContent='Pin';
      hidePanel(true);zone.focus({preventScroll:true});
    }
  });
  schedulePanel(3400);
  let noteTimer=0,noteHoldUntil=0;
  function hideNotes(){
    if(!notes.hidden&&!notes.classList.contains('collapsed')&&!notes.classList.contains('ui-pinned'))notes.querySelector('#pairNotesToggle')?.click();
  }
  function scheduleNotes(delay=480){
    clearTimeout(noteTimer);
    delay=Math.max(delay,noteHoldUntil-Date.now());
    noteTimer=setTimeout(()=>{if(!notes.matches(':hover')&&!notes.contains(document.activeElement))hideNotes()},delay);
  }
  notes.addEventListener('pointerenter',()=>clearTimeout(noteTimer));
  notes.addEventListener('pointerleave',()=>scheduleNotes());
  notes.addEventListener('focusin',()=>clearTimeout(noteTimer));
  notes.addEventListener('focusout',()=>scheduleNotes(750));
  notes.addEventListener('click',event=>{
    if(!event.target.closest('#pairNotesToggle'))return;
    notes.classList.toggle('ui-pinned',!notes.classList.contains('collapsed'));
    if(notes.classList.contains('ui-pinned'))clearTimeout(noteTimer);
  });
  new MutationObserver(()=>{
    if(!notes.hidden&&!notes.classList.contains('collapsed'))scheduleNotes(4200);
  }).observe(notes,{attributes:true,attributeFilter:['hidden','data-mode']});
  if(!notes.hidden)scheduleNotes(4200);
  document.addEventListener('pointerdown',event=>{
    if(fine.matches)return;
    if(!notes.contains(event.target))hideNotes();
    if(!panel.contains(event.target)&&!zone.contains(event.target))hidePanel(true);
  },true);
})();
