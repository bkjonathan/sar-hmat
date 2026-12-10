import { FirebaseError } from "firebase/app";
import type { Nutrients } from "@/domain/model";
import type { Unit } from "@/domain/nutrition";
import type { Language, Message } from "@/i18n/messages";

import { callFunction } from "./call-function";

/** Nutrients are per 100 g or 100 ml; portions are in the same metric unit. */
type FoodSuggestion = {
  name: string;
  english: string;
  reference: { amount: number; unit: "g" | "ml" };
  nutrients: Nutrients;
  portions: Partial<Record<Unit, { amount: number; unit: "g" | "ml" }>>;
};

export type RecipeBreakdown = {
  notes: string;
  ingredients: { name: string; grams: number; nutrients: Nutrients }[];
  batch: Nutrients;
  yieldAmount: number;
};
type RecipeSuggestion = RecipeBreakdown & { food: FoodSuggestion };

/** Maps the AI callables' key and quota errors to a message people can act on. */
export function aiErrorMessage(cause: unknown, fallback: Message): Message {
  if (!(cause instanceof FirebaseError)) return fallback;
  switch (cause.message) {
    case "ai-setup-required":
    case "ai-key-unreadable":
      return "aiSetupRequired";
    case "gemini-key-rejected":
      return "geminiKeyRejected";
    case "gemini-key-quota":
      return "geminiKeyQuota";
    case "ai-daily-limit":
      return "aiDailyLimit";
    default:
      return fallback;
  }
}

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
