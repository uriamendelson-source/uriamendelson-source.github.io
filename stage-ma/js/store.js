// ההתקדמות, רק במכשיר הזה.
const KEY = "stage-ma:progress";
export function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); return d && typeof d.stages === "object" && d.stages ? d : { stages: {} }; }
  catch { return { stages: {} }; }
}
export function save(id, stars, programmer, guess) {
  const d = load(), old = d.stages[id];
  d.stages[id] = { stars: Math.max(stars, old?.stars || 0), programmer: programmer || !!old?.programmer, ...((guess ?? old?.guess) != null && { guess: guess ?? old.guess }) };
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* מצב פרטי: ההתקדמות לא נשמרת */ }
}
