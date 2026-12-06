"use client";

import { type ReactNode, useState } from "react";
import { matches } from "@/domain/diary";
import type { Food, SavedMeal } from "@/domain/model";
import { nutrientsFor } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import { Icon, Nutrition, Panel } from "./ui";

export const segments = ["ingredients", "recipes", "meals"] as const;
export type Segment = (typeof segments)[number];
export type NewKind = "ingredient" | "recipe" | "savedMeal";

/** One line about a food's values, such as "Per 100 g · 130 kcal · 3 g protein". */
function FoodSummary({ food }: { food: Food }) {
  const { t, unitName } = useLanguage();
  const serving =
    food.type === "recipe" ? nutrientsFor(food, 1, "serving") : null;
  return (
    <small>
      {serving
        ? t("perServing")
        : t("perQuantity", {
            amount: String(food.per.amount),
            unit: unitName(food.per.unit),
          })}{" "}
      · <Nutrition value={serving ?? food.nutrients} />
    </small>
  );
}

export function Foods({
  segment,
  foods,
  savedMeals,
  starter,
  onFood,
  onMeal,
  onRestore,
}: {
  segment: Segment;
  /** Every food, archived ones included. */
  foods: readonly Food[];
  savedMeals: readonly SavedMeal[];
  /** Shown while the account has no foods yet. */
  starter?: ReactNode;
  onFood: (food: Food) => void;
  onMeal: (meal: SavedMeal) => void;
  onRestore: (food: Food) => void;
}) {
  const { foodName, language, t } = useLanguage();
  const [query, setQuery] = useState("");
  const type = segment === "recipes" ? "recipe" : "ingredient";
  const find = (item: { name: string; nameEn: string }) =>
    matches(query, item.name, item.nameEn);
  const byName = (
    left: { name: string; nameEn: string },
    right: { name: string; nameEn: string },
  ) => foodName(left).localeCompare(foodName(right), language);
  const shown = foods
    .filter((food) => food.type === type && !food.archived && find(food))
    .sort(byName);
  const archived = foods
    .filter((food) => food.type === type && food.archived)
    .sort(byName);
  const mealsShown = savedMeals.filter(find).sort(byName);
  const empty = segment === "meals" ? !mealsShown.length : !shown.length;

  return (
    <section className="catalogue stack">
      <nav className="segmented library-tabs" aria-label={t("foods")}>
        {segments.map((key) => (
          <a
            key={key}
            href={key === "ingredients" ? "#foods" : `#foods/${key}`}
            aria-current={key === segment ? "page" : undefined}
          >
            {t(key === "meals" ? "savedMeals" : key)}
          </a>
        ))}
      </nav>
      {starter}
      <label className="field search-field">
        <span className="visually-hidden">{t("searchFoods")}</span>
        <span className="input-icon">
          <Icon name="search" />
          <input
            type="search"
            value={query}
            placeholder={t("searchFoods")}
            onChange={(event) => setQuery(event.target.value)}
          />
        </span>
      </label>
      {empty && (
        <p className="status-note">
          {query.trim()
            ? t("noFoodMatches")
            : t(segment === "meals" ? "emptySavedMeals" : "emptyFoods")}
        </p>
      )}
      <ul className="item-list food-results">
        {segment === "meals"
          ? mealsShown.map((meal) => (
              <li key={meal.id}>
                <button
                  type="button"
                  className="list-button"
                  onClick={() => onMeal(meal)}
                >
                  <span className="row-icon" data-tone="blue">
                    <Icon name="bookmark" />
                  </span>
                  <span className="food-result-copy">
                    <strong>{foodName(meal)}</strong>
                    <small>
                      {t("itemCount", { count: String(meal.items.length) })}
                    </small>
                  </span>
                  <Icon name="chevron" />
                </button>
              </li>
            ))
          : shown.map((food) => (
              <li key={food.id}>
                <button
                  type="button"
                  className="list-button"
                  onClick={() => onFood(food)}
                >
                  <span
                    className="row-icon"
                    data-tone={food.type === "recipe" ? "orange" : "green"}
                  >
                    <Icon name={food.type === "recipe" ? "bowl" : "seed"} />
                  </span>
                  <span className="food-result-copy">
                    <strong>{foodName(food)}</strong>
                    <FoodSummary food={food} />
                  </span>
                  <Icon name="chevron" />
                </button>
              </li>
            ))}
      </ul>
      {segment !== "meals" && archived.length > 0 && (
        <details className="archived-foods">
          <summary>
            {t("archivedFoods", { count: String(archived.length) })}
          </summary>
          <ul className="item-list list">
            {archived.map((food) => (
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
      )}
    </section>
  );
}

/** The sheet behind the single "New" button. */
export function NewSheet({
  onChoose,
  onClose,
}: {
  onChoose: (kind: NewKind) => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const choices = [
    { kind: "ingredient", label: t("ingredient"), icon: "seed", tone: "green" },
    { kind: "recipe", label: t("recipe"), icon: "bowl", tone: "orange" },
    {
      kind: "savedMeal",
      label: t("savedMeal"),
      icon: "bookmark",
      tone: "blue",
    },
  ] as const;
  return (
    <Panel title={t("createNew")} onClose={onClose}>
      <div className="panel-body">
        <ul className="item-list list">
          {choices.map((choice) => (
            <li key={choice.kind}>
              <button
                type="button"
                className="list-button"
                onClick={() => onChoose(choice.kind)}
              >
                <span className="row-icon" data-tone={choice.tone}>
                  <Icon name={choice.icon} />
                </span>
                <span className="row-label">{choice.label}</span>
                <Icon name="chevron" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
