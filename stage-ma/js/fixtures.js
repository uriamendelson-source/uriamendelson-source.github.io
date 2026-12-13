// ספריית הפנסים: סוג פנס, Mode, ערוצים, והמרה בין ערך לאדם (אחוזים, מעלות) ל-DMX.

// טווחים בערכים שרואים על המסך. Pan ו-Tilt במעלות: 540 ו-270 הם הנחה כללית, לא של פנס מסוים.
const RANGE = { Pan: [-270, 270], Tilt: [-135, 135] };
export const rangeOf = base => RANGE[base] || [0, 100];
export const clampTo = (base, v) => { const [a, b] = rangeOf(base); return Math.min(b, Math.max(a, v)); };

// "Color R [3/4]" ו-"Control 2" הם אותה תכונה בתא או בעותק אחר
export const baseAttr = a => a.replace(/ [[(].*$/, "").replace(/ \d+$/, "");

// Feature Group ב-MA3, Preset Type ב-MA2. המספר הוא מספר ה-Preset Pool (4.1 = צבע מספר 1).
export const FEATURE_GROUPS = { 1: "Dimmer", 2: "Position", 3: "Gobo", 4: "Color", 5: "Beam", 6: "Focus", 7: "Control" };
export function featureGroup(base) {
  if (base === "Dimmer") return 1;
  if (base === "Pan" || base === "Tilt") return 2;
  if (base.startsWith("Gobo")) return 3;
  if (/^(Color|Hue|Saturation|Tint|CTC)/.test(base)) return 4;
  if (/^(Shutter|Strobe|Prism|Frost|Iris)/.test(base)) return 5;
  if (base === "Zoom" || base === "Focus") return 6;
  return 7;
}
// תכונות שקופצות ולא עוברות בהדרגה ב-Fade: גלגלים, Shutter, אפקטים
export const isSnap = base => /^(Gobo$|Color Wheel|Color Preset|Shutter|Strobe|Prism$|Control|Effect|Speed)/.test(base);
export const isEmitter = base => /^Color (R|G|B|W|A|C|Lime|Indigo)$/.test(base);

function compile(type, mode) {
  const attrs = [], byName = {};
  mode.channels.forEach((c, i) => {
    if (c.attr === "-") return;
    if (c.attr.endsWith(" fine")) { const main = byName[c.attr.slice(0, -5)]; if (!main) throw new Error(`${type.id}: ${c.attr} בלי ערוץ ראשי`); main.fine = i; return; }
    if (byName[c.attr]) throw new Error(`${type.id} ${mode.name}: ${c.attr} מופיע פעמיים`);
    const base = baseAttr(c.attr);
    const a = { attr: c.attr, base, fg: featureGroup(base), coarse: i, fine: null, ranges: c.ranges || null, home: 0 };
    if (c.def != null) a.home = c.def / 255 * 100;
    else if (/^Color [RGB]$/.test(base)) a.home = 100; // פנס LED נפתח בלבן, והעוצמה ב-Dimmer
    attrs.push(byName[c.attr] = a);
  });
  // פנס עם צבע ובלי ערוץ Dimmer מקבל Dimmer וירטואלי, שמכפיל את ערוצי הצבע ביציאה.
  // ב-MA זה תלוי איך נבנה ה-Fixture Type. אצלנו: תמיד.
  const virtualDimmer = !attrs.some(a => a.base === "Dimmer") && attrs.some(a => isEmitter(a.base));
  if (virtualDimmer) attrs.unshift(byName.Dimmer = { attr: "Dimmer", base: "Dimmer", fg: 1, coarse: null, fine: null, ranges: null, home: 0 });
  return { type, name: mode.name, footprint: mode.channels.length, attrs, byName, virtualDimmer, channels: mode.channels };
}

export class FixtureLibrary {
  constructor(json) { this.types = new Map(json.fixtures.map(f => [f.id, f])); this.cache = new Map(); }
  type(id) { const t = this.types.get(id); if (!t) throw new Error(`אין סוג פנס בשם ${id}`); return t; }
  mode(id, name) {
    const key = id + "|" + name;
    if (!this.cache.has(key)) {
      const t = this.type(id), m = t.modes.find(x => x.name === name);
      if (!m) throw new Error(`לפנס ${t.model} אין Mode בשם ${name}. יש: ${t.modes.map(x => x.name).join(", ")}`);
      this.cache.set(key, compile(t, m));
    }
    return this.cache.get(key);
  }
}

// ערך -> 0 עד 255 או 0 עד 65535 (16 ביט: Coarse ו-Fine)
export function toDmx(base, value, bits16) {
  const [a, b] = rangeOf(base), max = bits16 ? 65535 : 255;
  return Math.round((clampTo(base, value) - a) / (b - a) * max);
}

// מוצא תכונות לפי שם. התאמה מלאה קודם, ואם אין, כל התאים של אותה תכונה.
const ALIAS = { colorrgb_r: "color r", colorrgb_g: "color g", colorrgb_b: "color b", colorrgb_w: "color w" };
export function findAttrs(mode, name) {
  const want = ALIAS[name.toLowerCase()] || name.toLowerCase();
  const exact = mode.attrs.filter(a => a.attr.toLowerCase() === want);
  return exact.length ? exact : mode.attrs.filter(a => a.base.toLowerCase() === want);
}
