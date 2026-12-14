export const DOMAINS = ["תאורה", "ויז'ואלס", "אמנות", "עיצוב במה", "עיצוב ממשקים", "טיפוגרפיה וגרפיקה", "צילום ווידאו", "לבוש וסגנון", "חומר ומבנה", "ציוד וכלים"];
export const FOR = ["צבע", "פונט", "גריד ופריסה", "קומפוזיציה", "מרקם", "תנועה", "מראה תאורה", "טכניקה", "מצב רוח", "מבנה מסך"];
export const PROJECTS = ["מערכת עיצוב", "סאונדצ'ק", "במה", "Make My Play", "במה MA", "לימודי ויז'ואל", "לימודי תאורה", "הפקות", "יצירת תוכן", "בית הבוץ", "עתידי"];
const KEY = "taste-recent-domains";
export function orderedDomains() {
  let recent = [];
  try { recent = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { /* ignore */ }
  return [...recent.filter(d => DOMAINS.includes(d)), ...DOMAINS.filter(d => !recent.includes(d))];
}
export function lastDomain() {
  try { const r = JSON.parse(localStorage.getItem(KEY) || "[]"); return DOMAINS.includes(r[0]) ? r[0] : null; } catch (e) { return null; }
}
export function rememberDomains(sel) {
  let recent = [];
  try { recent = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { /* ignore */ }
  localStorage.setItem(KEY, JSON.stringify([...sel, ...recent.filter(d => !sel.includes(d))].slice(0, 10)));
}
