// אייקונים בשרטוט טכני: קו 2, קצוות ישרים, בלי מילוי (תדריך העיצוב).
import { s } from "./dom.js";
const PATHS = {
  home: ["M4 4h6v6H4z", "M14 4h6v6h-6z", "M4 14h6v6H4z", "M14 14h6v6h-6z"], // רשימת השלבים: קוביות
  back: ["M9 5l7 7-7 7"], next: ["M15 5l-7 7 7 7"], // מימין לשמאל: אחורה פונה ימינה
  book: ["M12 6v14", "M12 6H4v13h8", "M12 6h8v13h-8"],
  more: ["M5 9l7 7 7-7"], less: ["M5 15l7-7 7 7"],
  keys: ["M3 6h18v12H3z", "M7 10h1M11 10h2M16 10h1M7 14h10"], pin: ["M8 4h8v7l3 3H5l3-3z", "M12 14v6"],
  desk: ["M6 3v18M12 3v18M18 3v18M3 15h6M9 8h6M15 13h6"], wall: ["M3 5h18v14H3zM8 5v14M12 5v14M16 5v14"],
  play: ["M7 4l13 8-13 8z"],
  eye: ["M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7z", "M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z"],
  close: ["M5 5l14 14", "M19 5L5 19"],
  tap: ["M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z", "M12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4z"], turn: ["M19 12a7 7 0 1 1-2-5", "M18 3v5h-5"], check: ["M4 12l5 5 11-11"],
  save: ["M4 4h13l3 3v13H4z", "M8 4v5h7V4", "M7 20v-6h10v6"], group: ["M4 4h16v16H4z", "M12 4v16M4 12h16"], wash: ["M9 3h6l-1 4h-4z", "M10 7L5 20h14l-5-13"],
  bulb: ["M9 15a6 6 0 1 1 6 0v3H9z", "M10 21h4"], list: ["M9 6h11M9 12h11M9 18h11", "M4 6h1M4 12h1M4 18h1"], palette: ["M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"], carry: ["M5 4v11h14", "M15 11l4 4-4 4"]
};
export const icon = name => s("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, PATHS[name].map(d => s("path", { d })));
