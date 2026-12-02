
/* 47 — Image locale ACU */
(function(){
  "use strict";
  const ACU_IMAGE_PREFIX = "mtc_point_image_";

  function byId(id){ return document.getElementById(id); }
  function isPharma(){ return document.documentElement.getAttribute("data-study-domain") === "pharmacology"; }
  function esc(value){
    if(typeof window.escapeHtml === "function") return window.escapeHtml(value);
    return String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#039;");
  }
  function attr(value){
    if(typeof window.escapeAttribute === "function") return window.escapeAttribute(value);
    return esc(value).replace(/`/g,"&#096;");
  }
  function formatPoint(point){
    try{ if(typeof window.formatPointCode === "function") return window.formatPointCode(point); }catch(error){}
    return String(point || "");
  }
  function storageGet(key){ try{ return localStorage.getItem(key) || ""; }catch(error){ return ""; } }
  function storageSet(key, value){ try{ localStorage.setItem(key, value || ""); }catch(error){} }
  function storageRemove(key){ try{ localStorage.removeItem(key); }catch(error){} }
  function getPointImage(point){ return window.MTC_IMAGE_STORE.getImage(ACU_IMAGE_PREFIX, point); }
  function setPointImage(point, value){ window.MTC_IMAGE_STORE.setImage(ACU_IMAGE_PREFIX, point, value); }
  function resizeImageFileToDataUrl(file, callback){
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSize = 900;
        const ratio = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || 1) * ratio));
        const height = Math.max(1, Math.round((img.height || 1) * ratio));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        callback(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => callback(String(reader.result || ""));
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }
  function renderAcuImageBlock(point){
    const img = getPointImage(point);
    const hasImage = Boolean(img);
    const label = formatPoint(point);
    return `
      <section class="acu-image-block ${hasImage ? "has-image" : "is-empty"}" data-acu-image-block="${attr(point)}">
        <div class="acu-image-title">Image locale</div>
        <div class="acu-image-preview">
          ${hasImage ? `<img src="${attr(img)}" alt="Image locale de ${attr(label)}">` : `<span class="acu-image-empty">Aucune image locale</span>`}
        </div>
        <div class="acu-image-actions">
          <label class="acu-image-upload">
            <span>${hasImage ? "Modifier l’image" : "Choisir une image"}</span>
            <input type="file" accept="image/*" data-acu-image-input="${attr(point)}">
          </label>
          <button type="button" data-acu-image-remove="${attr(point)}" ${hasImage ? "" : "disabled"}>Supprimer</button>
        </div>
        <p class="acu-image-note">Image enregistrée localement dans ce navigateur.</p>
      </section>
    `;
  }
  function bindAcuImageBlock(point){
    document.querySelectorAll("[data-acu-image-input]").forEach(input => {
      input.addEventListener("change", () => {
        const file = input.files && input.files[0];
        if(!file) return;
        resizeImageFileToDataUrl(file, dataUrl => {
          setPointImage(point, dataUrl);
          enhanceAcuPanel(point, true);
          document.dispatchEvent(new CustomEvent("mtc-personal-data-modified", {detail:{point, field:"acu_image"}}));
        });
      }, {once:true});
    });
    document.querySelectorAll("[data-acu-image-remove]").forEach(button => {
      button.addEventListener("click", event => {
        event.preventDefault();
        setPointImage(point, "");
        enhanceAcuPanel(point, true);
        document.dispatchEvent(new CustomEvent("mtc-personal-data-modified", {detail:{point, field:"acu_image"}}));
      }, {once:true});
    });
  }
  function enhanceAcuPanel(point, replace){
    if(isPharma()) return;
    const content = byId("pointPanelContent");
    if(!content || !point) return;
    const existing = content.querySelector(".acu-image-block");
    const html = renderAcuImageBlock(point);
    if(existing && replace){
      existing.outerHTML = html;
    }else if(!existing){
      content.insertAdjacentHTML("afterbegin", html);
    }
    bindAcuImageBlock(point);
  }
  function wrapPointOpeners(){
    if(window.__mtcAcuLocalImageWrapped) return;
    window.__mtcAcuLocalImageWrapped = true;
    const previousDirect = window.openPointPanelDirect;
    const previousPanel = window.openPointPanel;
    if(typeof previousDirect === "function"){
      window.openPointPanelDirect = function(point){
        const result = previousDirect.apply(this, arguments);
        setTimeout(() => enhanceAcuPanel(String(point || ""), false), 0);
        return result;
      };
    }
    if(typeof previousPanel === "function"){
      window.openPointPanel = function(point){
        const result = previousPanel.apply(this, arguments);
        setTimeout(() => enhanceAcuPanel(String(point || ""), false), 0);
        return result;
      };
    }
  }

  function init(){
    wrapPointOpeners();
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();

