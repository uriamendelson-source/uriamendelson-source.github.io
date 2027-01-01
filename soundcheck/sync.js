/* Soundcheck data sharing (4.12.2026, Uria: "תשתית לעוד אנשים ... עם כמה שפחות מידע").
   A player joins once with a name they pick and the invite word Uria gave them. The game then sends its log rows
   (ear: answers; beat: games) to Uria's Google Sheet through an Apps Script web app (sheet-sync/Code.gs in the brain).
   Sent: the name, a random device id made here (tied to no account), and the rows. No email, no Google sign-in.
   Joining is shared by ear and beat (same site). Each game keeps its own "sent up to" time per device,
   and the sheet keeps its own, so a lost reply never writes a row twice. */
(function(){
  const ENDPOINT = "https://script.google.com/macros/s/AKfycbwdIaEZxOW4Od8USlRyNvYt-eQss1S9NTOqNQ-OdBvDHb04myhQNEMsM_CQAeElY0ETPA/exec";   // Apps Script web app of Uria's sheet (4.12)
  const PK = "sc.player", BATCH = 300;
  let app = null, getLog = null, busy = false, again = false, host = null, msg = "";

  function load(){ try{ const p = JSON.parse(localStorage.getItem(PK)||"null");
    if(p && typeof p.name==="string" && /^[a-z0-9]{12}$/.test(p.dev) && typeof p.inv==="string") return p; }catch(e){} return null; }
  let P = load();
  const sentKey = () => "sc.sent."+app+"."+(P? P.dev : "");
  const sentTs = () => Number(localStorage.getItem(sentKey())||0) || 0;
  function newDev(){ const a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, x => "abcdefghijkmnpqrstuvwxyz23456789"[x%32]).join(""); }

  async function post(body){
    const r = await fetch(ENDPOINT, {method:"POST", body:JSON.stringify(body), redirect:"follow", credentials:"omit"});
    if(!r.ok) throw new Error("http "+r.status);
    return r.json();
  }

  async function flush(){
    if(!P || !ENDPOINT || !getLog || P.bad) return;
    if(busy){ again = true; return; }
    if(!navigator.onLine){ msg = "אין חיבור לאינטרנט. יישלח כשיחזור."; render(); return; }
    busy = true;
    try{
      for(let guard=0; guard<20; guard++){
        const since = sentTs(), rows = getLog().filter(e => e.ts > since).slice(0, BATCH);
        if(!rows.length) break;
        const res = await post({app, name:P.name, dev:P.dev, invite:P.inv, rows});
        if(!res || !res.ok){
          if(res && res.err==="invite"){ P.bad = true; save(); msg = "מילת ההזמנה השתנתה. צריך להצטרף מחדש עם המילה החדשה."; }
          else msg = "השליחה לא הצליחה. ננסה שוב בפעם הבאה.";
          break;
        }
        localStorage.setItem(sentKey(), String(Math.max(since, Number(res.last)||0, rows[rows.length-1].ts)));
        localStorage.setItem("sc.at."+app, String(Date.now()));
        msg = "";
      }
    }catch(e){ msg = "השליחה לא הצליחה. ננסה שוב בפעם הבאה."; }
    busy = false; render();
    if(again){ again = false; flush(); }
  }

  function save(){ try{ if(P) localStorage.setItem(PK, JSON.stringify(P)); else localStorage.removeItem(PK); }catch(e){} }

  async function join(name, inv){
    name = String(name||"").trim().replace(/\s+/g," ").slice(0,24); inv = String(inv||"").trim();
    if(!name) return "צריך שם. אפשר כינוי.";
    if(!inv) return "צריך את מילת ההזמנה שקיבלת מאוריה.";
    if(!navigator.onLine) return "אין חיבור לאינטרנט.";
    const dev = (P && P.dev) || newDev();
    try{
      const res = await post({app, name, dev, invite:inv, rows:[]});
      if(!res || !res.ok) return res && res.err==="invite"? "מילת ההזמנה לא נכונה." : "משהו לא עבד. אפשר לנסות שוב.";
    }catch(e){ return "לא הצלחתי להגיע לגיליון. אפשר לנסות שוב."; }
    P = {name, dev, inv}; save(); msg = ""; flush(); return "";
  }

  function leave(){ P = null; save(); msg = ""; render(); }

  /* ---- the box on the data screen (ear) and in the game log (beat) ---- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
  function render(){
    if(!host || !host.isConnected) return;
    if(!ENDPOINT){ host.innerHTML = ""; return; }
    const total = getLog? getLog().length : 0;
    if(!P || P.bad){
      if(P && P.bad && !msg) msg = "מילת ההזמנה השתנתה. צריך להצטרף מחדש עם המילה החדשה.";
      host.innerHTML = `<details class="scs"${msg? " open" : ""}><summary>שיתוף הנתונים (לא חובה)</summary>
        <p>אם אוריה הזמין אותך: התשובות שלך יישלחו לגיליון שלו, כדי להשוות בין כמה שחקנים ולשפר את המשחק. נשלחים רק השם שתבחר והתוצאות במשחק. בלי מייל ובלי חשבון.</p>
        ${msg? `<p class="scs-msg">${esc(msg)}</p>` : ""}
        <label>שם או כינוי<input id="scsName" maxlength="24" autocomplete="nickname" value="${esc(P? P.name : "")}"></label>
        <label>מילת הזמנה<input id="scsInv" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <button class="btn primary" id="scsJoin">להצטרף</button></details>`;
      host.querySelector("#scsJoin").onclick = async () => {
        const btn = host.querySelector("#scsJoin"); btn.disabled = true; btn.textContent = "מתחבר…";
        const err = await join(host.querySelector("#scsName").value, host.querySelector("#scsInv").value);
        if(err){ msg = err; render(); }
      };
      return;
    }
    const since = sentTs(), sent = getLog? getLog().filter(e => e.ts <= since).length : 0;
    const at = Number(localStorage.getItem("sc.at."+app)||0), d = at? new Date(at) : null, z = n => String(n).padStart(2,"0");
    const when = d? ` · לאחרונה ${z(d.getDate())}.${z(d.getMonth()+1)} ${z(d.getHours())}:${z(d.getMinutes())}` : "";
    host.innerHTML = `<div class="scs"><b>שיתוף הנתונים: פעיל, בשם ${esc(P.name)}</b>
      <p>${busy? "שולח…" : `נשלחו <span class="num">${sent}</span> מתוך <span class="num">${total}</span> ${total===1? "רשומה" : "רשומות"}${when}`}</p>
      ${msg? `<p class="scs-msg">${esc(msg)}</p>` : ""}
      <div class="row"><button class="btn" id="scsNow">לשלוח עכשיו</button><button class="btn danger" id="scsLeave">להפסיק לשתף</button></div></div>`;
    host.querySelector("#scsNow").onclick = () => flush();
    host.querySelector("#scsLeave").onclick = () => { if(confirm("להפסיק לשלוח? מה שכבר נשלח נשאר בגיליון.")) leave(); };
  }

  window.SCSync = {
    init(appName, logFn){ app = appName; getLog = logFn;
      document.addEventListener("visibilitychange", () => { if(document.visibilityState==="hidden") flush(); });
      addEventListener("online", () => flush());
      setTimeout(flush, 4000); },
    flush,
    mount(el){ host = el; render(); },
    active: () => !!(ENDPOINT && P && !P.bad)
  };
})();
