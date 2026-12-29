// איורי הפנסים, אחד לכל סוג. שלנו וסכמטיים: מראים את הצורה, לא דגם מסוים.
// b = גוף, y = זרוע או מעמד, d = פרט, l = עדשה. down/up/face = לאן האור יוצא, wide = רוחב הקרן בקצה.
import { h, s } from "./dom.js";

const ball = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const KINDS = {
  Beam: { name: "Moving Beam", he: "ראש נע עם קרן צרה וחזקה, שרואים באוויר.", out: "down", from: 17, wide: 24,
    art: [["b", "M28 6h44v16H28z"], ["d", "M50 22v8"], ["y", "M22 66V30h56v36"], ["b", "M36 46q0-9 14-9t14 9v38H36z"], ["d", "M36 53h28M36 60h28M36 67h28"], ["l", "M33 84h34v7H33z"]] },
  Wash: { name: "Moving Wash", he: "ראש נע עם אור רחב ורך, שצובע שטח.", out: "down", from: 28, wide: 90,
    art: [["b", "M26 6h48v16H26z"], ["d", "M50 22v8"], ["y", "M16 66V30h68v36"], ["b", "M32 44h36l8 32H24z"], ["d", "M29 56h42M27 66h46"], ["l", "M22 76h56v8H22z"]] },
  Spot: { name: "Moving Spot", he: "ראש נע עם קרן חדה, שאפשר להקרין בה צורות (Gobo).", out: "down", from: 11, wide: 42,
    art: [["b", "M18 4h64v20H18z"], ["d", "M50 24v7"], ["y", "M16 72V31h68v41"], ["b", "M31 40h38v42H31z"], ["d", "M31 50h38M31 58h38"], ["l", "M39 82h22v10H39z"]] },
  Profile: { name: "Profile", he: "פנס קבוע, שאפשר לחתוך ולכוון את הקרן שלו. בעיקר לאור פנים.", out: "down", from: 14, wide: 44,
    art: [["y", "M50 4v8M22 52V12h56v40"], ["b", "M30 24h40v26H30z"], ["b", "M37 50h26v32H37z"], ["d", "M30 33h40M30 41h40M28 56h10M62 56h10"], ["l", "M35 82h30v8H35z"]] },
  "Pixel Bar": { name: "Pixel Bar", he: "פס LED שמחולק לתאים.", out: "up", from: 44, wide: 58, top: 50,
    art: [["y", "M24 88V68M76 88V68M16 88h16M68 88h16"], ["b", "M2 46h96v22H2z"], ["l", "M6 50h88v10H6z"], ["d", "M20 50v10M35 50v10M50 50v10M65 50v10M80 50v10"]] },
  Strobe: { name: "Strobe", he: "סטרוב: הבזקים חזקים, לשיאים.", out: "face",
    art: [["y", "M50 6v10M4 56V16h92v40"], ["b", "M10 30h80v48H10z"], ["d", "M16 38h68M16 44h68M16 64h68M16 70h68"], ["l", "M16 50h68v8H16z"]] },
  Blinder: { name: "Blinder", he: "בליינדר: אור חם וחזק לכיוון הקהל.", out: "face",
    art: [["y", "M50 6v10M4 56V16h92v40"], ["b", "M8 30h84v46H8z"], ["l", ball(30, 53, 16)], ["l", ball(70, 53, 16)]] },
  Uplight: { name: "Uplight", he: "עומד על הרצפה ומאיר קיר או עמוד מלמטה.", out: "up", from: 18, wide: 50, top: 44,
    art: [["y", "M30 88h40M38 88l6-10M62 88l-6-10"], ["b", "M26 52h48v26H26z"], ["d", "M26 68h48"], ["l", "M32 44h36v8H32z"]] },
  "Pin Spot": { name: "Pin Spot", he: "קרן קטנה וצרה למוקד אחד, כמו מרכז שולחן.", out: "down", from: 9, wide: 16, bottom: 74,
    art: [["y", "M50 6v8M30 44V14h40v30"], ["b", "M36 28h28v38H36z"], ["d", "M36 37h28M36 45h28"], ["l", "M39 66h22v8H39z"]] },
  Dimmer: { name: "String Lights", row: "Festoon", he: "שרשרת נורות. יש לה רק עוצמה: ערוץ אחד לכל גרילנדה (Festoon).", out: "face",
    art: [["y", "M2 26q48 34 96 0"], ["b", "M16 36h10v10H16zM45 44h10v10H45zM74 36h10v10H74z"], ["l", ball(21, 55, 9)], ["l", ball(50, 63, 9)], ["l", ball(79, 55, 9)]] },
  "LED PAR": { name: "LED PAR", he: "פנס קבוע ופשוט, שצובע שטח.", out: "down", from: 24, wide: 66, bottom: 76,
    art: [["y", "M50 4v8M20 48V12h60v36"], ["b", "M34 24h32l8 44H26z"], ["d", "M31 40h38M29 52h42"], ["l", "M24 68h52v8H24z"]] },
  "LED Bar": { name: "LED Bar", he: "פס עם ארבע נורות, לכיוון הקהל.", out: "face",
    art: [["y", "M26 34V16M74 34V16M16 16h20M64 16h20"], ["b", "M2 34h96v28H2z"], ["l", ball(16, 48, 8)], ["l", ball(39, 48, 8)], ["l", ball(61, 48, 8)], ["l", ball(84, 48, 8)]] },
  Retro: { name: "Retro", he: "פנס רטרו: נורות חמות שהן עצמן התפאורה.", out: "face",
    art: [["y", "M50 82v12M32 94h36"], ["b", "M20 8h60v74H20z"], ...[24, 45, 66].flatMap(y => [["l", ball(37, y, 8)], ["l", ball(63, y, 8)]])] },
  Fog: { name: "מכונת עשן", he: "לא פנס. העשן הוא מה שמאפשר לראות קרניים באוויר.", out: null,
    art: [["b", "M10 44h54v34H10z"], ["d", "M18 54h30M18 62h30"], ["y", "M64 56h12v10H64zM16 78v8M58 78v8"], ["l", "M82 60q6-10 0-18M90 62q10-14 0-28"]] }
};
export const kindOf = type => KINDS[type.class] || { name: type.class, he: "", out: null, art: [] };
/** השם בטופס ובטבלאות: הדגם, ובסוגריים מה הוא עושה. ל-Festoon (גרילנדה) מספיק השם שלה (אוריה, 27.12) */
export const fullName = type => type.class === "Dimmer" ? shortName(type) : `${type.model.replace(/ \(.*\)$/, "")} (${type.class})`;
/** ליד השורה על הבמה: הסוג ולא הדגם, כמו "Beam" (אוריה, 29.12) */
export const rowName = type => KINDS[type.class]?.row || type.class.replace("Pixel Bar", "Pixel").replace("Pin Spot", "Pinspot");
export const shortName = type => type.model.replace(/ \(.*\)$/, "").replace(/ LED Series 2| Blinder| LED Quad DMX/, "").replace("ColorBand", "COLORband");
const has = (type, attr) => type.modes.some(m => m.channels.some(c => c.attr === attr));
const paths = kind => kind.art.map(([c, d]) => s("path", { class: c, d }));

