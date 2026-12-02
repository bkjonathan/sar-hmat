import type { Food, Nutrients } from "@/domain/nutrition";
import type { Language } from "@/i18n/messages";

import { callFunction } from "./call-function";

type FoodSuggestion = Pick<
  Food,
  "name" | "english" | "preparation" | "reference" | "nutrients" | "portions"
> & { gramsPerMl: number | null };

export type RecipeBreakdown = {
  notes: string;
  ingredients: { name: string; grams: number; nutrients: Nutrients }[];
  batch: Nutrients;
  yieldAmount: number;
};
type RecipeSuggestion = RecipeBreakdown & { food: FoodSuggestion };

export function requestFoodSuggestion(name: string) {
  return callFunction<{ name: string }, FoodSuggestion>(
    "suggestFood",
    { name },
    25_000,
  );
}

export function requestRecipeFood(recipe: string, language: Language) {
  return callFunction<{ recipe: string; language: Language }, RecipeSuggestion>(
    "suggestRecipeFood",
    { recipe, language },
    40_000,
  );
}
