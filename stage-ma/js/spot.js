// על איזה פנס מדובר: המספר, ואיפה הוא עומד בשורה שלו. "Fixture 101 · השמאלי".
import { ranges } from "./changed.js";
const ORDER = ["השני", "השלישי", "הרביעי", "החמישי", "השישי", "השביעי", "השמיני"];

/** fids: הפנסים שמדובר בהם. all: כל הפנסים מהסוג הזה. short: לציור הקטן, בלי המילה Fixture לפני טווח */
export function spotOf(fids, all, rig, short = false) {
  if (!fids.length) return null;
  const list = ranges([...fids].sort((a, b) => a - b)), text = list.length > 2 ? `${list[0]} +${fids.length - (list[0].includes("–") ? list[0].split("–")[1] - list[0].split("–")[0] + 1 : 1)}` : list.join(", ");
  if (fids.length > 1) return { id: short ? text : `Fixture ${text}`, side: "" };
  const line = rig.positions.find(p => fids[0] >= p.fid && fids[0] < p.fid + p.count), row = line ? all.filter(f => f >= line.fid && f < line.fid + line.count) : all, i = row.indexOf(fids[0]);
  if (row.length < 2 || line?.line && line.line[0] === line.line[1]) return { id: `Fixture ${fids[0]}`, side: "" };
  const fromLeft = line?.line && line.line[0] > line.line[1] ? row.length - 1 - i : i; // שורה שמסודרת מימין לשמאל
  return { id: `Fixture ${fids[0]}`, side: fromLeft === 0 ? "השמאלי" : fromLeft === row.length - 1 ? "הימני" : `${ORDER[fromLeft - 1] || fromLeft + 1} משמאל` };
}