/** קו דק, ליד השאלה. more = כמה סוגים אחרים נבחרו יחד איתו */
/** where: המספר, ואיפה הוא בשורה ("Fixture 101", "השמאלי"). השם והמספר תמיד יחד (כלל 3) */
const spotLines = where => where && [h("b", { class: "num" }, where.id.split(", ").map(x => [h("bdi", { dir: "ltr" }, x), " "])), where.side && h("small", null, where.side)];
export function fixtureBadge(type, more = 0, where = null) {
  const kind = kindOf(type);
  return h("div", { class: "fxbadge", "data-type": type.id },
    s("svg", { viewBox: "0 0 100 100", class: "fxart line", "aria-hidden": "true" }, paths(kind)),
    h("b", null, h("bdi", null, shortName(type))), spotLines(where), h("small", null, h("bdi", null, kind.name)), more > 0 && h("small", null, more === 1 ? "ועוד סוג" : `ועוד ${more} סוגים`));
}
export const fixtureStrip = (types, where = () => null) => h("div", { class: "fxstrip" }, types.map(t => fixtureBadge(t, 0, where(t))));

/** כרטיס גדול, במקום תמונת הריג, כשהשאלה היא על פנס אחד */
export function fixtureCard(type, where = null) {
  const kind = kindOf(type), up = kind.out === "up", W = 220, H = 190, z = 1.25, ox = W / 2 - 50 * z + 8, oy = up ? 74 : 2, X = W / 2 + 8, end = oy + (kind.bottom || 91) * z;
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "fxart solid", direction: "ltr", "aria-hidden": "true" });
  const cone = (y0, y1) => s("polygon", { class: "glow", points: `${X - kind.from * z},${y0} ${X + kind.from * z},${y0} ${X + kind.wide},${y1} ${X - kind.wide},${y1}` });
  if (kind.out === "down") svg.append(cone(end, H)); else if (up) svg.append(cone(oy + kind.top * z, 0)); else if (kind.out === "face") svg.append(s("circle", { class: "glow", cx: X, cy: oy + 53 * z, r: 82 }));
  svg.append(s("g", { transform: `translate(${ox} ${oy}) scale(${z})` }, paths(kind)));
  const arrow = (d, x, y, text) => svg.append(s("path", { class: "arr", d }), s("text", { class: "arrt", x, y }, text));
  if (has(type, "Pan")) arrow("M184 20q20 13 0 28M184 48l9 1M184 48l2-9", 176, 14, "Pan");
  if (has(type, "Tilt")) arrow("M44 128q-22-10-20-36M24 92l-6 7M24 92l7 6", 6, 146, "Tilt");
  return h("div", { class: "fxcard", "data-type": type.id },
    h("div", null, h("b", null, h("bdi", null, shortName(type))), where && h("strong", { class: "num" }, h("bdi", { dir: "ltr" }, where.id), where.side && h("span", null, where.side)), h("strong", null, h("bdi", null, kind.name)), h("span", null, kind.he)), svg);
}
