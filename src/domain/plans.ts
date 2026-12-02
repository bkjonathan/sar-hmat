import { maxPlanParts, planPartSize } from "../../functions/plan-parts.js";
import {
  calculate,
  type Food,
  type Quantity,
  totalNutrients,
} from "./nutrition.ts";
export const maxPlanItems = maxPlanParts * planPartSize;
export const recipeSourceDetail = "ပါဝင်ပစ္စည်းများနှင့် ချက်ပြီးရရှိသည့် ပမာဏ";
export type PlanItem = { foodId: string; portion: Quantity };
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
  return items.map(({ foodId, portion }) => {
    const food = foods.find((item) => item.id === foodId);
    return {
      food,
      portion,
      calculation: food ? calculate(food, portion) : null,
    };
  });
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
  const total = totalNutrients(
    resolved.flatMap(({ calculation }) =>
      calculation ? [calculation.nutrients] : [],
    ),
  );
  return {
    english: "",
    ...metadata,
    aliases: [],
    preparation: "cooked",
    portions: {},
    reference: {
      amount: yieldInfo.amount,
      unit: yieldInfo.method === "weight" ? "g" : "piece",
    },
    nutrients: {
      kcal: total.unknownKcal ? null : total.kcal,
      protein: total.unknownProtein ? null : total.protein,
    },
    source: { kind: "recipe", detail: recipeSourceDetail },
  };
}
