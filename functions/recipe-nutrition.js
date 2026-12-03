// Grams are the edible amount retained from each ingredient in the finished batch.
export function recipeNutrition(ingredients, yieldAmount) {
  const keys = ["kcal", "protein", "carbs", "fat", "fiber"];
  const rows = ingredients.map((item) => {
    const nutrients = {};
    for (const key of keys) {
      const per100 = item[`${key}Per100g`];
      nutrients[key] = per100 == null ? null : (item.grams * per100) / 100;
    }
    return { name: item.name, grams: item.grams, nutrients };
  });
  /** @type {Record<string, number|null>} */
  const batch = {};
  /** @type {Record<string, number|null>} */
  const normalized = {};
  for (const key of keys) {
    batch[key] = rows.some((row) => row.nutrients[key] === null)
      ? null
      : rows.reduce((total, row) => total + row.nutrients[key], 0);
    normalized[key] =
      batch[key] === null
        ? null
        : Number(((100 * batch[key]) / yieldAmount).toFixed(3));
  }
  return {
    ingredients: rows,
    batch,
    kcal: normalized.kcal,
    protein: normalized.protein,
    carbs: normalized.carbs,
    fat: normalized.fat,
    fiber: normalized.fiber,
  };
}
