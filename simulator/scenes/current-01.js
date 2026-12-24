
    // The reading panel works independently of the 3D module and its remote imports.
    (()=>{
      const presentation=document.querySelector('#explanation'),openButton=document.querySelector('#explainOpen'),closeButton=document.querySelector('#explainClose');
      const indicator=document.querySelector('#explanationIndicator'),panel=document.querySelector('.panel'),panelToggle=document.querySelector('#panelToggle');
      const fine=matchMedia('(hover:hover) and (pointer:fine)');
      let panelTimer=0,panelHoldUntil=0;
      const pin=document.createElement('button');
      pin.id='uiPanelPin';pin.type='button';pin.textContent='Pin';pin.title='Keep controls open';pin.setAttribute('aria-pressed','false');
      panelToggle.after(pin);
      pin.addEventListener('click',()=>{
        const pinned=panel.classList.toggle('ui-pinned');
        pin.textContent=pinned?'Unpin':'Pin';pin.title=pinned?'Resume automatic hiding':'Keep controls open';pin.setAttribute('aria-pressed',String(pinned));
        clearTimeout(panelTimer);
        if(!pinned)schedulePanel(950);
      });
      function setPanelHidden(hidden){
        panel.classList.toggle('minimized',hidden);
        if(hidden){panel.classList.remove('ui-pinned');pin.textContent='Pin';pin.title='Keep controls open';pin.setAttribute('aria-pressed','false')}
        panelToggle.textContent=hidden?'+':'−';
        panelToggle.title=hidden?'Expand panel':'Minimize control panel';
        panelToggle.setAttribute('aria-label',panelToggle.title);
        panelToggle.setAttribute('aria-expanded',String(!hidden));
      }
      panelToggle.addEventListener('click',()=>{const wasHidden=panel.classList.contains('minimized');setPanelHidden(!wasHidden);if(wasHidden){panelHoldUntil=Date.now()+5000;schedulePanel(5000)}});
      const schedulePanel=delay=>{clearTimeout(panelTimer);delay=Math.max(delay,panelHoldUntil-Date.now());panelTimer=setTimeout(()=>{if(!panel.classList.contains('ui-pinned')&&!panel.matches(':hover')&&!panel.contains(document.activeElement))setPanelHidden(true)},delay)};
      panel.addEventListener('pointerenter',()=>clearTimeout(panelTimer));
      panel.addEventListener('pointerleave',()=>schedulePanel(950));
      panel.addEventListener('focusin',()=>clearTimeout(panelTimer));
      panel.addEventListener('focusout',()=>schedulePanel(1300));
      document.addEventListener('pointerdown',event=>{if(!fine.matches&&!panel.contains(event.target)&&!panel.classList.contains('ui-pinned'))setPanelHidden(true)},true);
      schedulePanel(3400);
      function openReading(){
        if(presentation.open)return;
        presentation.showModal();
        presentation.querySelector('.explanation-body').scrollTop=0;
      }
      openButton.addEventListener('click',openReading);
      indicator.addEventListener('click',openReading);
      closeButton.addEventListener('click',()=>presentation.close());
      presentation.addEventListener('click',event=>{
        const rect=presentation.getBoundingClientRect();
        if(event.target===presentation&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom))presentation.close();
      });
      presentation.addEventListener('close',()=>{
        (panel.classList.contains('minimized')?indicator:openButton).focus({preventScroll:true});
      });
      const note=document.querySelector('#cameraNote'),noteToggle=document.querySelector('#cameraNoteToggle');
      let noteTimer=0,noteHoldUntil=0;
      function setNoteHidden(hidden){
        note.classList.toggle('auto-hidden',hidden);
        noteToggle.textContent=hidden?'ⓘ Camera':'−';
        noteToggle.setAttribute('aria-expanded',String(!hidden));
        noteToggle.setAttribute('aria-label',hidden?'Show camera instructions':'Hide camera instructions');
      }
      function scheduleNote(delay=950){
        clearTimeout(noteTimer);
        delay=Math.max(delay,noteHoldUntil-Date.now());
        noteTimer=setTimeout(()=>{if(!note.matches(':hover')&&!note.contains(document.activeElement))setNoteHidden(true)},delay);
      }
      noteToggle.addEventListener('click',()=>{
        const hidden=note.classList.contains('auto-hidden');
        setNoteHidden(!hidden);
        noteToggle.blur();
        if(hidden){noteHoldUntil=Date.now()+6000;scheduleNote(6000)}
      });
      note.addEventListener('pointerenter',()=>clearTimeout(noteTimer));
      note.addEventListener('pointerleave',()=>scheduleNote());
      note.addEventListener('focusin',()=>clearTimeout(noteTimer));
      note.addEventListener('focusout',()=>scheduleNote(750));
      document.addEventListener('pointerdown',event=>{if(!fine.matches&&!note.contains(event.target))setNoteHidden(true)},true);
      scheduleNote(4600);
    })();
  