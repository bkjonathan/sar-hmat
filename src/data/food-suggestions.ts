import type { Functions } from "firebase/functions";
import type { Food } from "@/domain/nutrition";
import type { Language } from "@/i18n/messages";

type FoodSuggestion = Pick<
  Food,
  "name" | "english" | "preparation" | "reference" | "nutrients" | "portions"
> & { gramsPerMl: number | null };

type RecipeSuggestion = { food: FoodSuggestion; notes: string };

let functions: Functions | undefined;

async function requestSuggestion<Input, Result>(
  endpoint: string,
  input: Input,
  timeout: number,
) {
  const { connectFunctionsEmulator, getFunctions, httpsCallable } =
    await import("firebase/functions");
  if (!functions) {
    const instance = getFunctions(undefined, "asia-southeast1");
    if (process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "true") {
      connectFunctionsEmulator(instance, window.location.hostname, 5001);
    }
    functions = instance;
  }
  const callable = httpsCallable<Input, Result>(functions, endpoint, {
    timeout,
  });
  const { data } = await callable(input);
  return data;
}

export function requestFoodSuggestion(name: string) {
  return requestSuggestion<{ name: string }, FoodSuggestion>(
    "suggestFood",
    { name },
    25_000,
  );
}

export function requestRecipeFood(recipe: string, language: Language) {
  return requestSuggestion<
    { recipe: string; language: Language },
    RecipeSuggestion
  >("suggestRecipeFood", { recipe, language }, 40_000);
}
