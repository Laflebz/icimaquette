/* Studio ICI — les trois vues du survol (Image, Communication, Internet).
   Trois composants de 21st.dev portés en JavaScript sans dépendance :
   - WarpCarousel  : « Warp Carousel » by Louis Studios (Communication)
   - Endless       : « Endless » by helloweblisy (Image)
   - CaseStack     : « 3D Stacked Website Cards Scroll » by kedhareswer (Internet)
   Chaque module expose create(element, options) -> { start(), stop() }. */
(function(){
  "use strict";
  var reduceMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  function isReduced(){ return !!reduceMQ.matches; }
  var mod = function(a, n){ return ((a % n) + n) % n; };
  function loadImg(src){ return new Promise(function(res){ var i = new Image(); i.decoding = "async"; i.onload = function(){ res(i); }; i.onerror = function(){ res(null); }; i.src = src; }); }

  /* =====================================================================
     Warp Carousel by Louis Studios.
     140+ more hand-made React components at https://studios.lou15.com/?ref=21st-code
     Port vanilla : la géométrie (poseAt), la courbe de rotation (spin), le shader WebGL2,
     les lueurs (glowShape) et le repli Canvas 2D sont repris tels quels.
     Adaptations Studio ICI : les cartes montrent les Reels du studio (image de couverture
     recadrée + compte + légende), la carte de face joue sa vidéo (la couche de texture est
     mise à jour image par image), cartes plus hautes (256 × 400) pour le format 9:16,
     fond noir du site, lueur orange.
     ===================================================================== */
  var WarpCarousel = (function(){
    var CW = 256;
    var CH = 400;            /* 320 dans l'original : plus haut pour les Reels 9:16 */
    var CR = 12;
    var FOCAL = 734.103;
    var G = { qA: 0.46401, XLA: 165.774, zA: 35.354, psiA: 1.44638, a1: 1.31454, a2: 1.10948, qB: 0.74999, XB: 204.525, ZB: 355.405, bB: 0.69311, bE: 0.04614, vC: 203.134, aC: 229.260, kB: 0.01087, bP: 0.99129, qPR: 1.01828, bPL: 1.00920, qPL: 1.07139 };

    /* Pose of a card at ring offset q (0 front, +1 right, -1 left): centre x, depth behind the front plane, yaw. */
    function poseAt(q0){
      var q = q0;
      if (Math.abs(q) < 1) q -= G.kB * Math.pow(Math.sin(Math.PI * q), 2);
      var s = q < 0 ? -1 : 1, a = Math.abs(q), half = CW / 2;
      if (a <= G.qA){
        var t = a / G.qA;
        var xl = -half + (G.XLA + half) * Math.pow(t, G.a1);
        var zl = G.zA * Math.pow(t, 4);
        var psi0 = G.psiA * Math.pow(t, G.a2);
        return [s * (xl + half * Math.cos(psi0)), zl + half * Math.sin(psi0), s * psi0];
      }
      var dXL = ((G.XLA + half) * G.a1) / G.qA, dZL = (G.zA * 4) / G.qA, dps = (G.psiA * G.a2) / G.qA;
      var Hx, Hz;
      if (a <= G.qB){
        var L = G.qB - G.qA, tt = (a - G.qA) / L;
        var hx = G.XLA + CW * Math.cos(G.psiA), hz = G.zA + CW * Math.sin(G.psiA);
        var dhx = dXL - CW * Math.sin(G.psiA) * dps, dhz = dZL + CW * Math.cos(G.psiA) * dps;
        var h00 = 2 * tt * tt * tt - 3 * tt * tt + 1, h10 = tt * tt * tt - 2 * tt * tt + tt, h01 = -2 * tt * tt * tt + 3 * tt * tt, h11 = tt * tt * tt - tt * tt;
        Hx = h00 * hx + h10 * L * dhx * G.bB + h01 * G.XB + h11 * L * G.vC * G.bE;
        Hz = h00 * hz + h10 * L * dhz * G.bB + h01 * G.ZB;
      } else {
        var d = a - G.qB;
        Hx = G.XB + G.vC * d + G.aC * d * d;
        Hz = G.ZB;
      }
      /* yaw finishes later on the outgoing side, as in the reference */
      var qP = s < 0 ? G.qPL : G.qPR, bP = s < 0 ? G.bPL : G.bP, LP = qP - G.qA;
      var tp = Math.min(1, (a - G.qA) / LP);
      var psi = (2 * tp * tp * tp - 3 * tp * tp + 1) * G.psiA + (tp * tp * tp - 2 * tp * tp + tp) * LP * dps * bP + (-2 * tp * tp * tp + 3 * tp * tp) * Math.PI;
      return [s * (Hx - half * Math.cos(psi)), Hz - half * Math.sin(psi), s * psi];
    }

    /* Spin curve: ring progress over one autoplay step, in reference frames (30 fps). */
    var TK = [0, 3, 6, 8, 10, 11, 12, 13, 14, 16, 18, 21, 25, 30, 36, 45, 55, 70, 88, 110];
    var TB = [0, 0.02175, 0.12069, 0.22549, 0.35493, 0.43254, 0.51436, 0.5952, 0.6751, 0.83199, 0.9709, 1.12669, 1.27958, 1.40975, 1.53561, 1.68385, 1.79183, 1.89191, 1.95233, 2];
    var DRIFT = 0.06511, REST_PHASE = 81.828, STEP_FRAMES = 110;
    var SLOPES = (function(){
      var n = TK.length, h = [], dl = [], d = [], k;
      for (k = 0; k < n - 1; k++){ h.push(TK[k + 1] - TK[k]); dl.push((TB[k + 1] - TB[k]) / h[k]); }
      for (k = 0; k < n; k++) d.push(0);
      for (k = 1; k < n - 1; k++){
        if (dl[k - 1] * dl[k] <= 0) d[k] = 0;
        else { var w1 = 2 * h[k] + h[k - 1], w2 = h[k] + 2 * h[k - 1]; d[k] = (w1 + w2) / (w1 / dl[k - 1] + w2 / dl[k]); }
      }
      var v = (dl[0] + dl[n - 2]) / 2; d[0] = v; d[n - 1] = v;
      return d;
    })();
    function spin(frames){
      if (frames <= 0) return 0;
      if (frames >= STEP_FRAMES) return 1;
      var i = 0;
      while (i < TK.length - 2 && frames > TK[i + 1]) i++;
      var h = TK[i + 1] - TK[i], t = (frames - TK[i]) / h;
      var h00 = 2 * t * t * t - 3 * t * t + 1, h10 = t * t * t - 2 * t * t + t, h01 = -2 * t * t * t + 3 * t * t, h11 = t * t * t - t * t;
      return (h00 * TB[i] + h10 * h * SLOPES[i] + h01 * TB[i + 1] + h11 * h * SLOPES[i + 1]) / 2;
    }
    function spinN(frames, n){
      if (n <= STEP_FRAMES + 0.5) return spin((frames * STEP_FRAMES) / Math.max(1, n));
      var knee = 80;
      if (frames <= knee) return spin(frames);
      return spin(knee + ((frames - knee) * (STEP_FRAMES - knee)) / (n - knee));
    }
    var LEAD = (STEP_FRAMES - REST_PHASE) / 30;

    function parseColor(c){
      var m = /^#([0-9a-f]{3,8})$/i.exec((c || "").trim());
      if (m){ var h = m[1]; if (h.length <= 4) h = h.split("").map(function(x){ return x + x; }).join(""); var n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
      return [0, 0, 0];
    }

    /* The glow a card casts above and below the ring, as one whole soft ellipse: [centre u, half width, strength]. */
    function glowShape(pose){
      var px = pose[0], pz = pose[1], ps = pose[2], c = Math.cos(ps), sn = Math.sin(ps);
      if (c <= 0.02) return [0, 1, 0];
      var A = px, B = FOCAL + pz, tNear = B - 0.5 * CW * Math.abs(sn), m = 0, mx = 0, mxx = 0;
      for (var u = -360; u <= 360; u += 3){
        var h = Math.exp(-Math.pow(Math.abs(u - 9) / 138, 4));
        if (h < 0.003) continue;
        var k = u / 1.8 / FOCAL, den = sn * k - c;
        if (Math.abs(den) < 1e-4) continue;
        var s = (A - B * k) / den, t = B + s * sn;
        if (t < 4) continue;
        if ((u / 1.8 / FOCAL) * t * sn - t * c >= 0) continue;
        var dsdk = (B * c - A * sn) / (den * den);
        var soft = Math.min(Math.abs(dsdk / FOCAL) * 2.2, 40) + 0.5;
        var cov = Math.max(0, Math.min(1, (CW * 0.5 - Math.abs(s)) / soft + 0.5));
        if (cov <= 0) continue;
        var near = Math.min(1, FOCAL / t), rel = Math.exp(-Math.pow(Math.max(t - tNear, 0) / 36, 1.5));
        var w = cov * near * near * rel * c * h;
        m += w; mx += w * u; mxx += w * u * u;
      }
      if (m < 0.5) return [0, 1, 0];
      var mu = mx / m, sd = Math.sqrt(Math.max(1, mxx / m - mu * mu)), r = Math.max(6, sd / 0.581);
      return [mu, r, (m * 3) / (1.813 * r)];
    }

    var VERT = "#version 300 es\nin vec2 aPos;\nvoid main(){ gl_Position = vec4(aPos, 0.0, 1.0); }";
    var FRAG = [
      "#version 300 es",
      "precision highp float;",
      "precision highp sampler2DArray;",
      "uniform sampler2DArray uTex;",
      "uniform vec2 uRes;",
      "uniform float uUnit;",
      "uniform vec4 uPose[8];",
      "uniform vec3 uGlowCol[8];",
      "uniform vec3 uGlowShape[8];",
      "uniform vec3 uBg;",
      "uniform float uWarp;",
      "uniform float uMix;",
      "out vec4 outColor;",
      "const float F = " + FOCAL.toFixed(2) + ";",
      "const float CW = " + CW.toFixed(1) + ";",
      "const float CH = " + CH.toFixed(1) + ";",
      "const float CR = " + CR.toFixed(1) + ";",
      /* horizontal lens: output |u| -> source |u| */
      "float lensH(float a){",
      "  if (a <= 232.0) return a;",
      "  float k[9] = float[9](232.0, 238.0, 245.0, 253.0, 262.0, 275.0, 295.0, 325.0, 360.0);",
      "  float d[9] = float[9](1.1759, 1.0671, 1.0156, 1.0965, 0.6487, 0.2700, -0.1991, -0.4782, -0.0318);",
      "  float s = 232.0;",
      "  for (int i = 0; i < 8; i++){",
      "    if (a <= k[i]) break;",
      "    float x = min(a, k[i+1]);",
      "    float t = (x - k[i]) / (k[i+1] - k[i]);",
      "    s += (x - k[i]) * mix(1.0, mix(d[i], d[i+1], t * 0.5), uWarp);",
      "  }",
      "  if (a > 360.0) s += (a - 360.0) * mix(1.0, d[8], uWarp);",
      "  return s;",
      "}",
      "float lensS(float a){",
      "  float t = clamp((a - 262.0) / 93.0, 0.0, 2.0);",
      "  return 1.0 + uWarp * (0.42 * pow(t, 1.5) + 0.045 * smoothstep(320.0, 360.0, a));",
      "}",
      "float sdRound(vec2 p, vec2 b, float r){",
      "  vec2 q = abs(p) - b + r;",
      "  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;",
      "}",
      "vec4 shadeCard(vec4 pose, vec2 ps, float fx, float fy, out float depth){",
      "  depth = 1e9;",
      "  if (pose.w < 0.0) return vec4(0.0);",
      "  float k = ps.x / F;",
      "  float c = cos(pose.z), sn = sin(pose.z);",
      "  float den = sn * k - c;",
      "  if (abs(den) < 1e-5) return vec4(0.0);",
      "  float A = pose.x, B = F + pose.y;",
      "  float s = (A - B * k) / den;",
      "  float t = B + s * sn;",
      "  if (t < 4.0) return vec4(0.0);",
      "  float y = t * ps.y / F;",
      "  float dsdk = (B * c - A * sn) / (den * den);",
      "  float fs = min(abs(dsdk / F) * fx, 48.0);",
      "  float fyc = min(t / F * fy, 48.0);",
      "  vec2 p = vec2(s, y);",
      "  float d = sdRound(p, vec2(CW, CH) * 0.5, CR);",
      "  vec2 q = abs(p) - vec2(CW, CH) * 0.5 + CR;",
      "  vec2 n = q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);",
      "  if (q.x > 0.0 && q.y > 0.0) n = normalize(q);",
      "  float fp = length(vec2(fs * n.x, fyc * n.y)) + 1e-4;",
      "  if (d > fp) return vec4(0.0);",
      "  float cov = clamp(0.5 - d / fp, 0.0, 1.0);",
      "  if (cov <= 0.0) return vec4(0.0);",
      "  vec2 uv = vec2(s / CW + 0.5, 0.5 - y / CH);",
      "  vec4 tex = textureGrad(uTex, vec3(uv, pose.w), vec2(fs / CW, 0.0), vec2(0.0, fyc / CH));",
      "  depth = t;",
      "  return vec4(tex.rgb, 1.0) * cov;",
      "}",
      "vec4 scene(vec2 ps, float fx, float fy, int base){",
      "  vec4 col[4];",
      "  float dep[4];",
      "  for (int i = 0; i < 4; i++) col[i] = shadeCard(uPose[base + i], ps, fx, fy, dep[i]);",
      "  for (int i = 0; i < 3; i++)",
      "    for (int j = 0; j < 3; j++)",
      "      if (j < 3 - i && dep[j] > dep[j+1]) {",
      "        float td = dep[j]; dep[j] = dep[j+1]; dep[j+1] = td;",
      "        vec4 tc = col[j]; col[j] = col[j+1]; col[j+1] = tc;",
      "      }",
      "  vec4 acc = vec4(0.0);",
      "  for (int i = 0; i < 4; i++) acc += (1.0 - acc.a) * col[i];",
      "  return acc;",
      "}",
      "vec4 glowAt(vec2 pu, float halfH, int base){",
      "  vec4 sum = vec4(0.0);",
      "  float gH = min(halfH, CH * 0.5 + 128.0);",
      "  float dy = min(abs((gH - 11.0) - pu.y), abs(pu.y + (gH - 12.0)));",
      "  if (dy > 40.0) return sum;",
      "  for (int i = 0; i < 4; i++){",
      "    vec3 sh = uGlowShape[base + i];",
      "    if (sh.z <= 0.0) continue;",
      "    float E = exp(-pow(abs(pu.x - sh.x) / sh.y, 4.0));",
      "    if (E < 0.002) continue;",
      "    float v = exp(-pow(dy / (18.5 * (0.45 + 0.55 * sqrt(E))), 3.0));",
      "    float w = sh.z * E * v;",
      "    sum += vec4(uGlowCol[base + i] * w, w);",
      "  }",
      "  return sum;",
      "}",
      "vec3 stage(vec2 pu, float halfH, int base){",
      "  vec4 g = glowAt(pu, halfH, base);",
      "  if (g.a <= 0.0) return uBg;",
      "  float I = clamp(g.a, 0.0, 1.0);",
      "  vec3 drop = uBg - g.rgb / g.a;",
      "  return uBg - drop * pow(vec3(I), vec3(0.8, 1.6, 1.0));",
      "}",
      "vec3 render(vec2 pu, float halfH, int base){",
      "  float au = min(abs(pu.x), 360.0);",
      "  float px = 1.0 / uUnit;",
      "  vec3 bg = stage(pu, halfH, base);",
      "  if (au < 236.0 || uWarp <= 0.0) {",
      "    vec4 c = scene(pu, px, px, base);",
      "    return c.rgb + (1.0 - c.a) * bg;",
      "  }",
      "  float e = 0.064 * uWarp * smoothstep(275.0, 360.0, au);",
      "  float S0 = lensS(au);",
      "  float sg = pu.x < 0.0 ? -1.0 : 1.0;",
      "  float blur = 1.0 + 30.0 * pow(smoothstep(240.0, 340.0, au), 1.5) * uWarp;",
      "  float fyb = 1.0 + 15.0 * smoothstep(280.0, 352.0, au) * uWarp;",
      "  float gain = 1.0 + 0.17 * smoothstep(285.0, 350.0, au) * uWarp;",
      "  vec3 acc;",
      "  for (int ch = 0; ch < 3; ch++){",
      "    float off = uWarp * (ch == 0 ? -20.92 : (ch == 1 ? 0.0 : 11.91));",
      "    float h = lensH(au) + off * smoothstep(289.8, 344.9, au);",
      "    float h0 = lensH(au - 0.5) + off * smoothstep(289.8, 344.9, au - 0.5);",
      "    float h1 = lensH(au + 0.5) + off * smoothstep(289.8, 344.9, au + 0.5);",
      "    float fx = px * max(abs(h1 - h0), 0.02) * blur;",
      "    float S = S0 * (ch == 0 ? 1.0 + e : (ch == 1 ? 1.0 : 1.0 - e));",
      "    vec4 c = scene(vec2(sg * h, pu.y / S), fx, px / S * fyb, base);",
      "    c.rgb = min(c.rgb * gain, vec3(c.a));",
      "    acc[ch] = (c.rgb + (1.0 - c.a) * bg)[ch];",
      "  }",
      "  return acc;",
      "}",
      "void main(){",
      "  vec2 fc = gl_FragCoord.xy;",
      "  vec2 pu = (fc - 0.5 * uRes) / uUnit;",
      "  float halfH = 0.5 * uRes.y / uUnit;",
      "  vec3 col = render(pu, halfH, 0);",
      "  if (uMix > 0.0) col = mix(col, render(pu, halfH, 4), uMix);",
      "  float a = clamp(max(max(col.r, col.g), col.b) * 1.25, 0.0, 1.0);",
      "  outColor = vec4(col, a);",
      "}"
    ].join("\n");

    function createGL(canvas){
      var gl = canvas.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
      if (!gl) return null;
      function sh(type, src){ var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)){ console.warn(gl.getShaderInfoLog(s)); return null; } return s; }
      var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) return null;
      var prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.bindAttribLocation(prog, 0, "aPos"); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)){ console.warn(gl.getProgramInfoLog(prog)); return null; }
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      var tex = gl.createTexture(), loc = {};
      ["uTex", "uRes", "uUnit", "uPose", "uGlowCol", "uGlowShape", "uBg", "uWarp", "uMix"].forEach(function(n){ loc[n] = gl.getUniformLocation(prog, n); });
      return { gl: gl, prog: prog, tex: tex, loc: loc, layers: 0, texW: 0, aniso: gl.getExtension("EXT_texture_filter_anisotropic") };
    }
    function uploadCards(st, canvases){
      var gl = st.gl, w = canvases[0].width, h = canvases[0].height;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, st.tex);
      gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, w, h, canvases.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      canvases.forEach(function(cv, i){ gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv); });
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (st.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, st.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      st.layers = canvases.length; st.texW = w;
    }
    /* une seule couche : la vidéo de la carte de face */
    function updateLayer(st, cv, layer){
      var gl = st.gl;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, st.tex);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, cv.width, cv.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }

    /* Canvas 2D fallback: per-strip affine approximation, no lens blur. */
    function drawFallback(ctx, w, h, unit, poses, canvases, bg, glows){
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      var gH = Math.min(h / 2 / unit, CH * 0.5 + 128);
      poses.forEach(function(p){
        if (p.layer < 0) return;
        var gs = glowShape(p.pose), a = Math.min(1, gs[2]) * 0.9;
        if (a < 0.01) return;
        var rx = gs[1] * 1.35 * unit, col = glows[p.layer] || [143, 169, 188], rgb = col[0] + ", " + col[1] + ", " + col[2];
        [h / 2 - (gH - 11) * unit, h / 2 + (gH - 12) * unit].forEach(function(yy){
          ctx.save(); ctx.translate(w / 2 + gs[0] * unit, yy); ctx.scale(1, (20 * unit) / rx);
          var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          rg.addColorStop(0, "rgba(" + rgb + ", " + a + ")"); rg.addColorStop(0.55, "rgba(" + rgb + ", " + (a * 0.55) + ")"); rg.addColorStop(1, "rgba(" + rgb + ", 0)");
          ctx.fillStyle = rg; ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore();
        });
      });
      function proj(X, Zb, Y){ var D = FOCAL + Zb; return [w / 2 + ((X * FOCAL) / D) * unit, h / 2 - ((Y * FOCAL) / D) * unit]; }
      var items = poses.filter(function(p){ return p.layer >= 0; }).map(function(p){ return { pose: p.pose, layer: p.layer, depth: p.pose[1] }; }).sort(function(a, b){ return b.depth - a.depth; });
      var strips = 32, eps = 1.5 / Math.max(unit, 0.25), half = CW / 2;
      function edgeY(sv){ var dx = Math.abs(sv) - (half - CR); if (dx <= 0) return CH / 2; return CH / 2 - CR + Math.sqrt(Math.max(0, CR * CR - Math.pow(Math.min(dx, CR), 2))); }
      items.forEach(function(it){
        var cx = it.pose[0], zb = it.pose[1], psi = it.pose[2], cv = canvases[it.layer];
        if (!cv) return;
        var tpu = cv.width / CW, cs = Math.cos(psi), sn = Math.sin(psi);
        function at(sv, y){ return proj(cx + sv * cs, zb + sv * sn, y); }
        for (var i = 0; i < strips; i++){
          var s0 = -half + (CW * i) / strips - (i > 0 ? eps : 0), s1 = -half + (CW * (i + 1)) / strips + (i < strips - 1 ? eps : 0);
          if (FOCAL + zb + s0 * sn < 10 || FOCAL + zb + s1 * sn < 10) continue;
          var n = Math.abs(s0) > half - CR - 1 || Math.abs(s1) > half - CR - 1 ? 6 : 1, k, sv, pt;
          ctx.save(); ctx.beginPath();
          for (k = 0; k <= n; k++){ sv = Math.max(-half, Math.min(half, s0 + ((s1 - s0) * k) / n)); pt = at(sv, edgeY(sv)); if (k === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); }
          for (k = n; k >= 0; k--){ sv = Math.max(-half, Math.min(half, s0 + ((s1 - s0) * k) / n)); pt = at(sv, -edgeY(sv)); ctx.lineTo(pt[0], pt[1]); }
          ctx.closePath(); ctx.clip();
          var sm = (s0 + s1) / 2, tl = at(s0, CH / 2), tr = at(s1, CH / 2), mt = at(sm, CH / 2), mb = at(sm, -CH / 2);
          var sx0 = (s0 + half) * tpu, sw = (s1 - s0) * tpu, ov = 1.025;
          var a = (tr[0] - tl[0]) / sw, b = (tr[1] - tl[1]) / sw, c = ((mb[0] - mt[0]) / cv.height) * ov, d = ((mb[1] - mt[1]) / cv.height) * ov;
          var smx = (sm + half) * tpu;
          var ox = (mt[0] + mb[0]) / 2 - a * smx - c * (cv.height / 2), oy = (mt[1] + mb[1]) / 2 - b * smx - d * (cv.height / 2);
          ctx.setTransform(a, b, c, d, ox, oy);
          var x0 = Math.max(0, sx0 - 1), x1 = Math.min(cv.width, sx0 + sw + 1);
          ctx.drawImage(cv, x0, 0, x1 - x0, cv.height, x0, 0, x1 - x0, cv.height);
          ctx.restore();
        }
      });
    }

    /* Carte Studio ICI dessinée comme un vrai Reel Instagram : « Reels » en haut, colonne d'actions
       à droite (j'aime, commentaires, partager, enregistrer, plus), compte + « Suivre », légende et son en bas.
       Les nombres ne s'affichent que s'ils sont renseignés dans REELS (js/main.js) : mettre les vrais chiffres. */
    var ICONS = {
      heart: new Path2D("M12 20.5s-7.2-4.4-9.2-8.8C1.4 8.6 3.3 5.2 6.6 5.2c2 0 3.5 1.1 4.3 2.4h2.2c.8-1.3 2.3-2.4 4.3-2.4 3.3 0 5.2 3.4 3.8 6.5-2 4.4-9.2 8.8-9.2 8.8z"),
      comment: new Path2D("M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.3l1.4-4.3a8.4 8.4 0 1 1 15.6-4.4z"),
      send: new Path2D("M21.5 3.5 10.2 11M21.5 3.5l-6.3 17-3.1-7.6L4 9.7z"),
      save: new Path2D("M6.5 3.5h11v17l-5.5-4.2-5.5 4.2z")
    };
    function icon(ctx, p, x, y, s){ ctx.save(); ctx.translate(x - 12 * s, y - 12 * s); ctx.scale(s, s); ctx.lineWidth = 1.9; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = "#fff"; ctx.stroke(p); ctx.restore(); }
    function paintReel(cv, card, src, font){
      var w = cv.width, h = cv.height, ctx = cv.getContext("2d"), k = w / CW;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#1A322B"; ctx.fillRect(0, 0, w, h);
      if (src){
        var sw = src.videoWidth || src.naturalWidth || src.width, shh = src.videoHeight || src.naturalHeight || src.height;
        if (sw && shh){ var s = Math.max(w / sw, h / shh), dw = sw * s, dh = shh * s; ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh); }
      }
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgba(0,0,0,.42)"); g.addColorStop(.16, "rgba(0,0,0,0)"); g.addColorStop(.6, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.72)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = "#fff"; ctx.textBaseline = "middle";
      /* haut : « Reels » + appareil photo */
      ctx.font = "600 13px " + font; ctx.fillText("Reels", 14, 22);
      ctx.save(); ctx.translate(CW - 28, 13); ctx.lineWidth = 1.7; ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(0, 2, 16, 13, 3) : ctx.rect(0, 2, 16, 13); ctx.stroke(); ctx.beginPath(); ctx.arc(8, 8.5, 3.2, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      /* colonne d'actions à droite */
      var cx = CW - 20, y = CH - 178, step = 40;
      [["heart", card.likes], ["comment", card.comments], ["send", card.shares]].forEach(function(it){
        icon(ctx, ICONS[it[0]], cx, y, .95);
        if (it[1]){ ctx.font = "500 9.5px " + font; ctx.textAlign = "center"; ctx.fillText(it[1], cx, y + 17); ctx.textAlign = "left"; }
        y += step;
      });
      icon(ctx, ICONS.save, cx, y - 2, .9); y += step - 6;
      ctx.fillStyle = "#fff"; [-5, 0, 5].forEach(function(d){ ctx.beginPath(); ctx.arc(cx + d, y - 6, 1.6, 0, Math.PI * 2); ctx.fill(); });
      /* vignette du son, en bas à droite */
      ctx.save(); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - 10, CH - 34, 20, 20, 5) : ctx.rect(cx - 10, CH - 34, 20, 20); ctx.clip();
      if (card.avatarImg) ctx.drawImage(card.avatarImg, cx - 10, CH - 34, 20, 20); else { ctx.fillStyle = "#333"; ctx.fill(); }
      ctx.restore(); ctx.lineWidth = 1.5; ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - 10, CH - 34, 20, 20, 5) : ctx.rect(cx - 10, CH - 34, 20, 20); ctx.stroke();
      /* bas : légende (2 lignes max), puis compte + Suivre, puis le son */
      ctx.textBaseline = "alphabetic"; ctx.font = "400 11.5px " + font; ctx.fillStyle = "#fff";
      var words = card.cap.split(" "), lines = [], line = "", maxW = CW - 66;
      words.forEach(function(wd){ var t = line ? line + " " + wd : wd; if (ctx.measureText(t).width > maxW && line){ lines.push(line); line = wd; } else line = t; });
      if (line) lines.push(line);
      if (lines.length > 2){ lines = lines.slice(0, 2); lines[1] = lines[1].replace(/\s*\S*$/, "") + "…"; }
      var by = CH - 34;
      ctx.font = "400 10px " + font; ctx.fillText("♫  Son original · " + card.who, 14, by + 12);
      ctx.font = "400 11.5px " + font;
      lines.forEach(function(ln, i){ ctx.fillText(ln, 14, by - 8 - (lines.length - 1 - i) * 15); });
      var ay = by - 8 - lines.length * 15 - 10, ax = 26, ar = 11;
      ctx.save(); ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.clip();
      if (card.avatarImg) ctx.drawImage(card.avatarImg, ax - ar, ay - ar, ar * 2, ar * 2); else { ctx.fillStyle = "#2F524A"; ctx.fill(); }
      ctx.restore();
      ctx.textBaseline = "middle"; ctx.font = "600 11px " + font; ctx.fillStyle = "#fff"; ctx.fillText(card.who, ax + ar + 8, ay + .5);
      var fw = ctx.measureText(card.who).width, fx = ax + ar + 8 + fw + 9;
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(fx, ay - 9, 46, 18, 6) : ctx.rect(fx, ay - 9, 46, 18); ctx.stroke();
      ctx.font = "600 9.5px " + font; ctx.textAlign = "center"; ctx.fillText("Suivre", fx + 23, ay + .5); ctx.textAlign = "left";
    }

    function create(wrap, opts){
      var font = opts.font || '"Unbounded", Arial, sans-serif';
      var reels = opts.cards, list = [];
      while (list.length < 4) list = list.concat(reels);
      var N = list.length, stepN = opts.step || 2, gap = opts.interval || 3.6667, warp = opts.warp == null ? 1 : opts.warp;
      var bg = parseColor(opts.background || "#0F211C"), glowCol = parseColor(opts.glow || "#8FA9BC");
      var canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      wrap.appendChild(canvas);
      var live = document.createElement("div"); live.className = "sr"; live.setAttribute("aria-live", "polite"); wrap.appendChild(live);
      var gls = createGL(canvas), ctx2d = gls ? null : canvas.getContext("2d");
      var cardCanvases = [], texW = 0, raf = 0, W = 0, H = 0, unit = 1, enabled = false, current = 0;
      var L = { P: 0, from: 0, to: 0, t0: 0, n: STEP_FRAMES, v: 0, mode: "rest", nextAuto: Infinity, fadeFrom: 0, fadeT0: 0, dragX: 0, dragP: 0, downX: 0, moved: false, lastT: 0, hiddenAt: 0 };
      var glowCols = list.map(function(){ return glowCol; });
      var ready = false, lastVid = -1, vidT = 0, muted = true;

      /* images de couverture et avatars, puis vidéos (chargées seulement à l'ouverture) */
      Promise.all(reels.map(function(r){ return Promise.all([loadImg(r.poster), loadImg(r.avatar)]).then(function(a){ r.posterImg = a[0]; r.avatarImg = a[1]; }); })).then(function(){ ready = true; texW = 0; resize(); draw(performance.now() / 1000); });

      function paintAll(w){
        cardCanvases = list.map(function(card){ var cv = document.createElement("canvas"); cv.width = w; cv.height = Math.round((w * CH) / CW); paintReel(cv, card, card.posterImg, font); return cv; });
        texW = w;
        if (gls) uploadCards(gls, cardCanvases);
      }
      function resize(){
        var r = wrap.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = Math.max(2, Math.round(r.width * dpr)); H = Math.max(2, Math.round(r.height * dpr));
        if (canvas.width !== W) canvas.width = W;
        if (canvas.height !== H) canvas.height = H;
        /* la scène de 720 unités remplit la largeur ; les boîtes basses la réduisent pour que les cartes tiennent */
        unit = Math.min(W / 720, H / (CH + 120));
        var want = Math.min(1024, Math.max(256, Math.round(CW * unit * 1.25)));
        if (want !== texW && ready) paintAll(want);
      }
      function poseSet(P){
        var ids = [];
        for (var c = 0; c < N; c++) ids.push({ c: c, q: mod(c - P + N / 2, N) - N / 2 });
        ids.sort(function(a, b){ return Math.abs(a.q) - Math.abs(b.q); });
        return ids.slice(0, 4).map(function(o){ return Math.abs(o.q) > 2.05 ? { pose: [0, 0, 0], layer: -1 } : { pose: poseAt(o.q), layer: o.c }; });
      }
      function progressAt(now){
        if (L.mode === "spin"){
          var f = (now - L.t0) * 30;
          L.P = L.from + (L.to - L.from) * spinN(f, L.n);
          if (f >= L.n) L.mode = "rest";
        } else if (L.mode === "spring"){
          var dt = Math.min(0.034, Math.max(0, now - L.lastT)); L.lastT = now;
          for (var i = 0; i < 4; i++){ var acc = -60 * (L.P - L.to) - 13 * L.v; L.v += (acc * dt) / 4; L.P += (L.v * dt) / 4; }
          if (Math.abs(L.P - L.to) < 4e-4 && Math.abs(L.v) < 3e-3){ L.P = L.to; L.v = 0; L.mode = "rest"; }
        } else if (L.mode === "fade"){
          var m = Math.min(1, (now - L.fadeT0) / 0.45);
          if (m >= 1) L.mode = "rest";
          return { P: L.P, Pb: L.fadeFrom, mix: 1 - m * m * (3 - 2 * m) };
        }
        return { P: L.P, Pb: 0, mix: 0 };
      }
      var poseArr = new Float32Array(32), glowArr = new Float32Array(24), shapeArr = new Float32Array(24);
      function fill(set, off){
        set.forEach(function(s, i){
          var j = off + i;
          poseArr[j * 4] = s.pose[0]; poseArr[j * 4 + 1] = s.pose[1]; poseArr[j * 4 + 2] = s.pose[2]; poseArr[j * 4 + 3] = s.layer;
          var gc = s.layer >= 0 ? glowCols[s.layer] : [255, 255, 255];
          glowArr[j * 3] = gc[0] / 255; glowArr[j * 3 + 1] = gc[1] / 255; glowArr[j * 3 + 2] = gc[2] / 255;
          var gs = s.layer >= 0 ? glowShape(s.pose) : [0, 1, 0];
          shapeArr[j * 3] = gs[0]; shapeArr[j * 3 + 1] = gs[1]; shapeArr[j * 3 + 2] = gs[2];
        });
      }
      /* la carte de face joue sa vidéo : la couche de texture est repeinte ~24 fois par seconde */
      function frontVideo(P, now){
        var layer = mod(Math.round(P - DRIFT), N), reel = list[layer];
        if (layer !== lastVid){
          list.forEach(function(c){ if (c.video && c !== reel){ try{ c.video.pause(); }catch(e){} } });
          if (lastVid >= 0 && cardCanvases[lastVid]){ paintReel(cardCanvases[lastVid], list[lastVid], list[lastVid].posterImg, font); if (gls) updateLayer(gls, cardCanvases[lastVid], lastVid); }
          lastVid = layer;
        }
        if (isReduced() || !reel.src || !cardCanvases[layer]) return;
        if (!reel.video){ var v = document.createElement("video"); v.muted = muted; v.loop = true; v.playsInline = true; v.preload = "auto"; v.src = reel.src; reel.video = v; list.forEach(function(c){ if (c.src === reel.src) c.video = v; }); }
        if (reel.video.paused){ var rv = reel.video, pr = rv.play(); if (pr && pr.catch) pr.catch(function(){ if (!rv.muted){ rv.muted = true; var p2 = rv.play(); if (p2 && p2.catch) p2.catch(function(){}); } }); }
        if (now - vidT > 1 / 24 && reel.video.readyState >= 2){
          vidT = now;
          paintReel(cardCanvases[layer], reel, reel.video, font);
          if (gls) updateLayer(gls, cardCanvases[layer], layer);
        }
      }
      function draw(now){
        if (!ready || !cardCanvases.length) return;
        var pr = progressAt(now), setA = poseSet(pr.P);
        if (enabled) frontVideo(pr.P, now);
        if (gls){
          var gl = gls.gl, loc = gls.loc;
          gl.viewport(0, 0, W, H); gl.useProgram(gls.prog);
          fill(setA, 0);
          if (pr.mix > 0) fill(poseSet(pr.Pb), 4);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, gls.tex);
          gl.uniform1i(loc.uTex, 0); gl.uniform2f(loc.uRes, W, H); gl.uniform1f(loc.uUnit, unit);
          gl.uniform4fv(loc.uPose, poseArr); gl.uniform3fv(loc.uGlowCol, glowArr); gl.uniform3fv(loc.uGlowShape, shapeArr);
          gl.uniform3f(loc.uBg, bg[0] / 255, bg[1] / 255, bg[2] / 255);
          gl.uniform1f(loc.uWarp, Math.max(0, Math.min(1, typeof warp === "function" ? warp() : warp))); gl.uniform1f(loc.uMix, pr.mix);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else if (ctx2d){
          var css = "rgb(" + bg[0] + ", " + bg[1] + ", " + bg[2] + ")";
          drawFallback(ctx2d, W, H, unit, setA, cardCanvases, css, glowCols);
          if (pr.mix > 0){ ctx2d.globalAlpha = pr.mix; drawFallback(ctx2d, W, H, unit, poseSet(pr.Pb), cardCanvases, css, glowCols); ctx2d.globalAlpha = 1; }
        }
        var f = list[mod(Math.round(L.P - DRIFT), N)];
        if (f && live.textContent !== f.who + " : " + f.cap) live.textContent = f.who + " : " + f.cap;
      }
      /* changement de carte : une rotation (ou un fondu enchaîné en mouvement réduit) */
      function request(next, fromAuto){
        var delta = next - current; current = next;
        var now = performance.now() / 1000;
        if (isReduced()){ L.fadeFrom = L.P; L.P = Math.round(L.P) + delta; L.mode = "fade"; L.fadeT0 = now; }
        else if (L.mode !== "spring"){ var base = Math.round(L.P - DRIFT) + delta; L.from = L.P; L.to = base + DRIFT; L.t0 = now; L.n = fromAuto ? gap * 30 : STEP_FRAMES; L.mode = "spin"; }
        if (!fromAuto) L.nextAuto = now + gap;
        kick();
      }
      function loop(){
        raf = 0;
        if (!enabled) return;
        var now = performance.now() / 1000;
        if (!isReduced() && L.mode !== "drag" && L.mode !== "spring" && now >= L.nextAuto){
          L.nextAuto = Math.max(L.nextAuto + gap, now + gap * 0.5);
          request(current + stepN, true);
        }
        draw(now);
        raf = requestAnimationFrame(loop);
      }
      function kick(){ if (!raf && enabled) raf = requestAnimationFrame(loop); }

      /* la référence s'ouvre au milieu d'un repos, juste avant sa première rotation */
      var t0 = performance.now() / 1000;
      if (!isReduced()){ L.from = current - stepN + DRIFT; L.to = current + DRIFT; L.t0 = t0 - REST_PHASE / 30; L.n = STEP_FRAMES; L.mode = "spin"; L.P = L.from + (L.to - L.from) * spin(REST_PHASE); L.nextAuto = t0 + LEAD; }
      else L.nextAuto = Infinity;
      resize();
      if ("ResizeObserver" in window) new ResizeObserver(function(){ resize(); draw(performance.now() / 1000); }).observe(wrap);
      canvas.addEventListener("webglcontextlost", function(e){ e.preventDefault(); });
      canvas.addEventListener("webglcontextrestored", function(){ gls = createGL(canvas); texW = 0; resize(); kick(); });
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function(){ texW = 0; resize(); draw(performance.now() / 1000); });

      /* glisser (au doigt : le panneau ne capte pas la souris pour laisser passer d'une lettre à l'autre) */
      wrap.addEventListener("pointerdown", function(e){
        if (e.button > 0) return;
        try{ wrap.setPointerCapture(e.pointerId); }catch(er){}
        L.mode = "drag"; L.dragX = e.clientX; L.downX = e.clientX; L.dragP = L.P; L.v = 0; L.moved = false; L.lastT = performance.now() / 1000; kick();
      });
      wrap.addEventListener("pointermove", function(e){
        if (L.mode !== "drag") return;
        var r = wrap.getBoundingClientRect(), unitCss = Math.min(r.width / 720, r.height / (CH + 120)), now = performance.now() / 1000;
        var P = L.dragP - (e.clientX - L.dragX) / (unitCss * 300), dt = Math.max(1 / 240, now - L.lastT);
        L.v = 0.6 * L.v + 0.4 * ((P - L.P) / dt); L.P = P; L.lastT = now;
        if (Math.abs(e.clientX - L.downX) > 5) L.moved = true;
      });
      function up(e){
        if (L.mode !== "drag") return;
        var now = performance.now() / 1000; L.nextAuto = now + gap;
        if (!L.moved){ L.mode = "rest"; return; }
        if (now - L.lastT > 0.08) L.v = 0;
        var target = Math.round(L.P + L.v * 0.16), from = Math.round(L.dragP - DRIFT);
        L.to = target; L.mode = "spring"; L.lastT = now; current += target - from; kick();
      }
      wrap.addEventListener("pointerup", up); wrap.addEventListener("pointercancel", up);

      return {
        start: function(){
          if (enabled) return;
          enabled = true;
          var now = performance.now() / 1000, dt = L.hiddenAt ? now - L.hiddenAt : 0;
          L.t0 += dt; L.fadeT0 += dt; if (isFinite(L.nextAuto)) L.nextAuto += dt; L.lastT = now;
          resize(); draw(now); kick();
        },
        setMuted: function(m){ muted = m; list.forEach(function(c){ if (c.video) c.video.muted = m; }); },
        stop: function(){
          if (!enabled) return;
          enabled = false; L.hiddenAt = performance.now() / 1000;
          if (raf){ cancelAnimationFrame(raf); raf = 0; }
          list.forEach(function(c){ if (c.video){ try{ c.video.pause(); }catch(e){} } });
        }
      };
    }
    return { create: create };
  })();

  /* =====================================================================
     « Endless » by helloweblisy (21st.dev) — couloir d'images en 3D CSS.
     Port vanilla : GSAP remplacé par une boucle requestAnimationFrame linéaire
     (même trajet Z_FAR -> Z_NEAR, mêmes fondus d'entrée et de sortie, mêmes murs inclinés).
     Adaptations : images du studio (photos + affiches), mise en page calée sur le panneau
     et non sur la fenêtre, pas de titre ni de légende (le titre « Image » les remplace).
     ===================================================================== */
  var Endless = (function(){
    var Z_FAR = -2400, Z_NEAR = 780, RANGE = Z_NEAR - Z_FAR, FADE_IN = 0.06, FADE_OUT = 0.04;
    function rnd(i, k){ var s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); }
    function opacityForProgress(p){
      if (p < FADE_IN) return Math.max(0, p / FADE_IN);
      if (p > 1 - FADE_OUT) return Math.max(0, (1 - p) / FADE_OUT);
      return 1;
    }
    function create(root, opts){
      var images = opts.images, duration = opts.duration || 26, total = images.length;
      root.classList.add("endless-root");
      root.innerHTML = '<div class="endless-scene"><div class="endless-world"></div></div>';
      var world = root.querySelector(".endless-world"), planes = [];
      images.forEach(function(src){
        var p = document.createElement("div"); p.className = "endless-plane";
        var im = document.createElement("img"); im.alt = ""; im.decoding = "async"; im.loading = "lazy"; im.dataset.src = src;
        p.appendChild(im); world.appendChild(p); planes.push(p);
      });
      var lay = null, raf = 0, enabled = false, t0 = 0, elapsed = 0, loaded = false;
      /* la pile (téléphone) : ordre des cartes, glisser, envol, défilement tout seul */
      var D = { order: images.map(function(_, i){ return i; }), x: 0, drag: null, fly: 0, nextAuto: 0 };
      function deckNext(dir){
        if (D.fly) return;
        D.fly = dir || -1; var from = D.x, target = D.fly * (lay.w * .9 + lay.planeW), t1 = performance.now();
        (function anim(now){
          var u = Math.min(1, (now - t1) / 320), e = 1 - Math.pow(1 - u, 3);
          D.x = from + (target - from) * e; place(0);
          if (u < 1) requestAnimationFrame(anim);
          else { D.order.push(D.order.shift()); D.x = 0; D.fly = 0; place(0); }
        })(t1);
        D.nextAuto = performance.now() + 3800;
      }
      function deckBack(){
        var from = D.x, t1 = performance.now();
        (function anim(now){ var u = Math.min(1, (now - t1) / 260), e = 1 - Math.pow(1 - u, 3); D.x = from * (1 - e); place(0); if (u < 1) requestAnimationFrame(anim); })(t1);
      }
      root.addEventListener("pointerdown", function(e){
        if (!lay || !lay.deck || D.fly) return;
        var topEl = planes[D.order[0]]; if (!topEl.contains(e.target)) return;
        e.stopPropagation(); e.preventDefault();
        D.drag = { id: e.pointerId, sx: e.clientX, x0: D.x, lx: e.clientX, lt: performance.now(), v: 0 };
        try{ topEl.setPointerCapture(e.pointerId); }catch(er){}
      });
      root.addEventListener("pointermove", function(e){
        if (!D.drag || e.pointerId !== D.drag.id) return;
        e.stopPropagation();
        var now = performance.now(); D.drag.v = (e.clientX - D.drag.lx) / Math.max(8, now - D.drag.lt); D.drag.lx = e.clientX; D.drag.lt = now;
        D.x = D.drag.x0 + (e.clientX - D.drag.sx); place(0);
      });
      function deckUp(e){
        if (!D.drag || (e && e.pointerId !== D.drag.id)) return;
        e && e.stopPropagation();
        var v = D.drag.v; D.drag = null;
        if (Math.abs(D.x) > lay.planeW * .32 || Math.abs(v) > .6) deckNext(D.x < 0 || v < -.6 ? -1 : 1); else deckBack();
        D.nextAuto = performance.now() + 4500;
      }
      root.addEventListener("pointerup", deckUp, true); root.addEventListener("pointercancel", deckUp, true);
      ["touchstart", "touchend"].forEach(function(ev){ root.addEventListener(ev, function(e){ if (lay && lay.deck && planes[D.order[0]].contains(e.target)) e.stopPropagation(); }, {passive: true}); });
      function layout(){
        var width = root.clientWidth, height = root.clientHeight;
        var deck = width < 560;
        var planeW = deck ? Math.min(width * 0.66, (height - 40) * 0.75, 280) : Math.min(width * 0.2, height * 0.42, 300);
        lay = { planeW: planeW, planeH: planeW * (4 / 3), offsetX: width * 0.3, angle: 24, deck: deck, w: width, h: height };
        root.classList.toggle("endless-deck", deck);
        planes.forEach(function(p){ p.style.width = lay.planeW + "px"; p.style.height = lay.planeH + "px"; });
      }
      function place(time){
        planes.forEach(function(p, i){
          var isLeft = i % 2 === 0, prog = mod(i / total + time / (lay.center ? duration * 1.8 : duration), 1);
          var z = Z_FAR + prog * RANGE;
          if (lay.deck){
            /* téléphone : une pile d'affiches ; celle du dessus se fait glisser au doigt, comme des cartes */
            var k = D.order.indexOf(i), top = k === 0, tr;
            if (top){
              var x = D.x;
              tr = "translate(-50%,-50%) translate(" + x.toFixed(1) + "px," + (Math.abs(x) * .06).toFixed(1) + "px) rotate(" + (x * .07).toFixed(2) + "deg)";
            } else {
              var kk = Math.min(k, 3), lift = Math.min(1, Math.abs(D.x) / 140);
              var kf = Math.max(0, kk - lift);
              tr = "translate(-50%,-50%) translate(" + ((i % 2 ? 1 : -1) * kf * 9).toFixed(1) + "px," + (-kf * 11).toFixed(1) + "px) scale(" + (1 - kf * .045).toFixed(3) + ") rotate(" + ((i % 2 ? 1 : -1) * kf * 3.4).toFixed(2) + "deg)";
            }
            p.style.transform = tr;
            p.style.visibility = k <= 3 ? "visible" : "hidden";
            p.firstChild.style.opacity = "1";
            p.style.zIndex = String(100 - k);
            return;
          } else {
            p.style.transform = "translate(-50%,-50%) translate3d(" + (isLeft ? -lay.offsetX : lay.offsetX) + "px,0," + z.toFixed(1) + "px) rotateY(" + (isLeft ? lay.angle : -lay.angle) + "deg)";
            p.style.visibility = "visible";
            p.firstChild.style.opacity = opacityForProgress(prog).toFixed(3);
          }
          p.style.zIndex = String(Math.round(prog * 1000));
        });
      }
      function loop(now){
        raf = 0; if (!enabled) return;
        if (lay.deck){
          if (!D.nextAuto) D.nextAuto = now + 3200;
          if (!D.drag && !D.fly && now >= D.nextAuto) deckNext(-1);
          raf = requestAnimationFrame(loop); return;
        }
        place(elapsed + (now - t0) / 1000);
        raf = requestAnimationFrame(loop);
      }
      layout(); place(0);
      if ("ResizeObserver" in window) new ResizeObserver(function(){ layout(); place(elapsed); }).observe(root);
      return {
        start: function(){
          if (enabled) return;
          if (!loaded){ loaded = true; planes.forEach(function(p){ p.firstChild.src = p.firstChild.dataset.src; }); }
          enabled = true; layout();
          if (isReduced()){ place(elapsed); return; }
          t0 = performance.now(); raf = requestAnimationFrame(loop);
        },
        stop: function(){
          if (!enabled) return;
          enabled = false;
          if (raf){ cancelAnimationFrame(raf); raf = 0; elapsed += (performance.now() - t0) / 1000; }
        }
      };
    }
    return { create: create };
  })();

  /* =====================================================================
     « 3D Stacked Website Cards Scroll » (Case Stack Scroll) by kedhareswer (21st.dev).
     Port vanilla : même pose des cartes (cardPose / slotOf : rangées comme des dossiers
     dans un tiroir), même perspective unique, même amorti ; GSAP ticker remplacé par
     requestAnimationFrame. Adaptations : les cartes racontent l'exemple fictif de la
     Boulangerie du Port (recherche, fiche, classement, avis, site, bilan), défilement
     automatique, molette et glisser conservés quand le panneau reçoit le pointeur.
     ===================================================================== */
  var CaseStack = (function(){
    var FACE_W = 1280, FACE_H = 800, FALL = 1.6;
    function slotOf(k, roll, n){ return ((((k - roll + FALL) % n) + n) % n) - FALL; }
    function cardPose(k, roll, n){
      var s = slotOf(k, roll, n), y, z, rot;
      if (s >= 0){ y = -s * 0.15 - s * s * 0.003; z = -s * 0.15; rot = Math.min(s, 1) * 13; }
      else { y = -s * 0.75; z = -s * 0.04; rot = 0; }
      var back = Math.min(13, n - FALL);
      var opacity = s < -1 ? Math.max(0, (s + FALL) / 0.6) : s > back - 1.5 ? Math.max(0, (back - s) / 1.5) : 1;
      return { y: y, z: z, rot: rot, opacity: opacity, slot: s };
    }
    function create(root, opts){
      var faces = opts.faces, n = faces.length, interval = opts.interval || 3.4;
      root.classList.add("cs-root");
      var stage = document.createElement("div"); stage.className = "cs-stage"; root.appendChild(stage);
      var cards = faces.map(function(html){
        var c = document.createElement("div"); c.className = "cs-card";
        c.innerHTML = '<span class="cs-card-in"><div class="cs-face">' + html + "</div></span>";
        stage.appendChild(c); return c;
      });
      var st = { roll: 0, target: 0, ch: 300, cw: 480, front: -1 }, raf = 0, enabled = false, nextT = 0;
      function size(){
        var w = root.clientWidth, h = root.clientHeight, narrow = w < 720;
        st.cw = Math.min(narrow ? w * 0.9 : w * 0.56, (h * 0.6 * FACE_W) / FACE_H);
        st.ch = (st.cw * FACE_H) / FACE_W;
        root.style.setProperty("--cs-cw", st.cw + "px"); root.style.setProperty("--cs-ch", st.ch + "px"); root.style.setProperty("--cs-k", String(st.cw / FACE_W));
      }
      function place(){
        for (var k = 0; k < n; k++){
          var el = cards[k], p = cardPose(k, st.roll, n);
          el.style.transform = "translate3d(-50%," + (p.y * st.ch).toFixed(2) + "px," + (p.z * st.ch).toFixed(2) + "px) rotateX(" + (-p.rot).toFixed(2) + "deg)";
          el.style.opacity = p.opacity.toFixed(3);
          el.style.zIndex = String(Math.round(1000 - p.slot * 10));
          el.style.visibility = p.opacity <= 0 ? "hidden" : "visible";
          el.style.setProperty("--cs-shade", Math.min(0.22, Math.max(0, (p.slot - 3) * 0.025)).toFixed(3));
        }
      }
      function tick(){
        var ease = isReduced() ? 1 : 0.085;
        st.roll += (st.target - st.roll) * ease;
        if (Math.abs(st.target - st.roll) < 0.0005) st.roll = st.target;
        var f = mod(Math.round(st.roll), n);
        if (f !== st.front){ st.front = f; cards.forEach(function(c, i){ c.classList.toggle("cs-front", i === f); }); if (opts.onFront) opts.onFront(f, cards[f]); }
        place();
      }
      function loop(now){
        raf = 0; if (!enabled) return;
        if (!isReduced() && now >= nextT){ st.target = Math.round(st.target) + 1; nextT = now + interval * 1000; }
        tick(); raf = requestAnimationFrame(loop);
      }
      size(); place();
      if ("ResizeObserver" in window) new ResizeObserver(function(){ size(); place(); }).observe(root);
      /* molette et glisser, comme l'original (actifs seulement si le panneau reçoit le pointeur) */
      root.addEventListener("wheel", function(e){
        if (!enabled) return;
        var d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; e.preventDefault();
        st.target += (e.deltaMode === 1 ? d * 32 : d) / 420; clearTimeout(snap);
        snap = setTimeout(function(){ st.target = Math.round(st.target); }, 160); nextT = performance.now() + interval * 1000;
      }, { passive: false });
      var snap = 0, drag = null;
      root.addEventListener("pointerdown", function(e){ drag = { id: e.pointerId, y: e.clientY, t: st.target, moved: false }; });
      root.addEventListener("pointermove", function(e){
        if (!drag || drag.id !== e.pointerId) return;
        var d = drag.y - e.clientY;
        if (!drag.moved && Math.abs(d) > 6){ drag.moved = true; try{ root.setPointerCapture(e.pointerId); }catch(er){} }
        if (drag.moved){ st.target = drag.t + d / (st.ch * 0.42); nextT = performance.now() + interval * 1000; }
      });
      function up(e){ if (!drag || drag.id !== e.pointerId) return; if (drag.moved) st.target = Math.round(st.target); drag = null; }
      root.addEventListener("pointerup", up); root.addEventListener("pointercancel", up);
      return {
        start: function(){
          if (enabled) return;
          enabled = true; size(); st.front = -1; tick();
          nextT = performance.now() + interval * 1000;
          if (!isReduced()) raf = requestAnimationFrame(loop);
        },
        stop: function(){ enabled = false; if (raf){ cancelAnimationFrame(raf); raf = 0; } },
        reset: function(){ st.roll = st.target = 0; st.front = -1; place(); }
      };
    }
    return { create: create };
  })();


  /* =====================================================================
     « 3D Curved Carousel » by kedhareswer (21st.dev) — le carrousel vu à travers une lentille courbe.
     Port vanilla : même maillage (36 × 12), mêmes shaders WebGL (courbure, fausse aberration chromatique
     au bord, voile sur les cartes éloignées), même ressort critique, même lancer au glisser, mêmes
     touches fléchées et boutons, même repli sans WebGL (une image plate).
     Adaptations Studio ICI : titres en Unbounded (pas la serif embarquée), libellés en casse normale,
     textures chargées à la demande autour de la carte visible, liste filtrable (setSlides).
     ===================================================================== */
  var CurvedLens = (function(){
    function wrap(i, n){ return n > 0 ? ((i % n) + n) % n : 0; }
    function offsetOf(i, pos, n){ if (n <= 0) return 0; return wrap(i - pos + n / 2, n) - n / 2; }
    function restFor(pos, velocity, max){ max = max || 3; return Math.round(pos + Math.max(-max, Math.min(max, velocity * 0.18))); }
    function springStep(pos, vel, target, dt, omega){ omega = omega || 11; var a = (target - pos) * omega * omega - vel * 2 * omega, v = vel + a * dt; return [pos + v * dt, v]; }
    function cardSize(w, h){ var cw = Math.min(w < 640 ? w * 0.56 : w * 0.22, h * 0.34); return [Math.round(cw), Math.round(cw * 1.25)]; }
    function pad2(n){ return n < 10 ? "0" + n : String(n); }
    var VERT = "attribute vec2 aPos;" +
      "uniform vec2 uRes;uniform vec2 uSize;uniform float uX;uniform float uBend;uniform float uVel;uniform float uIntro;uniform float uLift;" +
      "varying vec2 vUv;varying float vX;" +
      "void main(){" +
      "vec2 p=vec2(uX+(aPos.x-.5)*uSize.x,(aPos.y-.5)*uSize.y);" +
      "p.y-=(1.-uIntro)*uSize.y*.9;" +
      "vec2 n=p/(uRes*.5);" +
      "float x=clamp(n.x,-1.4,1.4);" +
      "n.y*=1.+uBend*x*x;" +
      "n.y+=uVel*.05*sin(aPos.x*3.14159)*(aPos.y-.5);" +
      "n.x*=1.-.06*uBend*x*x;n.y+=uLift;" +
      "vUv=aPos;vX=x;" +
      "gl_Position=vec4(n,0.,1.);}";
    var FRAG = "precision highp float;" +
      "uniform sampler2D uTex;uniform vec2 uSize;uniform float uAspect;uniform float uVel;uniform float uIntro;uniform float uShift;uniform float uReady;" +
      "varying vec2 vUv;varying float vX;" +
      "float box(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}" +
      "void main(){" +
      "float a=uSize.x/uSize.y;vec2 uv=vUv-.5;" +
      "if(uAspect>a)uv.x*=a/uAspect;else uv.y*=uAspect/a;" +
      "uv=uv/1.12+.5;uv.x+=uShift;" +
      "float ca=(.0012+.0045*vX*vX)*(1.+abs(uVel)*1.2);" +
      "vec3 c=vec3(texture2D(uTex,uv+vec2(ca,0.)).r,texture2D(uTex,uv).g,texture2D(uTex,uv-vec2(ca,0.)).b);" +
      "c=mix(vec3(.11,.11,.12),c,uReady);" +
      "c*=1.-.42*min(1.,vX*vX);" +
      "float d=box((vUv-.5)*uSize,uSize*.5,14.);" +
      "float rim=smoothstep(-5.,0.,d);" +
      "c+=rim*.10;" +
      "c+=.07*smoothstep(.55,1.,vUv.y)*(1.-abs(vX));" +
      "float al=smoothstep(.75,-.75,d)*uIntro;" +
      "gl_FragColor=vec4(c*al,al);}";
    function shader(gl, type, src){ var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    function grid(segX, segY){ var out = []; for (var y = 0; y < segY; y++) for (var x = 0; x < segX; x++){ var x0 = x / segX, x1 = (x + 1) / segX, y0 = y / segY, y1 = (y + 1) / segY; out.push(x0, y0, x1, y0, x0, y1, x0, y1, x1, y0, x1, y1); } return new Float32Array(out); }
    var ARROW_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    var ARROW_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

    function create(root, opts){
      var slides = opts.slides.slice(), bend = opts.bend == null ? 0.55 : opts.bend;
      root.classList.add("clc-root");
      root.innerHTML = '<div class="clc-glow" aria-hidden="true"></div><canvas class="clc-canvas" aria-hidden="true"></canvas><div class="clc-grain" aria-hidden="true"></div>' +
        '<div class="clc-top"><b></b><span>Glissez pour parcourir</span></div><div class="clc-copy" aria-live="polite"></div>' +
        '<div class="clc-ctl"><span class="clc-count"></span><span class="clc-bar" aria-hidden="true"><span></span></span><div class="clc-btns"><button type="button" class="clc-btn" aria-label="Réalisation précédente">' + ARROW_L + '</button><button type="button" class="clc-btn" aria-label="Réalisation suivante">' + ARROW_R + '</button></div></div>';
      root.querySelector(".clc-top b").textContent = opts.label || "";
      var canvas = root.querySelector("canvas"), copy = root.querySelector(".clc-copy"), count = root.querySelector(".clc-count"), bar = root.querySelector(".clc-bar > span");
      var btns = root.querySelectorAll(".clc-btn");
      var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      var gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true, alpha: true }), noGL = !gl, fallback = null, u = {}, mesh, prog;
      if (gl){
        prog = gl.createProgram();
        gl.attachShader(prog, shader(gl, gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, shader(gl, gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)){ console.warn("3d-curved-carousel: " + gl.getProgramInfoLog(prog)); noGL = true; }
      }
      if (noGL){ fallback = document.createElement("img"); fallback.className = "clc-fallback"; root.insertBefore(fallback, canvas.nextSibling); }
      else {
        gl.useProgram(prog);
        mesh = grid(36, 12);
        var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
        var loc = gl.getAttribLocation(prog, "aPos"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        ["uRes", "uSize", "uX", "uBend", "uVel", "uIntro", "uTex", "uAspect", "uShift", "uReady", "uLift"].forEach(function(k){ u[k] = gl.getUniformLocation(prog, k); });
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      }
      /* textures, mises en cache par adresse et chargées seulement quand la carte approche */
      var cache = {};
      function texFor(src){
        if (cache[src]) return cache[src];
        var e = { t: null, aspect: 0.8, ready: false, loading: false };
        if (gl){
          e.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, e.t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([28, 28, 30, 255]));
          [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function(pv){ gl.texParameteri(gl.TEXTURE_2D, pv[0], pv[1]); });
        }
        cache[src] = e; return e;
      }
      function ensure(i){
        var s = slides[i]; if (!s) return null;
        var e = texFor(s.image);
        if (!e.loading && gl){
          e.loading = true;
          var img = new Image(); img.decoding = "async";
          img.onload = function(){ gl.bindTexture(gl.TEXTURE_2D, e.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); e.aspect = img.naturalWidth / img.naturalHeight; e.ready = true; kick(); };
          img.src = s.image;
        }
        return e;
      }
      var W = 1, H = 1, dpr = 1, cw = 1, ch = 1, gap = 1, pos = 0, vel = 0, target = 0;
      var intro = reduced.matches ? 1 : 0, introStart = -1, dragging = false, dragX = 0, dragPos = 0, lastX = 0, lastT = 0, flick = 0;
      var raf = 0, last = 0, enabled = false, current = -1;
      function resize(){
        var r = root.getBoundingClientRect();
        W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        var cs = cardSize(W, H); cw = cs[0]; ch = cs[1]; gap = cw * 0.14;
        if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
        kick();
      }
      function draw(){
        if (!gl) return;
        var n = slides.length;
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uSize, cw, ch); gl.uniform1f(u.uBend, bend);
        gl.uniform1f(u.uVel, reduced.matches ? 0 : Math.max(-1, Math.min(1, vel * 0.12)));
        gl.uniform1f(u.uLift, W < 640 ? 0.3 : 0.15);
        var step = cw + gap;
        for (var i = 0; i < n; i++){
          var d = offsetOf(i, pos, n), x = d * step;
          if (Math.abs(x) > W * 0.5 + step * 1.5) continue;
          var e = ensure(i), order = Math.abs(d), t = Math.max(0, Math.min(1, (intro - order * 0.12) / 0.6)), ee = 1 - Math.pow(1 - t, 3);
          gl.bindTexture(gl.TEXTURE_2D, e.t);
          gl.uniform1f(u.uX, x); gl.uniform1f(u.uIntro, ee); gl.uniform1f(u.uAspect, e.aspect); gl.uniform1f(u.uReady, e.ready ? 1 : 0);
          gl.uniform1f(u.uShift, Math.max(-0.05, Math.min(0.05, -d * 0.035)));
          gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 2);
        }
      }
      /* la légende : les lettres du titre montent une à une, comme l'original */
      function showCopy(i){
        var s = slides[i]; if (!s) return;
        copy.classList.remove("clc-in");
        var html = (s.kicker ? '<span class="clc-kicker"></span>' : "") + '<h3 class="clc-title"><span class="clc-line"></span></h3>' + (s.caption ? '<span class="clc-cap"></span>' : "");
        copy.innerHTML = html;
        if (s.kicker) copy.querySelector(".clc-kicker").textContent = s.kicker;
        if (s.caption) copy.querySelector(".clc-cap").textContent = s.caption;
        var line = copy.querySelector(".clc-line"), k = 0;
        s.title.split(" ").forEach(function(word, w, all){
          var ws = document.createElement("span"); ws.style.display = "inline-block"; ws.style.whiteSpace = "nowrap";
          word.split("").forEach(function(chr){ var c = document.createElement("span"); c.className = "clc-ch"; c.style.transitionDelay = (60 + k * 24) + "ms"; c.textContent = chr; ws.appendChild(c); k++; });
          line.appendChild(ws); if (w < all.length - 1){ line.appendChild(document.createTextNode(" ")); k++; }
        });
        count.innerHTML = pad2(i + 1) + " <i>/ " + pad2(slides.length) + "</i>";
        bar.style.transform = "scaleX(" + ((i + 1) / slides.length) + ")";
        if (fallback){ fallback.src = s.image; fallback.alt = s.alt || s.title; }
        requestAnimationFrame(function(){ requestAnimationFrame(function(){ copy.classList.add("clc-in"); }); });
      }
      function frame(now){
        raf = 0;
        var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
        if (intro < 1){ if (introStart < 0) introStart = now; intro = Math.min(1.5, (now - introStart) / 1100); if (intro >= 1.5) intro = 1; }
        if (!dragging){ if (reduced.matches){ pos = target; vel = 0; } else { var sp = springStep(pos, vel, target, dt); pos = sp[0]; vel = sp[1]; } }
        var idx = wrap(Math.round(pos), slides.length);
        if (idx !== current){ current = idx; showCopy(idx); }
        draw();
        var settled = !dragging && Math.abs(target - pos) < 0.0005 && Math.abs(vel) < 0.001 && (intro >= 1 || reduced.matches);
        if (settled){ pos = target; draw(); last = 0; }
        else if (enabled) raf = requestAnimationFrame(frame);
      }
      function kick(){ if (!raf && enabled) raf = requestAnimationFrame(frame); }
      function go(dir){ target = Math.round(target) + dir; kick(); }
      btns[0].addEventListener("click", function(){ go(-1); }); btns[1].addEventListener("click", function(){ go(1); });
      canvas.addEventListener("pointerdown", function(e){ if (e.button !== 0) return; dragging = true; dragX = lastX = e.clientX; lastT = e.timeStamp; dragPos = pos; flick = 0; try{ canvas.setPointerCapture(e.pointerId); }catch(er){} kick(); });
      canvas.addEventListener("pointermove", function(e){
        if (!dragging) return;
        var step = cw + gap, p = dragPos - (e.clientX - dragX) / step, dts = Math.max(1, e.timeStamp - lastT) / 1000;
        flick = flick * 0.6 + (-(e.clientX - lastX) / step / dts) * 0.4; vel = flick; lastX = e.clientX; lastT = e.timeStamp; pos = p; kick();
      });
      function up(){ if (!dragging) return; dragging = false; target = restFor(pos, flick); vel = flick; kick(); }
      canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
      root.addEventListener("keydown", function(e){ if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); else return; e.preventDefault(); });
      if ("ResizeObserver" in window) new ResizeObserver(function(){ if (enabled) resize(); }).observe(root);
      return {
        start: function(){ if (enabled) return; enabled = true; resize(); if (current < 0){ current = 0; showCopy(0); } kick(); },
        stop: function(){ enabled = false; if (raf){ cancelAnimationFrame(raf); raf = 0; } last = 0; },
        setSlides: function(list){
          slides = list.slice(); pos = target = 0; vel = 0; current = -1;
          intro = reduced.matches ? 1 : 0; introStart = -1;
          if (enabled){ current = 0; showCopy(0); kick(); }
        }
      };
    }
    return { create: create };
  })();

  /* =====================================================================
     « Light Beam Footer with Giant Wordmark » by kedhareswer (21st.dev).
     Port vanilla de la mécanique : faisceau diagonal qui dérive tout seul (drift) et penche vers le
     pointeur (beamTarget), lueur qui suit le pointeur (approach), mot géant ajusté à la largeur (fitSize)
     et coupé par le bas, chaque lettre peinte avec le même faisceau, aligné sur la section, apparition
     au premier passage à l'écran. Adaptations : noir du site et orange, le mot « ici » avec l'épingle,
     le contenu est la fin de la page d'accueil (titre, action principale, liens).
     ===================================================================== */
  var BeamFooter = (function(){
    function clamp(v, lo, hi){ return v < lo ? lo : v > hi ? hi : v; }
    function fitSize(measuredAt100, tgt, cap){ if (!(measuredAt100 > 0) || !(tgt > 0)) return 0; var size = (100 * tgt) / measuredAt100; return cap > 0 ? Math.min(size, cap) : size; }
    function beamTarget(u, lo, hi){ lo = lo == null ? 30 : lo; hi = hi == null ? 82 : hi; return lo + (hi - lo) * clamp(isFinite(u) ? u : 0.5, 0, 1); }
    function drift(t, centre, amp){ centre = centre == null ? 58 : centre; amp = amp == null ? 9 : amp; return centre + amp * (0.7 * Math.sin(t * 0.21) + 0.3 * Math.sin(t * 0.077 + 1.3)); }
    function approach(from, to, k, dt){ return to + (from - to) * Math.pow(1 - clamp(k, 0, 1), clamp(dt, 0, 0.1) * 60); }
    function create(root){
      if (!root) return null;
      var inner = root.querySelector(".fin-word-in"), box = root.querySelector(".fin-word-box"), wordEl = root.querySelector(".fin-word");
      var ptr = { u: 0.5, x: 0, y: 0, inside: false }, raf = 0, visible = false;
      root.setAttribute("data-in", isReduced() ? "true" : "false");
      Array.prototype.forEach.call(root.querySelectorAll(".fin-fade"), function(el, i){ el.style.setProperty("--fin-d", (i * 70) + "ms"); });
      Array.prototype.forEach.call(root.querySelectorAll(".fin-lw"), function(el, i){ el.style.setProperty("--fin-d", (260 + i * 75) + "ms"); });
      function set(b, px, py, g){ root.style.setProperty("--fin-b", b.toFixed(2) + "%"); root.style.setProperty("--fin-px", px.toFixed(1) + "px"); root.style.setProperty("--fin-py", py.toFixed(1) + "px"); root.style.setProperty("--fin-g", g.toFixed(3)); }
      function place(){
        var r = root.getBoundingClientRect();
        root.style.setProperty("--fin-rw", r.width + "px"); root.style.setProperty("--fin-rh", r.height + "px");
        var top = 0;
        Array.prototype.forEach.call(inner.querySelectorAll(".fin-l"), function(s, i){
          var x = 0, y = 0, el = s;
          while (el && el !== root){ x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
          s.style.setProperty("--fin-x", x + "px"); s.style.setProperty("--fin-y", y + "px");
          if (i === 0) top = y;
        });
        root.style.setProperty("--fin-top", top + "px");
        root.style.setProperty("--fin-bot", top + (parseFloat(inner.style.fontSize) || 0) * 0.92 + "px");
      }
      function fit(){
        if (!root.offsetParent) return;
        var pad = parseFloat(getComputedStyle(box).paddingLeft) || 0, tgt = box.clientWidth - pad * 2;
        inner.style.fontSize = "100px";
        var size = fitSize(inner.offsetWidth, tgt, tgt * 0.42);
        inner.style.fontSize = size + "px";
        wordEl.style.height = (size * 0.95) + "px";   /* juste sous la ligne de base : le bas coupe à peine le mot et laisse voir l'épingle */
        place();
      }
      if ("ResizeObserver" in window) new ResizeObserver(function(){ requestAnimationFrame(fit); }).observe(root);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ requestAnimationFrame(fit); });
      function onPtr(e){ var r = root.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.u = r.width ? ptr.x / r.width : 0.5; ptr.inside = e.type !== "pointerleave"; if (isReduced()) set(58, ptr.x, ptr.y, ptr.inside ? 1 : 0); }
      root.addEventListener("pointermove", onPtr); root.addEventListener("pointerenter", onPtr); root.addEventListener("pointerleave", onPtr);
      var last = performance.now(), t = last / 1000, b = 58, px = 0, py = 0, g = 0;
      function tick(now){
        raf = 0; if (!visible) return;
        var dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
        var idle = drift(t), tgt = ptr.inside ? beamTarget(ptr.u) * 0.75 + idle * 0.25 : idle;
        b = approach(b, tgt, 0.035, dt); px = approach(px, ptr.x, 0.16, dt); py = approach(py, ptr.y, 0.16, dt); g = approach(g, ptr.inside ? 1 : 0, 0.06, dt);
        set(b, px, py, g); raf = requestAnimationFrame(tick);
      }
      set(58, 0, 0, 0);
      if ("IntersectionObserver" in window) new IntersectionObserver(function(es){
        visible = es[0].isIntersecting;
        if (visible){ fit(); root.setAttribute("data-in", "true"); if (!isReduced() && !raf){ last = performance.now(); raf = requestAnimationFrame(tick); } }
      }, { threshold: 0.12 }).observe(root);
      return { fit: fit };
    }
    return { create: create };
  })();

  /* =====================================================================
     StoryCard — Internet : l'exemple fictif de la Boulangerie du Port raconté carte par carte,
     une seule carte au premier plan (lisible), les étapes en fondu, une frise cliquable au-dessus.
     ===================================================================== */
  var StoryCard = (function(){
    var FACE_W = 1280, FACE_H = 800;
    function create(root, opts){
      var faces = opts.faces, n = faces.length, labels = opts.labels || [], interval = (opts.interval || 3.6) * 1000;
      root.classList.add("sc-root"); root.innerHTML = "";
      var steps = document.createElement("div"); steps.className = "sc-steps";
      var card = document.createElement("div"); card.className = "sc-card";
      var bar = document.createElement("div"); bar.className = "sc-bar"; bar.innerHTML = "<i></i>";
      var items = faces.map(function(html, i){
        var f = document.createElement("div"); f.className = "sc-face"; f.innerHTML = html; card.appendChild(f);
        var b = document.createElement("button"); b.type = "button"; b.className = "sc-step"; b.textContent = labels[i] || String(i + 1);
        b.addEventListener("click", function(e){ e.stopPropagation(); go(i, true); });
        steps.appendChild(b); return {f: f, b: b};
      });
      var cap = document.createElement("p"); cap.className = "sc-cap";
      root.appendChild(card); root.appendChild(cap); root.appendChild(bar);
      var cur = -1, timer = 0, enabled = false, t0 = 0, raf = 0;
      function size(){
        var w = root.clientWidth, h = root.clientHeight - 48;
        var cw = Math.max(120, Math.min(w * (w < 640 ? .96 : .74), h * FACE_W / FACE_H));
        root.style.setProperty("--sc-cw", cw + "px"); root.style.setProperty("--sc-ch", (cw * FACE_H / FACE_W) + "px"); root.style.setProperty("--sc-k", String(cw / FACE_W));
      }
      function go(i, user){
        i = ((i % n) + n) % n;
        if (i !== cur){
          items.forEach(function(it, k){ it.f.classList.toggle("on", k === i); it.f.classList.toggle("past", k < i); it.b.setAttribute("aria-current", k === i ? "step" : "false"); });
          cur = i; if (opts.onFront) opts.onFront(i, items[i].f);
          cap.innerHTML = "<b>" + (i + 1) + "/" + n + "</b> · " + (labels[i] || "");
        }
        clearTimeout(timer); t0 = performance.now();
        if (enabled && !isReduced()) timer = setTimeout(function(){ go(cur + 1); }, user ? interval * 1.6 : interval);
      }
      function tick(){ raf = 0; if (!enabled) return; var p = Math.min(1, (performance.now() - t0) / interval); bar.firstChild.style.transform = "scaleX(" + p.toFixed(3) + ")"; raf = requestAnimationFrame(tick); }
      size();
      if ("ResizeObserver" in window) new ResizeObserver(size).observe(root);
      var startAt = opts.start || 0;
      return {
        start: function(){ if (enabled) return; enabled = true; size(); var c = cur; cur = -1; go(c < 0 ? startAt : c); if (!raf) raf = requestAnimationFrame(tick); },
        stop: function(){ enabled = false; clearTimeout(timer); if (raf){ cancelAnimationFrame(raf); raf = 0; } },
        reset: function(){ cur = -1; }
      };
    }
    return { create: create };
  })();

  window.StudioVues = { WarpCarousel: WarpCarousel, Endless: Endless, CaseStack: CaseStack, StoryCard: StoryCard, CurvedLens: CurvedLens, BeamFooter: BeamFooter };
})();
