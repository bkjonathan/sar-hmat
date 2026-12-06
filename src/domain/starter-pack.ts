// Foods, recipes and saved meals that "Set up starter foods" copies into an
// account. Once copied they are the user's own documents. Nothing here is read
// at runtime by any other screen.
import type { Food, Ingredient, Nutrients, SavedMeal } from "./model.ts";
import { recipeValues, type Unit } from "./nutrition.ts";

/** Values per 100 g from USDA FoodData Central, SR Legacy. */
function usda(
  key: string,
  name: string,
  nameEn: string,
  fdc: number,
  [kcal, protein, carbs, fat, fiber]: [number, number, number, number, number],
  portions: Food["portions"] = {},
): Food {
  return {
    id: `starter-${key}`,
    name,
    nameEn,
    type: "ingredient",
    per: { amount: 100, unit: "g" },
    nutrients: { kcal, protein, carbs, fat, fiber } satisfies Nutrients,
    portions,
    source: {
      kind: "usda",
      detail: `USDA FoodData Central · SR Legacy · ${fdc}`,
      url: `https://fdc.nal.usda.gov/food-details/${fdc}/nutrients`,
    },
    archived: false,
  };
}

const ingredients = [
  usda(
    "rice-cooked",
    "ထမင်းဖြူ",
    "Cooked white rice",
    168878,
    [130, 2.69, 28.17, 0.28, 0.4],
    { cup: 158 },
  ),
  usda(
    "rice-noodles",
    "မုန့်ဖတ် (ပြုတ်ပြီး)",
    "Rice noodles, cooked",
    168914,
    [108, 1.79, 24.01, 0.2, 1],
    { cup: 176 },
  ),
  usda(
    "wheat-bread",
    "ဂျုံပေါင်မုန့်",
    "Wheat bread",
    172686,
    [274, 10.67, 47.54, 4.53, 4],
    { slice: 29 },
  ),
  usda(
    "egg-boiled",
    "ကြက်ဥပြုတ်",
    "Hard-boiled egg",
    173424,
    [155, 12.58, 1.12, 10.61, 0],
    { piece: 50 },
  ),
  usda(
    "chicken-breast-raw",
    "ကြက်ရင်အုံ အစိမ်း",
    "Raw chicken breast",
    171077,
    [120, 22.5, 0, 2.62, 0],
  ),
  usda(
    "chicken-breast-cooked",
    "ကြက်ရင်အုံကင်",
    "Roasted chicken breast",
    171477,
    [165, 31.02, 0, 3.57, 0],
  ),
  usda(
    "pork-lean-cooked",
    "အဆီမပါတဲ့ ဝက်သားကင်",
    "Roasted lean pork tenderloin",
    168250,
    [143, 26.17, 0, 3.51, 0],
  ),
  usda(
    "fish-tilapia-cooked",
    "တီလားပီးယားငါး ကင်",
    "Tilapia, cooked",
    175177,
    [128, 26.15, 0, 2.65, 0],
  ),
  usda(
    "tuna-canned",
    "တူနာငါးစည်သွတ်",
    "Canned light tuna in water, drained",
    173709,
    [86, 19.44, 0, 0.96, 0],
  ),
  usda("tofu", "တိုဖူး", "Tofu, regular", 172476, [76, 8.08, 1.87, 4.78, 0.3]),
  usda(
    "whole-milk",
    "နွားနို့ အဆီပြည့်",
    "Whole milk, 3.25% milkfat",
    171265,
    [61, 3.15, 4.8, 3.25, 0],
    { cup: 244 },
  ),
  usda(
    "cooking-oil",
    "ဟင်းချက်ဆီ",
    "Cooking oil (olive oil values)",
    171413,
    [884, 0, 0, 100, 0],
    { tsp: 4.5, tbsp: 13.5 },
  ),
  usda("sugar", "သကြားဖြူ", "Granulated sugar", 169655, [387, 0, 99.98, 0, 0], {
    tsp: 4.2,
    cup: 200,
  }),
  usda(
    "peanut-butter",
    "မြေပဲထောပတ်",
    "Smooth peanut butter, unsalted",
    172470,
    [598, 22.21, 22.31, 51.36, 5],
    { tbsp: 16 },
  ),
  usda("onion", "ကြက်သွန်နီ", "Onion, raw", 170000, [40, 1.1, 9.34, 0.1, 1.7], {
    piece: 110,
  }),
  usda(
    "tomato",
    "ခရမ်းချဉ်သီး",
    "Tomato, raw",
    170457,
    [18, 0.88, 3.89, 0.2, 1.2],
    { piece: 123 },
  ),
  usda("cabbage", "ဂေါ်ဖီထုပ်", "Cabbage, raw", 169975, [25, 1.28, 5.8, 0.1, 2.5], {
    cup: 89,
  }),
  usda(
    "spinach",
    "ဟင်းနုနွယ်ရွက်",
    "Spinach, raw",
    168462,
    [23, 2.86, 3.63, 0.39, 2.2],
    { cup: 30 },
  ),
  usda(
    "potato-boiled",
    "အာလူးပြုတ်",
    "Potato, boiled, without skin",
    170440,
    [86, 1.71, 20.01, 0.1, 1.8],
  ),
  usda("banana", "ငှက်ပျောသီး", "Banana", 173944, [89, 1.09, 22.84, 0.33, 2.6], {
    piece: 118,
  }),
  usda("mango", "သရက်သီး", "Mango", 169910, [60, 0.82, 14.98, 0.38, 1.6], {
    cup: 165,
  }),
];

