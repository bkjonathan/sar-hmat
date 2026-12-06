// The documents the app stores, one type per Firestore collection.
// `id` is the document ID. `createdAt` and `updatedAt` are milliseconds,
// filled in by the repo when a document is read.
import type { Unit } from "./nutrition.ts";

export type NutrientName = "kcal" | "protein" | "carbs" | "fat" | "fiber";
/** null means unknown, which is different from zero. */
export type Nutrients = Record<NutrientName, number | null>;

export const meals = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof meals)[number];

export type BaseUnit = "g" | "ml" | "serving" | "piece";

type Stamps = { createdAt?: number; updatedAt?: number };

export type Profile = Stamps & {
  language: "my" | "en";
  timeZone: string;
  goals: { protein: number | null; kcal: number | null };
  hideBreakfast: boolean;
};

export type Source = {
  kind: "usda" | "label" | "ai" | "manual";
  detail?: string;
  url?: string;
};

export type Ingredient = { foodId: string; grams: number };

export type Food = Stamps & {
  id: string;
  name: string;
  nameEn: string;
  type: "ingredient" | "recipe";
  /** The nutrients are for this amount. */
  per: { amount: number; unit: BaseUnit };
  nutrients: Nutrients;
  /** Grams (or ml, for a food measured in ml) in one of each unit. */
  portions: Partial<Record<Unit, number>>;
  source?: Source;
  ingredients?: Ingredient[];
  yield?: { grams?: number; servings?: number };
  archived: boolean;
};

export type Portion = { foodId: string; amount: number; unit: Unit };

export type SavedMeal = Stamps & {
  id: string;
  name: string;
  nameEn: string;
  items: Portion[];
};

export type Log = Stamps & {
  id: string;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  meal: Meal;
  foodId: string | null;
  /** The food's name when it was logged. */
  name: string;
  amount: number;
  unit: Unit;
  grams: number | null;
  nutrients: Nutrients;
  savedMealId?: string;
};

export type MenuItem =
  | { kind: "dish"; name: string }
  | { kind: "food"; foodId: string; amount: number; unit: Unit }
  | { kind: "savedMeal"; mealId: string };

export type DayMenu = Record<Meal, MenuItem[]>;

export type Week = {
  /** The Monday that starts the week, YYYY-MM-DD. */
  id: string;
  days: Record<string, DayMenu>;
  /** Raised on every write so the chat connector can spot a stale read. */
  revision: number;
  updatedAt?: number;
};
