import type { Equivalents, Food, Preparation } from "./nutrition.ts";

function food(
  id: string,
  name: string,
  english: string,
  aliases: string[],
  preparation: Preparation,
  fdc: number,
  kcal: number,
  protein: number,
  portions: Equivalents = {},
  gramsPerMl?: number,
): Food {
  return {
    id,
    name,
    english,
    aliases,
    preparation,
    reference: { amount: 100, unit: "g" },
    nutrients: { kcal, protein },
    source: {
      kind: "composition",
      detail: `USDA FoodData Central · SR Legacy · ${fdc}`,
      url: `https://fdc.nal.usda.gov/food-details/${fdc}/nutrients`,
    },
    revision: `sr-legacy-${fdc}-1`,
    portions,
    ...(gramsPerMl === undefined ? {} : { gramsPerMl }),
  };
}

export const starterFoods = [
  food(
    "rice-cooked",
    "ထမင်းဖြူ",
    "Cooked white rice",
    ["ထမင်း", "ဆန်ဖြူချက်", "rice"],
    "cooked",
    168878,
    130,
    2.69,
    { cup: { amount: 158, unit: "g" } },
  ),
  food(
    "chicken-breast-cooked",
    "ကြက်ရင်အုံကင်",
    "Roasted chicken breast",
    ["ကြက်သား", "ကြက်ရင်အုံ", "chicken"],
    "cooked",
    171477,
    165,
    31.02,
  ),
  food(
    "chicken-breast-raw",
    "ကြက်ရင်အုံ အစိမ်း",
    "Raw chicken breast",
    ["ကြက်သား", "ကြက်ရင်အုံ", "chicken"],
    "raw",
    171077,
    120,
    22.5,
  ),
  food(
    "pork-lean-cooked",
    "အဆီမပါတဲ့ ဝက်သားကင်",
    "Roasted lean pork tenderloin",
    ["ဝက်သား", "pork"],
    "cooked",
    168250,
    143,
    26.17,
  ),
  food(
    "egg-boiled",
    "ကြက်ဥပြုတ်",
    "Hard-boiled egg",
    ["ကြက်ဥ", "ဥပြုတ်", "egg"],
    "cooked",
    173424,
    155,
    12.58,
    { piece: { amount: 50, unit: "g" } },
  ),
  food(
    "wheat-bread",
    "ဂျုံပေါင်မုန့်",
    "Wheat bread",
    ["ပေါင်မုန့်", "ပေါင်မုန့်", "ပေါင်မုန့်ချပ်", "toast"],
    "packaged",
    172686,
    274,
    10.67,
    { slice: { amount: 29, unit: "g" } },
  ),
  food(
    "peanut-butter",
    "မြေပဲထောပတ်",
    "Smooth peanut butter, unsalted",
    ["မြေပဲ", "ပဲထောပတ်", "peanut paste"],
    "packaged",
    172470,
    598,
    22.21,
    { cup: { amount: 258, unit: "g" } },
  ),
  food(
    "sugar",
    "သကြားဖြူ",
    "Granulated sugar",
    ["သကြား", "sugar"],
    "packaged",
    169655,
    387,
    0,
    { tsp: { amount: 4.2, unit: "g" }, cup: { amount: 200, unit: "g" } },
  ),
  food(
    "olive-oil",
    "သံလွင်ဆီ",
    "Olive oil",
    ["ချက်ဆီ", "ဟင်းချက်ဆီ", "ဆီ", "cooking oil"],
    "packaged",
    171413,
    884,
    0,
    { tsp: { amount: 4.5, unit: "g" }, tbsp: { amount: 13.5, unit: "g" } },
  ),
  food(
    "tuna-canned",
    "တူနာငါးစည်သွတ်",
    "Canned light tuna in water, drained",
    ["တူနာ", "ငါးဘူး", "tuna"],
    "packaged",
    173709,
    86,
    19.44,
  ),
  food(
    "whole-milk",
    "နွားနို့ အဆီပြည့်",
    "Whole milk, 3.25% milkfat",
    ["နွားနို့", "နို့", "milk"],
    "packaged",
    171265,
    61,
    3.15,
    { cup: { amount: 244, unit: "g" } },
    244 / 240,
  ),
] as const satisfies readonly Food[];

export function searchFoods(foods: readonly Food[], query: string): Food[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return foods.filter((item) => {
    const name = [item.name, item.english, ...item.aliases]
      .map(normalize)
      .join(" ");
    return terms.every((term) => name.includes(term));
  });
}

function normalize(value: string): string {
  return value
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u200b-\u200d]/g, "");
}
