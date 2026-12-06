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
export type HouseholdUnit = Exclude<Unit, "g" | "kg" | "ml" | "l">;
export type Quantity = { amount: number; unit: Unit };
export const extraNutrients = ["carbs", "fat", "fiber"] as const;
export const nutrientKeys = ["kcal", "protein", ...extraNutrients] as const;
export type Nutrients = {
  kcal: number | null;
  protein: number | null;
} & Partial<Record<(typeof extraNutrients)[number], number | null>>;
export type Catalog = "starter" | "personal" | "recipe";
export type Source = {
  kind: "composition" | "label" | "estimate" | "recipe";
  detail: string;
  url?: string;
};
export type Preparation = "raw" | "cooked" | "packaged";
export type Equivalents = Partial<Record<HouseholdUnit, Quantity>>;
export type Food = {
  id: string;
  catalog?: Catalog;
  name: string;
  english: string;
  aliases: string[];
  recipeFromText?: boolean;
  // Set only on a derived recipe whose ingredients cannot currently be resolved.
  missingIngredients?: true;
  preparation: Preparation;
  reference: Quantity;
  nutrients: Nutrients;
  source: Source;
  revision: string;
  portions: Equivalents;
  gramsPerMl?: number;
};

export type Calculation = {
  portion: Quantity;
  normalized: Quantity;
  factor: number;
  nutrients: Nutrients;
};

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

const metric = {
  g: { dimension: "g", scale: 1 },
  kg: { dimension: "g", scale: 1000 },
  ml: { dimension: "ml", scale: 1 },
  l: { dimension: "ml", scale: 1000 },
} as const;

function metricBasis(unit: Unit, food: Food) {
  if (Object.hasOwn(metric, unit)) return metric[unit as keyof typeof metric];
  const portion = food.portions[unit as HouseholdUnit];
  if (
    !portion ||
    !positive(portion.amount) ||
    !Object.hasOwn(metric, portion.unit)
  )
    return null;
  const basis = metric[portion.unit as keyof typeof metric];
  return { dimension: basis.dimension, scale: portion.amount * basis.scale };
}

export function conversionFactor(
  from: Unit,
  to: Unit,
  food: Food,
): number | null {
  if (from === to) return 1;
  const left = metricBasis(from, food);
  const right = metricBasis(to, food);
  if (!left || !right) return null;
  if (left.dimension === right.dimension) return left.scale / right.scale;
  const density = food.gramsPerMl;
  if (density === undefined || !positive(density)) return null;
  return (
    (left.dimension === "ml" ? left.scale * density : left.scale / density) /
    right.scale
  );
}

export function availableUnits(food: Food): Unit[] {
  return units.filter(
    (unit) => conversionFactor(unit, food.reference.unit, food) !== null,
  );
}

export function suggestedAmount(food: Food): number {
  if (food.source.kind !== "recipe") return food.reference.amount;
  return food.reference.unit === "piece" || food.reference.unit === "serving"
    ? 1
    : Math.min(100, food.reference.amount);
}

export function calculate(food: Food, portion: Quantity): Calculation | null {
  if (food.missingIngredients) return null;
  const factor = conversionFactor(portion.unit, food.reference.unit, food);
  if (
    factor === null ||
    !positive(portion.amount) ||
    !positive(food.reference.amount)
  )
    return null;
  const normalized = portion.amount * factor;
  if (!positive(normalized)) return null;
  const nutrients = scaleNutrients(
    food.nutrients,
    normalized / food.reference.amount,
  );
  if (
    Object.values(nutrients).some(
      (value) => value !== null && (!Number.isFinite(value) || value < 0),
    )
  )
    return null;
  return {
    portion,
    normalized: { amount: normalized, unit: food.reference.unit },
    factor,
    nutrients,
  };
}

export function scaleNutrients(values: Nutrients, scale: number): Nutrients {
  const result: Nutrients = { kcal: null, protein: null };
  for (const key of nutrientKeys) {
    const amount = values[key];
    if (amount !== undefined)
      result[key] = amount === null ? null : amount * scale;
  }
  return result;
}

export function roundedNutrients(values: Nutrients): Nutrients {
  const result = { ...values };
  for (const key of nutrientKeys) {
    const amount = result[key];
    if (typeof amount === "number") result[key] = Number(amount.toFixed(3));
  }
  return result;
}

// A total with any missing ingredient value remains unknown for that nutrient.
export function completeTotals(items: readonly Nutrients[]): Nutrients {
  const result: Nutrients = { kcal: null, protein: null };
  for (const key of nutrientKeys) {
    result[key] = items.some((item) => item[key] == null)
      ? null
      : items.reduce((total, item) => total + (item[key] ?? 0), 0);
  }
  return result;
}

export function totalNutrients(items: readonly Nutrients[]) {
  let kcal = 0;
  let protein = 0;
  let unknownKcal = 0;
  let unknownProtein = 0;
  for (const item of items) {
    kcal += item.kcal ?? 0;
    protein += item.protein ?? 0;
    if (item.kcal === null) unknownKcal++;
    if (item.protein === null) unknownProtein++;
  }
  return { kcal, protein, unknownKcal, unknownProtein };
}

export type Precision = 0 | 1 | 2;
export type Display = { kcal: Precision; protein: Precision };
export const defaultDisplay: Display = { kcal: 0, protein: 0 };

export function displayNumber(
  value: number | null,
  precision: Precision = 0,
): string {
  return value === null
    ? "—"
    : new Intl.NumberFormat("en", {
        minimumFractionDigits: precision,
        maximumFractionDigits: precision,
      }).format(value);
}

// Food math for the stored food documents in model.ts.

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
