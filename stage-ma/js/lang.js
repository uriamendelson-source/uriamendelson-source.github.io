// שכבת השפה: מה שונה בין grandMA3 ל-grandMA2. הרעיונות במנוע כלליים, ורק הקובץ הזה, המפענח והכתיבה מכירים את השפה.
// המקורות: "במה MA - מחקר/תחביר פקודות MA2 ו-MA3.md". MagicQ ייכנס כאן כשפה שלישית.
export const LANG = {
  ma3: { name: "grandMA3", defaultObject: "Fixture", go: "Go+", cueFade: "CueFade", cueDelay: "CueDelay", mainExecutor: "201",
    presetAlone: "select",     // Preset 4.1 לבדו בוחר פנסים
    programmerFirst: false },  // Go אחרי שינוי ב-Programmer גובר עליו (אלא אם Freeze)
  ma2: { name: "grandMA2", defaultObject: "Channel", go: "Go", cueFade: "Fade", cueDelay: "Delay", mainExecutor: "1",
    presetAlone: "apply",      // Preset 4.1 לבדו מחיל, כשיש פנסים נבחרים
    programmerFirst: true }    // ה-Programmer תמיד גובר
};

// קיצורים: רק מה שאומת במדריך. [מילה, קיצורים בשתי השפות, קיצורים רק ב-MA3, רק ב-MA2]
const WORDS = [
  ["Fixture", ["f"], ["fi"]], ["Channel", [], ["ch"], ["c"]], ["Group"], ["Preset"], ["Cue"], ["Sequence"], ["Executor"], ["Attribute"],
  ["Thru", [], ["t"]], ["At", [], ["a"]], ["Full", [], ["fu"]], ["Zero", [], ["z"]], ["Fade"], ["Delay"], ["CueFade"], ["CueDelay"],
  ["Store"], ["Go"], ["Goto"], ["Off"], ["Release", ["rel"]], ["Block", [], ["blo"]], ["Unblock"], ["Select"],
  ["Clear"], ["ClearSelection"], ["ClearActive"], ["ClearAll"]
];
export function keyword(word, dialect) {
  const w = word.toLowerCase();
  if (w === "go+") return "Go+";
  for (const [name, both = [], m3 = [], m2 = []] of WORDS) if (name.toLowerCase() === w || both.includes(w) || (dialect === "ma3" ? m3 : m2).includes(w)) return name;
  return null;
}
export const OPTIONS = { merge: "Merge", m: "Merge", overwrite: "Overwrite", o: "Overwrite", cueonly: "CueOnly", co: "CueOnly" };
