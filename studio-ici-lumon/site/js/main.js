/* Studio ICI — animations et interactions du site */
(function(){
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia && window.matchMedia("(pointer:coarse)").matches;

  /* ---- petits bruitages du site : actifs par défaut. Les navigateurs n'autorisent le son qu'après
     un premier clic, toucher ou appui sur une touche : ils démarrent donc à la première interaction.
     Les Reels restent muets. ---- */
  var unlocked = false, actx = null;
  function blip(freq, len, vol){
    if (!unlocked) return;
    try{
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + len * .6);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .12, t + .01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + len + .02);
    }catch(e){}
  }
  function unlock(){
    if (unlocked) return; unlocked = true;
    try{ actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.resume) actx.resume(); }catch(e){}
  }
  ["pointerdown", "keydown", "touchstart"].forEach(function(ev){ window.addEventListener(ev, unlock, {capture: true, passive: true}); });

  /* ---- héros : « Tout commence ICI. » ----
     Les lettres I, C, I sont des fenêtres sur des médias. Leur forme est un masque
     dessiné à la volée avec la police de --hero-ici (css/style.css, haut du bloc héros) :
     changer de police ne demande aucune autre retouche. */
  var hx = document.getElementById("hx"), pin = document.getElementById("hxPin");
  var word = document.getElementById("word"), stage = document.getElementById("stage"), hint = document.getElementById("hintText");
  var gls = Array.prototype.slice.call(word.querySelectorAll(".gl"));
  var fts = {}; Array.prototype.forEach.call(hx.querySelectorAll(".ft"), function(f){ fts[f.getAttribute("data-k")] = f; });
  var current = "rest", geo = null;
  if (coarse && hint) hint.textContent = "Touchez une lettre";

  function heroVisible(){ return hx.offsetParent !== null; }
  function fontOf(px){ var cs = getComputedStyle(word); return cs.fontStyle + " " + cs.fontWeight + " " + px + "px " + cs.fontFamily; }
  function cssNum(name){ return parseFloat(getComputedStyle(hx).getPropertyValue(name)) || 0; }
  /* mesure les lettres dans la police choisie, en em */
  function measure(){
    var R = 1000, c = document.createElement("canvas").getContext("2d"), cs = getComputedStyle(word), out = {}, top = 0, bot = 0, capI = 0;
    c.font = fontOf(R);
    if ("fontStretch" in c){ var st = {"62.5%":"ultra-condensed","75%":"extra-condensed","87.5%":"semi-condensed","112.5%":"semi-expanded","125%":"expanded","150%":"extra-expanded","200%":"ultra-expanded"}[cs.fontStretch] || (/condensed|expanded/.test(cs.fontStretch) ? cs.fontStretch : "normal"); try{ c.fontStretch = st; }catch(e){} }
    ["I","C"].forEach(function(ch){
      var t = c.measureText(ch);
      out[ch] = {w:t.width, l:t.actualBoundingBoxLeft, r:t.actualBoundingBoxRight};
      top = Math.max(top, t.actualBoundingBoxAscent); bot = Math.max(bot, t.actualBoundingBoxDescent);
      if (ch === "I") capI = t.actualBoundingBoxAscent;
    });
    var pad = R * .012; top += pad; bot += pad;
    ["I","C"].forEach(function(ch){ var g = out[ch]; g.x0 = -g.l - pad; g.x1 = g.r + pad; });
    return {R:R, g:out, top:top, bot:bot, capI:capI, font:c.font, stretch:c.fontStretch};
  }
  /* masque PNG d'une lettre, à la taille affichée (× densité d'écran) */
  function maskFor(ch, m, fsPx){
    var g = m.g[ch], k = Math.min(3, Math.max(1, (fsPx * (window.devicePixelRatio || 1)) / m.R));
    var cv = document.createElement("canvas"), x = cv.getContext("2d");
    cv.width = Math.ceil((g.x1 - g.x0) * k); cv.height = Math.ceil((m.top + m.bot) * k);
    x.font = fontOf(m.R * k); if (m.stretch) try{ x.fontStretch = m.stretch; }catch(e){}
    x.fillStyle = "#fff"; x.textBaseline = "alphabetic";
    x.fillText(ch, -g.x0 * k, m.top * k);
    var fill = cv.toDataURL("image/png");
    /* filet intérieur + légère lueur le long du bord : la lettre reste lisible même si l'image est sombre au bord */
    var d = window.devicePixelRatio || 1;
    x.clearRect(0, 0, cv.width, cv.height);
    x.lineJoin = "round";
    [[14, .035], [9, .04], [5, .05], [1.6, .2]].forEach(function(st){
      x.lineWidth = st[0] * 2 * d; x.strokeStyle = "rgba(255,255,255," + st[1] + ")";
      x.strokeText(ch, -g.x0 * k, m.top * k);
    });
    x.globalCompositeOperation = "destination-in"; x.fillStyle = "#fff";
    x.fillText(ch, -g.x0 * k, m.top * k);
    x.globalCompositeOperation = "source-over";
    return {fill: fill, edge: cv.toDataURL("image/png")};
  }
  function build(){
    if (!heroVisible()) return;
    var m = measure(), R = m.R, gh = (m.top + m.bot) / R;
    hx.style.setProperty("--capoff", ((m.top - m.capI) / R).toFixed(4));
    hx.style.setProperty("--gh", gh.toFixed(4));
    hx.style.setProperty("--gd", (m.bot / R).toFixed(4));
    /* taille du mot : tient en largeur et en hauteur, quelle que soit la police */
    var mobile = innerWidth <= 760, pad = .012;
    function setBox(el, ch){
      var g = m.g[ch];
      el.style.setProperty("--gw", ((g.x1 - g.x0) / R).toFixed(4));
      el.style.setProperty("--gml", (g.x0 / R).toFixed(4));
      el.style.setProperty("--gmr", (-(g.x1 - g.w) / R).toFixed(4));
    }
    gls.forEach(function(b){ setBox(b, b.getAttribute("data-k") === "com" ? "C" : "I"); });
    /* l'épingle : même blanc qu'entre les lettres */
    var dot = word.querySelector(".hx-dot");
    function placePin(fsPx){
      var a = gls[0].getBoundingClientRect(), c = gls[1].getBoundingClientRect();
      var inkGap = c.left - a.right + 2 * pad * fsPx, last = m.g.I;
      var ml = inkGap * .85 - pad * fsPx - ((last.w - last.x1) / R) * fsPx - .033 * dot.getBoundingClientRect().width;
      hx.style.setProperty("--pin-ml", ml.toFixed(1) + "px");
    }
    /* taille du mot : le mot et l'épingle couvrent ~63 % de la largeur (90 % sur téléphone), sans dépasser en hauteur */
    var fs = innerHeight * .4 / gh;
    hx.style.setProperty("--fs", fs.toFixed(1) + "px"); placePin(fs);
    var wNow = dot.getBoundingClientRect().right - gls[0].getBoundingClientRect().left;
    var target = Math.min(innerWidth * (mobile ? .9 : .63), 1500);
    fs = Math.min(fs * target / wNow, innerHeight * (mobile ? .26 : .47) / gh);
    hx.style.setProperty("--fs", fs.toFixed(1) + "px"); placePin(fs);
    var masks = {I: maskFor("I", m, fs), C: maskFor("C", m, fs)};
    gls.forEach(function(b){
      var ch = b.getAttribute("data-k") === "com" ? "C" : "I", v = b.querySelector(".gl-v"), e = b.querySelector(".gl-edge");
      v.style.webkitMaskImage = v.style.maskImage = "url(" + masks[ch].fill + ")";
      e.style.webkitMaskImage = e.style.maskImage = "url(" + masks[ch].edge + ")";
    });
    Array.prototype.forEach.call(hx.querySelectorAll(".ft-slot"), function(s){ setBox(s, s.classList.contains("ft-c") ? "C" : "I"); });
    /* le mot le plus long (« Communication ») doit tenir dans la largeur du titre */
    hx.style.removeProperty("--ft-fs");
    var row = hx.querySelector(".ft-row").clientWidth, widest = 0, ftfs = 0;
    Array.prototype.forEach.call(hx.querySelectorAll(".ft-w"), function(w){ ftfs = parseFloat(getComputedStyle(w).fontSize); widest = Math.max(widest, w.getBoundingClientRect().width / ftfs); });
    if (widest && ftfs * widest > row) hx.style.setProperty("--ft-fs", Math.floor(row / widest) + "px");
    geo = m;
    placeOffer();
    hx.classList.add("ready");
    flip(true);
  }
  /* le bouton « aperçu gratuit » : centré sous les trois lettres, juste sous leurs légendes */
  function placeOffer(){
    var o = pin.querySelector(".hx-offer"); if (!o) return;
    var p = pin.getBoundingClientRect(), a = gls[0].getBoundingClientRect(), c = gls[2].getBoundingClientRect(), capB = 0;
    Array.prototype.forEach.call(word.querySelectorAll(".gl-cap"), function(cp){ capB = Math.max(capB, cp.getBoundingClientRect().bottom); });
    if (!capB) capB = c.bottom;
    hx.style.setProperty("--offer-x", ((a.left + c.right) / 2 - p.left).toFixed(1) + "px");
    hx.style.setProperty("--offer-y", (capB - p.top + 26).toFixed(1) + "px");
  }
  var fontsReady = document.fonts && document.fonts.load ? document.fonts.load(fontOf(100), "ICI") : Promise.resolve();
  fontsReady.then(build, build);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ if (!geo) build(); });
  var rT = null;
  window.addEventListener("resize", function(){ clearTimeout(rT); rT = setTimeout(function(){ if (heroVisible()) build(); }, 120); });

  /* FLIP : la lettre active part se poser à la place de l'initiale du titre */
  function flip(instant){
    gls.forEach(function(b){
      var v = b.querySelector(".gl-v"), k = b.getAttribute("data-k");
      if (instant || reduce) v.style.transition = "none";
      if (k === current){
        var slot = fts[k].querySelector(".ft-slot"), a = b.getBoundingClientRect(), s = slot.getBoundingClientRect();
        v.style.transform = "translate(" + (s.left - a.left).toFixed(1) + "px," + (s.top - a.top).toFixed(1) + "px) scale(" + (s.width / a.width).toFixed(4) + ")";
      } else v.style.transform = "";
      if (instant || reduce){ void v.offsetWidth; v.style.transition = ""; }
    });
  }
  var backT = {};
  function setActive(k){
    if (k === current) return;
    var prev = current; current = k;
    setHot(k === "rest" ? null : k);
    hx.setAttribute("data-active", k); hx.classList.toggle("focus", k !== "rest"); document.body.classList.toggle("hx-open", k !== "rest");
    stage.setAttribute("data-active", k);
    gls.forEach(function(b){
      var bk = b.getAttribute("data-k"), on = bk === k;
      b.classList.toggle("on", on); b.setAttribute("aria-expanded", String(on));
      if (bk === prev && !on){ b.classList.add("back"); clearTimeout(backT[bk]); backT[bk] = setTimeout(function(){ b.classList.remove("back"); }, 950); }
    });
    flip(false);
    showView(k);
    if (k !== "rest") blip(k === "image" ? 520 : k === "com" ? 620 : 740, .14, .08);
  }

  /* survol à la souris : les zones (boutons) ne bougent pas ; sortir de la scène rend le grand ICI */
  function inRect(el, x, y){ var r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }
  function zoneAt(x, y){ for (var i = 0; i < gls.length; i++) if (inRect(gls[i], x, y)) return gls[i].getAttribute("data-k"); return null; }
  var leaveT = null;
  function cancelLeave(){ clearTimeout(leaveT); leaveT = null; }
  function scheduleRest(){ if (current === "rest"){ if (hotK) setHot(null); return; } if (!leaveT) leaveT = setTimeout(function(){ leaveT = null; setActive("rest"); }, 260); }
  /* intention : la lettre se colore tout de suite, et ne part qu'après ~350 ms de survol (évite les passages accidentels) */
  var intentT = null, hotK = null;
  function setHot(k){ hotK = k; gls.forEach(function(b){ b.classList.toggle("hot", b.getAttribute("data-k") === k); }); }
  function cancelIntent(){ clearTimeout(intentT); intentT = null; setHot(current === "rest" ? null : current); }
  function intend(k){
    if (k === current){ if (intentT) cancelIntent(); return; }
    if (hotK === k && intentT) return;
    clearTimeout(intentT); setHot(k);
    intentT = setTimeout(function(){ intentT = null; setActive(k); }, current === "rest" ? 350 : 220);
  }
  pin.addEventListener("pointermove", function(e){
    if (e.pointerType === "touch") return;
    /* une vue ouverte reste ouverte : on peut s'y balader, passer au-dessus des autres lettres, sans la perdre */
    if (current !== "rest"){ cancelLeave(); return; }
    var k = zoneAt(e.clientX, e.clientY);
    if (k){ cancelLeave(); intend(k); return; }
    if (intentT) cancelIntent();
    if (current !== "rest" && (inRect(stage, e.clientX, e.clientY) || inRect(fts[current], e.clientX, e.clientY))){ cancelLeave(); return; }
    scheduleRest();
  });
  pin.addEventListener("pointerleave", function(e){
    if (e.pointerType === "touch") return;
    if (intentT) cancelIntent();
    if (current !== "rest"){ cancelLeave(); leaveT = setTimeout(function(){ leaveT = null; if (ov && (ov.classList.contains("open") || document.body.classList.contains("lock"))) return; setActive("rest"); }, 900); return; }
    scheduleRest();
  });
  /* toucher : une lettre s'ouvre, la même lettre (ou ailleurs) referme */
  var lastPointer = "mouse";
  document.addEventListener("pointerdown", function(e){ lastPointer = e.pointerType; }, true);
  gls.forEach(function(b){
    var k = b.getAttribute("data-k");
    b.addEventListener("click", function(e){
      e.stopPropagation();
      clearTimeout(intentT); intentT = null;
      if (current === k && (lastPointer === "touch" || e.detail === 0)){ setActive("rest"); return; }
      setHot(k);
      if (lastPointer === "touch" && !reduce) intentT = setTimeout(function(){ intentT = null; setActive(k); }, 300); else setActive(k);
    });
    b.addEventListener("focus", function(){ if (b.matches(":focus-visible")){ setHot(k); setActive(k); } });
  });
  /* le clavier qui quitte le mot referme la vue ; mais pas un clic dans la vue ni l'ouverture du panneau « Pourquoi » */
  word.addEventListener("focusout", function(e){
    var to = e.relatedTarget;
    if (word.contains(to)) return;
    if (to && to.closest && to.closest(".stage, .hx-focus, .why-ov")) return;
    if (!to || document.body.classList.contains("lock")) return;
    setActive("rest");
  });
  document.addEventListener("click", function(e){ if (current !== "rest" && !(e.target.closest && e.target.closest(".gl, .stage, .hx-focus, .why-ov"))) setActive("rest"); });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape" && current !== "rest"){ setActive("rest"); } });

  /* défilement : ICI reste épinglé, « Tout commence » s'en va, la description arrive */
  var sT = false;
  function onScroll(){
    sT = false;
    if (!heroVisible()) return;
    var r = hx.getBoundingClientRect(), span = Math.max(1, r.height - innerHeight), p = Math.min(1, Math.max(0, -r.top / span));
    var pa = Math.min(1, p / .2), pb = Math.min(1, Math.max(0, (p - .27) / .2));
    hx.style.setProperty("--pa", pa.toFixed(3)); hx.style.setProperty("--pb", pb.toFixed(3));
    document.body.classList.toggle("scrolled", r.bottom < innerHeight * .98);
    document.body.classList.toggle("bar-in", pb > .05 || r.bottom < innerHeight * .98);
    if (current !== "rest" && r.bottom < innerHeight * .6) setActive("rest");
  }
  window.addEventListener("scroll", function(){ if (!sT){ sT = true; requestAnimationFrame(onScroll); } }, {passive:true});
  onScroll();
  document.getElementById("hxCue").addEventListener("click", function(){
    var r = hx.getBoundingClientRect(), span = r.height - innerHeight;
    window.scrollTo({top: window.scrollY + r.top + span * .55, behavior: reduce ? "auto" : "smooth"});
  });
  /* les vidéos des lettres ne tournent que si le héros est à l'écran (et jamais en mouvement réduit) */
  var glVids = Array.prototype.slice.call(word.querySelectorAll("video"));
  function playV(v){ var pr = v.play(); if (pr && pr.catch) pr.catch(function(){}); }
  if (reduce) glVids.forEach(function(v){ v.removeAttribute("autoplay"); try{ v.pause(); }catch(e){} });
  else if ("IntersectionObserver" in window){
    new IntersectionObserver(function(es){ es.forEach(function(en){ glVids.forEach(function(v){ if (en.isIntersecting) playV(v); else v.pause(); }); }); }).observe(pin);
  }

  /* ---- les trois vues du survol (modules portés depuis 21st.dev, voir js/vues.js) ---- */
  var V = window.StudioVues || {}, views = {}; window.__studioViews = views;
  /* I : le couloir d'images, les photos du studio et les 18 affiches */
  var IMAGES = ["img/baguettes.jpg", "affiches/kong-arrive.jpg", "img/concert.jpg", "affiches/63og.jpg", "img/salle.jpg", "affiches/ftc.jpg", "img/meringue.jpg", "affiches/kong-pelico.jpg", "img/fresque.jpg", "affiches/y2k.jpg", "img/foule-scene.jpg", "affiches/kong-athx-challenge.jpg", "affiches/wisko.jpg", "affiches/kong-hyrox.jpg", "affiches/y2k2-pixel.jpg", "affiches/kong-victoire.jpg", "affiches/l8-negatif.jpg", "affiches/kong-booty.jpg", "affiches/y2k2-journal.jpg", "affiches/kong-reformer.jpg", "affiches/y2k2-player.jpg", "affiches/kong-bf-canal.jpg", "affiches/kong-athx.jpg", "affiches/kong-reformer-planning.jpg"];
  if (V.Endless) views.image = V.Endless.create(document.getElementById("endless"), {images: IMAGES, duration: 28});
  /* C : le carrousel « Warp » avec les Reels du studio */
  /* likes / comments / shares : mettre les vrais chiffres de chaque Reel (ex. "1 204"), vide = pas de chiffre affiché */
  var REELS = [
    {src:"vid/kong-blackfriday.mp4?v=17", poster:"vid/kong-blackfriday.jpg", avatar:"avatars/kong.jpg", who:"kong_gym_sete", cap:"Black Friday : le panneau sur le canal de Sète.", likes:"", comments:"", shares:""},
    {src:"vid/y2k.mp4?v=17", poster:"vid/y2k.jpg", avatar:"avatars/latenight.jpg", who:"l8night.event", cap:"Back to the Y2K : la vidéo d'annonce de la soirée.", likes:"", comments:"", shares:""},
    {src:"vid/kong-asmr.mp4?v=17", poster:"vid/kong-asmr.jpg", avatar:"avatars/kong.jpg", who:"kong_gym_sete", cap:"ASMR à la salle : le Reel qui fait s'arrêter le pouce.", likes:"", comments:"", shares:""},
    {src:"vid/mtp.mp4?v=17", poster:"vid/mtp.jpg", avatar:"avatars/latenight.jpg", who:"l8night.event", cap:"L'une des meilleures dates : le Reel du concert.", likes:"", comments:"", shares:""},
    {src:"vid/kong-totalback.mp4?v=17", poster:"vid/kong-totalback.jpg", avatar:"avatars/kong.jpg", who:"kong_gym_sete", cap:"Teaser de la nouvelle machine Total Back.", likes:"", comments:"", shares:""}
  ];
  if (V.WarpCarousel) views.com = V.WarpCarousel.create(document.getElementById("warp"), {cards: REELS, background: "#0F211C", glow: "#8FA9BC", warp: function(){ return innerWidth > 760 ? .2 : .5; } /* ordinateur : effet discret ; téléphone : un peu plus marqué */, font: '"Unbounded", Arial, sans-serif'});
  /* I : l'exemple fictif de la Boulangerie du Port, en cartes qui se rangent comme des dossiers */
  var faces = Array.prototype.map.call(document.getElementById("tpl-web").content.querySelectorAll(".wf"), function(f){ return f.outerHTML; });
  function onFront(i, card){
    var rate = card.querySelector("[data-rate]");
    if (rate){
      var cnt = card.querySelector("[data-count]"), stars = card.querySelectorAll(".wf-stars i"), t0 = null, dur = reduce ? 1 : 1400;
      (function step(ts){ if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3), v = 3.9 + .9 * e;
        rate.textContent = v.toFixed(1).replace(".", ","); cnt.textContent = String(Math.round(23 + 95 * e));
        Array.prototype.forEach.call(stars, function(s, k){ s.classList.toggle("on", k < Math.round(v)); });
        if (p < 1) requestAnimationFrame(step); })(performance.now());
    }
    var rank = card.querySelector(".wf-rank");
    if (rank){ rank.classList.remove("up"); void rank.offsetWidth; setTimeout(function(){ rank.classList.add("up"); blip(990, .18, .08); }, reduce ? 0 : 700); }
  }
  /* Internet : la boulangerie au premier plan, raconté étape par étape (avant : cartes rangées en tiroir) */
  if (V.StoryCard) views.web = V.StoryCard.create(document.getElementById("cstack"), {faces: faces, interval: 3.8, onFront: onFront, start: 1,
    labels: ["La recherche", "La fiche Google", "Le classement", "Les avis", "Le site", "Le bilan"]});
  else if (V.CaseStack) views.web = V.CaseStack.create(document.getElementById("cstack"), {faces: faces, interval: 3.4, onFront: onFront});
  /* le faux QR code de la carte « avis » (même tirage que celui de la page Métiers) */
  Array.prototype.forEach.call(document.querySelectorAll("#cstack .wf-qrcode"), function(q){
    var N = 21, seed = 7, html = "";
    function rnd(){ seed = (seed*9301+49297)%233280; return seed/233280; }
    function finder(r,c){ var f=[[0,0],[0,14],[14,0]]; for (var k=0;k<3;k++){ var rr=r-f[k][0], cc=c-f[k][1]; if (rr>=0&&rr<7&&cc>=0&&cc<7){ return (rr===0||rr===6||cc===0||cc===6||(rr>=2&&rr<=4&&cc>=2&&cc<=4)) ? 1 : 0; } } return -1; }
    for (var r=0;r<N;r++) for (var c=0;c<N;c++){ var f = finder(r,c); html += (f===-1 ? rnd()>.52 : f===1) ? '<i class="k"></i>' : '<i></i>'; }
    q.innerHTML = html;
  });
  var SW = {};
  /* fluidité : pendant que la lettre s'envole (~0,95 s), on ne lance pas en même temps l'animation lourde
     de la vue (couloir 3D, WebGL, cartes) : elle démarre juste après. Les vidéos des autres lettres, cachées, sont mises en pause. */
  var viewT = null;
  function showView(k){
    if (!views) return;
    clearTimeout(viewT);
    Object.keys(views).forEach(function(n){ if (n !== k) views[n].stop(); });
    if (k !== "rest" && SW[k]) SW[k].go(0, true);
    if (views[k]) viewT = setTimeout(function(){ if (current === k && !(SW[k] && SW[k].i > 0)) views[k].start(); }, reduce ? 0 : 820);
    gls.forEach(function(b){ var v = b.querySelector("video"); if (!v) return; if (k === "rest" || b.getAttribute("data-k") === k){ var p = v.play(); if (p && p.catch) p.catch(function(){}); } else v.pause(); });
  }


  /* (la liste « Tout ce que je fais pour vous » a été retirée de l'accueil : ses infos sont dans les vues Image, Communication, Internet) */

  /* ---- défilement automatique des affiches et des logos ---- */
  Array.prototype.forEach.call(document.querySelectorAll(".auto"), function(el){
    var kids = Array.prototype.slice.call(el.children);
    kids.forEach(function(k){ var c = k.cloneNode(true); c.setAttribute("aria-hidden","true"); Array.prototype.forEach.call(c.querySelectorAll("img"), function(i){ i.alt = ""; }); el.appendChild(c); });
    var dir = parseFloat(el.getAttribute("data-dir")) || 1, speed = 0.45, paused = false, resumeT = null, pos = 0, ready = false;
    function half(){ return el.scrollWidth / 2; }
    function hold(){ paused = true; clearTimeout(resumeT); }
    function release(){ clearTimeout(resumeT); resumeT = setTimeout(function(){ pos = el.scrollLeft; paused = false; }, 1800); }
    el.addEventListener("mouseenter", hold); el.addEventListener("mouseleave", release);
    el.addEventListener("touchstart", hold, {passive:true}); el.addEventListener("touchend", release);
    el.addEventListener("focusin", hold); el.addEventListener("focusout", release);
    el.addEventListener("wheel", function(){ hold(); release(); }, {passive:true});
    /* glisser à la souris */
    var down = false, sx = 0, sl = 0;
    el.addEventListener("mousedown", function(e){ down = true; sx = e.pageX; sl = el.scrollLeft; el.classList.add("drag"); e.preventDefault(); });
    window.addEventListener("mouseup", function(){ if (down){ down = false; el.classList.remove("drag"); } });
    window.addEventListener("mousemove", function(e){ if (down){ el.scrollLeft = sl - (e.pageX - sx); } });
    function wrap(){ var h = half(); if (h <= 0) return; if (el.scrollLeft >= h) el.scrollLeft -= h; else if (el.scrollLeft <= 0) el.scrollLeft += h; }
    el.addEventListener("scroll", function(){ if (paused) wrap(); }, {passive:true});
    if (reduce) return;
    function tick(){
      if (!ready){ if (dir < 0) el.scrollLeft = half(); pos = el.scrollLeft; ready = true; }
      if (!paused && !down){ pos += speed * dir; el.scrollLeft = pos; var h = half(); if (h > 0){ if (pos >= h){ pos -= h; el.scrollLeft = pos; } else if (pos <= 0){ pos += h; el.scrollLeft = pos; } } }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });

  /* ---- utilitaire : visible à l'écran ---- */
  function whenVisible(el, cb){
    if (!("IntersectionObserver" in window)) { cb(true); return; }
    new IntersectionObserver(function(es){ es.forEach(function(e){ cb(e.isIntersecting); }); }, {threshold:.25}).observe(el);
  }

  /* ---- affiches en accordéon + visionneuse ---- */
  (function(){
    var acc = document.getElementById("acc"); if (!acc) return;
    var its = Array.prototype.slice.call(acc.querySelectorAll(".acc-it")), n = its.length, idx = 0;
    var num = document.getElementById("accNum"), bar = document.getElementById("accBar");
    var DUR = 3200, elapsed = 0, last = performance.now(), vis = false, hover = false, lbOpen = false;
    function show(i, sound){
      idx = (i + n) % n;
      its.forEach(function(it, k){ it.classList.toggle("on", k === idx); });
      num.textContent = String(idx + 1).padStart(2, "0"); elapsed = 0;
      if (sound) blip(560 + idx*18, .06, .04);
    }
    its.forEach(function(it, k){
      it.addEventListener("mouseenter", function(){ if (!coarse && k !== idx) show(k, true); });
      it.addEventListener("focus", function(){ if (k !== idx) show(k); });
      it.addEventListener("click", function(){ show(k); openLb(k); });
    });
    acc.addEventListener("mouseenter", function(){ hover = true; });
    acc.addEventListener("mouseleave", function(){ hover = false; });
    whenVisible(acc, function(v){ vis = v; });
    function loop(now){
      var dt = now - last; last = now;
      if (vis && !hover && !lbOpen && !reduce && innerWidth > 860){ elapsed += dt; if (elapsed >= DUR) show(idx + 1); }
      bar.style.width = Math.min(100, elapsed / DUR * 100) + "%";
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
    /* visionneuse */
    var lb = document.getElementById("lb"), img = document.getElementById("lbImg"), cap = document.getElementById("lbCap"), fig = lb.querySelector("figure"), cur = 0, opener = null;
    function fill(k){
      cur = (k + n) % n; var src = its[cur].querySelector("img");
      img.src = src.getAttribute("src"); img.alt = src.alt;
      cap.textContent = String(cur + 1).padStart(2, "0") + " / " + n + " · " + its[cur].getAttribute("aria-label").replace(" : voir en grand", "");
      fig.style.animation = "none"; fig.offsetWidth; fig.style.animation = "";
    }
    function openLb(k){ opener = its[k]; fill(k); lb.hidden = false; lbOpen = true; document.body.classList.add("lock"); document.getElementById("lbX").focus({preventScroll:true}); }
    function closeLb(){ if (lb.hidden) return; lb.hidden = true; lbOpen = false; document.body.classList.remove("lock"); show(cur); if (opener) its[cur].focus({preventScroll:true}); }
    document.getElementById("lbX").addEventListener("click", closeLb);
    document.getElementById("lbN").addEventListener("click", function(){ fill(cur + 1); });
    document.getElementById("lbP").addEventListener("click", function(){ fill(cur - 1); });
    lb.addEventListener("click", function(e){ if (e.target === lb) closeLb(); });
    document.addEventListener("keydown", function(e){
      if (lb.hidden) return;
      if (e.key === "Escape") closeLb(); else if (e.key === "ArrowRight") fill(cur + 1); else if (e.key === "ArrowLeft") fill(cur - 1);
    });
    var sx = null;
    lb.addEventListener("pointerdown", function(e){ sx = e.clientX; });
    lb.addEventListener("pointerup", function(e){ if (sx === null) return; var d = e.clientX - sx; sx = null; if (Math.abs(d) > 50) fill(cur + (d < 0 ? 1 : -1)); });
  })();

  /* ---- index des logos ---- */
  (function(){
    var stage = document.getElementById("lstage"), list = document.getElementById("llist"); if (!stage) return;
    var cells = Array.prototype.slice.call(stage.querySelectorAll(".lcell"));
    var META = [["Kong Gym", "#121212"], ["Croûte", "#EDE3D0"], ["Fournil Saint-Clair", "#F4EEE2"], ["Miche", "#5A2E0E"], ["Les Mitrons", "#EAE1C8"], ["Chouquette", "#F6F3EC"], ["Palmier", "repeating-linear-gradient(90deg,#BFE0F2 0 46px,#F5EAB4 46px 92px)"], ["Maison Praline", "#F2C4CE"], ["Le Couperet", "#F2EEE6"], ["Taureau", "#A8322F"], ["Maison Chabert", "#F7F4EE"], ["Le Rasoir", "#141414"], ["Studio Frange", "#E8E5DE"], ["Peigne & Lame", "#ECEAE6"], ["Uppercut", "#F1EFEA"], ["Fonte Club", "#0F0F0F"], ["La Forge", "#E4DAC4"]];
    var cur = -1, btns = [], timer = null, vis = false, hover = false;
    cells.forEach(function(c, i){
      var m = META[i] || [String(i+1), "#1A322B"];
      var li = document.createElement("li"), b = document.createElement("button");
      b.type = "button"; b.innerHTML = '<span class="no"></span><span class="nm"></span><span class="ct"></span>';
      b.querySelector(".no").textContent = String(i+1).padStart(2,"0");
      b.querySelector(".nm").textContent = m[0];
      b.querySelector(".ct").textContent = (c.querySelector(".lt") || {}).textContent || "";
      b.addEventListener("mouseenter", function(){ show(i); }); b.addEventListener("focus", function(){ show(i); }); b.addEventListener("click", function(){ show(i); });
      li.appendChild(b); list.appendChild(li); btns.push(b);
    });
    function show(i){
      if (i === cur) return; cur = i;
      cells.forEach(function(c, k){ c.classList.toggle("on", k === i); });
      btns.forEach(function(b, k){ b.classList.toggle("on", k === i); b.setAttribute("aria-pressed", String(k === i)); });
      stage.style.setProperty("--bg", (META[i] || [0,"#1A322B"])[1]);
    }
    show(0);
    list.addEventListener("mouseenter", function(){ hover = true; }); list.addEventListener("mouseleave", function(){ hover = false; });
    stage.addEventListener("mouseenter", function(){ hover = true; }); stage.addEventListener("mouseleave", function(){ hover = false; });
    whenVisible(stage, function(v){ vis = v; });
    if (!reduce) timer = setInterval(function(){ if (vis && !hover) show((cur + 1) % cells.length); }, 2400);
  })();

  /* ---- le site qui se construit ---- */
  (function(){
    var bv = document.getElementById("bv"), url = document.getElementById("bvUrl"), steps = document.querySelectorAll("#bsteps li"); if (!bv) return;
    var running = false, timers = [];
    function setS(s){ bv.setAttribute("data-s", String(s)); Array.prototype.forEach.call(steps, function(li){ li.classList.toggle("on", parseInt(li.getAttribute("data-s"),10) === s); }); }
    function type(txt, ms){ url.textContent = ""; Array.prototype.forEach.call(txt, function(ch, i){ timers.push(setTimeout(function(){ url.textContent += ch; }, i*ms)); }); }
    function cycle(){
      timers.forEach(clearTimeout); timers = [];
      setS(0); type("maison-fournier.fr", 55);
      timers.push(setTimeout(function(){ setS(1); }, 1300));
      timers.push(setTimeout(function(){ setS(2); blip(700,.1,.06); }, 2600));
      timers.push(setTimeout(function(){ setS(3); blip(820,.1,.06); }, 4000));
      timers.push(setTimeout(function(){ setS(4); blip(1040,.2,.08); }, 5600));
      timers.push(setTimeout(function(){ if (running) cycle(); }, 10500));
    }
    if (reduce){ setS(4); url.textContent = "maison-fournier.fr"; return; }
    whenVisible(bv, function(v){ if (v && !running){ running = true; cycle(); } else if (!v && running){ running = false; timers.forEach(clearTimeout); setS(4); } });
  })();

  /* ---- panneaux « Pourquoi c'est important » ---- */
  var WHY = {
    image: {
      k: "I — Image", letter: "I", title: "Avant de goûter, on regarde.",
      lead: "Sur Google, sur Instagram ou sur votre site, vos photos sont souvent la première chose qu'un client voit de vous. Elles décident s'il fait le détour ou s'il passe chez le voisin.",
      stats: [
        {n: 42, s: "%", t: "de demandes d'itinéraire en plus pour les fiches Google qui ont des photos.", c: "Google, aide Fiche d'établissement"},
        {n: 35, s: "%", t: "de clics en plus vers le site web pour ces mêmes fiches.", c: "Google, aide Fiche d'établissement"},
        {n: 83, s: "%", t: "des consommateurs passent par Google pour se faire un avis sur un commerce. Vos photos y sont en vitrine.", c: "BrightLocal, Local Consumer Review Survey 2025"}
      ],
      reasons: [
        {b: "La photo vend avant vous", t: "Un croissant bien éclairé donne faim. Une photo floue fait douter de la qualité, même quand le produit est excellent."},
        {b: "Ne laissez pas les clients choisir", t: "Sans vos photos, Google affiche celles des clients : prises vite, de travers, rarement flatteuses."},
        {b: "Un shooting, mille usages", t: "Les mêmes images servent sur Google, Instagram, votre site, vos affiches et vos cartes de visite."}
      ],
      src: 'Sources : <a href="https://support.google.com/business/answer/6335804" target="_blank" rel="noopener">Google, aide Fiche d\x27établissement</a> (chiffres publiés par Google, aujourd\x27hui cités sans mise à jour) · <a href="https://www.brightlocal.com/research/local-consumer-review-survey-2025/" target="_blank" rel="noopener">BrightLocal, Local Consumer Review Survey 2025</a>.'
    },
    com: {
      k: "C — Communication", letter: "C", title: "Vos clients sont sur leur téléphone. Vos concurrents aussi.",
      lead: "Chaque jour où votre compte est silencieux, ce sont les autres commerces du quartier qui s'affichent dans le fil de vos clients.",
      stats: [
        {n: 50.4, s: " M", d: 1, t: "de comptes de réseaux sociaux actifs en France.", c: "DataReportal, Digital 2025 France"},
        {n: 75.7, s: "%", d: 1, t: "de la population française est présente sur les réseaux sociaux.", c: "DataReportal, Digital 2025 France"},
        {n: 80, s: "%", t: "des utilisateurs d'Instagram suivent au moins un compte d'entreprise.", c: "Hootsuite, d'après Instagram"}
      ],
      reasons: [
        {b: "Être vu sans payer de pub", t: "Une vidéo réussie peut toucher des milliers de personnes du coin, gratuitement."},
        {b: "Rassurer avant la visite", t: "Un compte actif prouve que vous êtes ouvert, vivant, et qu'on y est bien reçu."},
        {b: "Créer l'habitude", t: "Nouveautés, coulisses, offres : vos clients pensent à vous plus souvent, et reviennent."}
      ],
      src: 'Sources : <a href="https://datareportal.com/reports/digital-2025-france" target="_blank" rel="noopener">DataReportal, Digital 2025 France</a> · <a href="https://blog.hootsuite.com/instagram-statistics/" target="_blank" rel="noopener">Hootsuite, statistiques Instagram</a>.'
    },
    web: {
      k: "I — Internet", letter: "I", title: "Ce qui n'est pas sur Google n'existe pas.",
      lead: "Quand quelqu'un cherche « boulangerie près de moi », il choisit parmi les trois premiers résultats. Votre fiche, vos avis et votre site décident si vous en faites partie.",
      stats: [
        {n: 76, s: "%", t: "des personnes qui cherchent un commerce à proximité sur leur téléphone s'y rendent dans la journée.", c: "Think with Google"},
        {n: 28, s: "%", t: "de ces recherches « à proximité » se terminent par un achat.", c: "Think with Google"},
        {n: 4, s: "%", t: "seulement des consommateurs ne lisent jamais les avis en ligne. Tous les autres les regardent.", c: "BrightLocal, Local Consumer Review Survey 2025"}
      ],
      reasons: [
        {b: "Une fiche Google complète", t: "Horaires justes, photos, catégories : c'est ce qui vous fait monter dans les résultats de votre ville."},
        {b: "De vrais avis, régulièrement", t: "Une bonne note et des réponses soignées font la différence au moment du choix."},
        {b: "Un site qui vous ressemble", t: "Votre vitrine ouverte 24 h/24, rapide sur téléphone, avec un bouton pour vous appeler."}
      ],
      src: 'Sources : <a href="https://www.thinkwithgoogle.com/data/mobile-near-me-searches/" target="_blank" rel="noopener">Think with Google, recherches « à proximité » sur mobile</a> (étude Google/Ipsos, États-Unis) · <a href="https://www.brightlocal.com/research/local-consumer-review-survey-2025/" target="_blank" rel="noopener">BrightLocal, Local Consumer Review Survey 2025</a>.'
    }
  };
  var ov = document.getElementById("whyOv"), lastBtn = null, counters = [];
  /* ---- les trois vues se font glisser : l'aperçu, ce que je propose, pourquoi c'est important ----
     Au bout d'une vue, on glisse vers la lettre suivante (Image → Communication → Internet). */
  SW = {}; var LETTERS = ["image", "com", "web"];
  var SVC = {
    image: {lead: "Nous venons sur place, à l'heure où votre boutique est la plus belle.", items: ["Shooting boutique, produits et équipe", "Photos de concerts et de soirées", "Affiches, logos et identités visuelles", "Visuels pour vêtements et merch"]},
    com: {lead: "Des réseaux vivants sans y passer vos soirées. Et pour les organisateurs : la com complète de vos soirées.", items: ["Reels Instagram et TikTok tournés chez vous", "Publications Facebook et Instagram chaque semaine", "Affiches et campagnes de soirées et d'événements"]},
    web: {lead: "Être trouvé quand on cherche « boulangerie Sète ».", items: ["Fiche Google complète et suivie : photos, horaires, catégories", "QR code au comptoir et réponses aux avis", "Site vitrine sur mesure, rapide sur mobile", "Bilan mensuel de votre visibilité"]}
  };
  var TABS = ["Aperçu", "Ce que nous proposons", "Pourquoi c'est important"];
  function el(tag, cls, txt){ var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function fmtN(n, d){ return d ? n.toFixed(d).replace(".", ",") : String(n); }
  LETTERS.forEach(function(k){
    var panel = stage.querySelector(".p-" + k), vis = panel.firstElementChild, w = WHY[k], s = SVC[k];
    var sw = el("div", "swv"), track = el("div", "sw-track"), slides = [];
    var s0 = el("div", "sw-slide sw-vis"); s0.appendChild(vis); slides.push(s0);
    /* ce que je propose */
    var s1 = el("div", "sw-slide"), in1 = el("div", "sw-info");
    in1.appendChild(el("p", "sw-k", "Ce que nous proposons"));
    var ol = el("ol", "sw-list");
    s.items.forEach(function(t, i){ var li = el("li"); li.appendChild(el("b", null, (i < 9 ? "0" : "") + (i + 1))); li.appendChild(el("span", null, t)); ol.appendChild(li); });
    in1.appendChild(ol);
    var cta = el("a", "sw-cta", "Parlons de votre commerce →"); cta.href = "#contact"; in1.appendChild(cta);
    s1.appendChild(in1); slides.push(s1);
    /* pourquoi c'est important */
    var s2 = el("div", "sw-slide"), in2 = el("div", "sw-info");
    in2.appendChild(el("p", "sw-k", "Pourquoi c'est important"));
    in2.appendChild(el("h3", "sw-title", w.title));
    var st = el("div", "sw-stats");
    w.stats.forEach(function(x){ var d = el("div", "sw-stat"), n = el("b", null, fmtN(x.n, x.d)); n.appendChild(el("small", null, x.s)); d.appendChild(n); d.appendChild(el("p", null, x.t)); d.appendChild(el("cite", null, x.c)); st.appendChild(d); });
    in2.appendChild(st);
    var more = el("button", "sw-more", "Tout lire, avec les sources →"); more.type = "button";
    more.addEventListener("click", function(){ openWhy(k, more); });
    in2.appendChild(more);
    s2.appendChild(in2); slides.push(s2);
    slides.forEach(function(x){ track.appendChild(x); });
    sw.appendChild(track);
    /* navigation : flèches, onglets, fermer */
    var nav = el("div", "sw-nav"), prev = el("button", "sw-arrow", "←"), next = el("button", "sw-arrow", "→"), tabs = el("div", "sw-tabs"), close = el("button", "sw-close", "Fermer ×");
    prev.type = next.type = close.type = "button"; prev.setAttribute("aria-label", "Précédent"); next.setAttribute("aria-label", "Suivant");
    var tabEls = TABS.map(function(t, i){ var b = el("button", "sw-tab"); b.type = "button"; b.appendChild(el("span", "sw-tl", t)); b.addEventListener("click", function(){ api.go(i); }); tabs.appendChild(b); return b; });
    nav.appendChild(prev); nav.appendChild(tabs); nav.appendChild(next); nav.appendChild(close);
    sw.appendChild(nav);
    panel.appendChild(sw);
    var api = {i: 0, go: function(i, instant){
      if (i < 0){ var pk = LETTERS[(LETTERS.indexOf(k) + 2) % 3]; setActive(pk); SW[pk].go(2, true); return; }
      if (i > 2){ setActive(LETTERS[(LETTERS.indexOf(k) + 1) % 3]); return; }
      if (!instant && i !== api.i) blip(560 + i * 90, .07, .05);
      if (!instant) document.body.classList.add("sw-used");
      api.i = i;
      if (instant){ track.style.transition = "none"; void track.offsetWidth; }
      track.style.transform = "translateX(" + (-100 * i) + "%)";
      if (instant) requestAnimationFrame(function(){ track.style.transition = ""; });
      tabEls.forEach(function(b, j){ b.setAttribute("aria-selected", String(j === i)); });
      slides.forEach(function(x, j){ x.setAttribute("aria-hidden", String(j !== i)); });
      if (views[k] && current === k){ if (i === 0) views[k].start(); else views[k].stop(); }
      /* arrivée sur « Pourquoi c'est important » : l'animation de l'ancien site se rejoue */
      if (i === 2 && !instant && current === k) openWhy(k, tabEls[2]);
    }};
    SW[k] = api;
    prev.addEventListener("click", function(){ api.go(api.i - 1); });
    next.addEventListener("click", function(){ api.go(api.i + 1); });
    close.addEventListener("click", function(e){ e.stopPropagation(); setActive("rest"); });
    /* glisser du doigt (ou de la souris) */
    var sx = null, sy = 0;
    sw.addEventListener("pointerdown", function(e){
      if (e.target.closest(".sw-nav, a, button")) return;
      sx = e.clientX; sy = e.clientY; cancelLeave();
      if (e.pointerType !== "touch"){ e.preventDefault(); try{ sw.setPointerCapture(e.pointerId); }catch(er){} }
    });
    sw.addEventListener("dragstart", function(e){ e.preventDefault(); });
    sw.addEventListener("pointerup", function(e){
      if (sx === null) return; var dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) api.go(api.i + (dx < 0 ? 1 : -1));
    });
    sw.addEventListener("pointercancel", function(){ sx = null; });
    sw.addEventListener("touchstart", function(e){ if (e.target.closest(".sw-nav, a, button")) return; var t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, {passive: true});
    sw.addEventListener("touchend", function(e){
      if (sx === null) return; var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) api.go(api.i + (dx < 0 ? 1 : -1));
    }, {passive: true});
    api.go(0, true);
  });
  document.addEventListener("keydown", function(e){ if (current === "rest" || !SW[current] || ov.classList.contains("open")) return; if (e.key === "ArrowRight") SW[current].go(SW[current].i + 1); else if (e.key === "ArrowLeft") SW[current].go(SW[current].i - 1); });
  function fmt(v, d){ return d ? v.toFixed(d).replace(".", ",") : String(Math.round(v)); }
  var typeT = null, fxEl = null;
  /* Ouverture propre à chaque lettre : obturateur (Image), story (Communication), pixels (Internet) */
  function playFx(key){
    if (fxEl){ fxEl.remove(); fxEl = null; }
    if (reduce || key === "com"){ if (key === "com") { blip(520,.08,.07); setTimeout(function(){ blip(880,.1,.07); }, 280); } return 0; }
    fxEl = document.createElement("div"); fxEl.className = "why-fx"; fxEl.setAttribute("aria-hidden", "true");
    var cover = 480, i;
    if (key === "image"){
      var nb = innerWidth < 700 ? 5 : 8;
      for (i = 0; i < nb; i++){
        var b = document.createElement("i"); b.className = "bl" + (i === Math.floor(nb/2) ? " o" : i === Math.floor(nb/2) - 2 ? " c" : "");
        b.style.animationDelay = (i*28) + "ms, " + (cover + 160 + i*36) + "ms";
        fxEl.appendChild(b);
      }
      var f = document.createElement("i"); f.className = "flash"; fxEl.appendChild(f);
      setTimeout(function(){ blip(2400,.03,.12); setTimeout(function(){ blip(1600,.04,.1); }, 70); }, cover);
    } else {
      var cols = innerWidth < 700 ? 8 : 16, sz = innerWidth / cols, rows = Math.ceil(innerHeight / sz);
      fxEl.classList.add("grid");
      fxEl.style.gridTemplateColumns = "repeat(" + cols + ",1fr)"; fxEl.style.gridTemplateRows = "repeat(" + rows + ",1fr)";
      for (i = 0; i < cols*rows; i++){
        var t = document.createElement("i"); t.className = "tl" + (Math.random() < .18 ? " o" : "");
        t.style.animationDelay = Math.round(Math.random()*(cover - 80)) + "ms, " + Math.round(cover + 120 + Math.random()*520) + "ms";
        fxEl.appendChild(t);
      }
      for (i = 0; i < 6; i++) (function(i){ setTimeout(function(){ blip(900 + i*180,.03,.05); }, i*70); })(i);
    }
    document.body.appendChild(fxEl);
    var el = fxEl; setTimeout(function(){ el.remove(); if (fxEl === el) fxEl = null; }, cover + 1300);
    return cover;
  }
  function openWhy(key, btn){
    var w = WHY[key]; if (!w) return; lastBtn = btn;
    document.getElementById("whyKicker").textContent = w.k;
    document.getElementById("whyLetter").textContent = w.letter;
    document.getElementById("whyTitle").textContent = w.title;
    document.getElementById("whyLead").textContent = w.lead;
    var st = document.getElementById("whyStats"); st.innerHTML = "";
    w.stats.forEach(function(s){
      var d = document.createElement("div"); d.className = "wstat";
      d.innerHTML = '<div class="n"><span class="v">0</span><small></small></div><p></p><cite></cite>';
      d.querySelector("small").textContent = s.s; d.querySelector("p").textContent = s.t; d.querySelector("cite").textContent = s.c;
      d.querySelector(".v").setAttribute("data-to", s.n); d.querySelector(".v").setAttribute("data-d", s.d || 0);
      st.appendChild(d);
    });
    var rs = document.getElementById("whyReasons"); rs.innerHTML = "";
    w.reasons.forEach(function(r){ var d = document.createElement("div"); d.className = "wr"; d.innerHTML = "<b></b><span></span>"; d.querySelector("b").textContent = r.b; d.querySelector("span").textContent = r.t; rs.appendChild(d); });
    document.getElementById("whySrc").innerHTML = w.src;
    ov.scrollTop = 0; ov.classList.remove("closing", "open"); ov.setAttribute("data-fx", key);
    document.body.classList.add("lock");
    var kick = document.getElementById("whyKicker"), delay = playFx(key);
    clearInterval(typeT); kick.classList.remove("typing");
    if (key === "web" && !reduce){
      var q = "pourquoi être visible sur google", n = 0; kick.textContent = ""; kick.classList.add("typing");
      setTimeout(function(){ typeT = setInterval(function(){ kick.textContent = q.slice(0, ++n); if (n >= q.length){ clearInterval(typeT); } }, 38); }, delay + 250);
    }
    setTimeout(function(){ void ov.offsetWidth; ov.classList.add("open"); }, delay);
    setTimeout(function(){ document.getElementById("whyClose").focus({preventScroll:true}); }, delay + 400);
    Array.prototype.forEach.call(st.querySelectorAll(".v"), function(v, i){
      var to = parseFloat(v.getAttribute("data-to")), dd = parseInt(v.getAttribute("data-d"), 10), t0 = null, dur = reduce ? 1 : 1300;
      setTimeout(function(){
        function step(ts){ if (!t0) t0 = ts; var p = Math.min(1, (ts - t0)/dur), e = 1 - Math.pow(1-p, 3); v.textContent = fmt(to*e, dd); if (p < 1) requestAnimationFrame(step); }
        requestAnimationFrame(step);
      }, reduce ? 0 : delay + (key === "com" ? 1000 : 450) + i*150);
    });
  }
  function closeWhy(){
    if (!ov.classList.contains("open")) return;
    clearInterval(typeT); ov.classList.add("closing"); ov.classList.remove("open"); document.body.classList.remove("lock");
    if (lastBtn) lastBtn.focus({preventScroll:true});
  }
  Array.prototype.forEach.call(document.querySelectorAll(".why-btn, .why-link"), function(b){ b.addEventListener("click", function(){ openWhy(b.getAttribute("data-why"), b); }); });
  document.getElementById("whyClose").addEventListener("click", closeWhy);
  document.getElementById("whyCta").addEventListener("click", function(){ closeWhy(); });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape") closeWhy(); });

  /* ---- Notre travail : le carrousel courbe (porté depuis 21st.dev, voir js/vues.js) ---- */
  var WORK = [];
  (function(){
    var AFF = [
      ["Kong Gym · Challenge ATHX", "affiches/kong-athx-challenge.jpg", "Affiche Challenge ATHX, samedi 12 décembre"],
      ["Kong Gym · Pelico", "affiches/kong-pelico.jpg", "Affiche or et noir du combat de boxe de Robert Perez, Kong Gym est derrière toi"],
      ["Kong Gym · Kong arrive", "affiches/kong-arrive.jpg", "Affiche Kong Gym Sète arrive, un gorille géant devant le mont Saint-Clair"],
      ["Latenight · Concert 63OG", "affiches/63og.jpg", "Affiche verte du concert 63OG à l'Antirouille"],
      ["Kong Gym · Challenge Hyrox", "affiches/kong-hyrox.jpg", "Affiche Challenge Hyrox chez Kong Gym Sète"],
      ["Latenight · Fuck the Club", "affiches/ftc.jpg", "Affiche de la soirée Fuck the Club avec un savon rose"],
      ["Latenight · Back to the Y2K", "affiches/y2k.jpg", "Affiche rose de la soirée Back to the Y2K avec un baladeur"],
      ["Kong Gym · Power Booty", "affiches/kong-booty.jpg", "Affiche du cours Power Booty avec Léa"],
      ["Latenight · Y2K #2", "affiches/y2k2-pixel.jpg", "Affiche pixel art violette de Back to the Y2K numéro 2"],
      ["Kong Gym · Pilates Reformer", "affiches/kong-reformer.jpg", "Affiche Pilates Reformer, carnet de 10 séances à 100 euros"],
      ["Latenight · Wisko", "affiches/wisko.jpg", "Affiche rose du concert Wisko"],
      ["Kong Gym · Victoire", "affiches/kong-victoire.jpg", "Affiche Victoire du boxeur Robert Perez"],
      ["Latenight · Ils reviennent", "affiches/y2k2-journal.jpg", "Affiche façon journal Ils reviennent, Latenight"],
      ["Kong Gym · Black Friday", "affiches/kong-bf-canal.jpg", "Affiche Black Friday Kong Gym sur un panneau au bord du canal de Sète"],
      ["L8NIGHT · Timbre", "affiches/l8-negatif.jpg", "Affiche L8NIGHT façon timbre avec Twice, Thuna, Flacko et FMR237"],
      ["Latenight · Select a player", "affiches/y2k2-player.jpg", "Visuel select a player de Back to the Y2K"],
      ["Kong Gym · Planning Reformer", "affiches/kong-reformer-planning.jpg", "Nouvelle affiche planning Pilates Reformer"],
      ["Kong Gym · ATHX", "affiches/kong-athx.jpg", "Affiche ATHX Affiliated Kong Gym"]
    ];
    AFF.forEach(function(a){ var c = /^Kong/.test(a[0]) ? "kong" : "latenight"; WORK.push({image: a[1], alt: a[2], kicker: a[0].split(" · ")[0] + " · Affiche", title: a[0].split(" · ")[1], caption: a[2], client: c, type: "affiche"}); });
    [["vid/kong-asmr.jpg","kong","ASMR à la salle : le Reel qui fait s'arrêter le pouce.","Kong Gym · Reel","ASMR à la salle"],
     ["vid/y2k.jpg","latenight","Back to the Y2K : la vidéo d'annonce de la soirée.","Latenight · Reel","Back to the Y2K"],
     ["vid/kong-blackfriday.jpg","kong","Black Friday : le panneau sur le canal de Sète.","Kong Gym · Reel","Black Friday"],
     ["vid/mtp.jpg","latenight","L'une des meilleures dates : le Reel du concert.","Latenight · Reel","Le Reel du concert"],
     ["vid/kong-totalback.jpg","kong","Teaser de la nouvelle machine Total Back.","Kong Gym · Reel","Total Back"]].forEach(function(r){ WORK.push({image: r[0], alt: r[2], kicker: r[3], title: r[4], caption: r[2], client: r[1], type: "reel"}); });
    [["img/concert.jpg","latenight","Concert · Latenight","Rappeur sur scène en noir et blanc"],
     ["img/salle.jpg","kong","Kong Gym · Sète","Salle de sport Kong Gym sous un plafond lumineux en nid d'abeille"],
     ["img/baguettes.jpg","","Boulangerie · Gigean","Baguettes dorées sorties du four"],
     ["img/fresque.jpg","kong","Fresque · Kong Gym","Fresque de gorille doré sur le mur de Kong Gym"],
     ["img/meringue.jpg","","Tartes citron · Gigean","Tartes au citron meringuées dorées au chalumeau"],
     ["img/foule-scene.jpg","latenight","Concert · Latenight","Public d'un concert Latenight, mains levées et téléphones, en noir et blanc"]].forEach(function(p){ WORK.push({image: p[0], alt: p[3], kicker: "Photo", title: p[2], caption: p[3], client: p[1], type: "photo"}); });
    WORK.push({image: "merch/tshirt-ftc.jpg", alt: "Maquette de t-shirt recto verso pour la soirée Fuck the Club", kicker: "Latenight · Vêtements", title: "T-shirt Fuck the Club", caption: "T-shirt Fuck the Club, recto verso.", client: "latenight", type: "vetement"});
  })();
  var work = window.StudioVues && window.StudioVues.CurvedLens ? window.StudioVues.CurvedLens.create(document.getElementById("clc"), {slides: WORK, label: "Notre travail"}) : null;
  var chips = Array.prototype.slice.call(document.querySelectorAll(".tw-filters .chip"));
  function setFilter(f){
    chips.forEach(function(c){ c.setAttribute("aria-pressed", String(c.getAttribute("data-f") === f)); });
    if (!work) return;
    var kv = f.split(":");
    work.setSlides(f === "all" ? WORK : WORK.filter(function(w){ return w[kv[0]] === kv[1]; }));
  }
  chips.forEach(function(c){ c.addEventListener("click", function(){ setFilter(c.getAttribute("data-f")); }); });

  /* ---- l'épingle du grand ICI : un toucher la fait sauter et parler ; on peut aussi l'attraper et la lancer.
     Elle rebondit dans le bas de page, puis revient se planter à côté du ICI. ---- */
  (function(){
    var p = document.getElementById("finPin"), fin = document.getElementById("fin"); if (!p || !fin) return;
    var svg = p.querySelector(".fin-pin"), t = null, drag = null, fly = null, raf = 0, moved = false;
    function say(){ p.classList.remove("say"); void p.offsetWidth; p.classList.add("say"); blip(880, .1, .06); clearTimeout(t); t = setTimeout(function(){ p.classList.remove("say"); }, 2600); }
    p.addEventListener("mouseenter", function(){ if (!fly) blip(990, .06, .04); });
    function homeBox(){ var f = fin.getBoundingClientRect(), r = svg.getBoundingClientRect(); return {x: r.left - f.left, y: r.top - f.top, w: r.width, h: r.height}; }
    p.addEventListener("pointerdown", function(e){
      if (fly || e.button > 0) return;
      e.preventDefault();
      var hb = homeBox();
      drag = {sx: e.clientX, sy: e.clientY, ox: e.clientX - (fin.getBoundingClientRect().left + hb.x), oy: e.clientY - (fin.getBoundingClientRect().top + hb.y), hb: hb, lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0, id: e.pointerId};
      moved = false;
      try{ p.setPointerCapture(e.pointerId); }catch(er){}
    });
    p.addEventListener("pointermove", function(e){
      if (!drag || e.pointerId !== drag.id) return;
      if (!moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6){ moved = true; makeFly(drag.hb); blip(620, .08, .05); }
      if (!moved) return;
      var f = fin.getBoundingClientRect(), now = performance.now(), dt = Math.max(8, now - drag.lt) / 1000;
      drag.vx = drag.vx * .5 + ((e.clientX - drag.lx) / dt) * .5; drag.vy = drag.vy * .5 + ((e.clientY - drag.ly) / dt) * .5;
      drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now;
      fly.x = e.clientX - f.left - drag.ox; fly.y = e.clientY - f.top - drag.oy; fly.a = Math.max(-35, Math.min(35, drag.vx * .02));
      paint();
    });
    function release(e){
      if (!drag || (e && e.pointerId !== drag.id)) return;
      var d = drag; drag = null;
      if (!moved){ say(); return; }
      p.classList.add("thrown");
      fly.vx = Math.max(-2600, Math.min(2600, d.vx)); fly.vy = Math.max(-2600, Math.min(2600, d.vy)); fly.free = true; fly.t0 = performance.now(); fly.rest = 0;
      if (!raf) raf = requestAnimationFrame(step);
    }
    p.addEventListener("pointerup", release); p.addEventListener("pointercancel", release);
    function makeFly(hb){
      var el = document.createElement("div"); el.className = "fin-fly"; el.setAttribute("aria-hidden", "true"); el.innerHTML = '<i class="leg l"><b></b></i><i class="leg r"><b></b></i><span class="fly-body">' + svg.outerHTML.replace(/class="fin-pin"/, "") + '</span>';
      el.style.width = hb.w + "px"; el.style.height = hb.h + "px"; fin.appendChild(el);
      fly = {el: el, x: hb.x, y: hb.y, w: hb.w, h: hb.h, vx: 0, vy: 0, a: 0, va: 0, free: false, back: false};
      p.classList.add("away"); paint();
    }
    function paint(){ fly.el.style.transform = "translate(" + fly.x.toFixed(1) + "px," + fly.y.toFixed(1) + "px) rotate(" + fly.a.toFixed(1) + "deg)" + (fly.dir < 0 ? " scaleX(-1)" : ""); }
    var last = 0;
    function step(now){
      raf = 0; if (!fly) return;
      var dt = last ? Math.min(.033, (now - last) / 1000) : .016; last = now;
      var W = fin.clientWidth, H = fin.clientHeight;
      if (fly.back){
        var hb = homeBox(), floor = H - fly.h * 1.22;
        if (fly.phase !== "hop" && fly.y < floor - 1){
          /* encore en l'air : on retombe d'abord */
          fly.vy += 2600 * dt; fly.y = Math.min(floor, fly.y + fly.vy * dt); fly.x += fly.vx * dt; fly.vx *= .96;
          if (fly.y >= floor){ fly.vy = 0; fly.vx = 0; }
        } else if (fly.phase !== "hop"){
          /* au sol : les jambes sortent et elle marche jusqu'à sa place */
          var dx = hb.x - fly.x; fly.a += (0 - fly.a) * Math.min(1, dt * 10);
          if (!fly.walking){ fly.walking = true; fly.el.classList.add("walking"); fly.stepT = 0; }
          fly.dir = dx < 0 ? -1 : 1;
          var sp = 105 * dt; fly.x += Math.abs(dx) < sp ? dx : fly.dir * sp; fly.y = floor;
          fly.stepT += dt; if (fly.stepT > .3){ fly.stepT = 0; blip(300 + Math.random() * 60, .03, .025); }
          if (Math.abs(dx) < 1){ fly.phase = "hop"; fly.walking = false; fly.el.classList.remove("walking"); fly.h0 = {x: fly.x, y: fly.y}; fly.ht = 0; fly.dir = 1; }
        } else {
          /* petit saut pour se replanter */
          fly.ht += dt / .42; var u = Math.min(1, fly.ht), e = u * u * (3 - 2 * u);
          fly.x = fly.h0.x + (hb.x - fly.h0.x) * e; fly.y = fly.h0.y + (hb.y - fly.h0.y) * e - Math.sin(u * Math.PI) * fly.h * .7; fly.a = 0;
          if (u >= 1){ fly.el.remove(); fly = null; last = 0; p.classList.remove("away"); say(); setTimeout(function(){ if (!fly) p.classList.remove("thrown"); }, 2700); return; }
        }
      } else {
        fly.vy += 2600 * dt; fly.x += fly.vx * dt; fly.y += fly.vy * dt; fly.a += fly.vx * dt * .12;
        var bounced = false;
        if (fly.x < 0){ fly.x = 0; fly.vx = -fly.vx * .72; bounced = true; }
        if (fly.x > W - fly.w){ fly.x = W - fly.w; fly.vx = -fly.vx * .72; bounced = true; }
        if (fly.y < 0){ fly.y = 0; fly.vy = -fly.vy * .6; bounced = true; }
        if (fly.y > H - fly.h){ fly.y = H - fly.h; if (Math.abs(fly.vy) > 260) bounced = true; fly.vy = -fly.vy * .58; fly.vx *= .86; fly.a *= .7; }
        if (bounced) blip(420 + Math.random() * 260, .06, .05);
        var still = fly.y >= H - fly.h - 1 && Math.abs(fly.vy) < 90 && Math.abs(fly.vx) < 40;
        fly.rest = still ? fly.rest + dt : 0;
        if (fly.rest > .35 || now - fly.t0 > 3200) fly.back = true;
      }
      paint();
      raf = requestAnimationFrame(step);
    }
  })();

  /* ---- mentions légales / confidentialité ---- */
  (function(){
    var dlg = document.getElementById("legal"); if (!dlg) return;
    function open(doc){
      Array.prototype.forEach.call(dlg.querySelectorAll(".legal-in"), function(s){ s.hidden = s.getAttribute("data-doc") !== doc; });
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
      document.body.classList.add("lock");
    }
    function close(){ if (dlg.close) dlg.close(); else dlg.removeAttribute("open"); }
    dlg.addEventListener("close", function(){ document.body.classList.remove("lock"); });
    document.getElementById("legalX").addEventListener("click", close);
    dlg.addEventListener("click", function(e){ if (e.target === dlg) close(); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-legal]"), function(b){ b.addEventListener("click", function(e){ e.stopPropagation(); open(b.getAttribute("data-legal")); }); });
  })();

  /* ---- fin de la page d'accueil ---- */
  if (window.StudioVues && window.StudioVues.BeamFooter) window.StudioVues.BeamFooter.create(document.getElementById("fin"));

  /* ---- pages : Accueil, Notre travail, Contactez-nous (les anciennes adresses mènent au bon endroit) ---- */
  var PAGES = ["accueil","travail","contact"];
  var ALIAS = {top:"accueil", metiers:"accueil", checklist:"accueil", image:"accueil", communication:"accueil", internet:"accueil",
               realisations:"travail", creations:"travail", affiches:"travail", logos:"travail", vetements:"travail", references:"travail", offert:"contact"};
  var GOTO = {references:"references", logos:"logos"};
  var FILTER = {affiches:"type:affiche", vetements:"type:vetement", realisations:"all"};
  var pageEls = Array.prototype.slice.call(document.querySelectorAll(".page"));
  var first = true;
  function route(){
    var raw = decodeURIComponent(location.hash.slice(1)) || "accueil", h = ALIAS[raw] || raw;
    if (PAGES.indexOf(h) < 0) h = "accueil";
    pageEls.forEach(function(p){ p.classList.toggle("on", p.getAttribute("data-page") === h); });
    document.body.setAttribute("data-page", h);
    if (h !== "accueil") setActive("rest"); else requestAnimationFrame(onScroll);
    Array.prototype.forEach.call(document.querySelectorAll("nav .navlink, .tabbar a, [data-nav]"), function(a){
      if (a.getAttribute("href") === "#" + h) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    document.title = document.querySelector('.page[data-page="' + h + '"]').getAttribute("data-title");
    if (work){ if (h === "travail") work.start(); else work.stop(); }
    if (FILTER[raw]) setFilter(FILTER[raw]);
    if (raw === "offert" && window.StudioDemande) window.StudioDemande.preset({apercu: true});
    window.dispatchEvent(new Event("resize"));
    if (GOTO[raw]){ var t = document.getElementById(GOTO[raw]); requestAnimationFrame(function(){ t.scrollIntoView({behavior: first || reduce ? "auto" : "smooth", block: "start"}); }); }
    else if (!first) window.scrollTo({top:0, behavior:"instant"});
    first = false;
  }
  window.addEventListener("hashchange", route);
  route();

  /* ---- curseur épingle ---- */
  var cur = document.querySelector(".cursor");
  if (!coarse && !reduce){
    window.addEventListener("mousemove", function(e){ cur.style.opacity = "1"; cur.style.transform = "translate("+e.clientX+"px,"+e.clientY+"px)"; });
    document.addEventListener("mouseleave", function(){ cur.style.opacity = "0"; });
    document.addEventListener("mouseover", function(e){ cur.classList.toggle("big", !!(e.target.closest && e.target.closest("a,button"))); });
  }
})();
