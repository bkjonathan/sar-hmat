"use client";

import {
  type DatedGoal,
  type DiaryEntry,
  type Meal,
  meals,
} from "@/domain/journal";
import {
  completeTotals,
  type Display,
  displayNumber,
  extraNutrients,
  totalNutrients,
} from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import { Macro } from "./food-fields";
import { Icon, type IconName } from "./ui";

const mealIcons: Record<Meal, IconName> = {
  breakfast: "sun",
  lunch: "bowl",
  dinner: "moon",
  snack: "foods",
};

export function Totals({
  entries,
  goal,
  display,
}: {
  entries: readonly DiaryEntry[];
  goal: DatedGoal;
  display: Display;
}) {
  const { t } = useLanguage();
  const totals = totalNutrients(
    entries.map((item) => item.calculation.nutrients),
  );
  const full = completeTotals(
    entries.map((entry) => entry.calculation.nutrients),
  );
  const delta = goal.protein - totals.protein;
  const percent = Math.min(100, (totals.protein / goal.protein) * 100);
  return (
    <section className="totals" aria-labelledby="protein-heading">
      <div className="nutrition-heading">
        <div>
          <h2 id="protein-heading">
            <Icon name="seed" />
            {t("protein")}
          </h2>
          <p className="protein-number">
            <strong>{displayNumber(totals.protein, display.protein)}</strong>{" "}
            <span>/ {displayNumber(goal.protein, display.protein)} g</span>
          </p>
          <p className="remaining">
            {delta === 0
              ? t("proteinGoalReached")
              : t(delta > 0 ? "proteinRemaining" : "proteinOver", {
                  amount: displayNumber(Math.abs(delta), display.protein),
                })}
          </p>
        </div>
        <div className="goal-ring">
          <progress
            className="visually-hidden"
            value={percent}
            max={100}
            aria-label={t("proteinGoal")}
          />
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle className="ring-track" cx="50" cy="50" r="42" />
            <circle
              className="ring-fill"
              cx="50"
              cy="50"
              r="42"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - percent}
              opacity={percent > 0 ? 1 : 0}
            />
          </svg>
          <span aria-hidden="true">
            {Math.floor(percent)}
            <small>%</small>
          </span>
        </div>
      </div>
      <div className="energy">
        <span>
          <Icon name="flame" />
          {t("caloriesLogged")}
        </span>
        <strong>
          {displayNumber(totals.kcal, display.kcal)}{" "}
          <small>
            kcal
            {goal.kcal !== null && (
              <> / {displayNumber(goal.kcal, display.kcal)}</>
            )}
          </small>
        </strong>
      </div>
      <div className="fields">
        {extraNutrients.map((key) => (
          <div key={key}>
            <span>{t(key)}</span>{" "}
            <strong>{displayNumber(full[key] ?? null, 1)} g</strong>
          </div>
        ))}
      </div>
      {(totals.unknownKcal > 0 || totals.unknownProtein > 0) && (
        <p className="remaining">{t("unknownNutrients")}</p>
      )}
    </section>
  );
}

export function Diary({
  hideBreakfast,
  entries,
  display,
  onAdd,
  onEdit,
}: {
  entries: readonly DiaryEntry[];
  display: Display;
  hideBreakfast?: boolean;
  onAdd: (meal: Meal) => void;
  onEdit: (entry: DiaryEntry) => void;
}) {
  const {
    foodName,
    labels: { meals: mealLabels, units: unitLabels },
    t,
  } = useLanguage();
  return (
    <section className="diary" aria-labelledby="diary-heading">
      <h2 id="diary-heading">{t("foodDiary")}</h2>
      {meals.map((meal) => {
        const items = entries
          .filter((item) => item.meal === meal)
          .sort(
            (left, right) =>
              left.createdAt.localeCompare(right.createdAt) ||
              left.id.localeCompare(right.id),
          );
        if (hideBreakfast && meal === "breakfast" && !items.length) return null;
        return (
          <section className="meal" key={meal} data-meal={meal}>
            <header>
              <span className="meal-icon">
                <Icon name={mealIcons[meal]} />
              </span>
              <div className="meal-label">
                <h3>{mealLabels[meal]}</h3>
                {items.length > 0 && (
                  <p className="empty-meal">
                    {displayNumber(
                      completeTotals(
                        items.map((entry) => entry.calculation.nutrients),
                      ).kcal,
                      display.kcal,
                    )}{" "}
                    kcal
                  </p>
                )}
                {items.length === 0 && (
                  <p className="empty-meal">{t("emptyMeal")}</p>
                )}
              </div>
              <button
                className="icon-button"
                aria-label={t("addToMeal", { meal: mealLabels[meal] })}
                type="button"
                onClick={() => onAdd(meal)}
              >
                <Icon name="plus" />
              </button>
            </header>
            {items.length > 0 && (
              <ul className="entry-list">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="entry-button"
                      aria-label={t("editEntryFor", {
                        food: foodName(item.food),
                      })}
                      onClick={() => onEdit(item)}
                    >
                      <span>
                        <strong>{foodName(item.food)}</strong>
                        <small>
                          {item.calculation.portion.amount}{" "}
                          {unitLabels[item.calculation.portion.unit]}
                        </small>
                      </span>
                      <Macro
                        value={item.calculation.nutrients}
                        display={display}
                      />
                      <Icon name="more" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </section>
  );
}
