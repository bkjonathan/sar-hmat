export function usdaResults(foods) {
  return foods.flatMap(({ fdcId, description, foodNutrients = [] }) => {
    if (!Number.isSafeInteger(fdcId) || !description?.trim()) return [];
    function nutrient(ids, unit) {
      for (const id of ids) {
        const row = foodNutrients.find(
          (n) =>
            n.nutrientId === id &&
            n.unitName?.toUpperCase() === unit &&
            Number.isFinite(n.value) &&
            n.value >= 0,
        );
        if (row) return row.value;
      }
      return null;
    }
    const kcal = nutrient([1008, 2048, 2047], "KCAL");
    const protein = nutrient([1003], "G");
    return kcal === null && protein === null
      ? []
      : [
          {
            fdcId,
            description,
            kcal,
            protein,
            carbs: nutrient([1005], "G"),
            fat: nutrient([1004], "G"),
            fiber: nutrient([1079], "G"),
          },
        ];
  });
}
