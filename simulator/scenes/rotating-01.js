
  (function () {
    "use strict";

    var cinemaMode = new URLSearchParams(location.search).has("cinema");
    var app = document.getElementById("app");
    var stage = document.getElementById("stage");
    var glCanvas = document.getElementById("gl-canvas");
    var underlay = document.getElementById("underlay");
    var hudCanvas = document.getElementById("hud-canvas");
    var underCtx = underlay.getContext("2d");
    var hudCtx = hudCanvas.getContext("2d");
    var gl = glCanvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      depth: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false
    });

    if (!gl) {
      document.getElementById("fallback").classList.add("visible");
      return;
    }

    var TWO_PI = Math.PI * 2;
    var DISTANCE_MIN = MeronicCore.distances.md;
    var DISTANCE_MAX = MeronicCore.distances.exd;
    var WORLD_PER_DM = 0.07;
    var LINEAR_SPEED_DM_PER_SECOND = 7;
    var SETTLED_EPSILON = 0.08;
    var CAMERA_MOVE_FOLLOW = 0.22;
    var CAMERA_SETTLED_FOLLOW = 1.4;
    var CCI_FLOW_PIXELS_PER_SECOND = 38;
    var CAMERA_DM_DISTANCE = 0.58;
    var CAMERA_DISTANCE_GAIN = 1.75;
    var CAMERA_ROTATION_RADIANS_PER_SECOND = 0.085;
    var DISTANCE_HOLD_SECONDS = 2;
    var DISTANCE_SEQUENCE = [MeronicCore.distances.exd, MeronicCore.distances.mod, MeronicCore.distances.md, MeronicCore.distances.mod];
    var INITIAL_CAMERA_DISTANCE = CAMERA_DM_DISTANCE + ((DISTANCE_MAX - 1) * WORLD_PER_DM) * CAMERA_DISTANCE_GAIN;
    var AXIS_RED = "#ff405d";
    var AXIS_BLUE = "#3d8bff";
    var state = {
      distance: 96,
      targetDistance: 96,
      moveStartDistance: 96,
      settledProgress: 1,
      pendingDistance: null,
      cameraPhase: "idle",
      distanceAnimationRunning: true,
      distanceSequenceIndex: 0,
      distanceHoldRemaining: DISTANCE_HOLD_SECONDS,
      cameraAutoRotate: true,
      mode: "attraction",
      repulsionDirection: 1,
      cciDashOffset: 0,
      meridians: 18,
      ciOpacity: 1,
      labels: true,
      hostTabActive: true,
      lastTime: performance.now(),
      dragging: false,
      pointerX: 0,
      pointerY: 0,
      camera: {
        yaw: -0.54,
        pitch: 0.28,
        distance: INITIAL_CAMERA_DISTANCE,
        zoomFactor: 1
      }
    };

    var centers = {
      left: [-DISTANCE_MAX * WORLD_PER_DM / 2, 0, 0],
      right: [DISTANCE_MAX * WORLD_PER_DM / 2, 0, 0]
    };

    var vertexSource = [
      "attribute vec4 aData;",
      "uniform mat4 uViewProjection;",
      "uniform vec3 uCenter;",
      "uniform float uRadiusScale;",
      "varying float vGlow;",
      "varying float vAlpha;",
      "void main() {",
      "  float layerRadius = aData.x * uRadiusScale;",
      "  float u = aData.y;",
      "  float v = aData.z;",
      MeronicCore.hornGLSLY,
      "  p += uCenter;",
      "  gl_Position = uViewProjection * vec4(p, 1.0);",
      "  vGlow = 0.16 + 0.24 * (0.5 + 0.5 * cos(v));",
      "  vAlpha = aData.w;",
      "}"
    ].join("\n");

    var fragmentSource = [
      "precision mediump float;",
      "uniform vec3 uColor;",
      "uniform vec3 uHotColor;",
      "uniform float uOpacity;",
      "varying float vGlow;",
      "varying float vAlpha;",
      "void main() {",
      "  vec3 color = mix(uColor, uHotColor, vGlow);",
      "  float alpha = vAlpha * (0.46 + vGlow * 0.78) * uOpacity;",
      "  gl_FragColor = vec4(color, alpha);",
      "}"
    ].join("\n");

    function compileShader(type, source) {
      var shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) || "Shader compilation failed");
      }
      return shader;
    }

    function createProgram() {
      var program = gl.createProgram();
      gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vertexSource));
      gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fragmentSource));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || "Shader linking failed");
      }
      return program;
    }

    var program;
    try {
      program = createProgram();
    } catch (error) {
      document.getElementById("fallback").classList.add("visible");
      return;
    }

    var locations = {
      data: gl.getAttribLocation(program, "aData"),
      viewProjection: gl.getUniformLocation(program, "uViewProjection"),
      center: gl.getUniformLocation(program, "uCenter"),
      radiusScale: gl.getUniformLocation(program, "uRadiusScale"),
      color: gl.getUniformLocation(program, "uColor"),
      hotColor: gl.getUniformLocation(program, "uHotColor"),
      opacity: gl.getUniformLocation(program, "uOpacity")
    };

    var geometry = {
      buffer: gl.createBuffer(),
      count: 0
    };

    var activeGeometry = {
      buffer: gl.createBuffer(),
      count: 0
    };

    function buildLayerDefinitions() { return MeronicCore.riLayerDefinitions(WORLD_PER_DM); }

    var layerDefinitions = buildLayerDefinitions();

    function rebuildGeometry(meridianCount) {
      var data = MeronicCore.hornShaderAttributes(layerDefinitions,meridianCount,44);
      gl.bindBuffer(gl.ARRAY_BUFFER, geometry.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      geometry.count = data.length / 4;
    }
    function rebuildActiveGeometry(meridianCount) {
      var data = MeronicCore.hornShaderAttributes([{radius:1,alpha:1}],meridianCount,56);
      gl.bindBuffer(gl.ARRAY_BUFFER, activeGeometry.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      activeGeometry.count = data.length / 4;
    }

    rebuildGeometry(state.meridians);
    rebuildActiveGeometry(state.meridians);

    function mat4Perspective(fov, aspect, near, far) {
      var f = 1 / Math.tan(fov / 2);
      var nf = 1 / (near - far);
      return [
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
      ];
    }

    function normalize3(v) {
      var length = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / length, v[1] / length, v[2] / length];
    }

    function cross3(a, b) {
      return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
      ];
    }

    function dot3(a, b) {
      return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }

    function mat4LookAt(eye, target, up) {
      var z = normalize3([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
      var x = normalize3(cross3(up, z));
      var y = cross3(z, x);
      return [
        x[0], y[0], z[0], 0,
        x[1], y[1], z[1], 0,
        x[2], y[2], z[2], 0,
        -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1
      ];
    }

    function mat4Multiply(a, b) {
      var out = new Array(16);
      for (var column = 0; column < 4; column += 1) {
        for (var row = 0; row < 4; row += 1) {
          out[column * 4 + row] =
            a[0 * 4 + row] * b[column * 4 + 0] +
            a[1 * 4 + row] * b[column * 4 + 1] +
            a[2 * 4 + row] * b[column * 4 + 2] +
            a[3 * 4 + row] * b[column * 4 + 3];
        }
      }
      return out;
    }

    var viewProjection = new Float32Array(16);
    var cssWidth = 1;
    var cssHeight = 1;
    var pixelRatio = 1;

    function updateCameraMatrix() {
      var camera = state.camera;
      var cp = Math.cos(camera.pitch);
      var eye = [
        camera.distance * cp * Math.sin(camera.yaw),
        camera.distance * Math.sin(camera.pitch) + 0.1,
        camera.distance * cp * Math.cos(camera.yaw)
      ];
      var projection = mat4Perspective(42 * Math.PI / 180, cssWidth / cssHeight, 0.02, 100);
      var target=[0,0,0];
      if(state.cinemaPan){const [px,py]=state.cinemaPan,d=camera.distance*.7;
        target=[d*(px*Math.cos(camera.yaw)-py*Math.sin(camera.pitch)*Math.sin(camera.yaw)),d*py*Math.cos(camera.pitch),d*(-px*Math.sin(camera.yaw)-py*Math.sin(camera.pitch)*Math.cos(camera.yaw))];
        eye=eye.map((x,i)=>x+target[i]);}
      var view = mat4LookAt(eye, target, [0, 1, 0]);
      viewProjection.set(mat4Multiply(projection, view));
    }

    function project(point) {
      var m = viewProjection;
      var x = point[0];
      var y = point[1];
      var z = point[2];
      var clipX = m[0] * x + m[4] * y + m[8] * z + m[12];
      var clipY = m[1] * x + m[5] * y + m[9] * z + m[13];
      var clipW = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (clipW <= 0.001) {
        return { x: -9999, y: -9999, visible: false };
      }
      return {
        x: (clipX / clipW * 0.5 + 0.5) * cssWidth,
        y: (-clipY / clipW * 0.5 + 0.5) * cssHeight,
        visible: true
      };
    }

    function resize() {
      var rect = stage.getBoundingClientRect();
      cssWidth = Math.max(1, Math.round(rect.width));
      cssHeight = Math.max(1, Math.round(rect.height));
      pixelRatio = cinemaMode ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      var renderWidth = Math.round(cssWidth * pixelRatio);
      var renderHeight = Math.round(cssHeight * pixelRatio);
      [glCanvas, underlay, hudCanvas].forEach(function (canvas) {
        if (canvas.width !== renderWidth || canvas.height !== renderHeight) {
          canvas.width = renderWidth;
          canvas.height = renderHeight;
        }
      });
      gl.viewport(0, 0, renderWidth, renderHeight);
      underCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      hudCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      updateCameraMatrix();
    }

    function displaySeparation(distance) {
      return distance * WORLD_PER_DM;
    }

    function updateCenters() {
      var separation = displaySeparation(state.distance);
      centers.left[0] = -separation / 2;
      centers.right[0] = separation / 2;
    }

    function normalizedDistance() {
      return Math.max(0, Math.min(1, (state.distance - DISTANCE_MIN) / (DISTANCE_MAX - DISTANCE_MIN)));
    }

    function alphaAxisLength() {
      return displaySeparation(state.distance);
    }

    function alphaPlaneRadius() {
      return displaySeparation(state.distance);
    }

    function automaticCameraDistanceForDistance(dist) {
      var visibleGrowth = Math.max(0, displaySeparation(dist) - WORLD_PER_DM);
      return CAMERA_DM_DISTANCE + visibleGrowth * CAMERA_DISTANCE_GAIN;
    }

    function automaticCameraDistance() {
      return automaticCameraDistanceForDistance(state.distance);
    }

    function cameraTargetForDistance(dist, zoomFactor) {
      var zf = zoomFactor !== undefined ? zoomFactor : state.camera.zoomFactor;
      var autoTarget = automaticCameraDistanceForDistance(dist) * zf;
      var norm = Math.max(0, Math.min(1, (dist - DISTANCE_MIN) / (DISTANCE_MAX - DISTANCE_MIN)));
      var minimumDistance = 0.14 + Math.pow(norm, 0.78) * 2.86;
      return Math.max(minimumDistance, Math.min(24, autoTarget));
    }

    function requestDistanceTarget(newTarget) {
      newTarget = Math.max(DISTANCE_MIN, Math.min(DISTANCE_MAX, Number(newTarget)));
      var currentTarget = state.pendingDistance !== null ? state.pendingDistance : state.targetDistance;
      if (Math.abs(newTarget - currentTarget) < 0.01 && Math.abs(newTarget - state.distance) < SETTLED_EPSILON) {
        return false;
      }

      state.moveStartDistance = state.distance;
      state.settledProgress = 0;

      if (newTarget > state.distance + SETTLED_EPSILON) {
        state.targetDistance = state.distance;
        state.pendingDistance = newTarget;
        state.cameraPhase = "framing-out";
      } else {
        state.pendingDistance = null;
        state.targetDistance = newTarget;
        state.cameraPhase = newTarget < state.distance - SETTLED_EPSILON ? "moving-in" : "idle";
      }
      return true;
    }

    function distanceAbbreviation(value) {
      if (Math.abs(value - 96) < 1) return "Exd";
      if (Math.abs(value - 24) < 0.5) return "Mod";
      if (Math.abs(value - 1) < 0.12) return "Med";
      return formatDistance(value) + " Md";
    }

    function synchronizeDistanceSequence(value) {
      if (Math.abs(value - 96) < 1) {
        state.distanceSequenceIndex = 0;
      } else if (Math.abs(value - 1) < 0.12) {
        state.distanceSequenceIndex = 2;
      } else if (Math.abs(value - 24) < 0.5) {
        state.distanceSequenceIndex = state.distanceSequenceIndex >= 2 ? 3 : 1;
      }
      state.distanceHoldRemaining = DISTANCE_HOLD_SECONDS;
    }

    function stopDistanceAnimation(freezeMotion) {
      state.distanceAnimationRunning = false;
      if (freezeMotion) {
        state.pendingDistance = null;
        state.targetDistance = state.distance;
        state.moveStartDistance = state.distance;
        state.cameraPhase = "idle";
        state.settledProgress = 1;
        document.body.classList.remove("is-moving", "moving-out", "moving-in");
      }
    }

    function startDistanceAnimation() {
      state.distanceAnimationRunning = true;
      state.distanceHoldRemaining = DISTANCE_HOLD_SECONDS;
      var sequenceTarget = DISTANCE_SEQUENCE[state.distanceSequenceIndex];
      if (Math.abs(sequenceTarget - state.distance) >= SETTLED_EPSILON) {
        requestDistanceTarget(sequenceTarget);
      }
    }

    function updateDistanceSequence(deltaSeconds) {
      if (!state.distanceAnimationRunning) return;
      var sequenceTarget = DISTANCE_SEQUENCE[state.distanceSequenceIndex];
      if (!isDistanceSettled() || Math.abs(state.distance - sequenceTarget) >= SETTLED_EPSILON) return;

      state.distanceHoldRemaining = Math.max(0, state.distanceHoldRemaining - deltaSeconds);
      if (state.distanceHoldRemaining > 0) return;

      state.distanceSequenceIndex = (state.distanceSequenceIndex + 1) % DISTANCE_SEQUENCE.length;
      state.distanceHoldRemaining = DISTANCE_HOLD_SECONDS;
      requestDistanceTarget(DISTANCE_SEQUENCE[state.distanceSequenceIndex]);
    }

    function setCameraRotationRunning(running) {
      state.cameraAutoRotate = Boolean(running);
    }

    function isDistanceSettled() {
      // Se há enquadramento pendente ou câmera em fase de framing, não está estabilizado
      if (state.pendingDistance !== null) return false;
      if (state.cameraPhase === 'framing-out') return false;
      return Math.abs(state.targetDistance - state.distance) < SETTLED_EPSILON;
    }

    function getMotionDirection() {
      // Durante framing-out, a direção é baseada no pending
      if (state.pendingDistance !== null) {
        return Math.sign(state.pendingDistance - state.distance);
      }
      return Math.sign(state.targetDistance - state.distance);
    }

    function updateCameraDistance(deltaSeconds) {
      var settled = isDistanceSettled();

      // FASE 1: Para afastamento (1 -> 96), a câmera se afasta PRIMEIRO
      if (state.cameraPhase === 'framing-out' && state.pendingDistance !== null) {
        var desired = cameraTargetForDistance(state.pendingDistance);
        var followFraming = 1 - Math.exp(-deltaSeconds * 1.15); // framing mais rápido que o movimento dos Ca
        state.camera.distance += (desired - state.camera.distance) * followFraming;

        // Quando a câmera chega perto do enquadramento ideal, inicia o movimento dos Ca
        if (Math.abs(state.camera.distance - desired) < 0.09) {
          state.targetDistance = state.pendingDistance;
          state.pendingDistance = null;
          state.cameraPhase = 'moving-out';
          state.moveStartDistance = state.distance;
          state.settledProgress = 0;
        }
        return;
      }

      // FASE 2: Movimento dos Ca
      if (!settled) {
        var autoTarget = automaticCameraDistance() * state.camera.zoomFactor;
        var minimumDistance = 0.14 + Math.pow(normalizedDistance(), 0.78) * 2.86;
        autoTarget = Math.max(minimumDistance, Math.min(24, autoTarget));

        if (state.cameraPhase === 'moving-in') {
          // Aproximação (96 -> 1): Ca se aproximam primeiro, câmera quase fixa (comportamento que já estava perfeito)
          var driftTargetIn = state.camera.distance * 0.92 + autoTarget * 0.08;
          var slowFollowIn = 1 - Math.exp(-deltaSeconds * CAMERA_MOVE_FOLLOW);
          state.camera.distance += (driftTargetIn - state.camera.distance) * slowFollowIn;
        } else if (state.cameraPhase === 'moving-out') {
          // Afastamento: câmera já está enquadrada, mantém quase fixa enquanto Ca se afastam
          var driftTargetOut = state.camera.distance * 0.94 + autoTarget * 0.06;
          var slowFollowOut = 1 - Math.exp(-deltaSeconds * CAMERA_MOVE_FOLLOW * 0.8);
          state.camera.distance += (driftTargetOut - state.camera.distance) * slowFollowOut;
        } else {
          // Fallback
          var driftTarget = state.camera.distance * 0.92 + autoTarget * 0.08;
          var slowFollow = 1 - Math.exp(-deltaSeconds * CAMERA_MOVE_FOLLOW);
          state.camera.distance += (driftTarget - state.camera.distance) * slowFollow;
        }
      } else {
        // Estabilizado
        var finalTarget = cameraTargetForDistance(state.distance);
        var fastFollow = 1 - Math.exp(-deltaSeconds * CAMERA_SETTLED_FOLLOW);
        state.camera.distance += (finalTarget - state.camera.distance) * fastFollow;
        state.settledProgress = Math.min(1, state.settledProgress + deltaSeconds * 2.5);
        if (state.cameraPhase !== 'idle') {
          state.cameraPhase = 'idle';
        }
      }
    }

    function axisConfigurations() {
      if (state.mode === "attraction") {
        return {
          left: { direction: 1, color: AXIS_RED, name: "Spin up" },
          right: { direction: -1, color: AXIS_BLUE, name: "Spin down" }
        };
      }
      var direction = state.repulsionDirection;
      var color = direction > 0 ? AXIS_RED : AXIS_BLUE;
      var name = direction > 0 ? "Spin up" : "Spin down";
      return {
        left: { direction: direction, color: color, name: name },
        right: { direction: direction, color: color, name: name }
      };
    }

    function axisEndpoint(center, configuration) {
      var halfLength = alphaAxisLength() * 0.5;
      return [center[0], center[1] + configuration.direction * halfLength, center[2]];
    }

    function mixColor(from, to, amount) {
      return [
        from[0] + (to[0] - from[0]) * amount,
        from[1] + (to[1] - from[1]) * amount,
        from[2] + (to[2] - from[2]) * amount
      ];
    }

    function activeLayerColor() {return MeronicCore.riColor(state.distance);}
    function intraLayerColor() {return MeronicCore.riColor(state.distance,true);}

    function drawCompalpha(sourceGeometry, center, color, hotColor, opacity, radiusScale) {
      gl.bindBuffer(gl.ARRAY_BUFFER, sourceGeometry.buffer);
      gl.vertexAttribPointer(locations.data, 4, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(locations.center, center);
      gl.uniform3fv(locations.color, color);
      gl.uniform3fv(locations.hotColor, hotColor);
      gl.uniform1f(locations.opacity, opacity);
      gl.uniform1f(locations.radiusScale, radiusScale);
      gl.drawArrays(gl.LINES, 0, sourceGeometry.count);
    }

    function renderWebGL() {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.enableVertexAttribArray(locations.data);
      gl.uniformMatrix4fv(locations.viewProjection, false, viewProjection);

      // Camadas de fundo (cinza) sempre visíveis
      drawCompalpha(geometry, centers.left, [0.78, 0.82, 0.86], [1.0, 1.0, 1.0], state.ciOpacity, 1);
      drawCompalpha(geometry, centers.right, [0.78, 0.82, 0.86], [1.0, 1.0, 1.0], state.ciOpacity, 1);

      // CM/CMo/CEx permanecem visíveis e mudam de escala durante todo o deslocamento.
      var activeColor = activeLayerColor();
      var activeHotColor = mixColor(activeColor, [1, 1, 1], 0.42);
      var activeRadius = displaySeparation(state.distance) * 0.5;
      var motionVisibility = isDistanceSettled() ? 1 : 0.76;
      var activeOpacity = Math.min(1.6, state.ciOpacity * 1.38) * motionVisibility;
      drawCompalpha(activeGeometry, centers.left, activeColor, activeHotColor, activeOpacity, activeRadius);
      drawCompalpha(activeGeometry, centers.right, activeColor, activeHotColor, activeOpacity, activeRadius);
    }

    function line3D(ctx, a, b, color, width, dash) {
      var pa = project(a);
      var pb = project(b);
      if (!pa.visible || !pb.visible) {
        return;
      }
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      if (dash) {
        ctx.setLineDash(dash);
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawFloorGrid() {
      underCtx.clearRect(0, 0, cssWidth, cssHeight);
      var fade = underCtx.createLinearGradient(0, cssHeight * 0.38, 0, cssHeight);
      fade.addColorStop(0, "rgba(61, 119, 145, 0.00)");
      fade.addColorStop(0.35, "rgba(61, 119, 145, 0.09)");
      fade.addColorStop(1, "rgba(61, 119, 145, 0.02)");

      // Grid no mesmo plano dos Ca (y=0) para não flutuarem
      for (var i = -12; i <= 12; i += 1) {
        line3D(underCtx, [i, 0, -10], [i, 0, 10], "rgba(91, 146, 169, 0.12)", 1);
        line3D(underCtx, [-12, 0, i], [12, 0, i], "rgba(91, 146, 169, 0.12)", 1);
      }

      underCtx.save();
      underCtx.globalCompositeOperation = "source-atop";
      underCtx.fillStyle = fade;
      underCtx.fillRect(0, 0, cssWidth, cssHeight);
      underCtx.restore();
    }

    function drawPlane(center, radius) {
      var points = [];
      for (var i = 0; i <= 72; i += 1) {
        var angle = i / 72 * TWO_PI;
        points.push(project([
          center[0] + Math.cos(angle) * radius,
          center[1],
          center[2] + Math.sin(angle) * radius
        ]));
      }
      underCtx.save();
      underCtx.beginPath();
      points.forEach(function (p, index) {
        if (index === 0) {
          underCtx.moveTo(p.x, p.y);
        } else {
          underCtx.lineTo(p.x, p.y);
        }
      });
      underCtx.closePath();
      underCtx.fillStyle = "rgba(79, 225, 138, 0.075)";
      underCtx.strokeStyle = "rgba(79, 225, 138, 0.48)";
      underCtx.lineWidth = 1.25;
      underCtx.shadowColor = "rgba(79, 225, 138, 0.42)";
      underCtx.shadowBlur = 7;
      underCtx.fill();
      underCtx.stroke();
      underCtx.restore();
    }

    function drawArrowhead(ctx, from, to, color, size) {
      var angle = Math.atan2(to.y - from.y, to.x - from.x);
      ctx.save();
      ctx.translate(to.x, to.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-size, -size * 0.55);
      ctx.lineTo(-size, size * 0.55);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    }

    function drawAxis(center, configuration) {
      var halfLength = alphaAxisLength() * 0.5;
      var bottom = project([center[0], center[1] - halfLength, center[2]]);
      var top = project([center[0], center[1] + halfLength, center[2]]);
      var middle = project(center);
      var endpoint = project(axisEndpoint(center, configuration));
      hudCtx.save();
      hudCtx.beginPath();
      hudCtx.moveTo(bottom.x, bottom.y);
      hudCtx.lineTo(top.x, top.y);
      hudCtx.strokeStyle = configuration.color;
      hudCtx.lineWidth = 2.2;
      hudCtx.shadowColor = configuration.color;
      hudCtx.shadowBlur = 11;
      hudCtx.stroke();
      drawArrowhead(hudCtx, middle, endpoint, configuration.color, 9);
      hudCtx.beginPath();
      hudCtx.arc(middle.x, middle.y, 4.2, 0, TWO_PI);
      hudCtx.fillStyle = "#f2d47d";
      hudCtx.shadowColor = "#f2d47d";
      hudCtx.shadowBlur = 12;
      hudCtx.fill();
      hudCtx.restore();
    }

    function commonInteractionPoint(theta) {
      var radius = displaySeparation(state.distance) * 0.5;
      return [
        Math.cos(theta) * radius,
        Math.sin(theta) * radius,
        0
      ];
    }

    function intraInteractionDiameter(distance) {
      // Cada círculo Intra ocupa exatamente metade da separação αP–αP.
      // Assim, o αP fica na borda externa e ambos se tocam no ponto médio.
      return distance * 0.5;
    }

    function interactionColorWithAlpha(color, alpha) {
      return "rgba(" + color.map(function (channel) {
        return Math.round(channel * 255);
      }).join(",") + "," + alpha + ")";
    }

    function drawIntraInteractionCircle(center, phaseOffset) {
      var radius = displaySeparation(intraInteractionDiameter(state.distance)) * 0.5;
      var segments = 128;
      var points = [];
      for (var i = 0; i <= segments; i += 1) {
        var theta = i / segments * TWO_PI;
        points.push(project([
          center[0] + Math.cos(theta) * radius,
          center[1] + Math.sin(theta) * radius,
          center[2]
        ]));
      }

      hudCtx.save();
      hudCtx.beginPath();
      points.forEach(function (point, index) {
        if (index === 0) hudCtx.moveTo(point.x, point.y);
        else hudCtx.lineTo(point.x, point.y);
      });
      hudCtx.closePath();
      hudCtx.lineCap = "round";
      hudCtx.globalAlpha = Math.min(1, Math.max(0.18, state.ciOpacity));

      var color = intraLayerColor();
      hudCtx.setLineDash([2, 6]);
      hudCtx.lineDashOffset = 0;
      hudCtx.strokeStyle = interactionColorWithAlpha(color, 0.25);
      hudCtx.lineWidth = 3.2;
      hudCtx.shadowColor = interactionColorWithAlpha(color, 0.5);
      hudCtx.shadowBlur = 8;
      hudCtx.stroke();

      if (state.mode === "repulsion") {
        hudCtx.setLineDash([2.8, 9.2]);
        hudCtx.lineDashOffset = state.cciDashOffset + phaseOffset;
        hudCtx.strokeStyle = interactionColorWithAlpha(color, 0.82);
        hudCtx.lineWidth = 1.45;
        hudCtx.stroke();

        hudCtx.setLineDash([1.6, 10.4]);
        hudCtx.lineDashOffset = -state.cciDashOffset + phaseOffset + 5;
        hudCtx.strokeStyle = interactionColorWithAlpha(mixColor(color, [1, 1, 1], 0.48), 0.66);
        hudCtx.lineWidth = 1.05;
        hudCtx.stroke();
      } else {
        hudCtx.setLineDash([2.2, 7.8]);
        hudCtx.lineDashOffset = state.cciDashOffset * commonRotationDirection() + phaseOffset;
        hudCtx.strokeStyle = interactionColorWithAlpha(color, 0.88);
        hudCtx.lineWidth = 1.45;
        hudCtx.stroke();
      }

      hudCtx.setLineDash([]);
      hudCtx.restore();
    }

    function drawIntraInteractionCircles() {
      var radius = displaySeparation(intraInteractionDiameter(state.distance)) * 0.5;
      var leftCenter = [centers.left[0] + radius, centers.left[1], centers.left[2]];
      var rightCenter = [centers.right[0] - radius, centers.right[1], centers.right[2]];
      drawIntraInteractionCircle(leftCenter, 0);
      drawIntraInteractionCircle(rightCenter, 7);
    }

    function commonRotationDirection() {
      return 1;
    }

    function commonRotationName() {
      if (state.mode === "repulsion") {
        return "opposing flows";
      }
      return commonRotationDirection() > 0 ? "clockwise" : "counterclockwise";
    }

    function commonInteractionColor(alpha) {
      return interactionColorWithAlpha(activeLayerColor(), alpha);
    }

    function commonInteractionCounterColor(alpha) {
      return interactionColorWithAlpha(mixColor(activeLayerColor(), [1, 1, 1], 0.34), alpha);
    }

    function drawCommonInteractionCircle() {
      var segments = 144;
      var points = [];
      for (var i = 0; i <= segments; i += 1) {
        points.push(project(commonInteractionPoint(i / segments * TWO_PI)));
      }

      hudCtx.save();
      hudCtx.beginPath();
      points.forEach(function (point, index) {
        if (index === 0) {
          hudCtx.moveTo(point.x, point.y);
        } else {
          hudCtx.lineTo(point.x, point.y);
        }
      });
      hudCtx.closePath();
      hudCtx.lineCap = "round";
      hudCtx.setLineDash([2.4, 8.4]);
      hudCtx.lineDashOffset = 0;
      hudCtx.strokeStyle = commonInteractionColor(0.13);
      hudCtx.lineWidth = 4.5;
      hudCtx.shadowColor = commonInteractionColor(0.62);
      hudCtx.shadowBlur = 11;
      hudCtx.stroke();

      if (state.mode === "repulsion") {
        hudCtx.setLineDash([3.4, 12.6]);
        hudCtx.lineDashOffset = state.cciDashOffset;
        hudCtx.strokeStyle = commonInteractionColor(0.82);
        hudCtx.lineWidth = 2.35;
        hudCtx.shadowBlur = 8;
        hudCtx.stroke();

        hudCtx.setLineDash([1.9, 14.1]);
        hudCtx.lineDashOffset = -state.cciDashOffset + 8;
        hudCtx.strokeStyle = commonInteractionCounterColor(0.72);
        hudCtx.lineWidth = 2.05;
        hudCtx.shadowColor = commonInteractionCounterColor(0.72);
        hudCtx.shadowBlur = 6;
        hudCtx.stroke();
      } else {
        hudCtx.setLineDash([2.4, 8.4]);
        hudCtx.lineDashOffset = state.cciDashOffset * commonRotationDirection();
        hudCtx.strokeStyle = commonInteractionColor(0.82);
        hudCtx.lineWidth = 2.25;
        hudCtx.shadowBlur = 7;
        hudCtx.stroke();
      }
      hudCtx.setLineDash([]);
      hudCtx.restore();
    }

    function drawInteractionLine() {
      var left = project(centers.left);
      var right = project(centers.right);
      if (!left.visible || !right.visible) {
        return;
      }
      hudCtx.save();
      hudCtx.beginPath();
      hudCtx.moveTo(left.x, left.y);
      hudCtx.lineTo(right.x, right.y);
      hudCtx.setLineDash([6, 7]);
      hudCtx.strokeStyle = state.mode === "attraction" ? "rgba(94, 231, 242, 0.58)" : "rgba(255, 82, 119, 0.58)";
      hudCtx.lineWidth = 1.35;
      hudCtx.stroke();
      hudCtx.setLineDash([]);

      var dx = right.x - left.x;
      var dy = right.y - left.y;
      var length = Math.hypot(dx, dy);
      if (length < 34) {
        hudCtx.restore();
        return;
      }
      var ux = dx / length;
      var uy = dy / length;
      var middle = { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
      var color = state.mode === "attraction" ? "#5ee7f2" : "#ff5277";
      if (state.mode === "attraction") {
        drawArrowhead(hudCtx, left, { x: middle.x - ux * 8, y: middle.y - uy * 8 }, color, 7);
        drawArrowhead(hudCtx, right, { x: middle.x + ux * 8, y: middle.y + uy * 8 }, color, 7);
      } else {
        drawArrowhead(hudCtx, middle, left, color, 7);
        drawArrowhead(hudCtx, middle, right, color, 7);
      }
      hudCtx.restore();
    }

    function drawConnector(fromWorld, element) {
      if (!state.labels) {
        return;
      }
      var from = project(fromWorld);
      var rect = element.getBoundingClientRect();
      var stageRect = stage.getBoundingClientRect();
      var to = {
        x: rect.left - stageRect.left + rect.width / 2,
        y: rect.top - stageRect.top + rect.height / 2
      };
      hudCtx.save();
      hudCtx.beginPath();
      hudCtx.moveTo(from.x, from.y);
      hudCtx.lineTo(to.x, to.y);
      hudCtx.strokeStyle = "rgba(179, 215, 232, 0.22)";
      hudCtx.lineWidth = 1;
      hudCtx.stroke();
      hudCtx.beginPath();
      hudCtx.arc(from.x, from.y, 2.1, 0, TWO_PI);
      hudCtx.fillStyle = "rgba(220, 244, 252, 0.72)";
      hudCtx.fill();
      hudCtx.restore();
    }

    function drawIntraContactConnector(element) {
      if (!state.labels || !element) {
        return;
      }
      var contact = project([0, 0, 0]);
      if (!contact.visible) {
        return;
      }
      var rect = element.getBoundingClientRect();
      var stageRect = stage.getBoundingClientRect();
      var labelPoint = {
        x: rect.left - stageRect.left + rect.width / 2,
        y: rect.top - stageRect.top + rect.height / 2
      };
      var color = intraLayerColor();
      hudCtx.save();
      hudCtx.beginPath();
      hudCtx.moveTo(contact.x, contact.y);
      hudCtx.lineTo(labelPoint.x, labelPoint.y);
      hudCtx.strokeStyle = interactionColorWithAlpha(color, 0.68);
      hudCtx.lineWidth = 1.25;
      hudCtx.stroke();
      hudCtx.beginPath();
      hudCtx.arc(contact.x, contact.y, 3.3, 0, TWO_PI);
      hudCtx.fillStyle = interactionColorWithAlpha(color, 0.98);
      hudCtx.shadowColor = interactionColorWithAlpha(color, 0.9);
      hudCtx.shadowBlur = 9;
      hudCtx.fill();
      hudCtx.restore();
    }

    function interactionCircleLabelPoint() {
      var scale = displaySeparation(state.distance);
      var offset = Math.min(1.68, Math.max(0.08, scale * 0.35));
      return [centers.left[0] - offset, scale * 0.12, scale * 0.12];
    }

    function interfaceBadgePoint() {
      return [0, -Math.max(0.055, displaySeparation(state.distance) * 0.66), 0];
    }


    function drawMotionTrails() {
      var delta = state.targetDistance - state.distance;
      if (Math.abs(delta) < SETTLED_EPSILON) return;
      var dir = Math.sign(delta);
      var left = project(centers.left);
      var right = project(centers.right);
      if (!left.visible || !right.visible) return;

      // Ghosts / rastro para dar sensação inequívoca de movimento
      var steps = 4;
      for (var i = 1; i <= steps; i++) {
        var t = i / steps;
        var ghostDist = state.distance - dir * t * 3.2;
        if (ghostDist < DISTANCE_MIN || ghostDist > DISTANCE_MAX * 1.2) continue;
        var ghostSep = displaySeparation(ghostDist);
        var lg = project([-ghostSep/2, 0, 0]);
        var rg = project([ghostSep/2, 0, 0]);
        if (!lg.visible || !rg.visible) continue;
        var alpha = 0.22 * (1 - t) * (1 - t);
        hudCtx.save();
        hudCtx.globalAlpha = alpha;
        hudCtx.beginPath();
        hudCtx.arc(lg.x, lg.y, 18 * (1 - t*0.25), 0, TWO_PI);
        hudCtx.fillStyle = dir > 0 ? "rgba(94,231,242,0.9)" : "rgba(255,82,119,0.9)";
        hudCtx.fill();
        hudCtx.beginPath();
        hudCtx.arc(rg.x, rg.y, 18 * (1 - t*0.25), 0, TWO_PI);
        hudCtx.fill();
        hudCtx.restore();
      }

      // Faixas de velocidade ao longo da linha central
      hudCtx.save();
      var midY = (left.y + right.y) * 0.5;
      var speed = Math.abs(delta);
      var dashLen = 18 + speed * 0.3;
      hudCtx.setLineDash([dashLen, 14]);
      hudCtx.lineDashOffset = -state.cciDashOffset * dir * 1.8;
      hudCtx.strokeStyle = dir > 0 ? "rgba(94,231,242,0.35)" : "rgba(255,140,160,0.38)";
      hudCtx.lineWidth = 2;
      hudCtx.beginPath();
      hudCtx.moveTo(left.x, left.y);
      hudCtx.lineTo(right.x, right.y);
      hudCtx.stroke();

      // Texto grande de direção - inequívoco
      hudCtx.setLineDash([]);
      hudCtx.font = "800 13px Inter, sans-serif";
      hudCtx.textAlign = "center";
      hudCtx.textBaseline = "middle";
      var label = dir > 0 ? "⟵ Diverging ⟶" : "⟶ Converging ⟵";
      var bgW = hudCtx.measureText(label).width + 22;
      var bgH = 22;
      var mx = (left.x + right.x) / 2;
      var my = midY - 44;
      hudCtx.fillStyle = dir > 0 ? "rgba(94,231,242,0.14)" : "rgba(255,64,93,0.14)";
      hudCtx.strokeStyle = dir > 0 ? "rgba(94,231,242,0.42)" : "rgba(255,64,93,0.42)";
      hudCtx.lineWidth = 1;
      hudCtx.beginPath();
      if (hudCtx.roundRect) {
        hudCtx.roundRect(mx - bgW/2, my - bgH/2, bgW, bgH, 11);
      } else {
        hudCtx.rect(mx - bgW/2, my - bgH/2, bgW, bgH);
      }
      hudCtx.fill();
      hudCtx.stroke();
      hudCtx.fillStyle = dir > 0 ? "#a8f7ff" : "#ffb3c0";
      hudCtx.shadowColor = dir > 0 ? "rgba(94,231,242,0.9)" : "rgba(255,64,93,0.9)";
      hudCtx.shadowBlur = 10;
      hudCtx.fillText(label, mx, my);
      hudCtx.shadowBlur = 0;
      hudCtx.restore();

      // Setas extras nas bordas dos Ca
      hudCtx.save();
      var arrowColor = dir > 0 ? "#5ee7f2" : "#ff5277";
      var leftEdge = { x: left.x + (dir>0 ? -22 : 22), y: left.y };
      var rightEdge = { x: right.x + (dir>0 ? 22 : -22), y: right.y };
      drawArrowhead(hudCtx, {x: left.x, y: left.y}, leftEdge, arrowColor, dir>0 ? 10 : 10);
      drawArrowhead(hudCtx, {x: right.x, y: right.y}, rightEdge, arrowColor, dir>0 ? 10 : 10);
      hudCtx.restore();
    }

    function drawDistanceScaleEffect() {
      var delta = state.targetDistance - state.distance;
      if (Math.abs(delta) < SETTLED_EPSILON) return;
      var dir = Math.sign(delta);
      // Pulsos concêntricos saindo dos centros para reforçar expansão/contração
      var left = project(centers.left);
      var right = project(centers.right);
      if (!left.visible || !right.visible) return;
      hudCtx.save();
      hudCtx.globalAlpha = 0.18 + 0.12 * Math.sin(performance.now()*0.008);
      for (var r = 0; r < 3; r++) {
        var radius = 14 + r * 18 + (performance.now()*0.04 % 18);
        hudCtx.beginPath();
        hudCtx.arc(left.x, left.y, radius, 0, TWO_PI);
        hudCtx.strokeStyle = dir>0 ? "rgba(94,231,242,0.5)" : "rgba(255,82,119,0.5)";
        hudCtx.lineWidth = 1.1 - r*0.2;
        hudCtx.stroke();
        hudCtx.beginPath();
        hudCtx.arc(right.x, right.y, radius, 0, TWO_PI);
        hudCtx.stroke();
      }
      hudCtx.restore();
    }


    function drawHud() {
      var configurations = axisConfigurations();
      hudCtx.clearRect(0, 0, cssWidth, cssHeight);
      drawDistanceScaleEffect();
      drawMotionTrails();
      drawInteractionLine();
      drawIntraInteractionCircles();
      drawCommonInteractionCircle();
      if(state.cinemaAxes!==false){drawAxis(centers.left, configurations.left);drawAxis(centers.right, configurations.right);}
      drawConnector(interactionCircleLabelPoint(), document.getElementById("label-circles"));
      drawIntraContactConnector(document.getElementById("label-intra-contact"));
      drawConnector(axisEndpoint(centers.left, configurations.left), document.getElementById("label-axis-a"));
      drawConnector(axisEndpoint(centers.right, configurations.right), document.getElementById("label-axis-b"));
      drawConnector([centers.left[0] + alphaPlaneRadius() * 0.62, 0, alphaPlaneRadius() * 0.62], document.getElementById("label-plane-a"));
      drawConnector([centers.right[0] - alphaPlaneRadius() * 0.62, 0, -alphaPlaneRadius() * 0.62], document.getElementById("label-plane-b"));
      drawConnector(centers.left, document.getElementById("label-point-a"));
      drawConnector(centers.right, document.getElementById("label-point-b"));
    }

    function placeElement(id, world, offsetX, offsetY) {
      var element = document.getElementById(id);
      var p = project(world);
      element.style.left = (p.x + offsetX) + "px";
      element.style.top = (p.y + offsetY) + "px";
      element.style.visibility = p.visible ? "visible" : "hidden";
    }

    function updateLabels() {
      var configurations = axisConfigurations();
      var labelHeight = alphaAxisLength() * 0.5 + Math.max(0.075, alphaAxisLength() * 0.12);
      var leftAxisLabel = document.getElementById("label-axis-a");
      var rightAxisLabel = document.getElementById("label-axis-b");
      leftAxisLabel.textContent = "αA A";
      rightAxisLabel.textContent = "αA B";
      leftAxisLabel.classList.toggle("axis-up", configurations.left.direction > 0);
      leftAxisLabel.classList.toggle("axis-down", configurations.left.direction < 0);
      rightAxisLabel.classList.toggle("axis-up", configurations.right.direction > 0);
      rightAxisLabel.classList.toggle("axis-down", configurations.right.direction < 0);

      placeElement("ca-left-badge", [centers.left[0], labelHeight, 0], 0, -12);
      placeElement("ca-right-badge", [centers.right[0], labelHeight, 0], 0, -12);
      placeElement("label-circles", interactionCircleLabelPoint(), -74, -10);
      placeElement("label-intra-contact", [0, 0, 0], 0, -70);
      placeElement("label-axis-a", axisEndpoint(centers.left, configurations.left), -66, 0);
      placeElement("label-axis-b", axisEndpoint(centers.right, configurations.right), 66, 0);
      placeElement("label-plane-a", [centers.left[0] + alphaPlaneRadius() * 0.62, 0, alphaPlaneRadius() * 0.62], 54, 16);
      placeElement("label-plane-b", [centers.right[0] - alphaPlaneRadius() * 0.62, 0, -alphaPlaneRadius() * 0.62], -54, 16);
      placeElement("label-point-a", centers.left, -48, 30);
      placeElement("label-point-b", centers.right, 48, 30);
      placeElement("interface-badge", interfaceBadgePoint(), 0, 12);
    }

    function distanceName(value) {
      if (Math.abs(value - 1) < 0.08) {
        return "Meronic Distance";
      }
      if (Math.abs(value - 24) < 0.5) {
        return "Molecular Distance";
      }
      if (Math.abs(value - 96) < 1) {
        return "Exomolecular Distance";
      }
      return "Transitional distance";
    }

    function formatDistance(value) {
      return value < 10 ? value.toFixed(1) : value.toFixed(0);
    }

    function activeLayerName() {
      if (Math.abs(state.distance - 1) < 0.12) {
        return "CM blue · CiM white";
      }
      if (Math.abs(state.distance - 24) < 0.45) {
        return "CMo yellow · CiMo green";
      }
      if (Math.abs(state.distance - 96) < 0.8) {
        return "CEx red · CiEx orange";
      }
      return state.distance < 24 ? "CM/CiM → CMo/CiMo" : "CMo/CiMo → CEx/CiEx";
    }

    function intraContactLabel() {
      if (Math.abs(state.distance - 1) < 0.12) {
        return "CiM A–B · Repulsion Point";
      }
      if (Math.abs(state.distance - 24) < 0.45) {
        return "CiMo A–B · Repulsion Point";
      }
      if (Math.abs(state.distance - 96) < 0.8) {
        return "CiEx A–B · Repulsion Point";
      }
      return "Intra CI A–B · Repulsion Point";
    }

    function activeCirclePairLabel() {
      if (Math.abs(state.distance - 1) < 0.12) return "CM + CiM";
      if (Math.abs(state.distance - 24) < 0.45) return "CMo + CiMo";
      if (Math.abs(state.distance - 96) < 0.8) return "CEx + CiEx";
      return "Common + Intra CI";
    }

    function colorToCss(color) {
      return "rgb(" + color.map(function (channel) {
        return Math.round(channel * 255);
      }).join(",") + ")";
    }

    function relativeRIMagnitude() {
      return 1 / Math.pow(state.distance, 2);
    }

    function superscriptInteger(value) {
      var characters = {
        "-": "⁻",
        "0": "⁰",
        "1": "¹",
        "2": "²",
        "3": "³",
        "4": "⁴",
        "5": "⁵",
        "6": "⁶",
        "7": "⁷",
        "8": "⁸",
        "9": "⁹"
      };
      return String(value).split("").map(function (character) {
        return characters[character] || character;
      }).join("");
    }

    function formatRelativeMagnitude(magnitude, includeReferenceUnit) {
      var formatted;
      if (magnitude >= 0.01) {
        formatted = magnitude.toFixed(3);
      } else {
        var exponent = Math.floor(Math.log(magnitude) / Math.LN10);
        var mantissa = magnitude / Math.pow(10, exponent);
        formatted = mantissa.toFixed(3) + " × 10" + superscriptInteger(exponent);
      }
      return formatted + (includeReferenceUnit ? " F₀" : "");
    }

    function updateMotionControls() {
      var distanceButton = document.getElementById("distance-animation-toggle");
      var distanceStrong = distanceButton.querySelector("strong");
      var distanceSmall = distanceButton.querySelector("small");
      distanceButton.classList.toggle("running", state.distanceAnimationRunning);
      distanceButton.classList.toggle("paused", !state.distanceAnimationRunning);
      distanceButton.setAttribute("aria-pressed", String(state.distanceAnimationRunning));
      distanceButton.setAttribute("aria-label", state.distanceAnimationRunning ? "Stop automatic distance animation" : "Start automatic distance animation");
      distanceStrong.textContent = state.distanceAnimationRunning ? "Stop animation" : "Start animation";
      distanceSmall.textContent = state.distanceAnimationRunning ? "Exd → Mod → Med" : "Distance cycle paused";

      var cameraButton = document.getElementById("camera-rotation-toggle");
      var cameraStrong = cameraButton.querySelector("strong");
      var cameraSmall = cameraButton.querySelector("small");
      cameraButton.classList.toggle("running", state.cameraAutoRotate);
      cameraButton.classList.toggle("paused", !state.cameraAutoRotate);
      cameraButton.setAttribute("aria-pressed", String(state.cameraAutoRotate));
      cameraButton.setAttribute("aria-label", state.cameraAutoRotate ? "Stop automatic camera rotation" : "Start automatic camera rotation");
      cameraStrong.textContent = state.cameraAutoRotate ? "Stop camera" : "Start camera";
      cameraSmall.textContent = state.cameraAutoRotate ? "Automatic orbit" : "Camera orbit paused";

      var cycleStage = document.getElementById("cycle-stage");
      if (!state.distanceAnimationRunning) {
        cycleStage.textContent = "Paused";
      } else if (isDistanceSettled()) {
        cycleStage.textContent = distanceAbbreviation(state.distance) + " · hold " + state.distanceHoldRemaining.toFixed(1) + " s";
      } else {
        cycleStage.textContent = "→ " + distanceAbbreviation(DISTANCE_SEQUENCE[state.distanceSequenceIndex]);
      }
    }

    function updateInterface() {
      var formatted = formatDistance(state.distance);
      document.getElementById("distance-value").textContent = formatted;
      document.getElementById("panel-distance").textContent = formatted + " Md";
      var normalized = (state.distance - DISTANCE_MIN) / (DISTANCE_MAX - DISTANCE_MIN);
      document.getElementById("distance-range").value = normalized;
      document.getElementById("distance-hud-range").value = state.distance;
      var activeColorCss = colorToCss(activeLayerColor());
      var intraColorCss = colorToCss(intraLayerColor());
      var layerSwatch = document.getElementById("ci-layer-swatch");
      layerSwatch.style.background = "linear-gradient(90deg," + activeColorCss + " 0 50%," + intraColorCss + " 50% 100%)";
      layerSwatch.style.color = activeColorCss;
      document.getElementById("ci-layer-name").textContent = activeLayerName();
      document.getElementById("label-circles").textContent = activeCirclePairLabel();
      var intraContact = document.getElementById("label-intra-contact");
      intraContact.textContent = intraContactLabel();
      intraContact.style.color = intraColorCss;
      intraContact.style.textShadow = "0 1px 3px #02040a, 0 0 11px " + intraColorCss;

      var relativeMagnitude = relativeRIMagnitude();
      var attraction = state.mode === "attraction";
      document.getElementById("force-panel-value").textContent = formatRelativeMagnitude(relativeMagnitude, true);
      document.getElementById("force-hud-value").textContent = formatRelativeMagnitude(relativeMagnitude, false);
      document.getElementById("force-sign").textContent = attraction
        ? "Direction: attraction · inward"
        : "Direction: repulsion · outward";
      var forceReadout = document.getElementById("force-readout");
      forceReadout.classList.toggle("attraction", attraction);
      forceReadout.classList.toggle("repulsion", !attraction);

      var effectiveTarget = state.pendingDistance !== null ? state.pendingDistance : state.targetDistance;
      var delta = effectiveTarget - state.distance;
      var movement;
      var settled = isDistanceSettled();
      if (settled) {
        movement = state.distanceAnimationRunning
          ? distanceName(state.distance) + " · automatic hold " + state.distanceHoldRemaining.toFixed(1) + " s"
          : distanceName(state.distance) + " · " + state.mode + " mode · stabilized";
      } else if (state.cameraPhase === 'framing-out') {
        movement = "◍ Framing the Camera to " + formatDistance(state.pendingDistance).replace('.',',') + " Md → then Cα diverging · " + state.mode;
      } else if (delta > 0) {
        movement = "↗ DIVERGING Cα A ⟷ Cα B · " + formatDistance(state.distance).replace('.',',') + " → " + formatDistance(effectiveTarget).replace('.',',') + " Md · " + state.mode;
      } else {
        movement = "↙ CONVERGING Cα A ⟷ Cα B · " + formatDistance(state.distance).replace('.',',') + " → " + formatDistance(effectiveTarget).replace('.',',') + " Md · " + state.mode;
      }
      document.getElementById("motion-status").textContent = movement;

      // Os CI comuns e Intra permanecem legíveis enquanto mudam de escala.
      var ciReadout = document.getElementById("ci-layer-readout");
      ciReadout.style.opacity = settled ? "1" : "0.82";
      ciReadout.style.filter = "none";
      document.getElementById("ci-layer-name").textContent = activeLayerName();

      document.querySelectorAll("[data-distance]").forEach(function (button) {
        var target = Number(button.getAttribute("data-distance"));
        button.classList.toggle("active", Math.abs(state.targetDistance - target) < 0.01 && Math.abs(state.distance - target) < Math.max(0.1, target * 0.018));
      });
      updateMotionControls();
    }

    function updateModeText() {
      var attraction = state.mode === "attraction";
      var principleTitle = document.getElementById("principle-title");
      var principleCopy = document.getElementById("principle-copy");
      var interfaceBadge = document.getElementById("interface-badge");
      document.querySelectorAll("[data-mode]").forEach(function (button) {
        button.classList.toggle("active", button.getAttribute("data-mode") === state.mode);
      });
      principleTitle.textContent = attraction ? "Opposed Alpha Axes attract." : "Aligned Alpha Axes repel.";
      principleCopy.textContent = attraction
        ? "αA A points up in red and αA B points down in blue. The vertical dotted CCI flows clockwise through both Alpha Points."
        : (state.repulsionDirection > 0
          ? "Both Alpha Axes point up in red. They force two dotted CCI flows clockwise and counterclockwise at the same time."
          : "Both Alpha Axes point down in blue. They force two dotted CCI flows clockwise and counterclockwise at the same time.");
      interfaceBadge.textContent = (attraction ? "Attraction · CCI " : "Repulsion · CCI ") + commonRotationName();
      interfaceBadge.classList.toggle("attraction", attraction);
      interfaceBadge.classList.toggle("repulsion", !attraction);
      document.querySelectorAll("[data-repulsion-direction]").forEach(function (button) {
        var direction = button.getAttribute("data-repulsion-direction") === "up" ? 1 : -1;
        button.classList.toggle("active", direction === state.repulsionDirection);
      });
    }

    function animate(now) {
      if (!state.hostTabActive || document.hidden) {
        state.lastTime = now;
        requestAnimationFrame(animate);
        return;
      }
      var deltaSeconds = Math.min(0.05, Math.max(0, (now - state.lastTime) / 1000));
      state.lastTime = now;

      var effectiveTarget = state.pendingDistance !== null ? state.pendingDistance : state.targetDistance;
      var distanceDelta = effectiveTarget - state.distance;
      var isSettledBefore = isDistanceSettled();
      if (!isSettledBefore && Math.abs(state.moveStartDistance - effectiveTarget) < 0.01 && state.cameraPhase === 'idle') {
        // Se começou um novo movimento, registra origem
        state.moveStartDistance = state.distance;
        state.settledProgress = 0;
      }
      // Usa target real para movimento dos Ca (se em framing-out, targetDistance == distance, então delta é zero para Ca)
      distanceDelta = state.targetDistance - state.distance;
      var maximumStep = LINEAR_SPEED_DM_PER_SECOND * deltaSeconds;
      // Movimento lento e constante: easing suave para dar peso
      if (Math.abs(distanceDelta) > 1) {
        maximumStep *= 1.0 + Math.min(0.4, Math.abs(distanceDelta) * 0.008);
      }
      if (Math.abs(distanceDelta) <= maximumStep) {
        state.distance = state.targetDistance;
      } else {
        state.distance += Math.sign(distanceDelta) * maximumStep;
      }
      var isSettledAfter = Math.abs(state.targetDistance - state.distance) < SETTLED_EPSILON;
      if (!isSettledAfter) {
        state.settledProgress = 0;
        document.body.classList.add('is-moving');
        document.body.classList.toggle('moving-out', distanceDelta > 0);
        document.body.classList.toggle('moving-in', distanceDelta < 0);
      } else {
        document.body.classList.remove('is-moving', 'moving-out', 'moving-in');
        if (!isSettledBefore) {
          // Acabou de estabilizar
          state.settledProgress = 0.01;
        }
      }

      updateDistanceSequence(deltaSeconds);
      state.cciDashOffset += deltaSeconds * CCI_FLOW_PIXELS_PER_SECOND;
      if (Math.abs(state.cciDashOffset) > 10000) {
        state.cciDashOffset %= 10000;
      }

      updateCenters();
      updateCameraDistance(deltaSeconds);
      if (state.cameraAutoRotate && !state.dragging) {
        state.camera.yaw += CAMERA_ROTATION_RADIANS_PER_SECOND * deltaSeconds;
        if (Math.abs(state.camera.yaw) > TWO_PI * 4) state.camera.yaw %= TWO_PI;
      }
      updateCameraMatrix();
      drawFloorGrid();
      drawPlane(centers.left, alphaPlaneRadius());
      drawPlane(centers.right, alphaPlaneRadius());
      renderWebGL();
      updateLabels();
      drawHud();
      updateInterface();
      requestAnimationFrame(animate);
    }

    document.querySelectorAll("[data-distance]").forEach(function (button) {
      button.addEventListener("click", function () {
        var newTarget = Number(button.getAttribute("data-distance"));
        stopDistanceAnimation(true);
        synchronizeDistanceSequence(newTarget);
        requestDistanceTarget(newTarget);
        updateModeText();
      });
    });

    document.getElementById("distance-animation-toggle").addEventListener("click", function () {
      if (state.distanceAnimationRunning) stopDistanceAnimation(true);
      else startDistanceAnimation();
      updateMotionControls();
    });

    document.getElementById("camera-rotation-toggle").addEventListener("click", function () {
      setCameraRotationRunning(!state.cameraAutoRotate);
      updateMotionControls();
    });

    document.querySelectorAll("[data-mode]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.mode = button.getAttribute("data-mode");
        updateModeText();
      });
    });

    document.querySelectorAll("[data-repulsion-direction]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.repulsionDirection = button.getAttribute("data-repulsion-direction") === "up" ? 1 : -1;
        state.mode = "repulsion";
        updateModeText();
      });
    });

    document.querySelectorAll("[data-meridians]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.meridians = Number(button.getAttribute("data-meridians"));
        rebuildGeometry(state.meridians);
        rebuildActiveGeometry(state.meridians);
        document.querySelectorAll("[data-meridians]").forEach(function (item) {
          item.classList.toggle("active", Number(item.getAttribute("data-meridians")) === state.meridians);
        });
      });
    });

    document.getElementById("distance-range").addEventListener("input", function (event) {
      var normalized = Number(event.target.value);
      var newTarget = DISTANCE_MIN + normalized * (DISTANCE_MAX - DISTANCE_MIN);
      stopDistanceAnimation(true);
      synchronizeDistanceSequence(newTarget);
      requestDistanceTarget(newTarget);
    });

    document.getElementById("distance-hud-range").addEventListener("input", function (event) {
      var distance = Number(event.target.value);
      stopDistanceAnimation(true);
      state.distance = distance;
      state.targetDistance = distance;
      state.pendingDistance = null;
      state.cameraPhase = "idle";
      state.moveStartDistance = distance;
      state.settledProgress = 1;
      synchronizeDistanceSequence(distance);
    });

    document.getElementById("ci-opacity-range").addEventListener("input", function (event) {
      var percentage = Number(event.target.value);
      state.ciOpacity = percentage / 100;
      document.getElementById("ci-opacity-value").textContent = percentage + "%";
    });

    document.getElementById("labels-button").addEventListener("click", function () {
      state.labels = !state.labels;
      app.classList.toggle("labels-hidden", !state.labels);
      this.setAttribute("aria-pressed", String(state.labels));
    });

    function isCompactLayout() {
      return Boolean(window.matchMedia && window.matchMedia("(max-width: 760px)").matches);
    }

    function setControlPanelCollapsed(collapsed) {
      var panel = document.getElementById("control-panel");
      var button = document.getElementById("collapse-panel");
      panel.classList.toggle("collapsed", collapsed);
      button.setAttribute("aria-expanded", String(!collapsed));
      button.setAttribute("aria-label", collapsed ? "Expand control panel" : "Collapse control panel");
    }

    function setTheoryPanelCollapsed(collapsed) {
      var panel = document.getElementById("theory-panel");
      var button = document.getElementById("theory-collapse-button");
      var body = document.getElementById("theory-panel-body");
      panel.classList.toggle("collapsed", collapsed);
      button.setAttribute("aria-expanded", String(!collapsed));
      button.setAttribute("aria-label", collapsed ? "Expand explanation" : "Minimize explanation");
      body.setAttribute("aria-hidden", String(collapsed));
    }

    document.getElementById("collapse-panel").addEventListener("click", function () {
      var collapsed = !document.getElementById("control-panel").classList.contains("collapsed");
      setControlPanelCollapsed(collapsed);
      if (!collapsed && isCompactLayout()) setTheoryPanelCollapsed(true);
    });

    document.getElementById("theory-collapse-button").addEventListener("click", function () {
      var collapsed = !document.getElementById("theory-panel").classList.contains("collapsed");
      setTheoryPanelCollapsed(collapsed);
      if (!collapsed && isCompactLayout()) setControlPanelCollapsed(true);
    });
    window.__ri3dControlsReady = true;

    function resetCamera() {
      state.camera.yaw = -0.54;
      state.camera.pitch = 0.28;
      state.camera.zoomFactor = 1;
      state.camera.distance = automaticCameraDistance();
    }

    document.getElementById("reset-view").addEventListener("click", resetCamera);
    glCanvas.addEventListener("dblclick", resetCamera);

    glCanvas.addEventListener("pointerdown", function (event) {
      setCameraRotationRunning(false);
      updateMotionControls();
      state.dragging = true;
      state.pointerX = event.clientX;
      state.pointerY = event.clientY;
      glCanvas.setPointerCapture(event.pointerId);
    });

    glCanvas.addEventListener("pointermove", function (event) {
      if (!state.dragging) {
        return;
      }
      var dx = event.clientX - state.pointerX;
      var dy = event.clientY - state.pointerY;
      state.pointerX = event.clientX;
      state.pointerY = event.clientY;
      state.camera.yaw -= dx * 0.006;
      state.camera.pitch = Math.max(-0.72, Math.min(0.82, state.camera.pitch + dy * 0.005));
    });

    function endPointer(event) {
      state.dragging = false;
      if (event.pointerId !== undefined && glCanvas.hasPointerCapture(event.pointerId)) {
        glCanvas.releasePointerCapture(event.pointerId);
      }
    }

    glCanvas.addEventListener("pointerup", endPointer);
    glCanvas.addEventListener("pointercancel", endPointer);

    glCanvas.addEventListener("wheel", function (event) {
      event.preventDefault();
      state.camera.zoomFactor *= Math.exp(event.deltaY * 0.0009);
      state.camera.zoomFactor = Math.max(0.08, Math.min(2.2, state.camera.zoomFactor));
    }, { passive: false });

    window.addEventListener("message", function (event) {
      if (event.data && event.data.type === "TUIDG_TAB_ACTIVE") {
        state.hostTabActive = event.data.active !== false;
        state.lastTime = performance.now();
      }
    });

    document.addEventListener("visibilitychange", function () {
      state.lastTime = performance.now();
    });

    window.addEventListener("resize", resize);
    updateCenters();
    resize();
    if (isCompactLayout()) setTheoryPanelCollapsed(true);
    updateModeText();
    updateMotionControls();
    // Opt-in, scene-only film renderer. Reuse every native geometry and draw call.
    if (cinemaMode) {
      window.MeronicCinema = {
        renderAt: function (shot, ctx) {
          state.distance = state.targetDistance = Math.max(DISTANCE_MIN, Math.min(DISTANCE_MAX, shot.distance));
          state.moveStartDistance = state.distance; state.pendingDistance = null;
          state.cameraPhase = "idle"; state.settledProgress = 1;
          state.distanceAnimationRunning = false; state.cameraAutoRotate = false;
          state.mode = shot.mode; state.repulsionDirection = 1;
          state.labels = false; state.ciOpacity=shot.opacity??1;state.cinemaAxes=shot.axes;state.cinemaPan=[shot.panX||0,shot.panY||0]; state.cciDashOffset = ((shot.motionTime??shot.time) * CCI_FLOW_PIXELS_PER_SECOND) % 10000;
          state.camera.yaw = shot.yaw; state.camera.pitch = shot.pitch;
          state.camera.distance = cameraTargetForDistance(state.distance, shot.zoom);
          if (cssWidth !== window.innerWidth || cssHeight !== window.innerHeight) resize();
          updateCenters(); updateCameraMatrix();
          drawFloorGrid(); drawPlane(centers.left, alphaPlaneRadius()); drawPlane(centers.right, alphaPlaneRadius());
          renderWebGL(); drawHud();
          // Synchronous copy before WebGL's non-preserved framebuffer is discarded.
          var w = ctx.canvas.width, h = ctx.canvas.height;
          ctx.drawImage(underlay, 0, 0, w, h);
          ctx.drawImage(glCanvas, 0, 0, w, h);
          ctx.drawImage(hudCanvas, 0, 0, w, h);
        }
      };
    } else requestAnimationFrame(animate);
  }());
  