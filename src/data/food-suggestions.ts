import type { Food } from "@/domain/nutrition";
import type { Language } from "@/i18n/messages";

import { callFunction } from "./call-function";

type FoodSuggestion = Pick<
  Food,
  "name" | "english" | "preparation" | "reference" | "nutrients" | "portions"
> & { gramsPerMl: number | null };

type RecipeSuggestion = { food: FoodSuggestion; notes: string };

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
