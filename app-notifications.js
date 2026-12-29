/* ============================================================
   app-notifications.js
   Notifications programmées de l'appli Android (enveloppe Capacitor).
   Rien ne se passe dans un navigateur : ce fichier ne fait quelque chose
   que si la page tourne dans l'appli. Tout part du téléphone, sans serveur :
   les 14 prochains jours sont programmés d'avance, puis reprogrammés à chaque
   ouverture, à chaque sortie du jeu et à la fin d'une partie.
     – rappel du jour, à l'heure choisie (« N points à revoir » si des points arrivent à échéance) ;
     – le soir, si la série de jours est sur le point de se casser.
   ============================================================ */
(function(){
  "use strict";

  const cap = window.Capacitor;
  if(!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) return;

  const ENABLED_KEY = "mtc_daily_reminder_enabled";
  const TIME_KEY = "mtc_daily_reminder_time";
  const STREAK_KEY = "mtc_daily_streak_v1";
  const MASTERY_PREFIX = "mtc_quiz_mastery_";
  const DAYS = 14;
  const EVENING = [21, 0];
  const ID_DAILY = 1000, ID_EVENING = 2000;
  const CHANNEL = "rappels";

  const pad = n => String(n).padStart(2, "0");
  const dateString = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const plugin = () => cap.Plugins && cap.Plugins.LocalNotifications;

  function enabled(){ try{ return localStorage.getItem(ENABLED_KEY) === "1"; }catch(error){ return false; } }
  function time(){
    try{ const v = localStorage.getItem(TIME_KEY); if(/^\d{2}:\d{2}$/.test(v || "")) return v; }catch(error){}
    return "19:00";
  }

  // série de jours : celle qui compte encore (jouée aujourd'hui ou hier), et si on a déjà joué aujourd'hui
  function streak(){
    let last = "", count = 0;
    try{ const s = JSON.parse(localStorage.getItem(STREAK_KEY) || "{}"); last = String(s.lastPlayedDate || ""); count = Number(s.count) || 0; }catch(error){}
    const hier = new Date(); hier.setDate(hier.getDate() - 1);
    const played = last === dateString(new Date());
    return {played, count: played || last === dateString(hier) ? count : 0};
  }

  // points déjà notés au quiz qui seront à revoir à l'instant donné (voir 55-point-mastery.js)
  function dueCount(at){
    let n = 0;
    try{
      for(let i = 0; i < localStorage.length; i++){
        const k = localStorage.key(i);
        if(!k || k.indexOf(MASTERY_PREFIX) !== 0) continue;
        const due = (JSON.parse(localStorage.getItem(k) || "null") || {}).dueAt;
        if(due && Date.parse(due) <= at) n++;
      }
    }catch(error){}
    return n;
  }

  function dailyBody(n){
    return n > 0
      ? n + " point" + (n > 1 ? "s" : "") + " à revoir. Dix minutes suffisent."
      : "Dix minutes, quatre sujets : le programme du jour est prêt.";
  }

  let chain = Promise.resolve();
  function reschedule(){
    chain = chain.then(doReschedule).catch(() => {});
    return chain;
  }

  async function doReschedule(){
    const LN = plugin();
    if(!LN) return;
    const pending = await LN.getPending();
    const ours = (pending.notifications || []).filter(n => n.id >= ID_DAILY && n.id < ID_EVENING + 100);
    if(ours.length) await LN.cancel({notifications: ours.map(n => ({id: n.id}))});
    if(!enabled()) return;
    const perm = await LN.checkPermissions();
    if(perm.display !== "granted") return;
    try{ await LN.createChannel({id: CHANNEL, name: "Rappels d'entraînement", description: "Rappel du jour et série en danger", importance: 3}); }catch(error){}

    const s = streak(), [h, m] = time().split(":").map(Number), now = Date.now();
    const list = [];
    for(let d = 0; d < DAYS; d++){
      if(d === 0 && s.played) continue;                 // déjà joué aujourd'hui : rien à rappeler
      const base = new Date(); base.setDate(base.getDate() + d);
      const matin = new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m, 0);
      const soir = new Date(base.getFullYear(), base.getMonth(), base.getDate(), EVENING[0], EVENING[1], 0);
      if(matin.getTime() > now + 20000){
        list.push({id: ID_DAILY + d, title: "Entraînement du jour", body: dailyBody(dueCount(matin.getTime())), schedule: {at: matin, allowWhileIdle: true}, channelId: CHANNEL, smallIcon: "ic_stat_icon", extra: {kind: "daily"}});
      }
      // la série qu'on perdrait ce soir-là, si on joue chaque jour jusque-là
      const jours = s.played ? s.count + d - 1 : s.count + d;
      if(jours >= 2 && soir.getTime() > now + 20000 && soir.getTime() > matin.getTime()){
        list.push({id: ID_EVENING + d, title: "Ta série de " + jours + " jours", body: "Une partie avant minuit pour la garder.", schedule: {at: soir, allowWhileIdle: true}, channelId: CHANNEL, smallIcon: "ic_stat_icon", extra: {kind: "serie"}});
      }
    }
    if(list.length) await LN.schedule({notifications: list});
  }

  async function requestPermission(){
    const LN = plugin();
    if(!LN) return false;
    let perm = await LN.checkPermissions();
    if(perm.display !== "granted") perm = await LN.requestPermissions();
    return perm.display === "granted";
  }

  function chooseTime(done){
    const input = document.createElement("input");
    input.type = "time"; input.value = time();
    input.style.cssText = "position:fixed;left:-200px;top:0;opacity:0";
    document.body.appendChild(input);
    const finish = () => { setTimeout(() => input.remove(), 400); };
    input.addEventListener("change", () => {
      if(/^\d{2}:\d{2}$/.test(input.value)){
        try{ localStorage.setItem(TIME_KEY, input.value); }catch(error){}
        reschedule();
        if(typeof done === "function") done();
      }
      finish();
    });
    input.addEventListener("blur", finish);
    try{ if(typeof input.showPicker === "function") input.showPicker(); else input.click(); }catch(error){ input.click(); }
  }

  window.MTCAppNotifications = {native: true, enabled, time, requestPermission, reschedule, chooseTime};

  function boot(){
    setTimeout(reschedule, 1500);
    document.addEventListener("visibilitychange", () => { reschedule(); });
    const LN = plugin();
    if(LN && LN.addListener){
      try{
        LN.addListener("localNotificationActionPerformed", ev => {
          const kind = ev && ev.notification && ev.notification.extra && ev.notification.extra.kind;
          if(kind === "daily" && typeof window.mtcOpenModule === "function") window.mtcOpenModule("accueil");
        });
      }catch(error){}
    }
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, {once: true});
  else boot();
})();
