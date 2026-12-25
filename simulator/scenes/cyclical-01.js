
        // TEXTOS EXPLICATIVOS FUTUROS — associe o id do controle ao texto desejado.
        // Use as crases (`...`) já preparadas abaixo: elas aceitam várias linhas,
        // parágrafos e quebras de linha sem interromper o JavaScript.
        // Exemplo:
        // amplitudeSlider: `Primeira linha.
        // Segunda linha.
        // Terceira linha...`
        const FUNCTION_HELP = {
            amplitudeSlider: `In the Meronic Model, there are no "sinusoidal energy waves" traveling through a supposed empty void; consequently, the light's oscillation frequency does not determine a supposed "wavelength." Here, the radiation's "color" is determined by the Oscillatory Amplitude of the Compalphas that constitute the various "continuous physical media"—such as the vacuum of space.`,
            frequencySlider: `Oscillatory Frequency controls how many complete Cyclic Interaction cycles occur each second. It changes the oscillation rate without changing the selected amplitude or the automatically calculated size of the Interaction Circles.`,
            gammaSlider: `The attenuation of the Oscillatory Amplitude of Compalphas—resulting from distance, density, and the structural complexity arising from the chemical composition of the physical medium—is the true cause of the "reddening of light," rather than a supposed "stretching" of a sine wave due to a supposed "expansion of the universe" (of space) resulting from a supposed "Big Bang." Setting γ back to zero stops further attenuation at the current envelope; only Re-energize restores it to 100%.`,
            compalphaCountSlider: () => {
                const count = Number(document.getElementById('compalphaCountSlider').value);
                const radius = 8 / (count - 1);
                const diameter = radius * 2;
                let detail = `Dynamic Row setting: the ${count} Compalphas—including the two near the electrode tips—are distributed at equal distances between A and B. The CI radius is recalculated automatically as R = 8/(N−1) = ${radius.toFixed(2)}, giving CI Ø = ${diameter.toFixed(2)}, exactly equal to the distance between neighboring Compalphas.`;
                if (count === 2) detail += ` With no intermediate Compalpha, only the two at the electrode tips participate directly in the Cyclic Interaction; a visible plasma glow is unlikely because that phenomenon results from the excitation of countless Merons.`;
                if (count === 3) detail += ` With only one intermediate Compalpha, all three remain directly connected through their Interaction Circles and transfer oscillatory energy without the emission of supposed particles or sinusoidal waves.`;
                if (count === 9) detail += ` This represents an extreme vacuum with a row of nine Merons, each represented here by a single Compalpha.`;
                return detail;
            },
            metalphaCountSlider: () => {
                const count = Number(document.getElementById('metalphaCountSlider').value);
                const diameter = document.getElementById('metalphaCIDiameterValue').textContent;
                return `Intermediate view: ${count} Metalpha ${count === 1 ? 'Meron' : 'Merons'} with 12 Compalphas each. Their internal Alpha Point positions stay fixed while only the CI diameter changes to approximately meet Alpha Points of other Metalpha Merons. Current visible CI Ø = ${diameter}. This visual arrangement does not change microscopic energy calculations.`;
            },
            btnDynamicRow: `Returns to the dynamic single-row view. The Compalpha count in this section determines their equal spacing between the electrodes and the automatic diameter of every Interaction Circle.`,
            btnMode4: `What we have here is the phenomenon of "light polarization." If countless Merons (Compalphas) at A are oscillating across countless planes (V, H, O), and if the light reaching B passes through a material that restricts Compalpha oscillations to specific planes, then the Compalphas at B that relied on oscillations within the restricted planes would cease to oscillate.`,
            btnViewMicroscopic: `Microscopic view: shows the selected Dynamic Row or Polarization arrangement in full detail, including the Compalpha structure, Alpha Axes and optional Alpha Planes. Its blue and white CI layers use 50% opacity, while PA, EA and Alpha Planes retain their original clarity. This setting is independent from the more transparent intermediate Metalpha view.`,
            btnViewIntermediate: `Intermediate Meronic view: choose 1 to 12 Metalpha Merons, each containing 12 Compalphas. Their centers are distributed along the electrode interval, with a single Metalpha centered between the tips. The Alpha Points keep their internal positions; the CI diameter adapts to approximately intersect Alpha Points of other Metalpha Merons. One CI layer is drawn per Compalpha at 7.8% opacity. The meshes oscillate in place, while microscopic Dynamic Row or Polarization settings continue to govern the energy calculation.`,
            btnViewMacroscopic: `Macroscopic view: hides both geometric scales and shows only their aggregate luminous plasma representation. Its color and intensity remain governed by the same corrected oscillatory model.`,
            btnPV: `In this position, the crystalline structure of the "polarizer" prevents Compalphas from oscillating in the Vertical Plane (VERTICAL OSCILLATIONS BLOCKED), allowing only oscillations from other planes of oscillation to pass through.`,
            btnPO: `In this position, the crystalline structure of the "polarizer" prevents Compalphas from oscillating in the oblique planes (OBLIQUE OSCILLATIONS BLOCKED), allowing only oscillations from other planes to pass through.`,
            btnPH: `In this configuration, the crystalline structure of the "polarizer" prevents Compalphas from oscillating in the Horizontal Plane (HORIZONTAL OSCILLATIONS BLOCKED), allowing only oscillations from other planes to pass through.`,
            btnResetPol: `Clears all three polarization filters and releases every Compalpha that had been held at its neutral angular position.`,
            togglePlanoAlpha: `Shows or hides the circular Alpha Plane of every visible Compalpha without changing its oscillation or its Interaction Circles.`,
            btnReenergize: `Restores the oscillatory envelope to 100%, resets damping γ to zero, and restarts the shared oscillatory phase from its neutral position.`,
            btnToggleComphalphas: `Independently shows or hides the detailed microscopic Compalpha representation. This is a visual control and does not change the simulation mathematics.`,
            btnToggleMeronicMedium: `Independently shows or hides the intermediate Metalpha Merons (12 Compalphas per Metalpha). This visual control does not change the energy calculation.`,
            btnTogglePlasma: `Shows or hides the macroscopic plasma beam. Its color follows the effective oscillatory amplitude, while its radial pulse remains synchronized with the Compalphas.`,
            btnToggleVacuum: `Shows or hides the glass vacuum tube without changing any Compalpha, plasma, energy, or oscillation setting.`,
            btnOpenICDiagram: `Opens the Cyclical Interaction Diagram for a normalized neighboring Compalpha pair. It shows the Alpha Axes, Alpha Planes, Common Interaction Plane and the resulting interaction circle as the axes oscillate.`
        };
        const functionInfo = document.getElementById('functionInfo');
        let selectedHelpControlId = null;

        function selectFunctionHelp(controlId) {
            const entry = FUNCTION_HELP[controlId];
            if (!entry) return;
            const text = typeof entry === 'function' ? entry() : entry;
            if (!text) return;
            selectedHelpControlId = controlId;
            document.getElementById('functionInfoText').textContent = text;
            revealFunctionInfo();
        }

        document.querySelectorAll('#controls button:not(.toggle-btn), #controls input').forEach(control => {
            const showHelp = () => selectFunctionHelp(control.id);
            control.addEventListener('pointerenter', showHelp);
            control.addEventListener('focus', showHelp);
            control.addEventListener('click', showHelp);
            control.addEventListener('input', showHelp);
        });
        const ciPanel = document.getElementById('controls');
        const ciPanelBody = ciPanel.querySelector('.controls-inner');
        const ciTabs = [...ciPanel.querySelectorAll('[data-ci-tab]')];
        const ciPanes = [...ciPanel.querySelectorAll('[data-ci-pane]')];
        function activateCITab(name) {
            ciTabs.forEach(tab => {
                const active = tab.dataset.ciTab === name;
                tab.classList.toggle('active', active);
                tab.setAttribute('aria-selected', String(active));
                tab.tabIndex = active ? 0 : -1;
            });
            ciPanes.forEach(pane => {
                const active = pane.dataset.ciPane === name;
                pane.hidden = !active;
            });
            ciPanelBody.scrollTop = 0;
        }
        ciTabs.forEach((tab,index) => {
            tab.addEventListener('click', () => activateCITab(tab.dataset.ciTab));
            tab.addEventListener('keydown', event => {
                if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
                event.preventDefault();
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? ciTabs.length-1
                    : (index + (event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1) + ciTabs.length) % ciTabs.length;
                activateCITab(ciTabs[next].dataset.ciTab);
                ciTabs[next].focus();
            });
        });

        // --- FUNÇÃO PARA MINIMIZAR/MAXIMIZAR PAINÉIS ---
        function setPanelMinimized(panelId, minimized) {
            const panel = document.getElementById(panelId);
            panel.classList.toggle('minimized', minimized);
            const button = panel.querySelector('.toggle-btn');
            button.textContent = minimized ? '+' : '−';
            button.title = `${minimized ? 'Expand' : 'Minimize'} ${panelId === 'controls' ? 'control panel' : 'diagram'}`;
            button.setAttribute('aria-label', button.title);
            button.setAttribute('aria-expanded', String(!minimized));
            if (panelId === 'controls') {
                if(minimized){
                    ciPanel.classList.remove('ui-pinned','edge-hidden');
                    ciPanel.inert=true;
                    ciPanelPin.textContent='Pin';ciPanelPin.setAttribute('aria-pressed','false');
                    document.body.classList.add('controls-edge-hidden');
                    ciEdgeZone.setAttribute('aria-expanded','false');
                }else revealCIControls();
            } else {
                const openButton = document.getElementById('btnOpenICDiagram');
                openButton.textContent = minimized ? 'Open Cyclical Interaction Diagram' : 'Close Cyclical Interaction Diagram';
                openButton.setAttribute('aria-expanded', String(!minimized));
                openButton.classList.toggle('active', !minimized);
                if(minimized){panel.classList.remove('ui-pinned');ciDiagramPin.textContent='Pin';ciDiagramPin.setAttribute('aria-pressed','false')}
                if(!minimized){
                    clearTimeout(diagramTimer);
                    diagramHoldUntil=Date.now()+6500;
                    diagramTimer=setTimeout(()=>{if(!panel.matches(':hover')&&!panel.classList.contains('ui-pinned'))setPanelMinimized(panelId,true)},6500);
                }
            }
        }
        function togglePanel(panelId) {
            const panel = document.getElementById(panelId);
            setPanelMinimized(panelId, !panel.classList.contains('minimized'));
        }

        const ciEdgeZone = document.getElementById('controlsEdgeZone');
        const ciFinePointer = window.matchMedia('(hover:hover) and (pointer:fine)');
        function addPin(panel,id){
            const pin=document.createElement('button');pin.id=id;pin.type='button';pin.textContent='Pin';
            pin.title='Keep panel open';pin.setAttribute('aria-label','Keep panel open');pin.setAttribute('aria-pressed','false');
            panel.appendChild(pin);
            pin.addEventListener('click',()=>{
                const pinned=panel.classList.toggle('ui-pinned');
                pin.textContent=pinned?'Unpin':'Pin';pin.setAttribute('aria-pressed',String(pinned));
                pin.setAttribute('aria-label',pinned?'Allow panel to auto-hide':'Keep panel open');
                if(pinned){clearTimeout(ciHideTimer);clearTimeout(diagramTimer)}
            });
            return pin;
        }
        const ciPanelPin=addPin(ciPanel,'ciPanelPin');
        const ciDiagramPin=addPin(document.getElementById('icDiagramContainer'),'ciDiagramPin');
        function autoCollapseBox(box, toggle, delay=4200) {
            let timer=0,holdUntil=0;
            const setHidden=hidden=>{
                box.classList.toggle('auto-hidden',hidden);
                toggle.setAttribute('aria-expanded',String(!hidden));
            };
            const schedule=(wait=480)=>{
                clearTimeout(timer);
                wait=Math.max(wait,holdUntil-Date.now());
                timer=setTimeout(()=>{if(!box.matches(':hover')&&!box.contains(document.activeElement))setHidden(true)},wait);
            };
            box.addEventListener('pointerenter',()=>clearTimeout(timer));
            box.addEventListener('pointerleave',()=>schedule());
            box.addEventListener('focusin',()=>clearTimeout(timer));
            box.addEventListener('focusout',()=>schedule(750));
            toggle.addEventListener('click',()=>{
                setHidden(false);
                toggle.blur();
                holdUntil=Date.now()+8000;
                schedule(8000);
            });
            document.addEventListener('pointerdown',event=>{
                if(!ciFinePointer.matches&&!box.contains(event.target))setHidden(true);
            },true);
            schedule(delay);
            return {show:()=>{setHidden(false);holdUntil=Date.now()+delay;schedule(delay)},hide:()=>{clearTimeout(timer);holdUntil=0;setHidden(true)}};
        }
        const functionInfoBox=autoCollapseBox(functionInfo,document.getElementById('functionInfoToggle'),4500);
        const meronicIntroBox=autoCollapseBox(document.getElementById('meronicIntro'),document.getElementById('meronicIntroToggle'),5000);
        function revealFunctionInfo(){ functionInfoBox.show(); }
        selectFunctionHelp('amplitudeSlider');
        let ciHideTimer = 0;
        function revealCIControls() {
            clearTimeout(ciHideTimer);
            ciPanel.classList.remove('edge-hidden');
            ciPanel.inert=false;
            document.body.classList.remove('controls-edge-hidden');
            ciEdgeZone.setAttribute('aria-expanded','true');
        }
        function hideCIControls() {
            if(ciPanel.classList.contains('ui-pinned')||ciPanel.matches(':hover')||ciPanel.contains(document.activeElement))return;
            if(ciFinePointer.matches&&!ciPanel.classList.contains('minimized')){ciPanel.classList.add('edge-hidden');ciPanel.inert=true}
            else if(!ciPanel.classList.contains('minimized'))setPanelMinimized('controls',true);
            document.body.classList.add('controls-edge-hidden');
            ciEdgeZone.setAttribute('aria-expanded','false');
        }
        function scheduleCIControlsHide(delay=950) {
            clearTimeout(ciHideTimer);
            ciHideTimer = setTimeout(hideCIControls, delay);
        }
        ciPanel.addEventListener('pointerenter',()=>clearTimeout(ciHideTimer));
        ciPanel.addEventListener('pointerleave', () => scheduleCIControlsHide());
        ciPanel.addEventListener('focusin',()=>clearTimeout(ciHideTimer));
        ciPanel.addEventListener('focusout', () => scheduleCIControlsHide(1300));
        ciEdgeZone.addEventListener('click',()=>{
            if(ciPanel.classList.contains('minimized'))setPanelMinimized('controls',false);
            revealCIControls();scheduleCIControlsHide(6500);
        });
        scheduleCIControlsHide(3400);
        document.addEventListener('pointerdown',event=>{
            if(ciFinePointer.matches)return;
            const diagram=document.getElementById('icDiagramContainer');
            if(!ciPanel.contains(event.target)&&!ciEdgeZone.contains(event.target)&&!ciPanel.classList.contains('ui-pinned'))setPanelMinimized('controls',true);
            if(!diagram.contains(event.target)&&event.target.id!=='btnOpenICDiagram'&&!diagram.classList.contains('ui-pinned'))setPanelMinimized('icDiagramContainer',true);
        },true);
        const ciDiagram=document.getElementById('icDiagramContainer');
        let diagramTimer=0,diagramHoldUntil=0;
        ciDiagram.addEventListener('pointerleave',()=>{
            clearTimeout(diagramTimer);
            diagramTimer=setTimeout(()=>{if(!ciDiagram.matches(':hover')&&!ciDiagram.classList.contains('ui-pinned'))setPanelMinimized('icDiagramContainer',true)},Math.max(950,diagramHoldUntil-Date.now()));
        });
        ciDiagram.addEventListener('pointerenter',()=>clearTimeout(diagramTimer));
        ciDiagram.addEventListener('focusin',()=>clearTimeout(diagramTimer));

        document.getElementById('btnOpenICDiagram').addEventListener('click', () => {
            const diagram = document.getElementById('icDiagramContainer');
            const open = diagram.classList.contains('minimized');
            setPanelMinimized('icDiagramContainer', !open);
            if (open && window.innerWidth <= 800) setPanelMinimized('controls', true);
        });

        // --- CID RESIZE PARA A ESQUERDA (custom) ---
        (function(){
            const cid = document.getElementById('icDiagramContainer');
            const handle = document.getElementById('icResizeHandle');
            const edge = document.getElementById('icResizeHandleEdge');
            if(!cid || !handle) return;
            let startX=0, startY=0, startW=0, startH=0;
            let dragging=false;
            let mode='both'; // 'both' | 'horizontal'

            function onStart(e, m){
                if(cid.classList.contains('minimized')) return;
                e.preventDefault();
                mode=m;
                const clientX = e.touches ? e.touches[0].clientX : e.clientX;
                const clientY = e.touches ? e.touches[0].clientY : e.clientY;
                startX=clientX; startY=clientY;
                startW=cid.offsetWidth; startH=cid.offsetHeight;
                dragging=true;
                document.body.style.userSelect='none';
                document.body.style.cursor = m==='horizontal' ? 'ew-resize' : 'nesw-resize';
            }
            function onMove(e){
                if(!dragging) return;
                const clientX = e.touches ? e.touches[0].clientX : e.clientX;
                const clientY = e.touches ? e.touches[0].clientY : e.clientY;
                const dx = startX - clientX; // arrastar para esquerda = dx positivo => aumenta largura
                const dy = clientY - startY; // arrastar para baixo = dy positivo => aumenta altura
                let newW = startW + (mode==='both' || mode==='horizontal' ? dx : 0);
                let newH = startH + (mode==='both' ? dy : 0);
                const minW=300, minH=260;
                const maxW = window.innerWidth - 40;
                const maxH = window.innerHeight - 40;
                newW = Math.max(minW, Math.min(newW, maxW));
                newH = Math.max(minH, Math.min(newH, maxH));
                cid.style.width = newW+'px';
                if(mode==='both') cid.style.height = newH+'px';
            }
            function onEnd(){
                if(!dragging) return;
                dragging=false;
                document.body.style.userSelect='';
                document.body.style.cursor='';
            }
            handle.addEventListener('mousedown', (e)=>onStart(e,'both'));
            edge.addEventListener('mousedown', (e)=>onStart(e,'horizontal'));
            handle.addEventListener('touchstart', (e)=>onStart(e,'both'), {passive:false});
            edge.addEventListener('touchstart', (e)=>onStart(e,'horizontal'), {passive:false});
            window.addEventListener('mousemove', onMove);
            window.addEventListener('touchmove', onMove, {passive:false});
            window.addEventListener('mouseup', onEnd);
            window.addEventListener('touchend', onEnd);
        })();



        // Start with the diagram tucked away; its control is in the Diagram tab.
        setPanelMinimized('icDiagramContainer', true);
        if (window.innerWidth <= 800) setPanelMinimized('controls', true);

        // ----- ORIGINAL 3D SCENE 100% - NO DISTORTION -----
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020208);
        const cinemaMode = new URLSearchParams(location.search).has("cinema");
        const camera = new THREE.PerspectiveCamera(40, window.innerWidth/window.innerHeight, 0.1, 1000); camera.position.set(-18.4,16.5,25.3);
        const mobileRenderer = window.matchMedia('(max-width: 800px), (pointer: coarse)').matches;
        const renderer = new THREE.WebGLRenderer({antialias:!mobileRenderer, powerPreference:'high-performance'});
        renderer.setPixelRatio(cinemaMode ? 1 : Math.min(window.devicePixelRatio || 1, mobileRenderer ? 1.25 : 1.75));
        renderer.setSize(window.innerWidth,window.innerHeight);
        renderer.shadowMap.enabled=true;
        document.body.appendChild(renderer.domElement);
        const controls = new THREE.OrbitControls(camera, renderer.domElement); controls.enableDamping=true; controls.dampingFactor=0.05; controls.target.set(0,4,0);
        scene.add(new THREE.HemisphereLight(0xc8ddff,0x151821,0.72));
        const dirLight=new THREE.DirectionalLight(0xffffff,1.0); dirLight.position.set(10,20,15); dirLight.castShadow=true; scene.add(dirLight);
        const backLight=new THREE.DirectionalLight(0x6bafff,0.5); backLight.position.set(-10,10,-10); scene.add(backLight);

        // Optical breadboard: brushed aluminum over a dark, low-profile frame.
        const metalMaterial=new THREE.MeshStandardMaterial({color:0xd5e0e6,metalness:0.88,roughness:0.22});
        const steelMaterial=new THREE.MeshStandardMaterial({color:0xabb8c1,metalness:0.82,roughness:0.31});
        const darkMetalMaterial=new THREE.MeshStandardMaterial({color:0x18212b,metalness:0.43,roughness:0.38});
        const baseMaterial=new THREE.MeshStandardMaterial({color:0x111a22,metalness:0.28,roughness:0.69});
        const rubberMaterial=new THREE.MeshStandardMaterial({color:0x0a0d11,metalness:0.02,roughness:0.84});
        const base=new THREE.Mesh(new THREE.BoxGeometry(21.25,0.78,12.18),baseMaterial);
        base.position.set(0,0.74,0); base.receiveShadow=true; base.castShadow=true; scene.add(base);
        const benchTop=new THREE.Mesh(new THREE.BoxGeometry(21.65,0.18,12.55),steelMaterial);
        benchTop.position.set(0,1.22,0); benchTop.receiveShadow=true; benchTop.castShadow=true; scene.add(benchTop);
        const boardCanvas=document.createElement('canvas');boardCanvas.width=2048;boardCanvas.height=1190;
        const boardCtx=boardCanvas.getContext('2d');
        const boardFill=boardCtx.createLinearGradient(0,0,0,1190);
        boardFill.addColorStop(0,'#aab7c1');boardFill.addColorStop(.54,'#d6e0e5');boardFill.addColorStop(1,'#94a2ac');
        boardCtx.fillStyle=boardFill;boardCtx.fillRect(0,0,2048,1190);
        for(let y=0;y<1190;y+=3){
            const shade=154+Math.round(17*Math.sin(y*.19)+9*Math.sin(y*.047));
            boardCtx.strokeStyle=`rgba(${shade},${shade+7},${shade+13},.09)`;
            boardCtx.beginPath();boardCtx.moveTo(0,y);boardCtx.lineTo(2048,y);boardCtx.stroke();
        }
        for(let y=37;y<1160;y+=48) for(let x=38;x<2020;x+=48){
            boardCtx.fillStyle='#f3f6f5';boardCtx.beginPath();boardCtx.arc(x-1,y-1,9.5,0,Math.PI*2);boardCtx.fill();
            boardCtx.fillStyle='#49525a';boardCtx.beginPath();boardCtx.arc(x,y,8.3,0,Math.PI*2);boardCtx.fill();
            boardCtx.fillStyle='#1c252b';boardCtx.beginPath();boardCtx.arc(x+.5,y+.5,5.1,0,Math.PI*2);boardCtx.fill();
            boardCtx.strokeStyle='#c7d3db';boardCtx.lineWidth=1.5;boardCtx.beginPath();boardCtx.arc(x,y,8.4,Math.PI*.06,Math.PI*.84);boardCtx.stroke();
        }
        const boardTexture=new THREE.CanvasTexture(boardCanvas);
        boardTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
        const boardSurface=new THREE.Mesh(new THREE.PlaneGeometry(21.6,12.5),new THREE.MeshStandardMaterial({map:boardTexture,metalness:0.54,roughness:0.38}));
        boardSurface.rotation.x=-Math.PI/2;boardSurface.position.y=1.32;boardSurface.receiveShadow=true;scene.add(boardSurface);
        const fascia=new THREE.Mesh(new THREE.BoxGeometry(21.48,0.35,0.12),steelMaterial);
        fascia.position.set(0,0.94,6.14);scene.add(fascia);
        const frontLip=new THREE.Mesh(new THREE.BoxGeometry(21.65,0.035,0.035),metalMaterial);
        frontLip.position.set(0,1.325,6.275);scene.add(frontLip);
        [-9.35,9.35].forEach(x=>[-5.0,5.0].forEach(z=>{
            const foot=new THREE.Mesh(new THREE.CylinderGeometry(.30,.34,.35,24),rubberMaterial);
            foot.position.set(x,0.18,z);foot.castShadow=true;scene.add(foot);
        }));

        // The tapered electrode tips keep their original positions. Their very
        // short metal shafts end inside the black end seals of the glass tube.
        const electrodeGeometry=new THREE.CylinderGeometry(0.14,0.14,0.24,32);
        const rodLeft=new THREE.Mesh(electrodeGeometry,metalMaterial);rodLeft.position.set(-9.045,8,0);rodLeft.rotation.z=-Math.PI/2;scene.add(rodLeft);
        const rodRight=new THREE.Mesh(electrodeGeometry,metalMaterial);rodRight.position.set(9.045,8,0);rodRight.rotation.z=Math.PI/2;scene.add(rodRight);
        const tipGeometry=new THREE.ConeGeometry(0.25,0.82,32);
        const coneLeft=new THREE.Mesh(tipGeometry,metalMaterial); coneLeft.position.set(-8.72,8,0); coneLeft.rotation.z=-Math.PI/2; scene.add(coneLeft);
        const coneRight=new THREE.Mesh(tipGeometry,metalMaterial); coneRight.position.set(8.72,8,0); coneRight.rotation.z=Math.PI/2; scene.add(coneRight);

        // Straight borosilicate barrel, black compression rings and the two
        // smaller clear necks from the laboratory apparatus in the reference.
        const tubeHalfLength=9.045;
        const tubeRadius=1.005;
        const tubeDiameter=tubeRadius*2;
        const cylLength=tubeHalfLength*2;
        const neckRadius=0.34;
        // Conventional alpha transparency keeps the additive plasma visible.
        // MeshPhysicalMaterial transmission in Three.js r134 samples an
        // intermediate opaque pass that omits transparent plasma layers.
        const glassMaterial=new THREE.MeshPhysicalMaterial({color:0xc7e6f7,metalness:0,roughness:0.08,transmission:0,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false,depthTest:true,clearcoat:1,clearcoatRoughness:0.04});
        const glassTubeGroup=new THREE.Group();
        const glassShell=new THREE.Mesh(new THREE.CylinderGeometry(tubeRadius,tubeRadius,cylLength,96,1,true),glassMaterial);
        glassShell.rotation.z=Math.PI/2;glassShell.renderOrder=2;glassTubeGroup.add(glassShell);
        const glassGlintMaterial=new THREE.LineBasicMaterial({color:0xe2f8ff,transparent:true,opacity:0.19,depthWrite:false});
        [-Math.PI*.42,Math.PI*.21,Math.PI*.74].forEach(angle=>{
            const r=tubeRadius*1.008;
            const glint=new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(-8.93,r*Math.cos(angle),r*Math.sin(angle)),
                new THREE.Vector3(8.93,r*Math.cos(angle),r*Math.sin(angle))
            ]);
            glassTubeGroup.add(new THREE.Line(glint,glassGlintMaterial));
        });
        [-1,1].forEach(side=>{
            const neck=new THREE.Mesh(new THREE.CylinderGeometry(neckRadius,neckRadius,1.5,48,1,true),glassMaterial);
            neck.rotation.z=Math.PI/2;neck.position.x=side*(tubeHalfLength+.75);neck.renderOrder=2;glassTubeGroup.add(neck);
            const lip=new THREE.Mesh(new THREE.TorusGeometry(neckRadius,.025,10,48),glassMaterial);
            lip.rotation.y=Math.PI/2;lip.position.x=side*(tubeHalfLength+1.5);glassTubeGroup.add(lip);
        });
        glassTubeGroup.position.set(0,8,0);scene.add(glassTubeGroup);

        const clampMaterial=new THREE.MeshStandardMaterial({color:0x11161c,metalness:.32,roughness:.42});
        const gasketMaterial=new THREE.MeshStandardMaterial({color:0x080b0f,metalness:.02,roughness:.88,side:THREE.DoubleSide});
        function addBolt(x,y,z){
            const head=new THREE.Mesh(new THREE.CylinderGeometry(.095,.095,.075,24),metalMaterial);
            head.position.set(x,y,z);scene.add(head);
            const slot=new THREE.Mesh(new THREE.BoxGeometry(.105,.006,.018),darkMetalMaterial);
            slot.position.set(x,y+.041,z);scene.add(slot);
        }
        function addStarKnob(x){
            const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.115,.115,.45,20),metalMaterial);
            shaft.rotation.x=Math.PI/2;shaft.position.set(x,8,1.31);scene.add(shaft);
            const shape=new THREE.Shape();
            for(let i=0;i<=100;i++){
                const a=i*Math.PI*2/100;
                const r=.38+.09*Math.cos(5*a);
                const px=r*Math.cos(a),py=r*Math.sin(a);
                if(i===0) shape.moveTo(px,py); else shape.lineTo(px,py);
            }
            const knob=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.19,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.035,bevelThickness:.045,curveSegments:12}),clampMaterial);
            knob.position.set(x,8,1.53);knob.castShadow=true;scene.add(knob);
            const hub=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.035,24),metalMaterial);
            hub.rotation.x=Math.PI/2;hub.position.set(x,8,1.79);scene.add(hub);
        }
        [-1,1].forEach(side=>{
            const postX=side*8.65;
            const plate=new THREE.Mesh(new THREE.BoxGeometry(1.7,.22,1.7),clampMaterial);
            plate.position.set(postX,1.43,0);plate.castShadow=true;scene.add(plate);
            [-.64,.64].forEach(dx=>[-.64,.64].forEach(dz=>addBolt(postX+dx,1.58,dz)));
            const socket=new THREE.Mesh(new THREE.CylinderGeometry(.43,.48,.58,36),clampMaterial);
            socket.position.set(postX,1.83,0);socket.castShadow=true;scene.add(socket);
            const post=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,4.86,32),steelMaterial);
            post.position.set(postX,4.54,0);post.castShadow=true;scene.add(post);
            const topSocket=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.29,32),clampMaterial);
            topSocket.position.set(postX,6.88,0);scene.add(topSocket);
            const cradle=new THREE.Mesh(new THREE.BoxGeometry(.78,.61,.76),clampMaterial);
            cradle.position.set(postX,7.13,0);cradle.castShadow=true;scene.add(cradle);
            const ringX=side*8.72;
            const band=new THREE.Mesh(new THREE.CylinderGeometry(1.13,1.13,.32,72,1,true),clampMaterial);
            band.rotation.z=Math.PI/2;band.position.set(ringX,8,0);band.castShadow=true;scene.add(band);
            [-.17,.17].forEach(offset=>{
                const seal=new THREE.Mesh(new THREE.TorusGeometry(1.025,.12,14,72),gasketMaterial);
                seal.rotation.y=Math.PI/2;seal.position.set(ringX+offset,8,0);scene.add(seal);
            });
            const endSeal=new THREE.Mesh(new THREE.RingGeometry(neckRadius,tubeRadius+.06,64),gasketMaterial);
            endSeal.rotation.y=Math.PI/2;endSeal.position.set(side*tubeHalfLength,8,0);scene.add(endSeal);
            const endRim=new THREE.Mesh(new THREE.TorusGeometry(tubeRadius+.02,.07,12,64),clampMaterial);
            endRim.rotation.y=Math.PI/2;endRim.position.set(side*tubeHalfLength,8,0);scene.add(endRim);
            const electrodeBushing=new THREE.Mesh(new THREE.CylinderGeometry(.31,.31,.34,32),gasketMaterial);
            electrodeBushing.rotation.z=Math.PI/2;electrodeBushing.position.set(side*(tubeHalfLength+.10),8,0);scene.add(electrodeBushing);
            addStarKnob(ringX);
            const plug=new THREE.Mesh(new THREE.CylinderGeometry(.30,.30,.52,32),clampMaterial);
            plug.rotation.z=Math.PI/2;plug.position.set(side*(tubeHalfLength+1.53),8,0);scene.add(plug);
            [10.45,10.57,10.69].forEach(distance=>{
                const grip=new THREE.Mesh(new THREE.TorusGeometry(.30,.028,8,32),rubberMaterial);
                grip.rotation.y=Math.PI/2;grip.position.set(side*distance,8,0);scene.add(grip);
            });
        });

        // Compact central controller with a metal face, indicator and two jacks.
        const dimmerX=0;
        const dimmerCase=new THREE.Mesh(new THREE.BoxGeometry(2.85,.77,2.05),darkMetalMaterial);
        dimmerCase.position.set(dimmerX,1.70,4.95);dimmerCase.castShadow=true;scene.add(dimmerCase);
        const caseSeam=new THREE.Mesh(new THREE.BoxGeometry(2.89,.025,2.09),rubberMaterial);
        caseSeam.position.set(dimmerX,1.42,4.95);scene.add(caseSeam);
        const dialCanvas=document.createElement('canvas');dialCanvas.width=512;dialCanvas.height=320;
        const dialCtx=dialCanvas.getContext('2d');
        const dialFill=dialCtx.createLinearGradient(0,0,512,320);dialFill.addColorStop(0,'#24313c');dialFill.addColorStop(1,'#0a0f16');
        dialCtx.fillStyle=dialFill;dialCtx.fillRect(0,0,512,320);
        dialCtx.strokeStyle='#6c7a84';dialCtx.lineWidth=4;dialCtx.strokeRect(8,8,496,304);
        dialCtx.fillStyle='#dfedf2';dialCtx.textAlign='center';dialCtx.font='bold 27px sans-serif';dialCtx.fillText('DIMMER',256,48);
        dialCtx.font='14px sans-serif';dialCtx.fillStyle='#87a1b2';dialCtx.fillText('PLASMA GENERATOR · DC CONTROL',256,300);
        dialCtx.strokeStyle='#b8cbd6';dialCtx.lineWidth=5;dialCtx.beginPath();dialCtx.arc(256,174,103,Math.PI*1.11,Math.PI*1.89);dialCtx.stroke();
        for(let i=0;i<=10;i++){
            const angle=Math.PI*(1.11+.078*i);
            dialCtx.beginPath();dialCtx.moveTo(256+114*Math.cos(angle),174+114*Math.sin(angle));
            dialCtx.lineTo(256+126*Math.cos(angle),174+126*Math.sin(angle));dialCtx.stroke();
        }
        dialCtx.fillStyle='#d2e1e9';dialCtx.font='18px sans-serif';dialCtx.fillText('OFF',83,251);dialCtx.fillText('ON',431,251);
        const dialFace=new THREE.Mesh(new THREE.PlaneGeometry(2.67,1.87),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(dialCanvas),side:THREE.DoubleSide}));
        dialFace.rotation.x=-Math.PI/2;dialFace.position.set(dimmerX,2.089,4.95);scene.add(dialFace);
        [-1.26,1.26].forEach(x=>[-.85,.85].forEach(z=>{
            const screw=new THREE.Mesh(new THREE.CylinderGeometry(.048,.048,.016,12),metalMaterial);
            screw.position.set(dimmerX+x,2.10,4.95+z);scene.add(screw);
        }));
        const dimmerKnob=new THREE.Group();dimmerKnob.position.set(dimmerX,2.23,4.94);
        const knobBody=new THREE.Mesh(new THREE.CylinderGeometry(.26,.28,.25,32),rubberMaterial);dimmerKnob.add(knobBody);
        const knobCap=new THREE.Mesh(new THREE.CylinderGeometry(.21,.21,.035,32),metalMaterial);knobCap.position.y=.14;dimmerKnob.add(knobCap);
        const knobPointer=new THREE.Mesh(new THREE.BoxGeometry(.045,.035,.19),darkMetalMaterial);knobPointer.position.set(0,.17,-.11);dimmerKnob.add(knobPointer);
        dimmerKnob.rotation.y=-Math.PI*.65+Math.PI*1.3*(20/180);scene.add(dimmerKnob);
        const indicator=new THREE.Mesh(new THREE.SphereGeometry(.085,16,12),new THREE.MeshBasicMaterial({color:0x4ebaff}));
        indicator.position.set(.90,2.12,4.52);scene.add(indicator);
        const indicatorLight=new THREE.PointLight(0x369bff,.35,1.5);indicatorLight.position.copy(indicator.position);scene.add(indicatorLight);

        // Flexible red and blue leads leave the visible front jacks. Their
        // long, closely spaced helices rest just above the perforated plate.
        const blueWireMaterial=new THREE.MeshStandardMaterial({color:0x176bff,metalness:.07,roughness:.29,emissive:0x0a2380,emissiveIntensity:.13});
        const redWireMaterial=new THREE.MeshStandardMaterial({color:0xe62932,metalness:.07,roughness:.29,emissive:0x5d0910,emissiveIntensity:.15});
        const positiveMaterial=redWireMaterial;
        const negativeMaterial=blueWireMaterial;
        function addCoiledLead(side,material){
            const jackX=side*.78;
            const jack=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.21,32),metalMaterial);
            jack.rotation.x=Math.PI/2;jack.position.set(jackX,1.69,6.06);scene.add(jack);
            const jackRim=new THREE.Mesh(new THREE.TorusGeometry(.22,.055,12,32),clampMaterial);
            jackRim.position.set(jackX,1.69,6.17);scene.add(jackRim);
            const colorSleeve=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.20,24),material);
            colorSleeve.rotation.x=Math.PI/2;colorSleeve.position.set(jackX,1.69,6.22);scene.add(colorSleeve);
            const points=[
                new THREE.Vector3(jackX,1.69,6.24),
                new THREE.Vector3(side*1.05,1.65,6.36),
                new THREE.Vector3(side*1.40,1.68,4.50),
                new THREE.Vector3(side*1.60,1.90,4.05),
                new THREE.Vector3(side*1.70,2.02,4.35)
            ];
            const turns=15.5,stepCount=turns*24;
            for(let i=1;i<=stepCount;i++){
                const t=i/stepCount,angle=t*turns*Math.PI*2;
                points.push(new THREE.Vector3(side*(1.70+5.50*t),1.75+.27*Math.cos(angle),4.35+.27*Math.sin(angle)));
            }
            points.push(
                new THREE.Vector3(side*7.55,1.50,4.09),
                new THREE.Vector3(side*8.60,1.66,3.88),
                new THREE.Vector3(side*9.65,1.70,3.18),
                new THREE.Vector3(side*10.40,2.42,2.70),
                new THREE.Vector3(side*10.72,4.32,2.05),
                new THREE.Vector3(side*10.78,6.45,1.05),
                new THREE.Vector3(side*10.83,7.88,.30),
                new THREE.Vector3(side*10.84,8,0)
            );
            const curve=new THREE.CatmullRomCurve3(points,false,'centripetal');
            const cable=new THREE.Mesh(new THREE.TubeGeometry(curve,points.length*3,.105,12,false),material);
            cable.castShadow=true;scene.add(cable);
            const tipBand=new THREE.Mesh(new THREE.TorusGeometry(.29,.055,12,32),material);
            tipBand.rotation.y=Math.PI/2;tipBand.position.set(side*10.82,8,0);scene.add(tipBand);
        }
        addCoiledLead(-1,negativeMaterial);
        addCoiledLead(1,positiveMaterial);
        const grid=new THREE.GridHelper(32,32,0x243044,0x151c29); grid.position.y=0.01; scene.add(grid);


        // ----- STATE VARIABLES (must be before plasma) -----
        let comphalphas=[]; 
        let amplitude=20*Math.PI/180; // in radians
        let frequency=1.0;
        let gammaDamping=0; 
        let envelope=1; 
        let envelopeAtChange=1; 
        let lastGammaChangeTime=0; 
        let sumR2=9;
        let oscillationPhase = 0;
        let lastFrameTime = performance.now()*0.001;
        let dynamicCompalphaCount = 9;
        let metalphaCount = 12;
        let currentViewMode = 'dynamic';
        let pendingCountRebuild = 0;
        let pendingMetalphaRebuild = 0;
        // Visibility states
        let comphalphasVisible = false;
        let meronicMediumVisible = true;
        let plasmaVisible = false;
        let vacuumTubeVisible = true;
        let alphaPlanesVisible = true;
        let activeViewPreset = 'intermediate';
        const MAX_METALPHA_COUNT = 12;
        const COMPHALPHAS_PER_MERON = 12;
        const MERONIC_CI_DIAMETER = 5.33;
        let meronicVisibleCIDiameter = 0;
        let meronicCenterSpacing = 0;
        const MERONIC_COMPALPHA_OFFSET = 0.16;
        const COMPALPHA_CI_OPACITY = 0.50;
        const METALPHA_CI_OPACITY = 0.078;
        const MERONIC_REVEAL_SECONDS = 2.4;
        const meronicMediumGroup = new THREE.Group();
        const meronicLayers = [];
        const meronicOscillationAxis = new THREE.Vector3(0,0,1);
        const meronicOscillationQuaternion = new THREE.Quaternion();
        let meronicMediumMaterial = null;
        let meronicMediumGeometry = null;
        const meronicPAGeometry = new THREE.SphereGeometry(0.028,8,6);
        const meronicPAMaterial = new THREE.MeshBasicMaterial({color:0xff6464,transparent:true,opacity:0.8,depthWrite:false});
        let meronicRevealStart = performance.now()*0.001;
        meronicMediumGroup.name = 'Intermediate_Metalpha';
        meronicMediumGroup.visible = meronicMediumVisible;
        scene.add(meronicMediumGroup);
        // Polarization filter states
        let polFilters = {V:false, O:false, H:false};
        const ENERGY_REFERENCE_INERTIA = 144;
        const ENERGY_REFERENCE_AMPLITUDE = Math.PI;
        const ENERGY_REFERENCE_FREQUENCY = 15;
        const ENERGY_REFERENCE = 2*Math.PI*Math.PI*ENERGY_REFERENCE_INERTIA*Math.pow(ENERGY_REFERENCE_AMPLITUDE,2)*Math.pow(ENERGY_REFERENCE_FREQUENCY,2);
        function formatEnergyPercent(percent){
            if(percent===0) return '0.0';
            if(percent<0.0001) return percent.toExponential(2);
            if(percent<0.1) return percent.toFixed(4);
            return percent.toFixed(1);
        }

        // ----- PLASMA BEAM (MACROSCOPIC LIGHT) -----
        const plasmaGroup = new THREE.Group();
        plasmaGroup.position.set(0,8,0);
        const plasmaLength = Math.abs(coneRight.position.x-coneLeft.position.x)-tipGeometry.parameters.height;
        // The glow narrows where it meets the unchanged electrode tips.
        function plasmaGlowGeometry(radius){
            const taper=1.15;
            const profile=[];
            for(let i=0;i<=12;i++){
                const t=i/12;
                const radiusFactor=0.24+0.76*Math.sin(t*Math.PI/2);
                profile.push(new THREE.Vector2(radius*radiusFactor,-plasmaLength/2+taper*t));
            }
            profile.push(new THREE.Vector2(radius,plasmaLength/2-taper));
            for(let i=1;i<=12;i++){
                const t=i/12;
                const radiusFactor=0.24+0.76*Math.cos(t*Math.PI/2);
                profile.push(new THREE.Vector2(radius*radiusFactor,plasmaLength/2-taper+taper*t));
            }
            return new THREE.LatheGeometry(profile,48);
        }
        // Three concentric cylindrical layers form one long plasma filament.
        const plasmaCoreGeo = new THREE.CylinderGeometry(0.04,0.04,plasmaLength,32);
        const plasmaCoreMat = new THREE.MeshBasicMaterial({color:0xff0000, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false});
        const plasmaCore = new THREE.Mesh(plasmaCoreGeo, plasmaCoreMat);
        plasmaCore.rotation.z = Math.PI/2;
        plasmaCore.renderOrder = 1;
        plasmaGroup.add(plasmaCore);
        // Inner glow
        const plasmaGlowGeo = plasmaGlowGeometry(0.14);
        const plasmaGlowMat = new THREE.MeshBasicMaterial({color:0xff0000, transparent:true, opacity:0.45, blending:THREE.AdditiveBlending, depthWrite:false});
        const plasmaGlow = new THREE.Mesh(plasmaGlowGeo, plasmaGlowMat);
        plasmaGlow.rotation.z = Math.PI/2;
        plasmaGlow.renderOrder = 1;
        plasmaGroup.add(plasmaGlow);
        // Outer glow
        const plasmaOuterGeo = plasmaGlowGeometry(0.32);
        const plasmaOuterMat = new THREE.MeshBasicMaterial({color:0xff0000, transparent:true, opacity:0.18, blending:THREE.AdditiveBlending, depthWrite:false});
        const plasmaOuter = new THREE.Mesh(plasmaOuterGeo, plasmaOuterMat);
        plasmaOuter.rotation.z = Math.PI/2;
        plasmaOuter.renderOrder = 1;
        plasmaGroup.add(plasmaOuter);
        // A row of overlapping lights approximates an extended luminous filament,
        // avoiding the central hotspot produced by a single point light.
        const plasmaLights = [];
        const plasmaLightCount = 11;
        for(let i=0;i<plasmaLightCount;i++){
            const light = new THREE.PointLight(0xff0000,0.5,7);
            light.position.set(-plasmaLength/2 + i*(plasmaLength/(plasmaLightCount-1)),0,0);
            plasmaLights.push(light);
            plasmaGroup.add(light);
        }
        plasmaGroup.visible = plasmaVisible;
        scene.add(plasmaGroup);

        const PLASMA_COLORS = [0xff0000, 0xff8000, 0xffff00, 0x00ff00, 0x0080ff, 0x8a2be2, 0xffffff];
        const PLASMA_COLOR_NAMES = ["RED","ORANGE","YELLOW","GREEN","BLUE","VIOLET","WHITE"];
        const PLASMA_BANDS = ["0-12.86°","12.86-25.71°","25.71-38.57°","38.57-51.43°","51.43-64.29°","64.29-77.14°","77.14-90°"];

        function getPlasmaColorForAmplitude(deg){
            if(deg>90) return {hex:PLASMA_COLORS[6], name:PLASMA_COLOR_NAMES[6], band:">90°", index:6, t:1, clamped:90};
            const clamped = Math.max(0, Math.min(deg, 89.999));
            const bandSize = 90/7; // ~12.857
            const idx = Math.min(6, Math.floor(clamped / bandSize));
            const tInBand = (clamped - idx*bandSize)/bandSize; // 0-1 inside band
            return {hex: PLASMA_COLORS[idx], name: PLASMA_COLOR_NAMES[idx], band: PLASMA_BANDS[idx], index: idx, t: tInBand, clamped: clamped};
        }

        function updatePlasmaVisuals(ampEffDeg, sinW, Etotal, energyNorm){
            const {hex, name, band, index, t} = getPlasmaColorForAmplitude(ampEffDeg);
            plasmaCoreMat.color.setHex(hex);
            plasmaGlowMat.color.setHex(hex);
            plasmaOuterMat.color.setHex(hex);
            plasmaLights.forEach(light=>light.color.setHex(hex));

            const absSin = Math.abs(sinW);
            const ampNorm = Math.min(1, ampEffDeg/90);
            const freqNorm = Math.min(1, frequency/15);

            // Radial pulse only; the filament length remains tip to tip.
            // Synchronized with Compalpha frequency via |sinW|
            let radialPulse = 1.0 + absSin*1.2 + freqNorm*0.4 + ampNorm*0.3;

            let whiteBoost = 0;
            if(index === 6){
                const whiteProgress = t;
                whiteBoost = 0.8 + whiteProgress*2.0;
                plasmaCoreMat.color.setHex(0xffffff);
                plasmaLights.forEach(light=>light.color.setHex(0xffffff));
                radialPulse += whiteBoost*0.5;
            }

            // Clamp the center of the glow to the tube diameter; its ends taper.
            const maxCore = (tubeRadius*0.50)/0.04;
            const maxGlow = (tubeRadius*0.85)/0.14;
            const maxOuter = (tubeRadius*0.95)/0.32;

            let coreR = Math.min(radialPulse*0.9, maxCore);
            let glowR = Math.min(radialPulse*1.2, maxGlow);
            let outerR = Math.min(radialPulse*1.5 + whiteBoost*0.6, maxOuter);

            // Cylinder length is local Y (rotated onto world X); keep Y fixed
            // and pulse only the two radial axes.
            plasmaCore.scale.set(coreR,1,coreR);
            plasmaGlow.scale.set(glowR,1,glowR);
            plasmaOuter.scale.set(outerR,1,outerR);

            // Log-like perceptual compression keeps low energies visible while
            // preserving the mathematical dependence on E ∝ ΣR²·A²·f².
            const clampedEnergy = Math.max(0, Math.min(1, energyNorm));
            const energyVisual = clampedEnergy === 0 ? 0 : Math.pow(clampedEnergy,0.18);
            const lightI = energyVisual*(5.0 + whiteBoost*5.0 + absSin*2.0);
            plasmaLights.forEach(light=>{
                light.intensity = lightI*0.24;
                light.distance = energyVisual > 0 ? 4.0 + energyVisual*4.7 + whiteBoost*1.2 : 0;
            });

            plasmaCoreMat.opacity = Math.min(1, energyVisual*2.5);
            plasmaGlowMat.opacity = Math.min(0.9, energyVisual*1.8 + whiteBoost*energyVisual*0.25);
            plasmaOuterMat.opacity = Math.min(0.6, energyVisual*1.1 + whiteBoost*energyVisual*0.18);

            // UI
            const lbl = document.getElementById('plasmaColorLabel');
            if(lbl){ lbl.textContent = name + (index===6?' ★':'' ); lbl.style.color = '#'+hex.toString(16).padStart(6,'0'); }
            const bnd = document.getElementById('plasmaBandLabel');
            if(bnd) bnd.textContent = band + ` | RADIAL x${radialPulse.toFixed(2)} | FIXED LEN`;
            const ampEl = document.getElementById('plasmaAmpLabel');
            if(ampEl) ampEl.textContent = ampEffDeg.toFixed(1)+'°';
            const eEl = document.getElementById('plasmaEnergyLabel');
            if(eEl) eEl.textContent = `E:${Etotal.toFixed(2)} (${formatEnergyPercent(clampedEnergy*100)}%) | I:${lightI.toFixed(2)} | Ø:${(outerR*0.64).toFixed(2)}/${tubeDiameter.toFixed(2)}`;
        }


        function createMeridianGeometry(radius,numMeridians,numSegments){
            const geometry=new THREE.BufferGeometry();
            geometry.setAttribute("position",new THREE.Float32BufferAttribute(MeronicCore.hornSegments(radius,numMeridians,numSegments,"y"),3));
            return geometry;
        }
        function createMeridianLayer(group,radius,numMeridians,numSegments,material){
            const layer=new THREE.LineSegments(createMeridianGeometry(radius,numMeridians,numSegments),material);
            layer.renderOrder=1;
            group.add(layer);
        }
        function createCILineMaterial(color){
            return new THREE.LineBasicMaterial({
                color,
                transparent:true,
                opacity:COMPALPHA_CI_OPACITY,
                blending:THREE.AdditiveBlending,
                depthWrite:false,
                depthTest:true
            });
        }
        function createAlphaStructure(name,dir,pos,radius){ const g=new THREE.Group(); g.position.copy(pos); g.name=name; g.userData.interactionRadius=radius; const sph=new THREE.Mesh(new THREE.SphereGeometry(0.05,16,16), new THREE.MeshBasicMaterial({color:0xFF0000})); g.add(sph); const cg=new THREE.Group(); g.add(cg); createMeridianLayer(cg, radius,36,48,createCILineMaterial(0x1270ff)); createMeridianLayer(cg, radius*0.5,36,48,createCILineMaterial(0xffffff)); /* Plano Alpha circular: diâmetro igual ao diâmetro externo azul do Compalpha. */ const plane=new THREE.Mesh(new THREE.CircleGeometry(radius*2,96), new THREE.MeshBasicMaterial({color:0x00ff00, transparent:true, opacity:0.28, side:THREE.DoubleSide, depthWrite:false})); plane.rotation.x=Math.PI/2; plane.name=name+'_AlphaPlane'; plane.visible=alphaPlanesVisible; g.add(plane); const arrow=new THREE.ArrowHelper(dir, new THREE.Vector3(0,-dir.y*2.5,0), 5, 0xff0000,1,0.25); g.add(arrow); return g; }

        function createMeronicMedium(count=metalphaCount){
            count = Math.max(1, Math.min(MAX_METALPHA_COUNT, Math.round(count)));
            metalphaCount = count;
            // Twelve normalized cuboctahedron vertices define the twelve
            // Compalpha orientations inside every Metalpha Meron.
            const vertices=MeronicCore.cuboctahedronVertices("cyclic").map(v=>new THREE.Vector3(...v));
            vertices.forEach(v=>v.normalize());
            if(vertices.length!==COMPHALPHAS_PER_MERON){
                throw new Error('Metalpha topology must contain exactly 12 Compalphas.');
            }

            while(meronicMediumGroup.children.length){
                meronicMediumGroup.remove(meronicMediumGroup.children[0]);
            }
            if(meronicMediumGeometry) meronicMediumGeometry.dispose();
            meronicLayers.length=0;
            if(!meronicMediumMaterial){
                meronicMediumMaterial=new THREE.LineBasicMaterial({
                    color:0x5aafff,
                    transparent:true,
                    opacity:0,
                    blending:THREE.AdditiveBlending,
                    depthWrite:false,
                    depthTest:true
                });
            }
            const yAxis=new THREE.Vector3(0,1,0);
            // The apex of each cone is the inner electrode tip. Multiple
            // Metalpha centers occupy this interval at equal spacing.
            const halfElectrodeTipLength=tipGeometry.parameters.height/2;
            const startX=coneLeft.position.x+halfElectrodeTipLength;
            const endX=coneRight.position.x-halfElectrodeTipLength;
            meronicCenterSpacing=count>1 ? (endX-startX)/(count-1) : 0;

            // The nearest Metalpha PA sets the minimum CI diameter needed
            // for a visible connection. The small offset term tolerates
            // different cuboctahedral PA orientations.
            const crossingDistance=meronicCenterSpacing;
            meronicVisibleCIDiameter=count>1
                ? crossingDistance+(MERONIC_COMPALPHA_OFFSET**2)/crossingDistance
                : MERONIC_CI_DIAMETER;
            // Rebuild the actual CI geometry; neither the Metalpha groups nor
            // the PA positions are scaled when their count changes.
            meronicMediumGeometry=createMeridianGeometry(meronicVisibleCIDiameter/2,18,24);
            const tubeRatio=meronicVisibleCIDiameter/tubeDiameter;
            const geometryLabel=document.getElementById('meronicGeometryLabel');
            geometryLabel.textContent=count>1
                ? `CI Ø ${meronicVisibleCIDiameter.toFixed(2)} · visually reaches neighboring PA · ${tubeRatio.toFixed(2)}× tube Ø.`
                : `One centered Metalpha · CI Ø ${meronicVisibleCIDiameter.toFixed(2)} · no neighboring PA.`;
            document.getElementById('metalphaCountValue').textContent=count;
            document.getElementById('metalphaCIDiameterValue').textContent=meronicVisibleCIDiameter.toFixed(2);
            document.getElementById('meronicCountSummary').textContent=
                `${count} Metalpha ${count===1?'Meron':'Merons'} · ${count*COMPHALPHAS_PER_MERON} Compalphas · CI Ø ${meronicVisibleCIDiameter.toFixed(2)}`;
            meronicMediumGroup.name=`Intermediate_${count}_Metalpha`;

            // Make the first cuboctahedral Compalpha axis vertical. Its horn
            // torus then has an axial diameter that intersects the selected
            // neighboring center exactly at the neutral position.
            const alignmentQuaternion=new THREE.Quaternion().setFromUnitVectors(vertices[0],yAxis);

            for(let meronIndex=0;meronIndex<count;meronIndex++){
                const meron=new THREE.Group();
                const t=count===1 ? 0.5 : meronIndex/(count-1);
                meron.position.set(
                    THREE.MathUtils.lerp(startX,endX,t),
                    8,
                    0
                );
                // A small twist around world Y varies the web without moving
                // the CI that must remain aligned with the electrode axis.
                const twistQuaternion=new THREE.Quaternion().setFromAxisAngle(
                    yAxis,
                    (meronIndex%4-1.5)*0.11
                );
                meron.quaternion.copy(twistQuaternion).multiply(alignmentQuaternion);
                meron.name=`Metalpha_${meronIndex+1}`;

                vertices.forEach((direction,compalphaIndex)=>{
                    const layer=new THREE.LineSegments(meronicMediumGeometry,meronicMediumMaterial);
                    const baseQuaternion=new THREE.Quaternion().setFromUnitVectors(yAxis,direction);
                    layer.position.copy(direction).multiplyScalar(MERONIC_COMPALPHA_OFFSET);
                    layer.quaternion.copy(baseQuaternion);
                    layer.renderOrder=1;
                    layer.frustumCulled=false;
                    layer.name=`Metalpha_${meronIndex+1}_CI_${compalphaIndex+1}`;
                    layer.userData.baseQuaternion=baseQuaternion;
                    layer.userData.oscillationSign=(meronIndex+compalphaIndex)%2===0 ? 1 : -1;
                    meron.add(layer);
                    const alphaPoint=new THREE.Mesh(meronicPAGeometry,meronicPAMaterial);
                    alphaPoint.position.copy(layer.position);
                    alphaPoint.name=`Metalpha_${meronIndex+1}_PA_${compalphaIndex+1}`;
                    meron.add(alphaPoint);
                    meronicLayers.push(layer);
                });
                meronicMediumGroup.add(meron);
            }
            if(meronicLayers.length!==count*COMPHALPHAS_PER_MERON){
                throw new Error('Intermediate view must contain twelve CI meshes per Metalpha.');
            }
            restartMeronicReveal();
            updateVisibilityUI();
        }

        function clearComphalphas(){
            const geometries = new Set();
            const materials = new Set();
            comphalphas.forEach(c=>{
                c.traverse(child=>{
                    if(child.geometry) geometries.add(child.geometry);
                    if(Array.isArray(child.material)) child.material.forEach(m=>materials.add(m));
                    else if(child.material) materials.add(child.material);
                });
                scene.remove(c);
            });
            geometries.forEach(geometry=>geometry.dispose());
            materials.forEach(material=>material.dispose());
            comphalphas=[];
        }

        function getActiveInertia(){
            return comphalphas.reduce((total,c)=>{
                if(c.userData.isFrozen) return total;
                const radius = Number(c.userData.interactionRadius) || 0;
                return total + radius*radius;
            },0);
        }

        function updateInertiaUI(activeInertia=getActiveInertia()){
            document.getElementById('inertiaVal').textContent = `${activeInertia.toFixed(2)} / ${sumR2.toFixed(2)}`;
        }

        function updateModeUI(mode){
            currentViewMode = mode;
            const dynamicMode = mode === 'dynamic';
            const polarizationMode = mode === 'polarization';
            document.getElementById('btnDynamicRow').classList.toggle('active', dynamicMode);
            document.getElementById('btnMode4').classList.toggle('active', polarizationMode);

            const dynamicSettings = document.getElementById('dynamicRowSettings');
            const countSlider = document.getElementById('compalphaCountSlider');
            dynamicSettings.classList.toggle('inactive', !dynamicMode);
            countSlider.disabled = !dynamicMode;
            countSlider.title = dynamicMode ? 'Adjust the Dynamic Row' : 'Available only in Dynamic Row mode';

            ['btnPV','btnPO','btnPH','btnResetPol'].forEach(id=>{
                const button=document.getElementById(id);
                button.disabled=!polarizationMode;
                button.setAttribute('aria-disabled', String(!polarizationMode));
            });
        }

        function restartMeronicReveal(){
            meronicRevealStart=performance.now()*0.001;
            if(meronicMediumMaterial) meronicMediumMaterial.opacity=0;
        }

        function updateVisibilityUI(){
            comphalphas.forEach(c=>{ c.visible=comphalphasVisible; });
            meronicMediumGroup.visible=meronicMediumVisible;
            plasmaGroup.visible=plasmaVisible;

            const compButton=document.getElementById('btnToggleComphalphas');
            compButton.textContent=comphalphasVisible ? '👁 Hide Compalphas' : '👁 Show Compalphas';
            compButton.style.borderColor=comphalphasVisible ? '#ff4444' : '#00ff88';
            const mediumButton=document.getElementById('btnToggleMeronicMedium');
            mediumButton.textContent=meronicMediumVisible ? `👁 Hide ${metalphaCount} Metalpha` : `👁 Show ${metalphaCount} Metalpha`;
            mediumButton.style.borderColor=meronicMediumVisible ? '#66b8ff' : '#00ff88';
            document.getElementById('btnTogglePlasma').textContent=plasmaVisible ? '👁 Hide Plasma' : '👁 Show Plasma';
            document.getElementById('btnViewIntermediate').textContent=`Intermediate — ${metalphaCount} Metalpha`;

            ['microscopic','intermediate','macroscopic'].forEach(mode=>{
                const id='btnView'+mode.charAt(0).toUpperCase()+mode.slice(1);
                document.getElementById(id).classList.toggle('active',activeViewPreset===mode);
            });
            const intro=document.getElementById('meronicIntro');
            const wasVisible=intro.classList.contains('visible');
            intro.classList.toggle('visible',meronicMediumVisible);
            intro.setAttribute('aria-hidden',String(!meronicMediumVisible));
            if(meronicMediumVisible&&!wasVisible)meronicIntroBox.show();
            if(!meronicMediumVisible)meronicIntroBox.hide();
        }

        function markViewCustom(){
            activeViewPreset=null;
            updateVisibilityUI();
        }

        function applyViewPreset(mode){
            activeViewPreset=mode;
            comphalphasVisible=mode==='microscopic';
            meronicMediumVisible=mode==='intermediate';
            plasmaVisible=mode==='macroscopic';
            if(meronicMediumVisible) restartMeronicReveal();
            updateVisibilityUI();
        }

        function updateDynamicCountUI(count, radius){
            const diameter = radius * 2;
            document.getElementById('compalphaCountValue').textContent = count;
            document.getElementById('ciSizeValue').textContent = diameter.toFixed(2);
            document.getElementById('btnDynamicRow').textContent = `Dynamic Row — ${count} Compalphas (R=${radius.toFixed(2)})`;
        }

        function createDynamicComphalphas(count){
            const L=-8, R=8;
            count = Math.max(2, Math.min(12, Math.round(count)));
            const spacing = (R-L)/(count-1);
            const radius = spacing/2;
            dynamicCompalphaCount = count;
            clearComphalphas();
            polFilters = {V:false, O:false, H:false};
            updatePolButtonsUI();

            for(let i=0;i<count;i++){
                const pos = L + i*spacing;
                const dir = (i%2===0) ? new THREE.Vector3(0,1,0) : new THREE.Vector3(0,-1,0);
                const ca = createAlphaStructure('Ca'+(i+1), dir, new THREE.Vector3(pos,8,0), radius);
                ca.userData.sequenceIndex = i;
                ca.visible = comphalphasVisible;
                comphalphas.push(ca);
                scene.add(ca);
            }

            sumR2 = count * radius * radius;
            updateInertiaUI(sumR2);
            document.getElementById('modeVal').textContent = `${count}×R=${radius.toFixed(2)} | CI Ø=${spacing.toFixed(2)}`;
            updateDynamicCountUI(count, radius);
            updateModeUI('dynamic');
        }

        function createPolarizationComphalphas(){
            const L=-8, R=8;
            clearComphalphas();
            const baseCfgs=[
                {pos:L, dir:new THREE.Vector3(0,1,0), group:'A'},
                {pos:0, dir:new THREE.Vector3(0,-1,0), group:'M'},
                {pos:R, dir:new THREE.Vector3(0,1,0), group:'B'}
            ];
            const xAngles=[
                {rad:0, deg:0, pol:'V', label:'V'},
                {rad:45*Math.PI/180, deg:45, pol:'O', label:'O'},
                {rad:90*Math.PI/180, deg:90, pol:'H', label:'H'}
            ];
            polFilters = {V:false, O:false, H:false};
            updatePolButtonsUI();
            baseCfgs.forEach((base,baseIndex)=>{
                xAngles.forEach(xAng=>{
                    const ca=createAlphaStructure('Ca_'+base.group+'_'+xAng.label+'_'+xAng.deg, base.dir.clone(), new THREE.Vector3(base.pos,8,0), 4);
                    ca.userData.baseDir = base.dir.clone();
                    ca.userData.xRot = xAng.rad;
                    ca.userData.polarization = xAng.pol;
                    ca.userData.group = base.group;
                    ca.userData.sequenceIndex = baseIndex;
                    ca.userData.isFrozen = false;
                    ca.rotation.x = xAng.rad;
                    ca.visible = comphalphasVisible;
                    comphalphas.push(ca);
                    scene.add(ca);
                });
            });
            sumR2=9*16;
            document.getElementById('modeVal').textContent='9×R=4 [3 positions × 3 planes]';
            updateInertiaUI(sumR2);
            updateModeUI('polarization');
        }

        function cancelPendingCountRebuild(){
            if(!pendingCountRebuild) return;
            cancelAnimationFrame(pendingCountRebuild);
            pendingCountRebuild = 0;
        }
        document.getElementById('btnDynamicRow').addEventListener('click',()=>{
            cancelPendingCountRebuild();
            createDynamicComphalphas(dynamicCompalphaCount);
            applyViewPreset('microscopic');
        });
        document.getElementById('btnMode4').addEventListener('click',()=>{
            cancelPendingCountRebuild();
            createPolarizationComphalphas();
            applyViewPreset('microscopic');
        });
        document.getElementById('togglePlanoAlpha').addEventListener('click',()=>{
            alphaPlanesVisible = !alphaPlanesVisible;
            comphalphas.forEach(c=>{ const p=c.getObjectByName(c.name+'_AlphaPlane'); if(p) p.visible=alphaPlanesVisible; });
            document.getElementById('togglePlanoAlpha').textContent = alphaPlanesVisible ? 'Hide Alpha Planes' : 'Show Alpha Planes';
        });
        document.getElementById('amplitudeSlider').addEventListener('input',(e)=>{ const deg=parseFloat(e.target.value); amplitude=deg*Math.PI/180; dimmerKnob.rotation.y=-Math.PI*.65+Math.PI*1.3*(deg/180); document.getElementById('amplitudeValue').textContent=deg+'°'; document.getElementById('amplitudeRadValue').textContent=amplitude.toFixed(3)+' rad'; });
        // --- FIXED FREQUENCY LISTENER ---
        document.getElementById('frequencySlider').addEventListener('input',(e)=>{ 
            frequency=parseFloat(e.target.value); 
            document.getElementById('frequencyValue').textContent=frequency.toFixed(1)+'Hz'; 
        });
        function updateEnvelopeToTime(now){
            const elapsed=Math.max(0,now-lastGammaChangeTime);
            envelope = gammaDamping>0
                ? envelopeAtChange*Math.exp(-gammaDamping*elapsed)
                : envelopeAtChange;
        }
        document.getElementById('gammaSlider').addEventListener('input',(e)=>{
            const now=performance.now()*0.001;
            updateEnvelopeToTime(now);
            envelopeAtChange=envelope;
            lastGammaChangeTime=now;
            gammaDamping=parseFloat(e.target.value);
            document.getElementById('gammaValue').textContent=gammaDamping.toFixed(2);
        });
        document.getElementById('compalphaCountSlider').addEventListener('input',(e)=>{
            const count = Math.max(2, Math.min(12, Math.round(Number(e.target.value))));
            const radius = 8/(count-1);
            dynamicCompalphaCount = count;
            updateDynamicCountUI(count, radius);
            applyViewPreset('microscopic');
            cancelPendingCountRebuild();
            pendingCountRebuild = requestAnimationFrame(()=>{
                pendingCountRebuild = 0;
                createDynamicComphalphas(count);
                if(selectedHelpControlId === 'compalphaCountSlider') selectFunctionHelp('compalphaCountSlider');
            });
        });
        document.getElementById('metalphaCountSlider').addEventListener('input',(e)=>{
            const count=Math.max(1,Math.min(MAX_METALPHA_COUNT,Math.round(Number(e.target.value))));
            metalphaCount=count;
            document.getElementById('metalphaCountValue').textContent=count;
            if(pendingMetalphaRebuild) cancelAnimationFrame(pendingMetalphaRebuild);
            pendingMetalphaRebuild=requestAnimationFrame(()=>{
                pendingMetalphaRebuild=0;
                createMeronicMedium(count);
                applyViewPreset('intermediate');
                if(selectedHelpControlId==='metalphaCountSlider') selectFunctionHelp('metalphaCountSlider');
            });
        });
        document.getElementById('btnReenergize').addEventListener('click',()=>{ 
            envelope=1; envelopeAtChange=1; lastGammaChangeTime=performance.now()*0.001; 
            oscillationPhase = 0; // reset phase on re-energize
            lastFrameTime = performance.now()*0.001;
            document.getElementById('gammaSlider').value=0; gammaDamping=0; document.getElementById('gammaValue').textContent='0.00'; 
        });

        // ----- VISUAL SCALE PRESETS AND INDEPENDENT TOGGLES -----
        document.getElementById('btnViewMicroscopic').addEventListener('click',()=>applyViewPreset('microscopic'));
        document.getElementById('btnViewIntermediate').addEventListener('click',()=>applyViewPreset('intermediate'));
        document.getElementById('btnViewMacroscopic').addEventListener('click',()=>applyViewPreset('macroscopic'));

        document.getElementById('btnToggleComphalphas').addEventListener('click',()=>{
            comphalphasVisible = !comphalphasVisible;
            markViewCustom();
        });

        document.getElementById('btnToggleMeronicMedium').addEventListener('click',()=>{
            meronicMediumVisible = !meronicMediumVisible;
            if(meronicMediumVisible) restartMeronicReveal();
            markViewCustom();
        });

        document.getElementById('btnTogglePlasma').addEventListener('click',()=>{
            plasmaVisible = !plasmaVisible;
            markViewCustom();
        });

        document.getElementById('btnToggleVacuum').addEventListener('click',()=>{
            vacuumTubeVisible = !vacuumTubeVisible;
            glassTubeGroup.visible = vacuumTubeVisible;
            document.getElementById('btnToggleVacuum').textContent = vacuumTubeVisible ? '👁 Hide Vacuum Tube' : '👁 Show Vacuum Tube';
        });


        // ----- POLARIZATION FILTER LOGIC -----
        function updatePolButtonsUI(){
            const btnV=document.getElementById('btnPV');
            const btnO=document.getElementById('btnPO');
            const btnH=document.getElementById('btnPH');
            if(btnV){
                btnV.classList.toggle('active', polFilters.V);
                btnV.textContent = polFilters.V ? '◼ PV — Vertical BLOQUEADO (Meio+B)' : '◧ PV — Vertical (0°) Meio→B';
                btnV.style.backgroundColor = polFilters.V ? '#004422' : '';
            }
            if(btnO){
                btnO.classList.toggle('active', polFilters.O);
                btnO.textContent = polFilters.O ? '◼ PO — Oblíqua BLOQUEADA (Meio+B)' : '◧ PO — Oblíqua (45°) Meio→B';
                btnO.style.backgroundColor = polFilters.O ? '#442200' : '';
            }
            if(btnH){
                btnH.classList.toggle('active', polFilters.H);
                btnH.textContent = polFilters.H ? '◼ PH — Horizontal BLOQUEADO (Meio+B)' : '◧ PH — Horizontal (90°) Meio→B';
                btnH.style.backgroundColor = polFilters.H ? '#002244' : '';
            }
        }

        function applyPolarizationFilter(pol){
            if(currentViewMode !== 'polarization') return;
            // pol = 'V','O','H'
            // Toggle
            polFilters[pol] = !polFilters[pol];
            const freeze = polFilters[pol];
            // Apply to middle (M) and B (B) groups with same polarization
            comphalphas.forEach(c=>{
                if(c.userData.polarization === pol && (c.userData.group === 'M' || c.userData.group === 'B')){
                    c.userData.isFrozen = freeze;
                }
            });
            updatePolButtonsUI();
            updateInertiaUI();
        }

        function resetPolFilters(){
            polFilters = {V:false, O:false, H:false};
            comphalphas.forEach(c=>{
                if(c.userData.isFrozen !== undefined) c.userData.isFrozen = false;
            });
            updatePolButtonsUI();
            updateInertiaUI();
        }

        document.getElementById('btnPV').addEventListener('click',()=>{ applyPolarizationFilter('V'); });
        document.getElementById('btnPO').addEventListener('click',()=>{ applyPolarizationFilter('O'); });
        document.getElementById('btnPH').addEventListener('click',()=>{ applyPolarizationFilter('H'); });
        document.getElementById('btnResetPol').addEventListener('click',()=>{ resetPolFilters(); });

        createMeronicMedium();
        createDynamicComphalphas(9);
        applyViewPreset('intermediate');
        document.getElementById('amplitudeValue').textContent='20°'; document.getElementById('amplitudeRadValue').textContent=(20*Math.PI/180).toFixed(3)+' rad';

        // ----- CYCLICAL INTERACTION DIAGRAM - EXACT GEOMETRY -----
        const icCanvas = document.getElementById('icCanvas');
        const icCtx = icCanvas.getContext('2d');

        function drawICDiagram(ampEff, sinW) {
            const W = icCanvas.width, H = icCanvas.height;
            const cx = W/2, cy = H/2;
            icCtx.clearRect(0,0,W,H);

            const theta = ampEff * sinW;
            const thetaDeg = theta * 180 / Math.PI;
            const cosTheta = Math.cos(theta);
            const D0 = 320;
            const Ax = cx - D0/2; const Ay = cy;
            const Bx = cx + D0/2; const By = cy;
            const singular = Math.abs(cosTheta) < 0.0001;
            const diam = singular ? Infinity : D0/Math.abs(cosTheta);
            const radius = diam/2;
            const Py = singular ? NaN : cy - (D0/2)*Math.tan(theta);
            const Px = cx;

            // Grid and normalized Common Interaction Plane.
            icCtx.strokeStyle = 'rgba(255,255,255,0.04)';
            icCtx.lineWidth = 1;
            for(let i=-4;i<=4;i++){
                icCtx.beginPath(); icCtx.moveTo(cx+i*80,0); icCtx.lineTo(cx+i*80,H); icCtx.stroke();
                icCtx.beginPath(); icCtx.moveTo(0,cy+i*80); icCtx.lineTo(W,cy+i*80); icCtx.stroke();
            }
            icCtx.save();
            icCtx.strokeStyle='#00aa88'; icCtx.setLineDash([10,8]); icCtx.lineWidth=1;
            icCtx.beginPath(); icCtx.moveTo(0,cy); icCtx.lineTo(W,cy); icCtx.stroke();
            icCtx.restore();
            icCtx.fillStyle='#00aa88'; icCtx.font='14px monospace';
            icCtx.fillText('Common Interaction Plane',10,cy-8);

            // Reference lines through the two neighboring Compalphas.
            icCtx.save();
            icCtx.strokeStyle='rgba(255,100,100,0.35)'; icCtx.setLineDash([4,6]); icCtx.lineWidth=1;
            icCtx.beginPath(); icCtx.moveTo(Ax,0); icCtx.lineTo(Ax,H); icCtx.stroke();
            icCtx.beginPath(); icCtx.moveTo(Bx,0); icCtx.lineTo(Bx,H); icCtx.stroke();
            if(Number.isFinite(Py)){
                icCtx.beginPath(); icCtx.moveTo(Px,Py); icCtx.lineTo(Px,cy); icCtx.stroke();
            }
            icCtx.restore();

            function drawInfiniteLineAtAngle(x0,y0,angle,color,w=2){
                const len=1200;
                const dx=Math.cos(angle)*len;
                const dy=Math.sin(angle)*len;
                icCtx.strokeStyle=color; icCtx.lineWidth=w;
                icCtx.beginPath(); icCtx.moveTo(x0-dx,y0-dy); icCtx.lineTo(x0+dx,y0+dy); icCtx.stroke();
            }

            function drawDirectedAxis(x0,y0,angle,length,color){
                const half=length/2;
                const dx=Math.cos(angle)*half;
                const dy=Math.sin(angle)*half;
                const tipX=x0+dx, tipY=y0+dy;
                icCtx.strokeStyle=color; icCtx.lineWidth=3.5;
                icCtx.beginPath(); icCtx.moveTo(x0-dx,y0-dy); icCtx.lineTo(tipX,tipY); icCtx.stroke();
                icCtx.fillStyle=color;
                icCtx.beginPath();
                icCtx.moveTo(tipX,tipY);
                icCtx.lineTo(tipX-12*Math.cos(angle-Math.PI/6),tipY-12*Math.sin(angle-Math.PI/6));
                icCtx.lineTo(tipX-12*Math.cos(angle+Math.PI/6),tipY-12*Math.sin(angle+Math.PI/6));
                icCtx.closePath(); icCtx.fill();
            }

            // Intrinsic EA directions remain attached to their arrows for the
            // complete ±180° rotations: A starts up and B starts down.
            const upAngle=-Math.PI/2;
            const downAngle=Math.PI/2;
            const axisAAngle=upAngle-theta;
            const axisBAngle=downAngle+theta;
            const planeAAngle=axisAAngle+Math.PI/2;
            const planeBAngle=axisBAngle+Math.PI/2;
            drawInfiniteLineAtAngle(Ax,Ay,planeAAngle,'#00ff88',2);
            drawInfiniteLineAtAngle(Bx,By,planeBAngle,'#00ff88',2);
            drawDirectedAxis(Ax,Ay,axisAAngle,320,'#ff2222');
            drawDirectedAxis(Bx,By,axisBAngle,320,'#ff2222');

            // Draw the CCI only while its center and radius remain within a
            // numerically useful canvas range. At 90° the exact result is ∞.
            const circleDrawable=Number.isFinite(radius) && radius<=Math.max(W,H)*8 && Math.abs(Py-cy)<=H*8;
            if(circleDrawable){
                icCtx.strokeStyle='#2a9df4'; icCtx.lineWidth=2.5;
                icCtx.shadowColor='#2a9df4'; icCtx.shadowBlur=12;
                icCtx.beginPath(); icCtx.arc(Px,Py,radius,0,Math.PI*2); icCtx.stroke();
                icCtx.shadowBlur=0;
            } else {
                icCtx.fillStyle='#2a9df4'; icCtx.font='bold 15px monospace';
                const direction=singular ? '±∞' : (Py<cy ? '↑ outside view' : '↓ outside view');
                icCtx.fillText(`CCI center ${direction}`,cx-82,H-18);
            }

            icCtx.fillStyle='#000'; icCtx.strokeStyle='#fff'; icCtx.lineWidth=2;
            [[Ax,Ay,'Compalpha A'],[Bx,By,'Compalpha B']].forEach(([x,y,label])=>{
                icCtx.beginPath(); icCtx.arc(x,y,4,0,Math.PI*2); icCtx.fill(); icCtx.stroke();
                icCtx.fillStyle='#fff'; icCtx.font='13px monospace';
                icCtx.fillText(label,x+(label.includes('A')?-95:12),y+4); icCtx.fillStyle='#000';
            });

            if(Number.isFinite(Py) && Py>=0 && Py<=H){
                icCtx.fillStyle='#ffcc00'; icCtx.shadowColor='#ffcc00'; icCtx.shadowBlur=10;
                icCtx.beginPath(); icCtx.arc(Px,Py,5,0,Math.PI*2); icCtx.fill(); icCtx.shadowBlur=0;
                icCtx.fillStyle='#000'; icCtx.beginPath(); icCtx.arc(Px,Py,3,0,Math.PI*2); icCtx.fill();
            }

            function drawSignedAngleArc(x,y,startAngle,delta,r,color,label){
                const endAngle=startAngle+delta;
                icCtx.strokeStyle=color; icCtx.lineWidth=1.5;
                icCtx.beginPath(); icCtx.arc(x,y,r,startAngle,endAngle,delta<0); icCtx.stroke();
                const mid=startAngle+delta/2;
                const lx=x+Math.cos(mid)*(r+14), ly=y+Math.sin(mid)*(r+14);
                icCtx.fillStyle=color; icCtx.font='bold 13px monospace';
                icCtx.fillText(label,lx-8,ly);
            }
            drawSignedAngleArc(Ax,Ay,upAngle,-theta,80,'#ff4444',`${(-thetaDeg).toFixed(0)}°`);
            drawSignedAngleArc(Bx,By,downAngle,theta,80,'#ff4444',`${thetaDeg.toFixed(0)}°`);

            const centerMetric=singular ? '±∞' : (cy-Py).toFixed(0);
            const diamMetric=singular ? '∞' : diam.toFixed(0);
            const radiusMetric=singular ? '∞' : radius.toFixed(0);
            icCtx.fillStyle='rgba(0,0,0,0.7)'; icCtx.fillRect(8,8,W-16,68);
            icCtx.fillStyle='#00ffcc'; icCtx.font='bold 22px monospace';
            icCtx.fillText(`EA A intrinsic ${(-thetaDeg).toFixed(1)}° | EA B intrinsic ${thetaDeg.toFixed(1)}°`,14,26);
            icCtx.fillStyle='#fff'; icCtx.font='20px monospace';
            icCtx.fillText(`CCI center Y=${centerMetric}px | diam=${diamMetric}px = D0/|cosθ|`,14,46);
            icCtx.fillStyle='#aaa'; icCtx.font='20px monospace';
            icCtx.fillText(`Neighbor pair normalized | EA arrows rotate without reversal | D0=${D0}px`,14,64);

            document.getElementById('icThetaA').textContent=`${(-thetaDeg).toFixed(1)}°`;
            document.getElementById('icThetaB').textContent=`${thetaDeg.toFixed(1)}°`;
            document.getElementById('icDelta').textContent=`${Math.abs(thetaDeg*2).toFixed(1)}°`;
            document.getElementById('icDiam').textContent=diamMetric;
            document.getElementById('icRaio').textContent=radiusMetric;
            document.getElementById('icCentroY').textContent=centerMetric;
        }

        let webglContextLost = false;
        let hostTabActive = true;
        renderer.domElement.addEventListener('webglcontextlost', event=>{
            event.preventDefault();
            webglContextLost = true;
        }, false);
        renderer.domElement.addEventListener('webglcontextrestored', ()=>{
            webglContextLost = false;
            lastFrameTime = performance.now()*0.001;
        }, false);

        function resetAnimationClock(){
            lastFrameTime = performance.now()*0.001;
        }
        window.addEventListener('message', event=>{
            if(event.data && event.data.type === 'TUIDG_TAB_ACTIVE'){
                hostTabActive = event.data.active !== false;
                resetAnimationClock();
            }
        });
        document.addEventListener('visibilitychange', resetAnimationClock);
        window.addEventListener('pageshow', resetAnimationClock);
        window.addEventListener('focus', resetAnimationClock);

        function animate(frameTime){
            if(!cinemaMode)requestAnimationFrame(animate);
            if(webglContextLost || !hostTabActive) return;
            const currentTime=(Number.isFinite(frameTime) ? frameTime : performance.now())*0.001;
            const elapsedSinceFrame = currentTime - lastFrameTime;
            const deltaTime = Number.isFinite(elapsedSinceFrame) && elapsedSinceFrame > 0
                ? Math.min(0.05, elapsedSinceFrame)
                : 0;
            lastFrameTime = currentTime;

            updateEnvelopeToTime(currentTime);
            const ampEff=amplitude*envelope; 
            // FIXED FREQUENCY CONTROL: phase accumulator instead of omega * time
            const angularFreq=2*Math.PI*frequency; 
            oscillationPhase += angularFreq * deltaTime;
            // prevent numeric overflow
            if(oscillationPhase > Math.PI * 1000) oscillationPhase %= (Math.PI*2);

            const sinW=Math.sin(oscillationPhase); 
            const cosW=Math.cos(oscillationPhase); 
            
            comphalphas.forEach((c,i)=>{ 
                // Keep oscillation physics running even when hidden
                // Preserve X rotation for triple-stack mode
                const xRot = c.userData.xRot !== undefined ? c.userData.xRot : 0;
                c.rotation.x = xRot;
                // If frozen by polarization filter, stop oscillating (hold at 0)
                if(c.userData.isFrozen){
                    c.rotation.z = 0;
                    return;
                }
                // Alternate Z oscillation direction based on position index and stack
                const sequenceIndex = c.userData.sequenceIndex !== undefined ? c.userData.sequenceIndex : i;
                const parity = (sequenceIndex % 2 === 0) ? 1 : -1;
                if(c.userData.xRot !== undefined){
                    c.rotation.z = parity * ampEff * sinW;
                } else {
                    c.rotation.z=(i%2===0?1:-1)*ampEff*sinW; 
                }
            });

            // Intermediate scale: twelve one-layer CI meshes per Metalpha oscillate in
            // place. No point, particle or packet translates through the tube.
            meronicLayers.forEach(layer=>{
                const angle=layer.userData.oscillationSign*ampEff*sinW;
                meronicOscillationQuaternion.setFromAxisAngle(meronicOscillationAxis,angle);
                layer.quaternion.copy(layer.userData.baseQuaternion).multiply(meronicOscillationQuaternion);
            });
            if(meronicMediumMaterial && meronicMediumVisible){
                const reveal=Math.max(0,Math.min(1,(currentTime-meronicRevealStart)/MERONIC_REVEAL_SECONDS));
                const smoothReveal=reveal*reveal*(3-2*reveal);
                meronicMediumMaterial.opacity=METALPHA_CI_OPACITY*smoothReveal;
            }
            // Motion continues while hidden, preserving synchronization when shown again.

            // --- ACTIVE OSCILLATORY ENERGY ---
            // Frozen Compalphas do not contribute rotational inertia or energy.
            const Itot=getActiveInertia();
            updateInertiaUI(Itot);
            const ampEffDeg = ampEff * 180 / Math.PI; // effective amplitude in degrees
            const Etotal=2*Math.PI*Math.PI*Itot*ampEff*ampEff*frequency*frequency; 
            const energyNorm=Math.max(0,Math.min(1,Etotal/ENERGY_REFERENCE));
            // Update both the visual object and its numerical panel even while hidden.
            updatePlasmaVisuals(ampEffDeg, sinW, Etotal, energyNorm);

            const Ekin=0.5*Itot*Math.pow(ampEff*angularFreq*cosW,2); 
            const Epot=0.5*Itot*Math.pow(ampEff*angularFreq*sinW,2); 
            const normTotal=energyNorm*100;
            document.getElementById('eTotal').textContent=Etotal.toFixed(2)+' ('+formatEnergyPercent(normTotal)+'%)'; 
            document.getElementById('eKin').textContent=Ekin.toFixed(2); 
            document.getElementById('ePot').textContent=Epot.toFixed(2); 
            document.getElementById('envelopeVal').textContent=(envelope*100).toFixed(1)+'%'; 
            document.getElementById('gammaT').textContent=(gammaDamping*(currentTime-lastGammaChangeTime)).toFixed(2); 
            const totalBar=Ekin+Epot>0.0001?Ekin+Epot:1; 
            document.getElementById('eKinBar').style.width=(Ekin/totalBar*100)+'%'; 
            document.getElementById('ePotBar').style.width=(Epot/totalBar*100)+'%';

            // The 2D diagram is expensive on mobile and is not visible while its panel is minimized.
            // It resumes automatically on the first frame after the panel is expanded.
            if(!document.getElementById('icDiagramContainer').classList.contains('minimized')){
                drawICDiagram(ampEff, sinW);
            }

            controls.update(); renderer.render(scene,camera); 
        } 
        if(cinemaMode){
            const cinemaTarget=controls.target.clone(),cinemaRadius=camera.position.distanceTo(cinemaTarget);
            controls.enableDamping=false;controls.autoRotate=false;
            window.MeronicCinema={renderAt(shot,out){
                const w=out.canvas.width,h=out.canvas.height;
                if(renderer.domElement.width!==w||renderer.domElement.height!==h){renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}
                const r=cinemaRadius*shot.zoom,p=shot.pitch,y=shot.yaw;
                controls.target.copy(cinemaTarget);
                camera.position.set(r*Math.cos(p)*Math.sin(y),r*Math.sin(p),r*Math.cos(p)*Math.cos(y)).add(cinemaTarget);
                camera.lookAt(cinemaTarget);if(shot.panX||shot.panY){const shift=new THREE.Vector3(shot.panX||0,shot.panY||0,0).multiplyScalar(r*.7).applyQuaternion(camera.quaternion);camera.position.add(shift);controls.target.add(shift);}
                amplitude=shot.amplitude*Math.PI/180;frequency=shot.frequency;
                envelopeAtChange=1;gammaDamping=0;oscillationPhase=2*Math.PI*(shot.motionCycles??(frequency*shot.time));
                const now=performance.now();lastFrameTime=now*.001;
                animate(now);out.drawImage(renderer.domElement,0,0,w,h);
            }};
        }else animate();
        window.addEventListener('resize',()=>{
            camera.aspect=window.innerWidth/window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setPixelRatio(cinemaMode ? 1 : Math.min(window.devicePixelRatio || 1, mobileRenderer ? 1.25 : 1.75));
            renderer.setSize(window.innerWidth,window.innerHeight);
            resetAnimationClock();
        });
    