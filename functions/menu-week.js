// The weekly menu's shape, shared by the server and the browser, so it must
// not import Firebase. A week document, users/{uid}/weeks/{Monday}, stores
//   days: { "YYYY-MM-DD": { breakfast: [], lunch: [], dinner: [], snack: [] } }
// Every meal is a list, even with one item. A day with no items is left out.

export const mealNames = /** @type {const} */ ([
  "breakfast",
  "lunch",
  "dinner",
  "snack",
]);
export const maxMealItems = 4;

/**
 * @template T
 * @typedef {Record<string, Record<string, T[]>>} Days
 */
/**
 * @typedef {{ date: string, meal: string }} Slot
 */
/**
 * One edit to a week. Indexes count the meal's items as last read.
 * @template T
 * @typedef {Slot & (
 *   | { op: "add", content: T }
 *   | { op: "set", content: T, index?: number }
 *   | { op: "remove", index: number }
 *   | { op: "clear" }
 *   | { op: "swap", with: Slot }
 * )} Change
 */

/** A change that does not fit the week as it stands. */
export class MenuError extends Error {}

/**
 * The items planned for one meal.
 * @template T
 * @param {Days<T>} days
 * @param {string} date
 * @param {string} meal
 * @returns {T[]}
 */
export function itemsAt(days, date, meal) {
  return days[date]?.[meal] ?? [];
}

/**
 * A copy of the days with one meal's items replaced.
 * @template T
 * @param {Days<T>} days
 * @param {string} date
 * @param {string} meal
 * @param {T[]} items
 * @returns {Days<T>}
 */
export function withItems(days, date, meal, items) {
  const day = Object.fromEntries(
    mealNames.map((name) => [
      name,
      name === meal ? items : itemsAt(days, date, name),
    ]),
  );
  const next = { ...days };
  if (mealNames.some((name) => day[name].length)) next[date] = day;
  else delete next[date];
  return next;
}

/**
 * The days after one change.
 * @template T
 * @param {Days<T>} days
 * @param {Change<T>} change
 * @returns {Days<T>}
 */
export function applyChange(days, change) {
  const { date, meal } = change;
  const items = itemsAt(days, date, meal);
  const missing = () =>
    new MenuError("Choose an item in this meal. Read the latest week first.");
  switch (change.op) {
    case "swap": {
      const other = change.with;
      const moved = withItems(
        days,
        date,
        meal,
        itemsAt(days, other.date, other.meal),
      );
      return withItems(moved, other.date, other.meal, items);
    }
    case "clear":
      return withItems(days, date, meal, []);
    case "remove":
      if (change.index >= items.length) throw missing();
      return withItems(
        days,
        date,
        meal,
        items.filter((_, index) => index !== change.index),
      );
    case "add":
      if (items.length >= maxMealItems)
        throw new MenuError(`A meal holds up to ${maxMealItems} items.`);
      return withItems(days, date, meal, [...items, change.content]);
    case "set":
      if (change.index === undefined)
        return withItems(days, date, meal, [change.content]);
      if (change.index >= items.length) throw missing();
      return withItems(
        days,
        date,
        meal,
        items.map((item, index) =>
          index === change.index ? change.content : item,
        ),
      );
  }
}
