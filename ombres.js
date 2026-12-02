/* ============================================================
   ombres.js
   Les ombres de l'accueil pour les pages qui n'ont pas celebrate.js (la page du coach) :
   - la bande de halo en bas de l'écran (celle de la grille) ;
   - le grain de papier photo, très léger, posé seulement sur les ombres (cette bande et le halo d'ouverture).
   Même rendu que celebrate.js ; rien d'autre (pas d'objectif du jour, pas de sons).
   ============================================================ */
(function(){
  "use strict";
  const css =
    "html.mtc-grainy #mtcOpeningGlow, html.mtc-grainy .mtc-shade{ -webkit-mask-image:var(--mtc-noise); mask-image:var(--mtc-noise); -webkit-mask-size:160px 160px; mask-size:160px 160px; }" +
    ".mtc-shade{ position:fixed; left:0; right:0; bottom:0; height:16px; pointer-events:none; z-index:9000; background:linear-gradient(to top, var(--shadow-color, #00f) 0%, transparent 100%); opacity:.75; }";
  function add(){
    try{
      if(!document.body || document.getElementById("mtcOmbresStyle")) return;
      const st = document.createElement("style"); st.id = "mtcOmbresStyle"; st.textContent = css; document.head.appendChild(st);
      if(!document.querySelector(".mtc-shade")){
        const sh = document.createElement("div"); sh.className = "mtc-shade"; sh.setAttribute("aria-hidden", "true"); document.body.appendChild(sh);
      }
      // appareils modestes : pas de grain (comme dans celebrate.js)
      const low = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
      if(low || document.documentElement.classList.contains("mtc-grainy")) return;
      const c = document.createElement("canvas"); c.width = c.height = 160;
      const x = c.getContext("2d"), d = x.createImageData(160, 160);
      for(let i = 0; i < d.data.length; i += 4){ d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 150 + Math.random() * 105; }
      x.putImageData(d, 0, 0);
      document.documentElement.style.setProperty("--mtc-noise", "url(" + c.toDataURL() + ")");
      document.documentElement.classList.add("mtc-grainy");
    }catch(e){}
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", add, {once:true}); else add();
})();
