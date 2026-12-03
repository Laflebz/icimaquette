/* Studio ICI — « Contactez-nous » : la demande guidée en cinq étapes.
   Indicateur d'étapes inspiré de « Segmented Progress Pill Stepper » (shadcnspace, 21st.dev),
   porté sans React ni motion : piste à segments, pastille qui glisse vers l'étape en cours,
   étiquettes cliquables pour revenir en arrière, contenu qui change en fondu, Retour / Continuer.

   Envoi : le site n'a pas de serveur. Deux cas, sans rien changer ailleurs :
   - si <form id="form"> reçoit un attribut action="https://…" (Formspree, Web3Forms…), la demande
     y est envoyée en POST avec TOUS les champs (voir README) ;
   - sinon, la messagerie du visiteur s'ouvre avec un e-mail prêt à envoyer (mailto:), adressé à
     l'adresse de data-mail. Une pièce jointe (le logo) ne peut pas passer par ces deux voies :
     on demande le logo en réponse à l'e-mail. */
(function(){
  "use strict";
  var form = document.getElementById("form"); if (!form) return;
  var steps = Array.prototype.slice.call(form.querySelectorAll(".st-step")), N = steps.length;
  var labels = Array.prototype.slice.call(form.querySelectorAll(".st-labels button"));
  var back = document.getElementById("stBack"), next = document.getElementById("stNext"), send = document.getElementById("stSend");
  var err = document.getElementById("stError"), countEl = document.getElementById("stCount"), nameEl = document.getElementById("stName");
  var done = document.getElementById("ctDone"), recap = document.getElementById("recap");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cur = 0, reached = 0;
  form.style.setProperty("--st-n", N);

  function $(id){ return document.getElementById(id); }
  function val(name){ var el = form.elements[name]; if (!el) return ""; if (el.length && !el.tagName){ var out = []; Array.prototype.forEach.call(el, function(i){ if (i.checked) out.push(i.value); }); return out; } if (el.type === "checkbox") return el.checked ? el.value : ""; return (el.value || "").trim(); }

  /* ---- l'indicateur ---- */
  function show(i, focus){
    var prev = cur; cur = i; reached = Math.max(reached, i);
    steps.forEach(function(s, k){
      if (k === i){ s.hidden = false; s.classList.remove("st-out"); s.classList.add("st-in"); requestAnimationFrame(function(){ s.classList.remove("st-in"); }); }
      else s.hidden = true;
    });
    form.style.setProperty("--st-i", i);
    labels.forEach(function(b, k){
      b.classList.toggle("is-done", k < i); b.disabled = k > reached;
      if (k === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    countEl.textContent = "Étape " + (i + 1) + " sur " + N;
    nameEl.textContent = steps[i].getAttribute("data-title");
    back.disabled = i === 0;
    next.hidden = i === N - 1; send.hidden = i !== N - 1;
    err.textContent = "";
    if (i === 2 && !val("apercu_nom") && val("commerce")) $("f-apname").value = val("commerce");
    if (i === N - 1) buildRecap();
    if (focus){ var t = steps[i].querySelector("input:not([type=hidden]),textarea,.recap"); if (t && i !== N - 1) t.focus({preventScroll: true}); form.scrollIntoView({behavior: reduce ? "auto" : "smooth", block: "start"}); }
    return prev;
  }
  labels.forEach(function(b, k){ b.addEventListener("click", function(){ if (k <= reached && (k <= cur || check(cur))) show(k, true); }); });
  back.addEventListener("click", function(){ if (cur > 0) show(cur - 1, true); });
  next.addEventListener("click", function(){ if (check(cur)) show(cur + 1, true); });

  /* ---- vérifications, en mots simples ---- */
  function fail(msg, el){ err.textContent = msg; if (el){ el.setAttribute("aria-invalid", "true"); el.focus(); el.addEventListener("input", function f(){ el.removeAttribute("aria-invalid"); el.removeEventListener("input", f); }); } return false; }
  function check(i){
    err.textContent = "";
    if (i === 0){
      var mail = val("email"), tel = val("telephone").replace(/[^\d+]/g, "");
      if (!val("nom")) return fail("Indiquez votre prénom et votre nom, pour que nous sachions qui vous êtes.", $("f-name"));
      if (!mail && !tel) return fail("Laissez-nous un e-mail ou un numéro de téléphone pour que nous puissions vous répondre.", $("f-mail"));
      if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return fail("Cette adresse e-mail semble incomplète : vérifiez le @ et la fin (.fr, .com…).", $("f-mail"));
      if (tel && tel.replace(/\D/g, "").length < 9) return fail("Ce numéro de téléphone semble trop court.", $("f-phone"));
    }
    return true;
  }

  /* ---- aperçu offert ---- */
  var ap = $("f-apercu"), apBox = $("apBox"), cnone = $("f-cnone");
  function syncAp(){ apBox.hidden = !ap.checked; }
  ap.addEventListener("change", syncAp); syncAp();
  function syncCol(){ ["f-c1", "f-c2"].forEach(function(id){ $(id).disabled = cnone.checked; $(id).parentNode.classList.toggle("off", cnone.checked); }); }
  cnone.addEventListener("change", syncCol); syncCol();

  /* ---- ce qui part : chaque champ, dans l'ordre du formulaire ---- */
  function gather(){
    var rows = [
      ["Prénom et nom", val("nom")], ["Commerce ou événement", val("commerce")], ["Activité", val("activite")], ["Ville", val("ville")],
      ["E-mail", val("email")], ["Téléphone", val("telephone")],
      ["Besoins", val("besoins").join(" ; ")], ["Budget par mois", val("budget")],
      ["Aperçu offert", ap.checked ? "Oui" : "Non"]
    ];
    if (ap.checked){
      rows.push(["Aperçu : nom à afficher", val("apercu_nom")], ["Aperçu : logo", val("apercu_logo")],
        ["Aperçu : couleurs", cnone.checked ? "Je ne sais pas encore" : $("f-c1").value.toUpperCase() + " et " + $("f-c2").value.toUpperCase()]);
    }
    rows.push(["Message", val("message")], ["Recontact préféré", val("contact_prefere")]);
    return rows;
  }
  function esc(t){ var d = document.createElement("div"); d.textContent = t; return d.innerHTML; }
  function buildRecap(){
    var html = "", map = {0: ["Prénom et nom", "Commerce ou événement", "Activité", "Ville", "E-mail", "Téléphone"], 1: ["Besoins", "Budget par mois"], 2: ["Aperçu offert", "Aperçu : nom à afficher", "Aperçu : logo", "Aperçu : couleurs"], 3: ["Message", "Recontact préféré"]};
    var rows = gather(), byLabel = {}; rows.forEach(function(r){ byLabel[r[0]] = r[1]; });
    [0, 1, 2, 3].forEach(function(k){
      html += '<div class="rc"><div class="rc-h"><b>' + esc(steps[k].getAttribute("data-title")) + '</b><button type="button" class="rc-edit" data-k="' + k + '">Modifier</button></div>';
      map[k].forEach(function(l){ if (!(l in byLabel)) return; var v = byLabel[l]; if (l === "Besoins" && v) v = v.split(" ; ").map(esc).join("<br>"); else v = esc(v); html += "<dt>" + esc(l) + "</dt><dd>" + (v || '<span class="rc-empty">non précisé</span>') + "</dd>"; });
      html += "</div>";
    });
    recap.innerHTML = html;
    Array.prototype.forEach.call(recap.querySelectorAll(".rc-edit"), function(b){ b.addEventListener("click", function(){ show(+b.getAttribute("data-k"), true); }); });
  }
  function asText(rows){ return rows.filter(function(r){ return r[1]; }).map(function(r){ return r[0] + " : " + r[1]; }).join("\n"); }

  /* ---- envoi ---- */
  form.addEventListener("submit", function(e){
    e.preventDefault();
    if (cur !== N - 1){ if (check(cur)) show(cur + 1, true); return; }
    if (!check(0)){ show(0, true); check(0); return; }
    var rows = gather(), who = val("nom"), subject = "Demande de " + who + (val("commerce") ? " (" + val("commerce") + ")" : "") + " · Studio ICI";
    var action = form.getAttribute("action");
    if (action && /^https?:/i.test(action)){
      var fd = new FormData();
      fd.append("_subject", subject);
      rows.forEach(function(r){ fd.append(r[0], r[1]); });
      if (val("email")) fd.append("_replyto", val("email"));
      send.disabled = true; send.textContent = "Envoi…";
      fetch(action, {method: "POST", body: fd, headers: {"Accept": "application/json"}}).then(function(res){
        window.__studioDemande = {mode: "post", url: action, rows: rows, status: res.status};
        if (!res.ok) throw new Error(res.status);
        finish("Votre demande est bien partie.");
      }).catch(function(){
        err.textContent = "L'envoi n'a pas abouti. Réessayez dans un instant, ou écrivez directement à l'adresse indiquée plus haut.";
      }).then(function(){ send.disabled = false; send.textContent = "Envoyer ma demande →"; });
      return;
    }
    var to = form.getAttribute("data-mail") || "", body = asText(rows);
    var href = "mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    window.__studioDemande = {mode: "mailto", url: href, rows: rows};
    try{ window.location.href = href; }catch(x){}
    finish("Votre messagerie s'ouvre avec la demande prête à envoyer : il ne reste qu'à appuyer sur « Envoyer ». Si rien ne s'est ouvert, copiez ce texte et envoyez-le à " + to + " :", body);
  });
  function finish(how, text){
    var first = val("nom").split(" ")[0];
    $("doneTitle").textContent = "Merci" + (first ? " " + first : "") + " !";
    $("doneText").textContent = "Nous vous répondons par mail sous 24 h." + (ap.checked ? " Avec votre aperçu offert." : "");
    var h = $("doneHow"); h.textContent = how;
    if (text){ var ta = document.createElement("textarea"); ta.readOnly = true; ta.value = text; ta.rows = 8; ta.className = "done-text"; ta.setAttribute("aria-label", "Votre demande, en texte"); h.appendChild(ta); }
    form.hidden = true; done.hidden = false; done.focus();
  }
  $("doneAgain").addEventListener("click", function(){ done.hidden = true; form.hidden = false; form.reset(); syncAp(); syncCol(); reached = 0; show(0, true); });

  window.StudioDemande = {
    preset: function(o){ if (o && o.apercu){ ap.checked = true; syncAp(); } },
    gather: gather
  };
  show(0, false);
})();
