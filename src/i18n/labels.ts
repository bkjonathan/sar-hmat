import type { Meal } from "@/domain/journal";
import type { Preparation, Source, Unit } from "@/domain/nutrition";
import type { Language } from "./messages";

type Labels = {
  meals: Record<Meal, string>;
  units: Record<Unit, string>;
  preparations: Record<Preparation, string>;
  sources: Record<Source["kind"], string>;
};

export const labels = {
  my: {
    meals: {
      breakfast: "မနက်စာ",
      lunch: "နေ့လယ်စာ",
      dinner: "ညစာ",
      snack: "သရေစာ",
    },
    units: {
      g: "ဂရမ် (g)",
      kg: "ကီလိုဂရမ် (kg)",
      ml: "မီလီလီတာ (ml)",
      l: "လီတာ (L)",
      piece: "ခု",
      slice: "ချပ်",
      bottle: "ဘူး",
      tsp: "လက်ဖက်ရည်ဇွန်း",
      tbsp: "စားပွဲတင်ဇွန်း",
      cup: "ခွက်",
    },
    preparations: {
      raw: "အစိမ်း",
      cooked: "ချက်ပြီး",
      packaged: "အသင့်ထုပ်ပိုး",
    },
    sources: {
      composition: "အစားအစာ အာဟာရဇယား",
      label: "ထုတ်ကုန်အညွှန်း",
      estimate: "ကိုယ်တိုင် ခန့်မှန်းချက်",
      recipe: "အိမ်ချက်နည်း",
    },
  },
  en: {
    meals: {
      breakfast: "Breakfast",
      lunch: "Lunch",
      dinner: "Dinner",
      snack: "Snack",
    },
    units: {
      g: "Grams (g)",
      kg: "Kilograms (kg)",
      ml: "Milliliters (ml)",
      l: "Liters (L)",
      piece: "Piece",
      slice: "Slice",
      bottle: "Bottle",
      tsp: "Teaspoon",
      tbsp: "Tablespoon",
      cup: "Cup",
    },
    preparations: {
      raw: "Raw",
      cooked: "Cooked",
      packaged: "Packaged",
    },
    sources: {
      composition: "Food composition database",
      label: "Product label",
      estimate: "Personal estimate",
      recipe: "Recipe",
    },
  },
} satisfies Record<Language, Labels>;
