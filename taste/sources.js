// Sources. search = URL template with {q}, or null (home page only: search URL did not work in the built-in browser on 3.12.2026).
import { el, chipRow } from "./ui.js";
import { DOMAINS } from "./domains.js";
const enc = encodeURIComponent;
export const SOURCES = [
  { name: "Pinterest", home: "https://www.pinterest.com/", search: "https://www.pinterest.com/search/pins/?q={q}", domains: ["תאורה", "ויז'ואלס", "אמנות", "עיצוב במה", "לבוש וסגנון"] },
  { name: "Are.na", home: "https://www.are.na/", search: "https://www.are.na/search/{q}", domains: ["אמנות", "ויז'ואלס", "עיצוב ממשקים", "טיפוגרפיה וגרפיקה"] },
  { name: "Cosmos", home: "https://www.cosmos.so/", search: "https://www.cosmos.so/search/elements/{q}", domains: ["אמנות", "ויז'ואלס", "טיפוגרפיה וגרפיקה", "חומר ומבנה"] },
  { name: "Savee", home: "https://savee.com/", search: null, domains: ["אמנות", "עיצוב ממשקים", "טיפוגרפיה וגרפיקה"] },
  { name: "Behance", home: "https://www.behance.net/", search: "https://www.behance.net/search/projects?search={q}", domains: ["עיצוב ממשקים", "טיפוגרפיה וגרפיקה", "ויז'ואלס"] },
  { name: "Dribbble", home: "https://dribbble.com/", search: "https://dribbble.com/search/{q}", domains: ["עיצוב ממשקים", "טיפוגרפיה וגרפיקה"] },
  { name: "Godly", home: "https://godly.website/", search: null, domains: ["עיצוב ממשקים"] },
  { name: "Framer Gallery", home: "https://www.framer.com/community/gallery/", search: null, domains: ["עיצוב ממשקים"] },
  { name: "Color Hunt", home: "https://colorhunt.co/", search: null, domains: ["טיפוגרפיה וגרפיקה", "ויז'ואלס"] },
  { name: "Coolors", home: "https://coolors.co/palettes/trending", search: null, domains: ["טיפוגרפיה וגרפיקה", "ויז'ואלס"] },
  { name: "Fonts In Use", home: "https://fontsinuse.com/", search: null, domains: ["טיפוגרפיה וגרפיקה"] },
  { name: "Google Fonts (עברית)", home: "https://fonts.google.com/?subset=hebrew", search: null, domains: ["טיפוגרפיה וגרפיקה"] },
  { name: "Vimeo", home: "https://vimeo.com/", search: "https://vimeo.com/search?q={q}", domains: ["צילום ווידאו", "תאורה", "ויז'ואלס"] },
  { name: "YouTube", home: "https://www.youtube.com/", search: "https://www.youtube.com/results?search_query={q}", domains: ["צילום ווידאו", "תאורה", "ויז'ואלס", "ציוד וכלים"] },
  { name: "Art Institute of Chicago", home: "https://www.artic.edu/", search: null, domains: ["אמנות"] },
  { name: "Cleveland Museum of Art", home: "https://www.clevelandart.org/", search: null, domains: ["אמנות"] },
  { name: "Wikimedia Commons", home: "https://commons.wikimedia.org/", search: "https://commons.wikimedia.org/w/index.php?search={q}", domains: ["אמנות", "חומר ומבנה", "צילום ווידאו"] },
  { name: "GFXWRLD", home: "https://gfxwrld.com/", search: null, domains: ["ויז'ואלס", "עיצוב ממשקים"] },
  { name: "playgrnd.tools", home: "https://www.playgrnd.tools/", search: null, domains: ["ציוד וכלים", "ויז'ואלס"] }
];
export function sourceUrl(s, q) { return s.search && q ? s.search.replace("{q}", enc(q)) : s.home; }

export function renderSources(root, query) {
  root.textContent = "";
  root.appendChild(el("h2", null, "מקורות"));
  const box = el("input", "field"); box.type = "search"; box.placeholder = "חיפוש (באנגלית עובד הכי טוב)"; box.value = query || ""; box.dir = "ltr";
  root.appendChild(box);
  const filter = new Set();
  const list = el("div", "srclist");
  function draw() {
    list.textContent = "";
    SOURCES.filter(s => !filter.size || s.domains.some(d => filter.has(d))).forEach(s => {
      const a = el("a", "src"); a.target = "_blank"; a.rel = "noopener";
      a.href = sourceUrl(s, box.value.trim());
      a.appendChild(el("span", "srcname", s.name));
      a.appendChild(el("span", "dim", s.search && box.value.trim() ? "חיפוש" : "דף הבית"));
      list.appendChild(a);
    });
  }
  box.addEventListener("input", draw);
  root.appendChild(chipRow(DOMAINS, filter, draw));
  root.appendChild(list); draw();
}