function recipe(
  key: string,
  name: string,
  nameEn: string,
  servings: number,
  parts: Record<string, number>,
): Food {
  const list: Ingredient[] = Object.entries(parts).map(([part, grams]) => ({
    foodId: `starter-${part}`,
    grams,
  }));
  const made = { servings };
  return {
    id: `starter-${key}`,
    name,
    nameEn,
    type: "recipe",
    ...recipeValues(list, ingredients, made),
    source: { kind: "manual", detail: "SarHmat starter recipe" },
    ingredients: list,
    yield: made,
    archived: false,
  };
}

const recipes = [
  recipe("mohinga", "မုန့်ဟင်းခါး", "Mohinga", 4, {
    "rice-noodles": 700,
    "fish-tilapia-cooked": 300,
    onion: 150,
    "egg-boiled": 100,
    "cooking-oil": 30,
  }),
  recipe("chicken-curry", "ကြက်သားဟင်း", "Chicken curry", 4, {
    "chicken-breast-raw": 500,
    onion: 200,
    tomato: 150,
    "potato-boiled": 300,
    "cooking-oil": 40,
  }),
  recipe("fried-rice", "ထမင်းကြော်", "Fried rice", 2, {
    "rice-cooked": 500,
    "egg-boiled": 100,
    onion: 80,
    cabbage: 100,
    "cooking-oil": 30,
  }),
];

export const starterFoods: readonly Food[] = [...ingredients, ...recipes];

function meal(
  key: string,
  name: string,
  nameEn: string,
  items: [string, number, Unit][],
): SavedMeal {
  return {
    id: `starter-${key}`,
    name,
    nameEn,
    items: items.map(([food, amount, unit]) => ({
      foodId: `starter-${food}`,
      amount,
      unit,
    })),
  };
}

export const starterMeals: readonly SavedMeal[] = [
  meal("bread-egg-breakfast", "ပေါင်မုန့်နဲ့ ကြက်ဥ မနက်စာ", "Bread and egg breakfast", [
    ["wheat-bread", 2, "slice"],
    ["egg-boiled", 1, "piece"],
    ["whole-milk", 1, "cup"],
  ]),
  meal("mohinga-breakfast", "မုန့်ဟင်းခါး မနက်စာ", "Mohinga breakfast", [
    ["mohinga", 1, "serving"],
    ["banana", 1, "piece"],
  ]),
  meal("rice-chicken-curry", "ထမင်းနဲ့ ကြက်သားဟင်း", "Rice and chicken curry", [
    ["rice-cooked", 1, "cup"],
    ["chicken-curry", 1, "serving"],
    ["cabbage", 100, "g"],
  ]),
];
