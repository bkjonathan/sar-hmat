import { useState } from "react";
import type { DiaryEntry } from "@/domain/journal";
import type { Food } from "@/domain/nutrition";
import type { SavedMeal } from "@/domain/plans";
import { useLanguage } from "@/i18n/language";
import { FoodSearch, foodCategory } from "./food-fields";

export const libraryTabs = ["ingredients", "recipes", "meals"] as const;
export type LibraryTab = (typeof libraryTabs)[number];

export function FoodLibrary({
  tab,
  foods,
  meals,
  entries,
  offline,
  selectFood,
  editMeal,
}: {
  tab: LibraryTab;
  foods: Food[];
  meals: SavedMeal[];
  entries: DiaryEntry[];
  offline: boolean;
  selectFood: (food: Food) => void;
  editMeal: (meal: SavedMeal) => void;
}) {
  const { t, foodName, language } = useLanguage();
  const [sort, setSort] = useState("az");
  const [query, setQuery] = useState("");
  const usage = new Map<string, string>();
  if (sort === "recent") {
    for (const entry of entries) {
      const id = tab === "meals" ? entry.savedMealId : entry.food.id;
      if (id && entry.updatedAt > (usage.get(id) ?? ""))
        usage.set(id, entry.updatedAt);
    }
  }
  function compare(a: Food | SavedMeal, b: Food | SavedMeal) {
    return (
      (usage.get(b.id) ?? "").localeCompare(usage.get(a.id) ?? "") ||
      foodName(a).localeCompare(foodName(b), language) ||
      a.id.localeCompare(b.id)
    );
  }
  const matches = meals
    .filter((m) =>
      [m.name, m.english].some((n) =>
        n?.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    )
    .sort(compare);
  return (
    <section className="catalogue stack">
      <nav className="actions library-tabs" aria-label={t("foods")}>
        {libraryTabs.map((key) => (
          <a
            key={key}
            href={key === "ingredients" ? "#foods" : `#foods/${key}`}
            aria-current={key === tab ? "page" : undefined}
            className={key === tab ? "primary" : "secondary"}
          >
            {t(key)}
          </a>
        ))}
      </nav>
      <label className="field library-sort">
        {t("sortBy")}
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="az">A–Z</option>
          <option value="recent">{t("recentUsed")}</option>
        </select>
      </label>
      {tab === "meals" ? (
        <>
          <label className="field">
            {t("searchMeals")}
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {!matches.length && (
            <p>{t(query ? "noFoodMatches" : "emptySavedMeals")}</p>
          )}
          <ul className="item-list">
            {matches.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  className="list-button"
                  aria-label={t("editSavedMeal", { name: foodName(m) })}
                  onClick={() => editMeal(m)}
                >
                  {foodName(m)}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <FoodSearch
          key={tab}
          foods={foods
            .filter(
              (f) => (foodCategory(f) !== "ingredient") === (tab === "recipes"),
            )
            .sort(compare)}
          offline={offline}
          showBurmeseName
          onSelect={selectFood}
        />
      )}
    </section>
  );
}
