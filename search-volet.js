/* ============================================================
   search-volet.js
   Allège la recherche (points et substances) : à l'écran, le champ de recherche, les réglages actifs en pastilles
   (qu'on retire d'un toucher) et les résultats. Le mode, les champs de recherche, la catégorie, le canal, les filtres
   et « Réinitialiser » sont rangés dans un volet qui s'ouvre avec l'icône à droite du champ.
   Les éléments (identifiants, cases, boutons) ne sont que déplacés : tout le reste du code de la recherche continue de les lire.
   Acupuncture : « Type de point » (sur le canal / hors méridien = points extra, qui gardent leur canal).
   ============================================================ */
(function(){
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"}[c]));

  // ---- Type de point (acupuncture) : sur le canal, ou hors méridien (points extra, feuille EXTRA des données).
  // Un point extra appartient quand même à un ou plusieurs canaux (champ « canal » de sa fiche, par ex. « E / VB / F ») :
  // le choix du canal s'applique à ce champ pour eux : « Tous les points » les montre avec leur canal, « Hors méridien » ne montre qu'eux, « Sur le canal » les écarte.
  const detailsOf = point => { try{ return typeof POINT_DETAILS !== "undefined" ? POINT_DETAILS[point] || null : null; }catch(e){ return null; } };
  const isExtra = point => { const d = detailsOf(point); return !!d && d._source_sheet === "EXTRA"; };
  const onCanal = (point, canal) => { const d = detailsOf(point); return String((d && d.canal) || "").split("/").map(x => x.trim()).includes(canal); };
  const prevCanal = window.pointMatchesCanal;
  if(typeof prevCanal === "function" && !prevCanal.__mtcKind){
    const wrapped = function(point, canal){
      const sel = document.getElementById("mtcPointKind"), kind = sel ? sel.value : "";
      if(kind === "extra") return isExtra(point) && (!canal || onCanal(point, canal));
      if(kind === "canal") return !isExtra(point) && prevCanal.call(this, point, canal);
      // « Tous les points » : un canal choisi montre aussi les points extra qui y passent
      return prevCanal.call(this, point, canal) || (!!canal && isExtra(point) && onCanal(point, canal));
    };
    wrapped.__mtcKind = true;
    try{ window.pointMatchesCanal = wrapped; }catch(e){}
  }
  let kindValue = "";

  const style = document.createElement("style");
  style.id = "mtcVoletStyle";
  style.textContent = [
    ".search-controls > .mtc-chips, .search-controls > .mtc-volet{ grid-column:1 / -1; flex:0 0 100%; width:100%; max-width:100%; box-sizing:border-box; }",
    ".mtc-kwrow{ display:flex; align-items:center; gap:8px; }",
    ".mtc-kwrow{ width:100%; }",
    ".mtc-kwrow input{ flex:1 1 auto; min-width:0; width:auto !important; max-width:none !important; }",
    ".search-controls > label.search-control:has(> .mtc-kwrow){ display:block; width:100%; grid-column:1 / -1; flex:0 0 100%; }",
    ".mtc-vbtn{ position:relative; flex:none; display:inline-flex; align-items:center; justify-content:center; width:34px; height:34px; padding:0 !important; margin:0 !important; background:transparent !important; border:0 !important; box-shadow:none !important; color:var(--text-color); cursor:pointer; }",
    ".mtc-vbtn svg{ width:20px; height:20px; }",
    ".mtc-vbtn.on{ color:var(--shadow-color, var(--text-color)); }",
    // ordinateur : champ plus court, l'icône des réglages juste à côté (au bout d'une barre pleine largeur, elle passait inaperçue)
    "@media (min-width:761px){ .mtc-kwrow{ max-width:520px; } .mtc-vbtn svg{ width:23px; height:23px; } }",
    ".mtc-vbadge{ position:absolute; top:1px; right:0; min-width:15px; height:15px; padding:0 4px; border-radius:999px; background:var(--text-color); color:var(--page-bg); font:800 .62rem/15px 'Archivo', sans-serif; text-align:center; }",
    ".mtc-vbadge:empty{ display:none; }",
    ".mtc-chips{ display:flex; flex-wrap:wrap; gap:6px; margin:8px 0 2px; }",
    ".mtc-chips:empty{ display:none; }",
    ".mtc-chip{ max-width:100%; display:inline-flex; align-items:center; gap:6px; padding:3px 6px 3px 11px; border:1px solid var(--text-color); border-radius:999px; background:transparent; color:var(--text-color); font:700 .72rem/1.3 'Archivo', sans-serif; letter-spacing:.02em; cursor:pointer; }",
    ".mtc-chip i{ font-style:normal; display:inline-flex; width:16px; height:16px; align-items:center; justify-content:center; font-size:.95rem; line-height:1; }",
    ".mtc-volet{ margin:10px 0 4px; padding:10px 0 8px; border-top:1px solid color-mix(in srgb, var(--text-color) 35%, transparent); border-bottom:1px solid color-mix(in srgb, var(--text-color) 35%, transparent); }",
    ".mtc-volet[hidden]{ display:none; }",
    ".mtc-volet-head{ display:flex; justify-content:space-between; align-items:baseline; margin:0 0 8px; font:800 .72rem/1.3 'Archivo', sans-serif; letter-spacing:.09em; text-transform:uppercase; }",
    ".mtc-volet-foot{ display:flex; justify-content:flex-end; margin-top:10px; }",
    ".mtc-volet-foot button, .mtc-volet-head button{ background:transparent !important; border:0 !important; box-shadow:none !important; padding:2px 0 !important; color:var(--shadow-color, var(--text-color)); font:800 .72rem/1.3 'Archivo', sans-serif; letter-spacing:.09em; text-transform:uppercase; cursor:pointer; }",
    ".mtc-volet .search-actions{ margin:10px 0 0; }"
  ].join("\n");
  document.head.appendChild(style);

  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';

  function count(content){
    const c = content.querySelector("#advancedSearchResults .search-result-count");
    const m = c && /\d+/.exec(c.textContent);
    return m ? Number(m[0]) : null;
  }
  // les réglages qui ne sont pas à leur valeur de départ : une pastille chacun
  function chips(volet){
    const out = [];
    const mode = volet.querySelector('.srm button[aria-pressed="true"]');
    if(mode && mode.dataset.m && mode.dataset.m !== "tous"){
      out.push({t:mode.textContent.replace(/\s+/g, " ").trim(), clear(){ const b = volet.querySelector('.srm button[data-m="tous"]'); if(b) b.click(); }});
    }
    const boxes = [...volet.querySelectorAll(".search-scope-options input[type=checkbox]")];
    const on = boxes.filter(b => b.checked).length;
    if(boxes.length && on < boxes.length){
      out.push({t:"Champs : " + on + " sur " + boxes.length, clear(){ boxes.forEach(b => { b.checked = true; }); boxes[0].dispatchEvent(new Event("change", {bubbles:true})); }});
    }
    volet.querySelectorAll("select").forEach(sel => {
      if(sel.value){ const o = sel.options[sel.selectedIndex]; out.push({t:o ? o.textContent.trim() : sel.value, clear(){ sel.value = ""; sel.dispatchEvent(new Event("change", {bubbles:true})); }}); }
    });
    volet.querySelectorAll("details.pharma-filter-details").forEach(d => {
      const checked = [...d.querySelectorAll("input[type=checkbox]:checked")];
      if(checked.length){
        const title = d.querySelector(".pharma-filter-summary-title");
        const name = title ? title.firstChild && title.firstChild.nodeType === 3 ? title.firstChild.nodeValue.trim() : title.textContent.replace(/\(\d+\)/, "").trim() : "Filtre";
        out.push({t:name + " (" + checked.length + ")", clear(){ checked.forEach(b => { b.checked = false; }); checked[0].dispatchEvent(new Event("change", {bubbles:true})); }});
      }
    });
    const corr = [...volet.querySelectorAll(".search-correspondence-control input[type=checkbox]:checked")];
    if(corr.length){
      out.push({t:"Correspondances (" + corr.length + ")", clear(){ corr.forEach(b => { b.checked = false; }); corr[0].dispatchEvent(new Event("change", {bubbles:true})); }});
    }
    return out;
  }

  function enhance(){
    const content = $("advancedSearchPanelContent");
    if(!content) return;
    const controls = content.querySelector(".search-controls:not([data-mtc-volet])");
    if(!controls) return;
    const input = controls.querySelector("#advancedSearchKeywords, #pharmaSearchKeywords");
    const kwLabel = input && input.closest("label");
    if(!input || !kwLabel || kwLabel.parentElement !== controls) return;
    controls.dataset.mtcVolet = "1";

    // champ + icône des réglages
    const row = document.createElement("div"); row.className = "mtc-kwrow";
    input.parentNode.insertBefore(row, input); row.appendChild(input);
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "mtc-vbtn"; btn.title = "Réglages de la recherche"; btn.setAttribute("aria-label", "Réglages de la recherche"); btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = ICON + '<span class="mtc-vbadge"></span>';
    row.appendChild(btn);

    // le volet : tout le reste (mode, champs, catégorie, canal, filtres, réinitialiser, texte d'aide)
    const volet = document.createElement("div"); volet.className = "mtc-volet"; volet.hidden = true;
    volet.innerHTML = '<div class="mtc-volet-head"><span>Réglages</span><button type="button" data-volet="close">Fermer</button></div>';
    // « Mot-clé » (et son « ? » d'exemples) n'a pas besoin d'être au-dessus du champ : il passe dans le volet
    const kwTitle = kwLabel.querySelector(":scope > span");
    if(kwTitle) volet.appendChild(kwTitle);
    const intro = content.querySelector(":scope > p.stats-intro");
    if(intro) volet.appendChild(intro);
    [...controls.children].forEach(el => { if(el !== kwLabel) volet.appendChild(el); });
    const actions = content.querySelector(":scope > .search-actions");
    if(actions) volet.appendChild(actions);
    const foot = document.createElement("div"); foot.className = "mtc-volet-foot"; foot.innerHTML = '<button type="button" data-volet="close"></button>';
    volet.appendChild(foot);

    const chipsEl = document.createElement("div"); chipsEl.className = "mtc-chips";
    controls.appendChild(chipsEl);
    controls.appendChild(volet);

    // acupuncture : « Type de point » (sur le canal / hors méridien), juste après le canal
    const canal = volet.querySelector("#advancedSearchCanal");
    if(canal && canal.closest("label")){
      const lab = document.createElement("label"); lab.className = "search-control";
      lab.innerHTML = '<span class="search-control-label">Type de point</span><select id="mtcPointKind"><option value="">Tous les points</option><option value="canal">Sur le canal</option><option value="extra">Hors méridien (points extra)</option></select>';
      canal.closest("label").insertAdjacentElement("afterend", lab);
      const kind = lab.querySelector("select"); kind.value = kindValue;
      kind.addEventListener("change", () => { kindValue = kind.value; if(typeof window.renderAdvancedSearchResults === "function") window.renderAdvancedSearchResults(); });
    }

    let list = [];
    function refresh(){
      list = chips(volet);
      chipsEl.innerHTML = list.map((c, i) => '<span class="mtc-chip" data-i="' + i + '" role="button" tabindex="0">' + esc(c.t) + '<i data-x="' + i + '" title="Retirer" aria-label="Retirer">×</i></span>').join("");
      const badge = btn.querySelector(".mtc-vbadge"); badge.textContent = list.length ? String(list.length) : "";
      btn.classList.toggle("on", list.length > 0);
      const n = count(content);
      foot.querySelector("button").textContent = n == null ? "Voir les résultats" : "Voir " + n + (n > 1 ? " résultats" : " résultat");
    }
    const setOpen = open => { volet.hidden = !open; btn.setAttribute("aria-expanded", String(open)); if(!open) refresh(); };
    btn.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); setOpen(volet.hidden); });
    volet.addEventListener("click", e => { if(e.target.closest("[data-volet=close]")){ e.preventDefault(); setOpen(false); } });
    chipsEl.addEventListener("click", e => {
      const x = e.target.closest("[data-x]");
      if(x){ const c = list[Number(x.dataset.x)]; if(c) c.clear(); setTimeout(refresh, 30); return; }
      if(e.target.closest(".mtc-chip")) setOpen(true);
    });
    // à chaque réglage touché, ou nouveau résultat : pastilles et compteur se remettent à jour
    const later = () => setTimeout(refresh, 30);
    volet.addEventListener("change", later); volet.addEventListener("click", later); input.addEventListener("input", later);
    const results = content.querySelector("#advancedSearchResults");
    if(results) new MutationObserver(later).observe(results, {childList:true});
    refresh();
  }

  function watch(){
    const panel = $("advancedSearchPanel");
    if(!panel){ document.addEventListener("DOMContentLoaded", watch, {once:true}); return; }
    let queued = false;
    new MutationObserver(() => { if(queued) return; queued = true; Promise.resolve().then(() => { queued = false; try{ enhance(); }catch(e){} }); })
      .observe(panel, {childList:true, subtree:true});
    try{ enhance(); }catch(e){}
  }
  watch();
})();
