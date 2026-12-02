// grams is the edible amount of each ingredient retained in the finished batch.
export function recipeNutrition(ingredients, yieldAmount) {
  const rows = ingredients.map(
    ({ name, grams, kcalPer100g, proteinPer100g }) => ({
      name,
      grams,
      nutrients: {
        kcal: kcalPer100g === null ? null : (grams * kcalPer100g) / 100,
        protein:
          proteinPer100g === null ? null : (grams * proteinPer100g) / 100,
      },
    }),
  );
  function sum(key) {
    return rows.some((row) => row.nutrients[key] === null)
      ? null
      : rows.reduce((total, row) => total + row.nutrients[key], 0);
  }
  const batch = { kcal: sum("kcal"), protein: sum("protein") };
  const per100 = (total) =>
    total === null ? null : Number(((100 * total) / yieldAmount).toFixed(2));
  return {
    ingredients: rows,
    batch,
    kcal: per100(batch.kcal),
    protein: per100(batch.protein),
  };
}
