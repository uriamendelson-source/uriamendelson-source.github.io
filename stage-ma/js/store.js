// ההתקדמות, ומה שנעצר באמצע שלב. רק במכשיר הזה.
const KEY = "stage-ma:progress";
export function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); return d && typeof d.stages === "object" && d.stages ? d : { stages: {} }; }
  catch { return { stages: {} }; }
}
/** lost: על מה ירדו הכוכבים. נשמר יחד עם הניסיון הטוב ביותר */
export function save(id, stars, programmer, guess, lost = []) {
  const d = load(), old = d.stages[id], why = stars >= (old?.stars || 0) ? lost : old.lost;
  d.stages[id] = { stars: Math.max(stars, old?.stars || 0), programmer: programmer || !!old?.programmer, ...((guess ?? old?.guess) != null && { guess: guess ?? old.guess }), ...(why?.length && { lost: why }) };
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* מצב פרטי: ההתקדמות לא נשמרת */ }
}

/* ---------- אמצע שלב ---------- */
const MID = "stage-ma:midway:"; // מפתח לכל שלב: שמירה פגומה של אחד לא נוגעת בשלבים אחרים ולא בהתקדמות
export function hash(text) { let n = 2166136261; for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619); return (n >>> 0).toString(36); }
/** stamp: על איזה תוכן השמירה. body נשמר עם טביעת אצבע, ולכן שמירה שנקטעה או השתנתה לא נקראת בכלל */
export const midway = {
  save(id, stamp, body) { try { localStorage.setItem(MID + id, `${stamp} ${hash(body)} ${body}`); } catch { /* מצב פרטי או אחסון מלא: משחקים בלי שמירה */ } },
  load(id, stamp) { try { const [, was, sum, body] = localStorage.getItem(MID + id).match(/^(\w+) (\w+) (.*)$/s); return was === stamp && hash(body) === sum ? JSON.parse(body) : null; } catch { return null; } },
  has(id) { try { return localStorage.getItem(MID + id) != null; } catch { return false; } },
  drop(id) { try { localStorage.removeItem(MID + id); } catch { /* אין מה למחוק */ } }
};
