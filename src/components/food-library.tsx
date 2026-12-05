import { useState } from "react";
import type { DiaryEntry, PersonalFood } from "@/domain/journal";
import type { Food } from "@/domain/nutrition";
import type { SavedMeal } from "@/domain/plans";
import { useLanguage } from "@/i18n/language";
import { FoodSearch, foodCategory } from "./food-fields";
import { Icon, Segmented } from "./ui";

export const libraryTabs = ["ingredients", "recipes", "meals"] as const;
export type LibraryTab = (typeof libraryTabs)[number];

export function FoodLibrary({
  tab,
  foods,
  meals,
  entries,
  offline,
  archived,
  onRestore,
  selectFood,
  editMeal,
}: {
  tab: LibraryTab;
  foods: Food[];
  meals: SavedMeal[];
  entries: DiaryEntry[];
  offline: boolean;
  archived: PersonalFood[];
  onRestore: (food: PersonalFood) => void;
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
  const sorter = (
    <Segmented
      className="library-sort"
      label={t("sortBy")}
      value={sort}
      options={[
        { value: "az", label: "A–Z" },
        { value: "recent", label: t("recentUsed"), icon: "clock" },
      ]}
      onChange={setSort}
    />
  );
  const matches = meals
    .filter((m) =>
      [m.name, m.english].some((n) =>
        n?.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    )
    .sort(compare);
  return (
    <section className="catalogue stack">
      <nav className="segmented library-tabs" aria-label={t("foods")}>
        {libraryTabs.map((key) => (
          <a
            key={key}
            href={key === "ingredients" ? "#foods" : `#foods/${key}`}
            aria-current={key === tab ? "page" : undefined}
          >
            {t(key)}
          </a>
        ))}
      </nav>
      {tab === "meals" ? (
        <>
          <div className="search-row">
            <label className="field">
              <span className="visually-hidden">{t("searchMeals")}</span>
              <span className="input-icon">
                <Icon name="search" />
                <input
                  type="search"
                  value={query}
                  placeholder={t("searchMeals")}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </span>
            </label>
            {sorter}
          </div>
          {!matches.length && (
            <p className="status-note">
              {t(query ? "noFoodMatches" : "emptySavedMeals")}
            </p>
          )}
          <ul className="item-list food-results">
            {matches.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  className="list-button"
                  aria-label={t("editSavedMeal", { name: foodName(m) })}
                  onClick={() => editMeal(m)}
                >
                  <span className="row-icon" data-tone="blue">
                    <Icon name="bookmark" />
                  </span>
                  <span className="row-label">{foodName(m)}</span>
                  <Icon name="chevron" />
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
          actions={sorter}
          onSelect={selectFood}
        />
      )}
      {tab !== "meals" &&
        (() => {
          const hidden = archived
            .filter(
              (f) => (foodCategory(f) !== "ingredient") === (tab === "recipes"),
            )
            .sort(compare);
          return (
            hidden.length > 0 && (
              <details className="archived-foods">
                <summary>
                  {t("archivedFoods", { count: String(hidden.length) })}
                </summary>
                <ul className="item-list list">
                  {hidden.map((food) => (
                    <li key={food.id} className="row">
                      <span className="row-label">{foodName(food)}</span>
                      <button
                        type="button"
                        className="secondary compact"
                        onClick={() => onRestore(food)}
                      >
                        {t("restoreFood")}
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )
          );
        })()}
    </section>
  );
}
