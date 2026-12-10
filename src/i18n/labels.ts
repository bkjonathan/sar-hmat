import type { Meal, Source } from "@/domain/model";
import type { Unit } from "@/domain/nutrition";
import type { Language } from "./messages";

type Labels = {
  meals: Record<Meal, string>;
  units: Record<Unit, string>;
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
      serving: "တစ်ပွဲစာ",
      piece: "ခု",
      slice: "ချပ်",
      bottle: "ဘူး",
      tsp: "လက်ဖက်ရည်ဇွန်း",
      tbsp: "စားပွဲတင်ဇွန်း",
      cup: "ခွက်",
    },
    sources: {
      usda: "USDA FoodData Central",
      label: "ထုတ်ကုန်အညွှန်း",
      ai: "AI ခန့်မှန်းချက်",
      manual: "ကိုယ်တိုင် ထည့်ထား",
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
      serving: "Serving",
      piece: "Piece",
      slice: "Slice",
      bottle: "Bottle",
      tsp: "Teaspoon",
      tbsp: "Tablespoon",
      cup: "Cup",
    },
    sources: {
      usda: "USDA FoodData Central",
      label: "Product label",
      ai: "AI estimate",
      manual: "Entered by you",
    },
  },
} satisfies Record<Language, Labels>;
