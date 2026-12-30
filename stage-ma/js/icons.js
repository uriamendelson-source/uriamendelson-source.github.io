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
  close: ["M5 5l14 14", "M19 5L5 19"]
};
export const icon = name => s("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, PATHS[name].map(d => s("path", { d })));
