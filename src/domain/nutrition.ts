import type * as model from "./model.ts";

export const units = [
  "g",
  "kg",
  "ml",
  "l",
  "serving",
  "piece",
  "slice",
  "bottle",
  "tsp",
  "tbsp",
  "cup",
] as const;
export type Unit = (typeof units)[number];
export const nutrientKeys = [
  "kcal",
  "protein",
  "carbs",
  "fat",
  "fiber",
] as const;

export const householdUnits = [
  "serving",
  "piece",
  "slice",
  "bottle",
  "tsp",
  "tbsp",
  "cup",
] as const;
const fractions: Record<string, string> = {
  "¼": "1/4",
  "½": "1/2",
  "¾": "3/4",
  "⅓": "1/3",
  "⅔": "2/3",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8",
};

/** The highest daily goals the app accepts. Firestore rules match these. */
export const goalLimits = { protein: 500, kcal: 10_000 } as const;

const metricLimits: Partial<Record<Unit, number>> = {
  g: 100_000,
  ml: 100_000,
  kg: 100,
  l: 100,
};

/** The most one diary entry can hold in this unit (100 kg, or 1,000 pieces). */
export function amountLimit(unit: Unit): number {
  return metricLimits[unit] ?? 1000;
}

/**
 * The kcal that protein, carbs and fat suggest (4, 4 and 9 kcal per gram)
 * when the declared kcal is off by more than 20% and more than 50 kcal;
 * otherwise null, also when any value is unknown.
 */
export function macroMismatch(n: model.Nutrients): number | null {
  const { kcal, protein, carbs, fat } = n;
  if (kcal === null || protein === null || carbs === null || fat === null)
    return null;
  const estimate = 4 * protein + 4 * carbs + 9 * fat;
  const gap = Math.abs(kcal - estimate);
  return gap > 50 && gap > 0.2 * Math.max(kcal, estimate) ? estimate : null;
}

/** An entry above this many kcal asks before it is saved. */
export const largeEntryKcal = 5000;

export function positive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function parseAmount(input: string, allowZero = false): number | null {
  const value = input
    .replace(/[၀-၉]/g, (digit) => String(digit.charCodeAt(0) - 0x1040))
    .replace(/[¼½¾⅓⅔⅛⅜⅝⅞]/g, (fraction) => ` ${fractions[fraction]}`)
    .trim();
  const ratio = /^(?:(\d+)\s+)?(\d+)\s*[/⁄]\s*(\d+)$/.exec(value);
  const number = ratio
    ? Number(ratio[1] ?? 0) + Number(ratio[2]) / Number(ratio[3])
    : /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)
      ? Number(value)
      : NaN;
  return Number.isFinite(number) && (allowZero ? number >= 0 : number > 0)
    ? number
    : null;
}

/** A number for display (whole by default), or a dash when it is unknown. */
export function displayNumber(value: number | null, digits = 0): string {
  return value === null
    ? "—"
    : new Intl.NumberFormat("en", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(value);
}

const metricSizes: Partial<Record<Unit, number>> = {
  g: 1,
  kg: 1000,
  ml: 1,
  l: 1000,
};

/** A food is measured in ml when its nutrients are per ml, otherwise in grams. */
export function metricUnit(food: model.Food): "g" | "ml" {
  return food.per.unit === "ml" ? "ml" : "g";
}

/** Grams (or ml) in one unit of the food, or null when the unit does not convert. */
function unitSize(food: model.Food, unit: Unit): number | null {
  const metric = metricSizes[unit];
  if (metric !== undefined)
    return (unit === "g" || unit === "kg") === (metricUnit(food) === "g")
      ? metric
      : null;
  const portion = food.portions[unit];
  return portion !== undefined && positive(portion) ? portion : null;
}

/** Grams (or ml) in an amount of the food, or null when it cannot be known. */
export function gramsFor(
  food: model.Food,
  amount: number,
  unit: Unit,
): number | null {
  const size = unitSize(food, unit);
  return size === null || !positive(amount) ? null : amount * size;
}

export function nutrientsFor(
  food: model.Food,
  amount: number,
  unit: Unit,
): model.Nutrients | null {
  if (!positive(amount) || !positive(food.per.amount)) return null;
  let factor = amount / food.per.amount;
  if (unit !== food.per.unit) {
    const from = unitSize(food, unit);
    const to = unitSize(food, food.per.unit);
    if (from === null || to === null) return null;
    factor = (amount * from) / (food.per.amount * to);
  }
  return roundAll(food.nutrients, factor);
}

/** The units an amount of this food can be entered in. */
export function unitsFor(food: model.Food): Unit[] {
  return units.filter((unit) => nutrientsFor(food, 1, unit) !== null);
}

function roundAll(values: model.Nutrients, scale = 1): model.Nutrients {
  const result = { ...values };
  for (const key of nutrientKeys) {
    const value = values[key];
    result[key] = value === null ? null : Number((value * scale).toFixed(3));
  }
  return result;
}

/** Sums nutrients. Any unknown value makes that nutrient's total unknown. */
export function sumNutrients(
  items: readonly model.Nutrients[],
): model.Nutrients {
  const total: model.Nutrients = {
    kcal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
  };
  for (const item of items)
    for (const key of nutrientKeys) {
      const value = item[key];
      const sum = total[key];
      total[key] = sum === null || value === null ? null : sum + value;
    }
  return roundAll(total);
}

/**
 * The basis, nutrients and portions of a recipe made from these ingredients.
 * With a cooked weight the nutrients are per batch weight; with only servings
 * they are per batch of servings; with neither, per raw ingredient weight.
 */
export function recipeValues(
  ingredients: readonly model.Ingredient[],
  foods: readonly model.Food[],
  made: NonNullable<model.Food["yield"]> = {},
): Pick<model.Food, "per" | "nutrients" | "portions"> {
  const nutrients = sumNutrients(
    ingredients.map(({ foodId, grams }) => {
      const food = foods.find((item) => item.id === foodId);
      return (
        (food && nutrientsFor(food, grams, metricUnit(food))) ?? {
          kcal: null,
          protein: null,
          carbs: null,
          fat: null,
          fiber: null,
        }
      );
    }),
  );
  const { grams, servings } = made;
  if (grams && positive(grams))
    return {
      per: { amount: grams, unit: "g" },
      nutrients,
      portions:
        servings && positive(servings) ? { serving: grams / servings } : {},
    };
  if (servings && positive(servings))
    return {
      per: { amount: servings, unit: "serving" },
      nutrients,
      portions: {},
    };
  const raw = ingredients.reduce((sum, item) => sum + item.grams, 0);
  return { per: { amount: raw, unit: "g" }, nutrients, portions: {} };
}
