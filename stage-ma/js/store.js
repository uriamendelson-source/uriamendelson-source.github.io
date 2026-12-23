// ההתקדמות, רק במכשיר הזה.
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
