import { starterFoods } from "./catalogue.ts";

export { dateParts, diaryDateLabel, localDate } from "./dates.ts";

import {
  type Calculation,
  calculate,
  type Display,
  defaultDisplay,
  type Food,
  type Quantity,
  roundedNutrients,
} from "./nutrition.ts";

import {
  currentPortion,
  type Recipe,
  recipeBasis,
  type SavedMeal,
} from "./plans.ts";

export const meals = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof meals)[number];
export type DatedGoal = { id: string; protein: number; kcal: number | null };
/** The goal in force on a date. Before any goal is saved, both are null. */
export type Goal = { id: string; protein: number | null; kcal: number | null };
export type Preference = Display & {
  id: "display";
  hideBreakfast?: boolean;
  language?: "my" | "en";
};
export type PersonalFood = Food & { archived?: boolean };
export type DiaryEntry = {
  id: string;
  date: string;
  meal: Meal;
  food: Food;
  savedMealId?: string;
  calculation: Calculation;
  createdAt: string;
  updatedAt: string;
};

export type Collections = {
  foods: PersonalFood;
  goals: DatedGoal;
  preferences: Preference;
  entries: DiaryEntry;
  meals: SavedMeal;
  recipes: Recipe;
};
export type Collection = keyof Collections;
export type JournalData = { [K in Collection]: Collections[K][] };
export const emptyJournal: JournalData = {
  foods: [],
  goals: [],
  preferences: [],
  entries: [],
  meals: [],
  recipes: [],
};
export type Mutation = {
  [K in Collection]: { collection: K; id: string; value?: Collections[K] };
}[Collection];
export type Save = (mutations: Mutation[]) => void;

export function currentFoods(
  foods: readonly PersonalFood[],
  recipes: readonly Recipe[] = [],
): Food[] {
  const merged = new Map<string, PersonalFood>(
    starterFoods.map((item) => [item.id, item]),
  );
  for (const item of foods)
    merged.set(item.id, {
      ...item,
      catalog: merged.has(item.id) ? "starter" : "personal",
    });
  const ingredients = [...merged.values()].filter((food) => !food.archived);
  for (const recipe of recipes) {
    const basis = recipeBasis(recipe.items, ingredients, recipe.yield, {
      id: recipe.id,
      name: recipe.name,
      english: recipe.english ?? recipe.food.english,
      revision: recipe.food.revision,
    });
    merged.set(
      recipe.id,
      basis ?? {
        ...recipe.food,
        missingIngredients: true,
        catalog: "recipe",
        reference: {
          amount: recipe.yield.amount,
          unit: recipe.yield.method === "servings" ? "serving" : "g",
        },
        nutrients: {
          kcal: null,
          protein: null,
          carbs: null,
          fat: null,
          fiber: null,
        },
      },
    );
  }
  return [...merged.values()]
    .filter((item) => !item.archived)
    .map(({ archived: _archived, ...food }) => food);
}

export function goalOn(goals: readonly DatedGoal[], date: string): Goal {
  return goals.reduce<Goal>(
    (previous, goal) =>
      goal.id <= date && goal.id > previous.id ? goal : previous,
    { id: "", protein: null, kcal: null },
  );
}

export function preferences(data: JournalData): Omit<Preference, "id"> {
  return (
    data.preferences.find((item) => item.id === "display") ?? defaultDisplay
  );
}

export function entryFor(
  date: string,
  meal: Meal,
  food: Food,
  quantity: Quantity,
  previous?: DiaryEntry,
): DiaryEntry | null {
  const calculation = calculate(food, quantity);
  if (!calculation) return null;
  const now = new Date().toISOString();
  return {
    id: previous?.id ?? crypto.randomUUID(),
    date,
    meal,
    food: { ...food, aliases: [] },
    calculation: {
      ...calculation,
      nutrients: roundedNutrients(calculation.nutrients),
    },
    ...(previous?.savedMealId && { savedMealId: previous.savedMealId }),
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };
}

const byCreation = (left: DiaryEntry, right: DiaryEntry) =>
  left.createdAt.localeCompare(right.createdAt) ||
  left.id.localeCompare(right.id);

/** The latest earlier day among the loaded entries that has this meal logged. */
export function previousMeal(
  entries: readonly DiaryEntry[],
  date: string,
  meal: Meal,
): { date: string; entries: DiaryEntry[] } | null {
  let source = "";
  for (const item of entries)
    if (item.meal === meal && item.date < date && item.date > source)
      source = item.date;
  if (!source) return null;
  return {
    date: source,
    entries: entries
      .filter((item) => item.date === source && item.meal === meal)
      .sort(byCreation),
  };
}

/**
 * New entries that repeat earlier ones on another day and meal. Like a saved
 * meal, each copy uses the food's current values. If the food is gone or can
 * no longer convert the portion, the copy keeps the values it was logged with.
 */
export function repeatedEntries(
  source: readonly DiaryEntry[],
  date: string,
  meal: Meal,
  foods: readonly Food[],
  now = Date.now(),
): DiaryEntry[] {
  return source.flatMap((item, index) => {
    const food = foods.find(
      (candidate) =>
        candidate.id === item.food.id &&
        (!item.food.catalog ||
          !candidate.catalog ||
          candidate.catalog === item.food.catalog),
    );
    const copy =
      (food &&
        entryFor(
          date,
          meal,
          food,
          currentPortion(item.calculation.portion, food),
        )) ||
      entryFor(date, meal, item.food, item.calculation.portion);
    if (!copy) return [];
    // Distinct times keep the copied order in the diary.
    const stamp = new Date(now + index).toISOString();
    return [
      {
        ...copy,
        createdAt: stamp,
        updatedAt: stamp,
        ...(item.savedMealId && { savedMealId: item.savedMealId }),
      },
    ];
  });
}
