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

const usdaApi = "https://api.nal.usda.gov/fdc/v1";
const dataTypes = ["Foundation", "SR Legacy", "Survey (FNDDS)"];

/** Foods matching the query, per 100 g. Throws when USDA cannot answer. */
export async function searchUsda(query, key, pageSize = 20) {
  const response = await fetch(`${usdaApi}/foods/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Api-Key": key },
    body: JSON.stringify({ query, dataType: dataTypes, pageSize }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("Search unavailable");
  const { foods } = await response.json();
  return usdaResults(foods ?? []);
}

/**
 * One food by FDC ID, per 100 g, or null when USDA has no such food or no
 * kcal or protein for it. The details endpoint nests each nutrient's ID.
 */
export async function usdaFood(fdcId, key) {
  const response = await fetch(`${usdaApi}/food/${fdcId}`, {
    headers: { "X-Api-Key": key },
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Lookup unavailable");
  const food = await response.json();
  const [result] = usdaResults([
    {
      fdcId: food.fdcId,
      description: food.description,
      foodNutrients: (food.foodNutrients ?? []).map((row) => ({
        nutrientId: row.nutrient?.id,
        unitName: row.nutrient?.unitName,
        value: row.amount,
      })),
    },
  ]);
  return result ? { ...result, dataType: food.dataType } : null;
}
