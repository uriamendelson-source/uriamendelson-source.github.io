// אייקונים בשרטוט טכני: קו 2, קצוות ישרים, בלי מילוי (תדריך העיצוב).
import { s } from "./dom.js";
const PATHS = {
  home: ["M4 4h6v6H4z", "M14 4h6v6h-6z", "M4 14h6v6H4z", "M14 14h6v6h-6z"], // רשימת השלבים: קוביות
  back: ["M9 5l7 7-7 7"], next: ["M15 5l-7 7 7 7"], // מימין לשמאל: אחורה פונה ימינה
  book: ["M12 6v14", "M12 6H4v13h8", "M12 6h8v13h-8"],
  more: ["M5 9l7 7 7-7"], less: ["M5 15l7-7 7 7"],
  close: ["M5 5l14 14", "M19 5L5 19"]
};
export const icon = name => s("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, PATHS[name].map(d => s("path", { d })));
