import { maxPlanParts, planPartSize } from "../../functions/plan-parts.js";
import {
  type Catalog,
  calculate,
  completeTotals,
  type Food,
  type Quantity,
  roundedNutrients,
} from "./nutrition.ts";
export const maxPlanItems = maxPlanParts * planPartSize;
export const recipeSourceDetail = "recipe-computed";
export type PlanItem = {
  foodId: string;
  catalog?: Catalog;
  foodRevision?: string;
  portion: Quantity;
};
export type SavedMeal = {
  id: string;
  name: string;
  english?: string;
  items: PlanItem[];
};
export type RecipeYield = { method: "servings" | "weight"; amount: number };
export type Recipe = {
  id: string;
  name: string;
  english?: string;
  items: PlanItem[];
  yield: RecipeYield;
  food: Food;
};

export function resolvePlan(
  items: readonly PlanItem[],
  foods: readonly Food[],
) {
  return items.map(({ foodId, catalog, portion: savedPortion }) => {
    const food = foods.find(
      (item) =>
        item.id === foodId &&
        (!catalog || !item.catalog || item.catalog === catalog),
    );
    // Older recipe servings were stored as pieces. Only adapt references to recipes.
    const portion = currentPortion(savedPortion, food);
    return {
      food,
      portion,
      calculation: food ? calculate(food, portion) : null,
    };
  });
}

export function currentPortion(portion: Quantity, food?: Food): Quantity {
  return food?.source.kind === "recipe" &&
    food.reference.unit === "serving" &&
    portion.unit === "piece"
    ? { ...portion, unit: "serving" }
    : portion;
}

export function recipeBasis(
  items: readonly PlanItem[],
  foods: readonly Food[],
  yieldInfo: RecipeYield,
  metadata: Pick<Food, "id" | "name" | "revision"> & { english?: string },
): Food | null {
  const resolved = resolvePlan(items, foods);
  if (
    !resolved.length ||
    resolved.some((item) => !item.calculation) ||
    !Number.isFinite(yieldInfo.amount) ||
    yieldInfo.amount <= 0 ||
    (yieldInfo.method === "servings" && !Number.isInteger(yieldInfo.amount))
  )
    return null;
  const total = completeTotals(
    resolved.flatMap(({ calculation }) =>
      calculation ? [calculation.nutrients] : [],
    ),
  );
  return {
    english: "",
    ...metadata,
    catalog: "recipe",
    aliases: [],
    preparation: "cooked",
    portions: {},
    reference: {
      amount: yieldInfo.amount,
      unit: yieldInfo.method === "weight" ? "g" : "serving",
    },
    nutrients: roundedNutrients(total),
    source: { kind: "recipe", detail: recipeSourceDetail },
  };
}
