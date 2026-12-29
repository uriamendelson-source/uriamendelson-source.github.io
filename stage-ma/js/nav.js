// מעבר בין מסכים. שלב מחליף שלב בלי להיערם בהיסטוריה, ולכן "חזרה" של הטלפון מגיעה תמיד לבית, ולא לשלב הקודם.
/** מגיעים לשלב מהבית: מסמנים שהבית נמצא מתחתיו */
export const fromHome = () => history.replaceState({ home: true }, "");
export function swap(id) {
  history.replaceState(history.state, "", "#" + id);
  dispatchEvent(new HashChangeEvent("hashchange")); // replaceState לא מודיע לבד
}
export const goHome = () => history.state?.home ? history.back() : swap("");
