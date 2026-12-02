/* === PHARMA Bucket 4 : fiches des substances médicinales ===
   Réutilise le panneau latéral existant, sans modifier les fiches ACU.
   En PHARMA, les tuiles trouvées peuvent ouvrir une fiche plante. */
(function(){
  "use strict";

  const HANZI_STORAGE_PREFIX = "mtc_pharma_herb_hanzi_";
  const ESPRIT_STORAGE_PREFIX = "mtc_pharma_herb_esprit_";
  const NOTES_STORAGE_PREFIX = "mtc_pharma_herb_notes_";
  const ASSOCIATIONS_STORAGE_PREFIX = "mtc_pharma_herb_associations_";
  const FORMULES_STORAGE_PREFIX = "mtc_pharma_herb_formules_";
  const VS_STORAGE_PREFIX = "mtc_pharma_herb_vs_";
  const PRECAUTION_STORAGE_PREFIX = "mtc_pharma_herb_precaution_";
  const SYNONYMES_STORAGE_PREFIX = "mtc_pharma_herb_synonymes_";
  const SYNTHESE_STORAGE_PREFIX = "mtc_pharma_herb_synthese_";
  const INGREDIENTS_STORAGE_PREFIX = "mtc_pharma_herb_ingredients_";
  const RECHERCHES_MODERNES_STORAGE_PREFIX = "mtc_pharma_herb_recherches_modernes_";
  const INDICATIONS_STORAGE_PREFIX = "mtc_pharma_herb_indications_";
  const CONTRE_INDICATIONS_STORAGE_PREFIX = "mtc_pharma_herb_contre_indications_";
  const PREPARATION_STORAGE_PREFIX = "mtc_pharma_herb_preparation_";
  const IMAGE_STORAGE_PREFIX = "mtc_pharma_herb_image_";
  let currentOpenHerbId = "";

  function isPharmaDomain(){
    return document.documentElement.getAttribute("data-study-domain") === "pharmacology";
  }

  function byId(id){
    return document.getElementById(id);
  }

  function escapeHtml(value){
    return String(value ?? "")
      .replace(/&/g,"&amp;")
      .replace(/</g,"&lt;")
      .replace(/>/g,"&gt;")
      .replace(/"/g,"&quot;")
      .replace(/'/g,"&#039;");
  }

  function escapeAttribute(value){
    return escapeHtml(value).replace(/`/g,"&#096;");
  }

  function titleCasePinyin(value){
    return String(value || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(word => word.charAt(0).toLocaleUpperCase("fr-FR") + word.slice(1).toLocaleLowerCase("fr-FR"))
      .join(" ");
  }

  function getHerbById(herbId){
    return (Array.isArray(window.PHARMA_HERBS) ? window.PHARMA_HERBS : [])
      .find(herb => herb && herb.id === herbId) || null;
  }

  function containsCjk(value){
    return /[\u3400-\u9fff]/.test(String(value || ""));
  }

  function getHerbLabel(herb){
    const preferred = herb?.pinyin && !containsCjk(herb.pinyin) ? herb.pinyin : "";
    const fallback = herb?.pinyinSansTons && !containsCjk(herb.pinyinSansTons) ? herb.pinyinSansTons : "";
    return titleCasePinyin(preferred || fallback || herb?.nom || herb?.code || herb?.id || "");
  }

  function getPinyinToneClass(word){
    const toneMap = {
      tone1:"āēīōūǖĀĒĪŌŪǕ",
      tone2:"áéíóúǘÁÉÍÓÚǗ",
      tone3:"ǎěǐǒǔǚǍĚǏǑǓǙ",
      tone4:"àèìòùǜÀÈÌÒÙǛ"
    };

    for(const [cls, chars] of Object.entries(toneMap)){
      if([...String(word || "")].some(ch => chars.includes(ch))) return cls;
    }

    return "tone5";
  }

  function colorizePharmaPinyin(value){
    const words = String(value || "").split(/\s+/).filter(Boolean);
    if(!words.length) return "";

    return words.map(word => `<span class="${getPinyinToneClass(word)}">${escapeHtml(word)}</span>`).join(" ");
  }

  function getMissingDetailedFields(herb){
    if(!herb) return [];

    const checks = [
      ["nature", herb.nature],
      ["saveur", herb.saveur],
      ["tropisme", herb.tropisme],
      ["posologie", herb.posologie],
      ["actions", Array.isArray(herb.actions) ? herb.actions.filter(Boolean).join(" ") : herb.actions]
    ];

    return checks
      .filter(([, value]) => !normalizeMultiline(value))
      .map(([field]) => field);
  }

  function renderIncompleteNotice(herb){
    const missing = Array.isArray(herb?.incompleteFields) && herb.incompleteFields.length
      ? herb.incompleteFields
      : getMissingDetailedFields(herb);

    if(!herb?.missingDetailedSheet && !missing.length) return "";

    const label = missing.length
      ? `Fiche encore partielle : ${escapeHtml(missing.join(", "))}.`
      : "Fiche encore partielle.";

    return `<p class="pharma-incomplete-notice">${label}</p>`;
  }

  function getStoredValue(prefix, herbId){
    try{
      const value = localStorage.getItem(prefix + herbId);
      return value === null ? null : value;
    }catch(error){
      return null;
    }
  }

  function setStoredValue(prefix, herbId, value){
    try{
      localStorage.setItem(prefix + herbId, String(value ?? ""));
    }catch(error){
      /* Si localStorage est indisponible, l'édition reste simplement non persistante. */
    }
  }

  function getHerbHanzi(herb){
    if(!herb) return "";
    // Le hanzi est désormais une donnée globale officielle du jeu.
    // On le lit donc en priorité depuis la base publiée, pour éviter
    // qu’un ancien import local vide masque le hanzi officiel.
    const official = String(herb.hanzi || "").trim();
    if(official) return official;
    const stored = getStoredValue(HANZI_STORAGE_PREFIX, herb.id);
    return stored !== null ? stored : "";
  }

  function getHerbEsprit(herb){
    const stored = getStoredValue(ESPRIT_STORAGE_PREFIX, herb.id);
    return stored !== null ? stored : (herb.esprit || "");
  }

  function getHerbNotes(herb){
    const stored = getStoredValue(NOTES_STORAGE_PREFIX, herb.id);
    return stored !== null ? stored : "";
  }

  // associations : celles de la fiche (importée ou notée), puis les lignes publiées qui n'y sont pas encore
  function getHerbAssociations(herb){
    const stored = getStoredValue(ASSOCIATIONS_STORAGE_PREFIX, herb.id);
    const published = normalizeMultiline(herb.associations || herb.association || "");
    if(stored === null || !published) return stored !== null ? stored : published;
    const flatLine = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    const have = flatLine(stored);
    const extra = published.split("\n").filter(line => { const k = flatLine(line); return !k || !have.includes(k); }).join("\n").replace(/\n{3,}/g, "\n\n").trim();
    return extra ? normalizeMultiline(stored) + "\n\n" + extra : stored;
  }
  window.mtcHerbAssociations = herb => herb ? getHerbAssociations(herb) : "";

  function getHerbVs(herb){
    const stored = getStoredValue(VS_STORAGE_PREFIX, herb.id);
    return stored !== null ? stored : (herb.vs || herb.comparaison || herb.compare || "");
  }

  function getHerbFormules(herb){
    const stored = getStoredValue(FORMULES_STORAGE_PREFIX, herb.id);
    return stored !== null ? stored : (herb.formules || herb.formulas || "");
  }

  // précaution : celle de la fiche (importée ou notée) puis celle des corrections publiées ; « Aucune. » s'efface devant l'autre
  function getHerbPrecaution(herb){
    const stored = getStoredValue(PRECAUTION_STORAGE_PREFIX, herb.id);
    const published = normalizeMultiline(herb.precaution || herb.precautions || "");
    if(stored === null) return published;
    const none = value => /^\s*-?\s*aucune?(\s+précaution\s+particulière)?\s*\.?\s*$/i.test(value || "");
    const local = normalizeMultiline(stored);
    if(!published || none(published)) return local;
    if(!local || none(local)) return published;
    const merged = mergeStaticAndLocal(local, published);
    return merged === local + "\n\n" + published ? local + "\n" + published : merged;
  }
  window.mtcHerbPrecaution = herb => herb ? getHerbPrecaution(herb) : "";

  function getHerbSynonymes(herb){
    const stored = getStoredValue(SYNONYMES_STORAGE_PREFIX, herb.id);
    return stored !== null ? stored : (herb.synonymes || herb.synonyms || herb.noms_alternatifs || "");
  }

  function getHerbSynthese(herb){
    const stored = getStoredValue(SYNTHESE_STORAGE_PREFIX, herb.id);
    return stored !== null ? stored : (herb.synthese || herb.synthèse || "");
  }

  function getHerbIngredients(herb){
    const stored = getStoredValue(INGREDIENTS_STORAGE_PREFIX, herb.id);
    return stored !== null ? stored : (herb.ingredients || herb.ingrédients || "");
  }

  function getHerbRecherchesModernes(herb){
    const stored = getStoredValue(RECHERCHES_MODERNES_STORAGE_PREFIX, herb.id);
    return stored !== null ? stored : (herb.recherches_modernes || herb.recherche_moderne || herb.modern_research || "");
  }

  function mergeStaticAndLocal(staticValue, localValue){
    const staticText = normalizeMultiline(staticValue);
    const localText = normalizeMultiline(localValue);
    if(!staticText) return localText;
    if(!localText) return staticText;
    const normalize = value => String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("fr-FR")
      .replace(/\s+/g, " ")
      .trim();
    const staticKey = normalize(staticText);
    const localKey = normalize(localText);
    if(staticKey === localKey || staticKey.includes(localKey)) return staticText;
    if(localKey.includes(staticKey)) return localText;
    const flatLine = value => normalize(value).replace(/[^a-z0-9]+/g, "");
    const haveLocal = flatLine(localText);
    const missing = staticText.split("\n").filter(line => { const k = flatLine(line); return k && !haveLocal.includes(k); }).join("\n").trim();
    return missing ? `${missing}\n\n${localText}` : localText;
  }

  function getMergedStoredOrStatic(prefix, herb, staticValue){
    const stored = getStoredValue(prefix, herb.id);
    return stored !== null ? mergeStaticAndLocal(staticValue, stored) : normalizeMultiline(staticValue);
  }

  function getHerbIndicationsLocales(herb){
    return getMergedStoredOrStatic(INDICATIONS_STORAGE_PREFIX, herb, herb.indications || herb.indications_locales || herb.indications_complementaires || "");
  }

  function getHerbContreIndicationsLocales(herb){
    return getMergedStoredOrStatic(CONTRE_INDICATIONS_STORAGE_PREFIX, herb, herb.contre_indications || herb.contraindications || herb.contre_indications_locales || herb.contraindications_locales || "");
  }

  function getHerbPreparationLocale(herb){
    return getMergedStoredOrStatic(PREPARATION_STORAGE_PREFIX, herb, herb.preparation || herb.préparation || herb.preparation_locale || herb.preparation_complementaire || "");
  }

  function normalizeMultiline(value){
    return String(value || "").replace(/\r\n/g,"\n").replace(/\r/g,"\n").trim();
  }

  function renderValue(value){
    const text = normalizeMultiline(value);
    if(!text) return "";
    return escapeHtml(text).replace(/\n/g,"<br>");
  }

  function renderList(values){
    const items = Array.isArray(values)
      ? values.map(item => normalizeMultiline(item)).filter(Boolean)
      : [];

    if(!items.length) return "";

    return `<ul class="pharma-field-list">${items.map(item => `<li>${renderValue(item)}</li>`).join("")}</ul>`;
  }

  function getHerbImage(herb){
    return window.MTC_IMAGE_STORE.getImage(IMAGE_STORAGE_PREFIX, herb.id) || "";
  }

  function setHerbImage(herbId, value){
    window.MTC_IMAGE_STORE.setImage(IMAGE_STORAGE_PREFIX, herbId, value || "");
  }

  // photos libres (Wikimedia Commons, pharma-photos.js) : plusieurs par substance, chacun·e choisit la sienne (gardée dans ce navigateur)
  const PHOTO_CHOICE_PREFIX = "mtc_pharma_photo_choice_";
  // photos libres : pour l'instant seulement sur les appareils en mode admin (?admin=1 mémorisé)
  function photosEnabled(){
    try{ return localStorage.getItem("mtc_admin") === "1" || new URLSearchParams(location.search).get("admin") === "1"; }catch(e){ return false; }
  }
  function herbPhotos(id){ if(!photosEnabled()) return []; const list = window.MTC_PHARMA_PHOTOS && window.MTC_PHARMA_PHOTOS[id]; return Array.isArray(list) ? list : []; }
  function chosenPhotoIndex(id){
    const list = herbPhotos(id); let page = null;
    try{ page = localStorage.getItem(PHOTO_CHOICE_PREFIX + id); }catch(e){}
    const i = list.findIndex(p => p.page === page);
    return i >= 0 ? i : 0;
  }
  function photoCreditHtml(photo){
    return `${escapeHtml(photo.label ? photo.label + " · " : "")}Photo : ${escapeHtml(photo.author || "auteur inconnu")} · <a href="${escapeAttribute(photo.licenseUrl || photo.page)}" target="_blank" rel="noopener">${escapeHtml(photo.license)}</a> · <a href="${escapeAttribute(photo.page)}" target="_blank" rel="noopener">Wikimedia Commons</a>`;
  }
  window.mtcChoosePharmaPhoto = function(id, i){
    const list = herbPhotos(id), photo = list[i]; if(!photo) return;
    try{ localStorage.setItem(PHOTO_CHOICE_PREFIX + id, photo.page); }catch(e){}
    document.querySelectorAll(`[data-pharma-image-block="${CSS.escape(id)}"]`).forEach(block => {
      const img = block.querySelector(".pharma-image-preview img"); if(img) img.src = photo.thumb;
      const credit = block.querySelector(".pharma-photo-credit"); if(credit) credit.innerHTML = photoCreditHtml(photo);
      block.querySelectorAll("[data-pharma-photo-choice]").forEach(b => b.classList.toggle("on", +b.dataset.pharmaPhotoChoice === i));
    });
  };

  function renderImageBlock(herb){
    const local = getHerbImage(herb);
    // sans image perso : photo libre choisie (la première par défaut), avec auteur et licence
    const photos = local ? [] : herbPhotos(herb.id);
    const pick = photos.length ? chosenPhotoIndex(herb.id) : -1;
    const photo = photos[pick] || null;
    const img = local || (photo && photo.thumb);
    const hasImage = Boolean(img);
    const credit = photo ? `<p class="pharma-photo-credit">${photoCreditHtml(photo)}</p>` +
      (photos.length > 1 ? `<div class="pharma-photo-choices" aria-label="Choisir une autre photo">${photos.map((p, i) =>
        `<button type="button" class="pharma-photo-choice${i === pick ? " on" : ""}" data-pharma-photo-choice="${i}" title="Photo ${i + 1} : ${escapeAttribute(p.label || "")}" onclick="event.preventDefault(); event.stopPropagation(); window.mtcChoosePharmaPhoto('${escapeAttribute(herb.id)}', ${i})"><img src="${escapeAttribute(p.thumb)}" alt="" loading="lazy"></button>`).join("")}</div>` : "") : "";
    return `
      <section class="pharma-image-block ${hasImage ? "has-image" : "is-empty"}${photo ? " has-photo" : ""}" data-pharma-image-block="${escapeAttribute(herb.id)}">
        <div class="pharma-image-title">Image locale</div>
        <div class="pharma-image-preview">
          ${hasImage ? `<img src="${escapeAttribute(img)}" alt="${photo ? "Photo" : "Image locale"} de ${escapeAttribute(getHerbLabel(herb))}" loading="lazy">` : `<span class="pharma-image-empty">Aucune image locale</span>`}
        </div>
        ${credit}
        <div class="pharma-image-actions">
          <label class="pharma-image-upload">
            <span>${hasImage ? "Modifier l’image" : "Choisir une image"}</span>
            <input type="file" accept="image/*" data-pharma-image-input="${escapeAttribute(herb.id)}">
          </label>
          <button type="button" data-pharma-image-remove="${escapeAttribute(herb.id)}" ${local ? "" : "disabled"}>Supprimer</button>
        </div>
        <p class="pharma-image-note">Image enregistrée localement dans ce navigateur.</p>
      </section>
    `;
  }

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

  function renderInfoSection(title, value){
    let rendered = "";

    if(Array.isArray(value)){
      rendered = renderList(value);
    }else{
      rendered = renderValue(value);
    }

    if(!rendered) return "";

    return `
      <details class="point-info-section pharma-info-section" open>
        <summary>${escapeHtml(title)}</summary>
        <div>${rendered}</div>
      </details>
    `;
  }

  function getDisplayFieldLabels(field, herb, fallback){
    if(typeof window.getPharmaDisplayFieldLabels === "function"){
      return window.getPharmaDisplayFieldLabels(field, herb, fallback);
    }
    return normalizeMultiline(fallback || "");
  }

  function renderEditableBlock({title, value, placeholder, field}){
    return `
      <section class="pharma-editable-block pharma-editable-${escapeAttribute(field)}">
        <div class="pharma-editable-title">${escapeHtml(title)}</div>
        <textarea
          class="pharma-editable-textarea"
          data-pharma-edit-field="${escapeAttribute(field)}"
          placeholder="${escapeAttribute(placeholder || "")}">${escapeHtml(value || "")}</textarea>
      </section>
    `;
  }

  function herbAssistDisplayName(herb){
    return String(herb?.pinyinSansTons || herb?.pinyin || herb?.code || herb?.id || "").trim();
  }

  function defaultAssociationText(herb){
    const name = herbAssistDisplayName(herb);
    return name ? `${name} + ` : "";
  }

  function defaultVsText(herb){
    const name = herbAssistDisplayName(herb);
    return name ? `${name} vs ` : "";
  }

  function linkifyHerbAssist(value){
    if(typeof window.mtcLinkifiedPharmaAssistHtml === "function") return window.mtcLinkifiedPharmaAssistHtml(value || "");
    return escapeHtml(value || "").replace(/\n/g,"<br>");
  }

  function renderAssistedEditableBlock({title, value, placeholder, field, herb}){
    const clean = normalizeMultiline(value);
    const shown = !clean && field === "associations" ? defaultAssociationText(herb) : (!clean && field === "vs" ? defaultVsText(herb) : clean);
    return `
      <section class="pharma-editable-block pharma-editable-${escapeAttribute(field)} pharma-assisted-editable-block">
        <div class="pharma-editable-title">${escapeHtml(title)}</div>
        <div class="mtc-assisted-edit-wrap">
          <div
            class="pharma-comparison-editable pharma-comparison-editable-${escapeAttribute(field)} mtc-assisted-link-editable"
            contenteditable="false"
            role="textbox"
            aria-multiline="true"
            spellcheck="false"
            data-pharma-compare-edit="${escapeAttribute(field)}"
            data-pharma-herb-id="${escapeAttribute(herb?.id || "")}"
            data-pharma-link-assist="1"
            data-assist-editing="0"
            data-placeholder="${escapeAttribute(placeholder || "")}">${linkifyHerbAssist(shown)}</div>
          <button type="button" class="mtc-assisted-edit-pencil" data-assisted-edit-trigger="1" title="Modifier" aria-label="Modifier ce champ">✎</button>
        </div>
      </section>
    `;
  }

  function bindEditors(herb){
    document.querySelectorAll("[data-pharma-image-input]").forEach(input => {
      input.addEventListener("change", () => {
        const file = input.files && input.files[0];
        if(!file) return;
        resizeImageFileToDataUrl(file, dataUrl => {
          try{
            setHerbImage(herb.id, dataUrl);
            openPharmaHerbPanel(herb.id);
            document.dispatchEvent(new CustomEvent("pharma-herb-edited", {detail:{herbId:herb.id, field:"image"}}));
          }catch(error){
            const message = byId("message");
            if(message) message.textContent = "Image trop lourde pour l’enregistrement local.";
          }
        });
      });
    });

    document.querySelectorAll("[data-pharma-image-remove]").forEach(button => {
      button.addEventListener("click", event => {
        event.preventDefault();
        setHerbImage(herb.id, "");
        openPharmaHerbPanel(herb.id);
        document.dispatchEvent(new CustomEvent("pharma-herb-edited", {detail:{herbId:herb.id, field:"image"}}));
      });
    });

    document.querySelectorAll("[data-pharma-edit-field]").forEach(textarea => {
      const field = textarea.getAttribute("data-pharma-edit-field");

      textarea.addEventListener("input", () => {
        if(field === "esprit"){
          setStoredValue(ESPRIT_STORAGE_PREFIX, herb.id, textarea.value);
          if(window.mtcFicheAdminSetField) window.mtcFicheAdminSetField("pharma", herb.id, "esprit", textarea.value);
        }

        if(field === "notes"){
          setStoredValue(NOTES_STORAGE_PREFIX, herb.id, textarea.value);
        }

        if(field === "formules"){
          setStoredValue(FORMULES_STORAGE_PREFIX, herb.id, textarea.value);
        }

        if(field === "precaution"){
          setStoredValue(PRECAUTION_STORAGE_PREFIX, herb.id, textarea.value);
        }

        if(field === "synonymes"){
          setStoredValue(SYNONYMES_STORAGE_PREFIX, herb.id, textarea.value);
        }

        if(field === "synthese"){
          setStoredValue(SYNTHESE_STORAGE_PREFIX, herb.id, textarea.value);
        }

        if(field === "ingredients"){
          setStoredValue(INGREDIENTS_STORAGE_PREFIX, herb.id, textarea.value);
        }

        if(field === "recherches_modernes"){
          setStoredValue(RECHERCHES_MODERNES_STORAGE_PREFIX, herb.id, textarea.value);
        }

        if(field === "indications"){
          setStoredValue(INDICATIONS_STORAGE_PREFIX, herb.id, textarea.value);
        }

        if(field === "contre_indications"){
          setStoredValue(CONTRE_INDICATIONS_STORAGE_PREFIX, herb.id, textarea.value);
        }

        if(field === "preparation"){
          setStoredValue(PREPARATION_STORAGE_PREFIX, herb.id, textarea.value);
        }

        document.dispatchEvent(new CustomEvent("pharma-herb-edited", {
          detail:{herbId:herb.id, field}
        }));
      });
    });
  }

  function openPanelWithContent(html, herb){
    const panel = byId("pointPanel");
    const toggle = byId("panelToggle");
    const content = byId("pointPanelContent");

    if(!panel || !content) return;

    content.innerHTML = html;

    panel.classList.add("available", "open", "pharma-herb-panel");
    panel.setAttribute("data-panel-kind", "pharma-herb");

    if(toggle){
      toggle.innerHTML = "&gt;";
    }

    document.body.classList.add("panel-open");
    bindEditors(herb);
    // mode admin : bouton « Corriger la fiche » (66-fiche-admin-edit.js)
    if(window.mtcFicheAdminDecorate && herb && herb.id && getHerbById(herb.id)) window.mtcFicheAdminDecorate("pharma", herb.id, content, () => openPharmaHerbPanel(herb.id));
    if(window.updatePharmaBasketButtons) window.updatePharmaBasketButtons(herb.id);
  }

  function openPharmaHerbPanel(herbId){
    if(!isPharmaDomain()) return;
    currentOpenHerbId = String(herbId || "");

    const herb = getHerbById(herbId);

    if(!herb){
      openPanelWithContent(`
        <div class="point-header pharma-herb-header">
          <span class="point-code">${escapeHtml(herbId || "?")}</span>
        </div>
        <p>Aucune fiche trouvée pour cette substance.</p>
      `, {id:herbId || "unknown"});
      return;
    }

    const pinyin = getHerbLabel(herb);
    const hanzi = getHerbHanzi(herb);
    const nom = herb.nom || "";

    const natureLabels = [getDisplayFieldLabels("nature", herb, herb.nature), getDisplayFieldLabels("toxicity", herb, "")]
      .map(value => String(value || "").trim())
      .filter(Boolean)
      .join(", ");

    const sections = [
      ["Classe", herb.classe],
      ["Nature", natureLabels],
      ["Saveur", getDisplayFieldLabels("saveur", herb, herb.saveur)],
      ["Tropisme", getDisplayFieldLabels("tropism", herb, herb.tropisme)],
      ["Posologie", herb.posologie],
      ["Actions", herb.actions]
    ];

    const html = `
      ${renderImageBlock(herb)}

      <div class="point-header pharma-herb-header">
        <span class="point-code pharma-herb-pinyin">${colorizePharmaPinyin(pinyin)}</span>
        ${hanzi ? `<span class="point-separator">·</span><span class="point-hanzi-inline">${escapeHtml(hanzi)}</span>` : ""}
        ${nom ? `<span class="point-separator">·</span><span class="point-fr-inline">${escapeHtml(nom)}</span>` : ""}
        <button
          type="button"
          class="pharma-herb-panel-basket-add pharma-basket-button"
          data-pharma-basket-herb="${escapeAttribute(herb.id)}"
          onclick="event.preventDefault(); event.stopPropagation(); if(window.togglePharmaBasketHerb) window.togglePharmaBasketHerb('${escapeAttribute(herb.id)}')"
          title="Ajouter/retirer du panier de révision"
          aria-label="Ajouter/retirer cette substance du panier de révision"
        >+</button>
      </div>

      ${renderIncompleteNotice(herb)}

      ${renderEditableBlock({
        title:"Esprit",
        value:getHerbEsprit(herb),
        placeholder:"Résumé court des actions principales…",
        field:"esprit"
      })}

      ${sections.map(([title, value]) => renderInfoSection(title, value)).join("")}

      ${renderEditableBlock({
        title:"Indications",
        value:getHerbIndicationsLocales(herb),
        placeholder:"Indications complémentaires ou scénarios cliniques…",
        field:"indications"
      })}

      ${renderEditableBlock({
        title:"Contre-indications",
        value:getHerbContreIndicationsLocales(herb),
        placeholder:"Contre-indications complémentaires…",
        field:"contre_indications"
      })}

      ${renderEditableBlock({
        title:"Précaution",
        value:getHerbPrecaution(herb),
        placeholder:"Grossesse, vide de yin, chaleur, anticoagulants, usage prolongé…",
        field:"precaution"
      })}

      ${renderAssistedEditableBlock({
        title:"Associations",
        value:getHerbAssociations(herb),
        placeholder:"Associations…",
        field:"associations",
        herb
      })}

      ${renderAssistedEditableBlock({
        title:"VS.",
        value:getHerbVs(herb),
        placeholder:"Comparaisons…",
        field:"vs",
        herb
      })}

      ${renderEditableBlock({
        title:"Formules",
        value:getHerbFormules(herb),
        placeholder:"Formules contenant cette substance…",
        field:"formules"
      })}

      ${renderEditableBlock({
        title:"Recherches modernes",
        value:getHerbRecherchesModernes(herb),
        placeholder:"Données modernes, effets étudiés, limites…",
        field:"recherches_modernes"
      })}

      ${renderEditableBlock({
        title:"Ingrédients",
        value:getHerbIngredients(herb),
        placeholder:"Ingrédients, partie utilisée, composants notables…",
        field:"ingredients"
      })}

      ${renderEditableBlock({
        title:"Préparation",
        value:getHerbPreparationLocale(herb),
        placeholder:"Préparation, décoction, poudres, ajout en fin de cuisson…",
        field:"preparation"
      })}

      ${renderEditableBlock({
        title:"Synonymes",
        value:getHerbSynonymes(herb),
        placeholder:"Nom latin, nom pharmaceutique, variantes de pinyin…",
        field:"synonymes"
      })}

      ${renderEditableBlock({
        title:"Notes",
        value:getHerbNotes(herb),
        placeholder:"Ajouter une note personnelle…",
        field:"notes"
      })}

      ${renderEditableBlock({
        title:"Synthèse ZL",
        value:getHerbSynthese(herb),
        placeholder:"Synthése de l'École Zhōng Lì",
        field:"synthese"
      })}
    `;

    openPanelWithContent(html, herb);
  }

  window.getPharmaHerbHanzi = function(herbId){
    const herb = getHerbById(herbId);
    return herb ? getHerbHanzi(herb) : "";
  };

  window.getPharmaHerbImage = function(herbId){
    const herb = getHerbById(herbId);
    return herb ? getHerbImage(herb) : "";
  };

  window.getPharmaHerbEsprit = function(herbId){
    const herb = getHerbById(herbId);
    return herb ? getHerbEsprit(herb) : "";
  };

  // Fiche complète d'une substance, avec les mêmes valeurs "effectives"
  // que le panneau (données publiées + ajouts locaux fusionnés) — utilisée
  // par 60-pharma-cards.js pour imprimer des cartes sans recopier ici la
  // logique de fusion de chaque champ (les getters ci-dessus sont privés).
  window.getPharmaHerbCardRecord = function(herbId){
    const herb = getHerbById(herbId);
    if(!herb) return null;
    const natureRaw = [getDisplayFieldLabels("nature", herb, herb.nature), getDisplayFieldLabels("toxicity", herb, "")]
      .map(value => String(value || "").trim())
      .filter(Boolean)
      .join(", ");
    return {
      id:herb.id,
      code:herb.code || herb.id,
      classe:herb.classe || "",
      pinyin:getHerbLabel(herb),
      hanzi:getHerbHanzi(herb),
      nom:herb.nom || "",
      nature:natureRaw,
      saveur:normalizeMultiline(getDisplayFieldLabels("saveur", herb, herb.saveur)),
      tropisme:normalizeMultiline(getDisplayFieldLabels("tropism", herb, herb.tropisme)),
      posologie:normalizeMultiline(herb.posologie),
      actions:Array.isArray(herb.actions) ? herb.actions.map(item => normalizeMultiline(item)).filter(Boolean) : [],
      esprit:normalizeMultiline(getHerbEsprit(herb)),
      indications:getHerbIndicationsLocales(herb),
      contre_indications:getHerbContreIndicationsLocales(herb),
      precaution:normalizeMultiline(getHerbPrecaution(herb)),
      associations:normalizeMultiline(getHerbAssociations(herb)),
      vs:normalizeMultiline(getHerbVs(herb)),
      formules:normalizeMultiline(getHerbFormules(herb)),
      synonymes:normalizeMultiline(getHerbSynonymes(herb)),
      synthese:normalizeMultiline(getHerbSynthese(herb)),
      ingredients:normalizeMultiline(getHerbIngredients(herb)),
      recherches_modernes:normalizeMultiline(getHerbRecherchesModernes(herb)),
      preparation:getHerbPreparationLocale(herb),
      notes:normalizeMultiline(getHerbNotes(herb)),
      image:(window.MTC_IMAGE_STORE && getHerbImage(herb)) || ""
    };
  };

  window.openPharmaHerbPanel = openPharmaHerbPanel;
  window.refreshCurrentPharmaHerbPanel = function(){
    if(!isPharmaDomain() || !currentOpenHerbId) return;
    openPharmaHerbPanel(currentOpenHerbId);
  };
})();
