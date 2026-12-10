// Ingredients, recipes and saved meals made from chat. Documents match what
// the app's FoodForm, RecipeForm and SavedMealForm save (see
// src/domain/model.ts), so the app shows and edits them like any other.
import { FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { previewOrSave } from "./menu-confirm.js";
import { usdaFood } from "./usda.js";
import { foodUnits, units } from "./weekly-menu.js";

const nutrientKeys = ["kcal", "protein", "carbs", "fat", "fiber"];
const maxParts = 30;
const id = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const name = z.string().trim().min(1).max(160);
const nameEn = z.string().trim().max(160).default("");
const amount = z.number().positive().max(1000000);
const portion = z.strictObject({ foodId: id, amount, unit: z.enum(units) });
const parts = z.array(portion).min(1).max(maxParts);

export const recipeSchema = z.strictObject({
  name,
  nameEn,
  ingredients: parts,
  cookedGrams: amount.optional(),
  servings: amount.optional(),
});
export const savedMealSchema = z.strictObject({
  name,
  nameEn,
  items: parts,
});

const householdUnits = [
  "serving",
  "piece",
  "slice",
  "bottle",
  "tsp",
  "tbsp",
  "cup",
];
// null means unknown, which differs from zero.
const nutrientValue = z.number().min(0).max(1000000).nullable();
export const ingredientSchema = z.strictObject({
  name,
  nameEn,
  fdcId: z.int().positive().max(1e9).optional(),
  estimate: z
    .strictObject({
      measuredIn: z.enum(["g", "ml"]).default("g"),
      ...Object.fromEntries(nutrientKeys.map((key) => [key, nutrientValue])),
    })
    .optional(),
  portions: z.partialRecord(z.enum(householdUnits), amount).default({}),
});

const metric = { g: 1, kg: 1000, ml: 1, l: 1000 };

/** Grams (or ml) in one unit of the food, or null when it does not convert. */
function unitSize(food, unit) {
  if (unit in metric)
    return (unit === "g" || unit === "kg") === (food.per?.unit !== "ml")
      ? metric[unit]
      : null;
  const size = food.portions?.[unit];
  return typeof size === "number" && size > 0 ? size : null;
}

const unknown = () => Object.fromEntries(nutrientKeys.map((k) => [k, null]));
const round = (value) => Number(value.toFixed(3));

/** The food's nutrients in this many grams (or ml). Matches nutrientsFor. */
function nutrientsIn(food, grams) {
  const base = unitSize(food, food.per.unit);
  if (base === null || !(food.per.amount > 0)) return unknown();
  const factor = grams / (food.per.amount * base);
  return Object.fromEntries(
    nutrientKeys.map((key) => {
      const value = food.nutrients?.[key];
      return [key, typeof value === "number" ? round(value * factor) : null];
    }),
  );
}

/**
 * The basis, nutrients and portions of a recipe. Matches recipeValues in
 * src/domain/nutrition.ts.
 */
export function recipeValues(rows, made) {
  const nutrients = Object.fromEntries(
    nutrientKeys.map((key) => {
      let total = 0;
      for (const row of rows) {
        const value = row.nutrients[key];
        if (value === null) return [key, null];
        total += value;
      }
      return [key, round(total)];
    }),
  );
  const { grams, servings } = made;
  if (grams)
    return {
      per: { amount: grams, unit: "g" },
      nutrients,
      portions: servings ? { serving: grams / servings } : {},
    };
  if (servings)
    return {
      per: { amount: servings, unit: "serving" },
      nutrients,
      portions: {},
    };
  const raw = rows.reduce((sum, row) => sum + row.grams, 0);
  return { per: { amount: raw, unit: "g" }, nutrients, portions: {} };
}

/** The most one diary entry holds; a saved meal is logged as entries. */
function amountLimit(unit) {
  return unit === "g" || unit === "ml"
    ? 100000
    : unit === "kg" || unit === "l"
      ? 100
      : 1000;
}

function parse(schema, input, what) {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new HttpsError("invalid-argument", `Invalid ${what}.`);
  return result.data;
}

/** The active foods the portions name, keyed by ID. */
async function foodsFor(transaction, owner, portions) {
  const ids = [...new Set(portions.map((p) => p.foodId))];
  const snaps = await transaction.getAll(
    ...ids.map((foodId) => owner.collection("foods").doc(foodId)),
  );
  const found = new Map();
  for (const snap of snaps) {
    if (!snap.exists || snap.get("archived"))
      throw new HttpsError(
        "failed-precondition",
        `Food ${snap.id} is missing or archived. Choose one from find_menu_templates.`,
      );
    found.set(snap.id, snap.data());
  }
  return found;
}

/** Refuses a second active template with the same name, e.g. a retried call. */
async function assertNewName(transaction, collection, what, wanted) {
  const same = await transaction.get(
    collection.where("name", "==", wanted).limit(5),
  );
  const existing = same.docs.find((doc) => !doc.get("archived"));
  if (existing)
    throw new HttpsError(
      "already-exists",
      `A ${what} named “${wanted}” already exists (id ${existing.id}). Use it, or ask the user for another name.`,
    );
}

/** Previews or saves a recipe made from ingredient foods. */
export async function createRecipe(uid, input, token) {
  const recipe = parse(recipeSchema, input, "recipe");
  return previewOrSave(
    uid,
    "create_recipe",
    recipe,
    token,
    async (owner, transaction) => {
      const foods = owner.collection("foods");
      await assertNewName(transaction, foods, "recipe or food", recipe.name);
      const found = await foodsFor(transaction, owner, recipe.ingredients);
      const rows = recipe.ingredients.map(({ foodId, amount, unit }) => {
        const food = found.get(foodId);
        if (food.type !== "ingredient")
          throw new HttpsError(
            "invalid-argument",
            `${food.name} is a recipe. Recipes are made from ingredients only.`,
          );
        const size = unitSize(food, unit);
        const weighed = foodUnits(food).filter((u) => unitSize(food, u));
        if (size === null)
          throw new HttpsError(
            "invalid-argument",
            weighed.length
              ? `Give ${food.name} in one of: ${weighed.join(", ")}.`
              : `${food.name} has no weight, so it cannot go in a recipe. Ask the user to add one in the app.`,
          );
        const grams = round(amount * size);
        return { food, foodId, grams, nutrients: nutrientsIn(food, grams) };
      });
      const made = {};
      if (recipe.cookedGrams) made.grams = recipe.cookedGrams;
      if (recipe.servings) made.servings = recipe.servings;
      const doc = {
        name: recipe.name,
        nameEn: recipe.nameEn,
        type: "recipe",
        ...recipeValues(rows, made),
        source: { kind: "manual" },
        ingredients: rows.map(({ foodId, grams }) => ({ foodId, grams })),
        yield: made,
        archived: false,
      };
      return {
        summary: {
          name: doc.name,
          nameEn: doc.nameEn,
          per: doc.per,
          nutrients: doc.nutrients,
          units: foodUnits(doc),
          ingredients: rows.map(({ food, foodId, grams }) => ({
            foodId,
            name: food.name,
            grams,
          })),
        },
        save() {
          const ref = foods.doc();
          transaction.create(ref, {
            ...doc,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
          return { foodId: ref.id };
        },
      };
    },
  );
}

/** Previews or saves a meal of food portions. */
export async function createSavedMeal(uid, input, token) {
  const meal = parse(savedMealSchema, input, "saved meal");
  return previewOrSave(
    uid,
    "create_saved_meal",
    meal,
    token,
    async (owner, transaction) => {
      const savedMeals = owner.collection("savedMeals");
      await assertNewName(transaction, savedMeals, "saved meal", meal.name);
      const found = await foodsFor(transaction, owner, meal.items);
      for (const { foodId, amount, unit } of meal.items) {
        const food = found.get(foodId);
        if (!foodUnits(food).includes(unit))
          throw new HttpsError(
            "invalid-argument",
            `Give ${food.name} in one of: ${foodUnits(food).join(", ")}.`,
          );
        if (amount > amountLimit(unit))
          throw new HttpsError(
            "invalid-argument",
            `At most ${amountLimit(unit)} ${unit} of one food.`,
          );
      }
      return {
        summary: {
          name: meal.name,
          nameEn: meal.nameEn,
          items: meal.items.map((item) => ({
            ...item,
            name: found.get(item.foodId).name,
          })),
        },
        save() {
          const ref = savedMeals.doc();
          transaction.create(ref, {
            name: meal.name,
            nameEn: meal.nameEn,
            items: meal.items,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
          return { mealId: ref.id };
        },
      };
    },
  );
}

/** Nutrients per 100 g (or ml) that cannot be real, such as 150 g of protein. */
function impossible(nutrients) {
  const grams = ["protein", "carbs", "fat", "fiber"].reduce(
    (sum, key) => sum + (nutrients[key] ?? 0),
    0,
  );
  return grams > 100 || (nutrients.kcal ?? 0) > 950;
}

/**
 * Previews or saves an ingredient. With fdcId the nutrients come from USDA
 * FoodData Central, read here so the caller cannot alter them; otherwise
 * they are the caller's estimate and the food is marked as AI-made.
 */
export async function createIngredient(
  uid,
  input,
  token,
  usdaKey = process.env.USDA_API_KEY,
) {
  const ingredient = parse(ingredientSchema, input, "ingredient");
  if ((ingredient.fdcId === undefined) === (ingredient.estimate === undefined))
    throw new HttpsError(
      "invalid-argument",
      "Give either fdcId from search_usda_foods or estimate, not both.",
    );
  let per = { amount: 100, unit: "g" };
  let nutrients;
  let source;
  let nameEn = ingredient.nameEn;
  if (ingredient.fdcId !== undefined) {
    let food;
    try {
      if (!usdaKey) throw new Error("No USDA key");
      food = await usdaFood(ingredient.fdcId, usdaKey);
    } catch {
      throw new HttpsError("unavailable", "USDA is unavailable. Try again.");
    }
    if (!food)
      throw new HttpsError(
        "not-found",
        "USDA has no nutrition for that fdcId. Choose one from search_usda_foods.",
      );
    nutrients = Object.fromEntries(nutrientKeys.map((key) => [key, food[key]]));
    source = {
      kind: "usda",
      detail:
        `USDA FoodData Central · ${food.dataType ?? "FDC"} · ${food.fdcId}`.slice(
          0,
          240,
        ),
      url: `https://fdc.nal.usda.gov/food-details/${food.fdcId}/nutrients`,
    };
    nameEn ||= food.description.slice(0, 160);
  } else {
    const { measuredIn, ...estimate } = ingredient.estimate;
    per = { amount: 100, unit: measuredIn };
    nutrients = estimate;
    if (impossible(nutrients))
      throw new HttpsError(
        "invalid-argument",
        `These values cannot be per 100 ${measuredIn}. Check the estimate.`,
      );
    source = { kind: "ai" };
  }
  return previewOrSave(
    uid,
    "create_ingredient",
    ingredient,
    token,
    async (owner, transaction) => {
      const foods = owner.collection("foods");
      await assertNewName(transaction, foods, "food", ingredient.name);
      const doc = {
        name: ingredient.name,
        nameEn,
        type: "ingredient",
        per,
        nutrients,
        portions: ingredient.portions,
        source,
        archived: false,
      };
      return {
        summary: {
          name: doc.name,
          nameEn: doc.nameEn,
          per,
          nutrients,
          portions: doc.portions,
          source,
          units: foodUnits(doc),
        },
        save() {
          const ref = foods.doc();
          transaction.create(ref, {
            ...doc,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
          return { foodId: ref.id };
        },
      };
    },
  );
}
