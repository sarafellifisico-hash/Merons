
  (()=>{
    const app=document.querySelector('.app');
    const fine=matchMedia('(hover:hover) and (pointer:fine)');
    const panel=document.getElementById('controlPanel');
    const panelToggle=document.getElementById('panelToggle');
    function setPanelHidden(hidden){
      panel.classList.toggle('minimized',hidden);
      if(hidden){panel.classList.remove('ui-pinned');pin.textContent='Pin';pin.setAttribute('aria-pressed','false')}
      app.classList.toggle('panel-minimized',hidden);
      panelToggle.textContent=hidden?'+':'−';
      panelToggle.setAttribute('aria-label',hidden?'Expand controls':'Minimize controls');
      panelToggle.setAttribute('aria-expanded',String(!hidden));
    }
    function autoHide(element,hide,initialDelay=3500){
      let timer=0,holdUntil=0;
      const cancel=()=>clearTimeout(timer);
      const schedule=delay=>{cancel();delay=Math.max(delay,holdUntil-Date.now());timer=setTimeout(()=>{if(!element.classList.contains('ui-pinned')&&!element.matches(':hover')&&!element.contains(document.activeElement))hide()},delay)};
      element.addEventListener('pointerenter',cancel);
      element.addEventListener('pointerleave',()=>schedule(950));
      element.addEventListener('focusin',cancel);
      element.addEventListener('focusout',()=>schedule(700));
      document.addEventListener('pointerdown',event=>{
        if(!fine.matches&&!element.contains(event.target)&&!element.classList.contains('ui-pinned'))hide();
      },true);
      if(initialDelay>=0)schedule(initialDelay);
      return delay=>{holdUntil=Date.now()+delay;schedule(delay)};
    }
    const pin=document.createElement('button');pin.id='uiPanelPin';pin.type='button';pin.textContent='Pin';
    pin.title='Keep controls open';pin.setAttribute('aria-label','Keep controls open');pin.setAttribute('aria-pressed','false');
    panel.appendChild(pin);
    pin.addEventListener('click',()=>{
      const pinned=panel.classList.toggle('ui-pinned');pin.textContent=pinned?'Unpin':'Pin';
      pin.setAttribute('aria-pressed',String(pinned));pin.setAttribute('aria-label',pinned?'Allow controls to auto-hide':'Keep controls open');
      if(!pinned)holdPanel(1300);
    });
    panelToggle.addEventListener('click',()=>{const wasHidden=panel.classList.contains('minimized');setPanelHidden(!wasHidden);if(wasHidden)holdPanel(5000)});
    const holdPanel=autoHide(panel,()=>setPanelHidden(true),3300);

    document.querySelectorAll('#tip,.legend').forEach((box,index)=>{
      const indicator=box.querySelector('.auto-indicator');
      function setHidden(hidden){
        box.classList.toggle('auto-hidden',hidden);
        indicator.setAttribute('aria-expanded',String(!hidden));
      }
      indicator.addEventListener('click',()=>{setHidden(false);holdBox(6500)});
      const holdBox=autoHide(box,()=>setHidden(true),index<2?4000:4600);
    });

    const explanation=document.getElementById('explanation');
    const explanationIndicator=document.getElementById('explanationIndicator');
    const explainOpen=document.getElementById('explainOpen');
    const explainClose=document.getElementById('explainClose');
    function openExplanation(){
      explanation.classList.add('open');
      explainClose.focus({preventScroll:true});
    }
    function closeExplanation(){
      if(!explanation.classList.contains('open'))return;
      explanation.classList.remove('open');
      (panel.classList.contains('minimized')?explanationIndicator:explainOpen).focus({preventScroll:true});
    }
    explainOpen.addEventListener('click',openExplanation);
    explanationIndicator.addEventListener('click',openExplanation);
    explainClose.addEventListener('click',closeExplanation);
    document.addEventListener('pointerdown',event=>{
      if(explanation.classList.contains('open')&&!explanation.contains(event.target)&&!explainOpen.contains(event.target))closeExplanation();
    },true);
    addEventListener('keydown',event=>{if(event.key==='Escape')closeExplanation()});
  })();
  