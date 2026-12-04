# ספריות חיצוניות בבמה

## Hydra (hydra-synth)
- **גרסה נעולה:** 1.4.0. לא מעדכנים בלי בדיקה מחדש.
- **מקור:** `https://registry.npmjs.org/hydra-synth/-/hydra-synth-1.4.0.tgz` (המאגר הרשמי של npm), הורד ב-2.12.2026 באישור אוריה.
- **אימות:** חתימת sha512 של החבילה תאמה למאגר: `suKn8wjx5Kqvj5Ev0aTByNzpT+7PTX2Qu83h9mIp7CArFn14VVNxlm6hBS0T/O4GG2E9P9SHvhyN2Ue0f1jH5A==`
- **הקובץ כאן:** `hydra-synth-1.4.0.js` = `dist/hydra-synth.js` מהחבילה, בלי שינוי. sha256: `b4881aa9dfbd990a9e37fe6766581816fc273cdd42471e13bf6e79b705a5a7a1`
- **רישיון:** GNU AGPL v3 (`HYDRA-LICENSE.txt`). קוד המקור של Hydra: https://github.com/hydra-synth/hydra-synth . הקוד של הבמה עצמה פתוח לציבור בריפו `uriamendelson-source.github.io`, כפי שהרישיון דורש.
- **איך משתמשים בה בבטחה:** בלי מיקרופון (`detectAudio:false`), בלי משתנים גלובליים (`makeGlobal:false`), בלי לכידת מסך. הבמה לא מריצה קוד Hydra כטקסט: היא בונה את השרשרת בפונקציות (`osc(...).kaleid(...).out()`). Hydra מריצה בהפעלה `eval` של מחרוזת ריקה; הבמה מחליפה את `eval` בזמן ההפעלה בפונקציה שחוסמת כל קוד לא ריק.
- **מחיר:** regl (מנוע ה-WebGL שבתוך Hydra) בונה פונקציות בזמן ריצה (`Function.apply`), ולכן ה-CSP של הבמה מתיר `unsafe-eval`, בניגוד לביט ולאוזן. זה בסדר כאן כי שום טקסט מבחוץ לא מגיע למנוע: אין שדה קוד, אין רשת, והפרמטרים נבחרים מרשימות קבועות.

## three.js (תלת-ממד, לבמה החופשית)
- **גרסה נעולה:** 0.187.0, בתיקייה `three-0.187.0/`. לא מעדכנים בלי בדיקה מחדש.
- **מקור:** `https://registry.npmjs.org/three/-/three-0.187.0.tgz` (המאגר הרשמי של npm), הורד ב-2.12.2026 באישור אוריה.
- **אימות:** חתימת sha512 של החבילה תאמה למאגר: `Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==`
- **הקבצים, בלי שינוי (sha256):**
  - `three.module.js` (מ-`build/`): `104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341`
  - `three.core.js` (מ-`build/`, נטען על ידי three.module.js): `613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578`
  - `OrbitControls.js` (מ-`examples/jsm/controls/`, סיבוב מצלמה במגע): `e7fca2fe9e7670a828af9b28084669a5909445b7f36f1f26cee9bf8f2961c32c`
- **רישיון:** MIT (`three-0.187.0/THREE-LICENSE.txt`). מותר לשימוש ולפרסום, בתנאי שהרישיון נשאר עם הקבצים.
- **בדיקה:** אין בקבצים `eval` ואין `new Function`, ואין בקשות רשת (הכתובות בקוד הן רק בהערות). לא צריך להרחיב את ה-CSP בגללה.
- **מצב:** הורדה בלבד. עוד לא בשימוש באפליקציה.
