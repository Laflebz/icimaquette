/* ==========================================================
   MOTEUR STUDIO ICI — rien à modifier ici pour personnaliser.
   Tout se règle dans l'objet SITE en haut du fichier.
   ========================================================== */
(function () {
  "use strict";
  var S = window.SITE || {};
  var doc = document, root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var get = function (o, p) { return p.split(".").reduce(function (a, k) { return a == null ? a : a[k]; }, o); };
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (/[?&]static/.test(location.search)) { reduce = true; root.classList.add("no-anim"); } // ?static : page figée (captures)
  if (/[?&]nointro/.test(location.search)) root.classList.add("no-anim"); // ?nointro : sans animations, mais effets de scroll actifs (captures)

  /* ---------- couleurs ---------- */
  Object.keys(S.couleurs || {}).forEach(function (k) { if (S.couleurs[k]) root.style.setProperty("--" + k, S.couleurs[k]); });
  if (S.nom) doc.title = S.nom + (S.ville ? " · " + S.ville : "");

  /* ---------- liens ---------- */
  var tel = String(S.telephone || "");
  var L = {
    tel: "tel:" + tel.replace(/[^\d+]/g, "").replace(/^0(?=\d{9}$)/, "+33"),
    mail: "mailto:" + (S.email || ""),
    maps: S.lienGoogleMaps || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent((S.nom || "") + ", " + (S.adresse || "")),
    iti: "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(S.adresse || ""),
    ig: "https://www.instagram.com/" + String(S.instagram || "").replace(/^@/, "") + "/"
  };
  L.action = (S.action && S.action.lien) || L.tel;

  /* ---------- horaires ---------- */
  var JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  var ORDRE = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  var toMin = function (t) { var m = String(t).trim().match(/^(\d{1,2})\s*(?:[h:]\s*(\d{2})?)?$/i); return m ? (+m[1]) * 60 + (+(m[2] || 0)) : null; };
  var plages = function (str) {
    if (!str || /ferm/i.test(str)) return [];
    return String(str).split(/[,;]/).map(function (p) { return p.split(/[-–]/).map(toMin); })
      .filter(function (p) { return p.length === 2 && p[0] != null && p[1] != null; });
  };
  var hm = function (m) { var h = Math.floor(m / 60) % 24, mm = m % 60; return h + "h" + (mm ? String(mm).padStart(2, "0") : ""); };
  var HOR = S.horaires || {};
  function statut() {
    var now = new Date(), d = now.getDay(), m = now.getHours() * 60 + now.getMinutes();
    var auj = plages(HOR[JOURS[d]]);
    for (var i = 0; i < auj.length; i++) if (m >= auj[i][0] && m < auj[i][1]) return { ouvert: true, texte: "Ouvert · ferme à " + hm(auj[i][1]) };
    for (var k = 0; k < 8; k++) {
      var dd = (d + k) % 7, p = plages(HOR[JOURS[dd]]);
      for (var j = 0; j < p.length; j++) {
        if (k === 0 && p[j][0] <= m) continue;
        var quand = k === 0 ? "" : k === 1 ? "demain " : JOURS[dd] + " ";
        return { ouvert: false, texte: "Fermé · ouvre " + quand + "à " + hm(p[j][0]) };
      }
    }
    return { ouvert: false, texte: "Fermé" };
  }

  /* ---------- nom sur deux lignes ---------- */
  function lignes(nom) {
    nom = String(nom || "");
    if (nom.indexOf(" & ") > 0) { var a = nom.split(" & "); return [a[0], "& " + a.slice(1).join(" & ")]; }
    var w = nom.split(" ");
    if (w.length < 2) return [nom];
    var best = 1, diff = 1e9;
    for (var i = 1; i < w.length; i++) { var d = Math.abs(w.slice(0, i).join(" ").length - w.slice(i).join(" ").length); if (d < diff) { diff = d; best = i; } }
    return [w.slice(0, best).join(" "), w.slice(best).join(" ")];
  }

  var H = { S: S, $: $, $$: $$, esc: esc, L: L, reduce: reduce, lignes: lignes, statut: statut, hm: hm, plages: plages };
  window.STUDIO = H;

  /* ---------- rendu propre au métier ---------- */
  if (typeof window.PAGE === "function") window.PAGE(H);

  /* ---------- liaisons simples ---------- */
  $$("[data-t]").forEach(function (el) { var v = get(S, el.dataset.t); if (v != null) el.textContent = v; });
  $$("[data-href]").forEach(function (el) {
    var k = el.dataset.href; if (!L[k]) return;
    el.href = L[k];
    if (/^https?:/.test(L[k])) { el.target = "_blank"; el.rel = "noopener"; }
  });
  $$("[data-logo]").forEach(function (el) {
    var lg = S.logo || {};
    el.innerHTML = lg.image ? '<img src="' + esc(lg.image) + '" alt="' + esc(S.nom) + '">' : esc(lg.texte || S.nom);
  });
  $$("[data-ig]").forEach(function (el) { el.textContent = "@" + String(S.instagram || "").replace(/^@/, ""); });
  $$("[data-nom-lignes]").forEach(function (el) {
    var attrs = ' data-fit="' + (el.dataset.ratio || 1) + '"' + (el.dataset.max ? ' data-max="' + el.dataset.max + '"' : "");
    el.innerHTML = lignes(S.nom).map(function (l) { return '<span class="ln"' + attrs + "><span>" + esc(l) + "</span></span>"; }).join("");
  });
  $$("[data-horaires]").forEach(function (el) {
    var auj = JOURS[new Date().getDay()];
    el.innerHTML = ORDRE.map(function (j) {
      var p = plages(HOR[j]);
      return '<li class="' + (j === auj ? "is-today" : "") + '"><span>' + j + "</span><span>" +
        (p.length ? p.map(function (x) { return hm(x[0]) + " – " + hm(x[1]); }).join(" · ") : "Fermé") + "</span></li>";
    }).join("");
  });
  var st = statut();
  $$("[data-statut]").forEach(function (el) { el.textContent = st.texte; el.classList.toggle("is-open", st.ouvert); el.classList.add("statut"); });
  $$("[data-marquee]").forEach(function (el) {
    var items = (S.bandeau || []).map(function (t) { return "<span>" + esc(t) + "</span><i aria-hidden=\"true\">" + (el.dataset.marquee || "✦") + "</i>"; }).join("");
    el.innerHTML = '<div class="mq-track"><div class="mq-run">' + items + '</div><div class="mq-run" aria-hidden="true">' + items + "</div></div>";
  });
  $$("[data-insta]").forEach(function (el) {
    el.innerHTML = ((S.photos && S.photos.instagram) || []).map(function (src) {
      return '<a href="' + esc(L.ig) + '" target="_blank" rel="noopener" class="ig-cell"><img src="' + esc(src) + '" alt="Publication Instagram de ' + esc(S.nom) + '" loading="lazy"></a>';
    }).join("");
  });
  $$("[data-avis]").forEach(function (el) {
    el.innerHTML = (S.avis || []).map(function (a, i) {
      return '<figure class="avis rv" style="--d:' + (i * 0.08) + 's"><span class="avis-tag">Avis d’exemple</span><blockquote>« ' + esc(a.texte) +
        ' »</blockquote><figcaption>' + esc(a.auteur) + "</figcaption></figure>";
    }).join("");
  });
  $$("[data-words]").forEach(function (el) {
    var hl = false;
    el.innerHTML = el.textContent.trim().split(/\s+/).map(function (w) {
      var start = w.charAt(0) === "*", end = w.replace(/[.,;:!?»]+$/, "").slice(-1) === "*";
      if (start) hl = true;
      var cls = "w" + (hl ? " hl" : "");
      if (end) hl = false;
      return '<span class="' + cls + '">' + esc(w.replace(/\*/g, "")) + "</span>";
    }).join(" ");
  });

  /* ---------- carrousel ---------- */
  $$("[data-carousel]").forEach(function (car) {
    var items = get(S, car.dataset.carousel) || [];
    if (!items.length) return;
    var media = $(".car-media", car), title = $(".car-title", car), text = $(".car-text", car),
      price = $(".car-price", car), count = $(".car-count", car), ghost = $(".car-ghost", car), dots = $(".car-dots", car);
    media.innerHTML = items.map(function (it, i) { return '<img src="' + esc(it.photo) + '" alt="' + esc(it.nom) + '" ' + (i ? 'loading="lazy"' : "") + ">"; }).join("");
    var imgs = $$("img", media);
    if (dots) dots.innerHTML = items.map(function (it, i) { return '<button type="button" aria-label="' + esc(it.nom) + '"></button>'; }).join("");
    var cur = -1;
    function set(i, dir) {
      i = (i + items.length) % items.length;
      if (i === cur) return;
      var it = items[i];
      imgs.forEach(function (im, k) { im.classList.remove("is-prev", "is-on", "from-left"); if (k === cur) im.classList.add("is-prev"); });
      imgs[i].classList.toggle("from-left", dir < 0);
      imgs[i].classList.add("is-on");
      car.style.setProperty("--c-bg", it.couleur || "");
      car.style.setProperty("--c-ink", it.encre || "");
      car.classList.add("swap");
      setTimeout(function () {
        if (title) title.textContent = it.nom;
        if (text) text.textContent = it.description || "";
        if (price) price.textContent = it.prix || "";
        if (ghost) ghost.textContent = it.nom;
        if (count) count.textContent = String(i + 1).padStart(2, "0") + " / " + String(items.length).padStart(2, "0");
        car.classList.remove("swap");
      }, cur < 0 ? 0 : 260);
      if (dots) $$("button", dots).forEach(function (b, k) { b.setAttribute("aria-current", k === i ? "true" : "false"); });
      cur = i;
    }
    set(0, 1);
    $$(".car-prev", car).forEach(function (b) { b.addEventListener("click", function () { set(cur - 1, -1); }); });
    $$(".car-next", car).forEach(function (b) { b.addEventListener("click", function () { set(cur + 1, 1); }); });
    if (dots) $$("button", dots).forEach(function (b, k) { b.addEventListener("click", function () { set(k, k > cur ? 1 : -1); }); });
    var x0 = null;
    media.addEventListener("pointerdown", function (e) { x0 = e.clientX; });
    media.addEventListener("pointerup", function (e) { if (x0 == null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) set(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); });
    car.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") set(cur + 1, 1); if (e.key === "ArrowLeft") set(cur - 1, -1); });
  });

  /* ---------- texte ajusté à la largeur ---------- */
  function fit() {
    $$("[data-fit]").forEach(function (el) {
      var inner = el.firstElementChild; if (!inner) return;
      el.style.fontSize = "100px";
      var w = inner.getBoundingClientRect().width, target = el.clientWidth * (parseFloat(el.dataset.fit) || 1);
      if (!w) return;
      var max = parseFloat(el.dataset.max) || 1000;
      el.style.fontSize = Math.min(max, (100 * target) / w) + "px";
    });
  }
  fit();
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(fit);
  window.addEventListener("load", fit);
  var rz; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { fit(); frame(); }, 120); });

  /* ---------- chargement ---------- */
  var loader = $("#loader");
  if (loader) {
    if (reduce) loader.remove();
    else {
      var c = $("[data-count]", loader), to = c ? +(c.dataset.count || 100) : 100, t0 = performance.now();
      (function tick(t) { var p = Math.min(1, (t - t0) / 850); if (c) c.textContent = Math.round(p * to); if (p < 1) requestAnimationFrame(tick); })(t0);
      setTimeout(function () { if (loader.parentNode) loader.remove(); }, 2200);
    }
  }

  /* ---------- apparitions au scroll ---------- */
  if (!reduce && "IntersectionObserver" in window) {
    root.classList.add("anim");
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -6% 0px" });
    $$(".rv").forEach(function (el) { io.observe(el); });
  } else $$(".rv").forEach(function (el) { el.classList.add("in"); });

  /* ---------- effets liés au scroll ---------- */
  var pars = $$("[data-par]"), words = $$("[data-words]"), curves = $$("[data-curve]"), grows = $$("[data-grow]");
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  if (reduce) { words.forEach(function (el) { $$(".w", el).forEach(function (w) { w.classList.add("on"); }); }); curves.forEach(function (el) { el.classList.add("is-static"); }); }
  function frame() {
    if (reduce) return;
    var vh = window.innerHeight, vw = window.innerWidth;
    pars.forEach(function (el) {
      var box = el.closest("section,header,footer") || el.parentElement, r = box.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      var c = r.top + r.height / 2 - vh / 2;
      el.style.setProperty("--py", (c * -parseFloat(el.dataset.par)).toFixed(1) + "px");
    });
    words.forEach(function (el) {
      var r = el.getBoundingClientRect(); if (r.bottom < -50 || r.top > vh + 50) return;
      var p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.25), 0, 1);
      var ws = el._w || (el._w = $$(".w", el)), n = Math.round(p * ws.length);
      ws.forEach(function (w, i) { w.classList.toggle("on", i < n); });
    });
    curves.forEach(function (el) {
      var track = el.firstElementChild, r = el.getBoundingClientRect(); if (!track || r.bottom < -50 || r.top > vh + 50) return;
      var p = clamp((vh - r.top) / (vh + r.height), 0, 1), extra = Math.max(0, track.scrollWidth - el.clientWidth);
      var tx = -extra * p;
      track.style.transform = "translate3d(" + tx.toFixed(1) + "px,0,0)";
      var left = r.left + tx;
      Array.prototype.forEach.call(track.children, function (card) {
        var cx = left + card.offsetLeft + card.offsetWidth / 2, d = clamp((cx - vw / 2) / (vw / 2), -1.4, 1.4);
        card.style.transform = "rotateY(" + (-d * 24).toFixed(2) + "deg) scale(" + (1 + Math.abs(d) * 0.14).toFixed(3) + ")";
      });
    });
    grows.forEach(function (el) {
      var r = el.getBoundingClientRect(); if (r.bottom < -50 || r.top > vh + 50) return;
      el.style.setProperty("--g", clamp(1 - (r.top - vh * 0.1) / (vh * 0.75), 0, 1).toFixed(3));
    });
  }
  var ticking = false;
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; frame(); }); } }, { passive: true });
  frame();
  window.addEventListener("load", frame);

  /* ---------- année ---------- */
  $$("[data-annee]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
