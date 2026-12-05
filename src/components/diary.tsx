"use client";

import {
  type DiaryEntry,
  dateParts,
  type Goal,
  localDate,
  type Meal,
  meals,
  previousMeal,
} from "@/domain/journal";
import {
  completeTotals,
  type Display,
  displayNumber,
  extraNutrients,
  totalNutrients,
} from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import { Icon, type IconName } from "./ui";

export const mealIcons: Record<Meal, IconName> = {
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
  goal: Goal;
  display: Display;
}) {
  const { t } = useLanguage();
  const totals = totalNutrients(
    entries.map((item) => item.calculation.nutrients),
  );
  const full = completeTotals(
    entries.map((entry) => entry.calculation.nutrients),
  );
  const target = goal.protein;
  const delta = target === null ? null : target - totals.protein;
  const percent =
    target === null ? 0 : Math.min(100, (totals.protein / target) * 100);
  const energyPercent =
    goal.kcal && goal.kcal > 0
      ? Math.min(100, (totals.kcal / goal.kcal) * 100)
      : null;
  return (
    <section className="totals card" aria-labelledby="protein-heading">
      <div className="nutrition-heading">
        <div className="goal-ring">
          <progress
            className="visually-hidden"
            value={percent}
            max={100}
            aria-label={t("proteinGoal")}
          />
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle className="ring-track" cx="50" cy="50" r="44" />
            <circle
              className="ring-fill"
              cx="50"
              cy="50"
              r="44"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - percent}
              opacity={percent > 0 ? 1 : 0}
            />
            {energyPercent !== null && (
              <>
                <circle
                  className="ring-track energy-track"
                  cx="50"
                  cy="50"
                  r="31"
                />
                <circle
                  className="ring-fill energy-fill"
                  cx="50"
                  cy="50"
                  r="31"
                  pathLength="100"
                  strokeDasharray="100"
                  strokeDashoffset={100 - energyPercent}
                  opacity={energyPercent > 0 ? 1 : 0}
                />
              </>
            )}
          </svg>
          <span aria-hidden="true">
            {target === null ? (
              "—"
            ) : (
              <>
                {Math.floor(percent)}
                <small>%</small>
              </>
            )}
          </span>
        </div>
        <div className="totals-copy">
          <h2 id="protein-heading">
            <Icon name="seed" />
            {t("protein")}
          </h2>
          <p className="protein-number">
            <strong>{displayNumber(totals.protein, display.protein)}</strong>{" "}
            <span>
              {target === null
                ? "g"
                : `/ ${displayNumber(target, display.protein)} g`}
            </span>
          </p>
          <p
            className="remaining"
            data-done={(delta !== null && delta <= 0) || undefined}
          >
            {delta === null
              ? t("noProteinGoal")
              : delta === 0
                ? t("proteinGoalReached")
                : t(delta > 0 ? "proteinRemaining" : "proteinOver", {
                    amount: displayNumber(Math.abs(delta), display.protein),
                  })}
          </p>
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
      <dl className="macro-tiles">
        {extraNutrients.map((key) => (
          <div key={key} data-nutrient={key}>
            <dt>{t(key)}</dt>
            <dd>
              {displayNumber(full[key] ?? null, 1)} <small>g</small>
            </dd>
          </div>
        ))}
      </dl>
      {(totals.unknownKcal > 0 || totals.unknownProtein > 0) && (
        <p className="footnote">{t("unknownNutrients")}</p>
      )}
    </section>
  );
}

export function Diary({
  hideBreakfast,
  date,
  entries,
  earlier,
  display,
  onAdd,
  onEdit,
  onRepeat,
}: {
  date: string;
  entries: readonly DiaryEntry[];
  /** Loaded entries from earlier days, for repeating a meal. */
  earlier: readonly DiaryEntry[];
  display: Display;
  hideBreakfast?: boolean;
  onAdd: (meal: Meal) => void;
  onEdit: (entry: DiaryEntry) => void;
  onRepeat: (meal: Meal, source: DiaryEntry[]) => void;
}) {
  const {
    foodName,
    language,
    labels: { meals: mealLabels, units: unitLabels },
    t,
  } = useLanguage();
  const yesterday = (() => {
    const day = new Date(`${date}T12:00:00`);
    day.setDate(day.getDate() - 1);
    return localDate(day);
  })();
  return (
    <section className="diary" aria-labelledby="diary-heading">
      <h2 id="diary-heading" className="group-title">
        {t("foodDiary")}
      </h2>
      {meals.map((meal) => {
        const items = entries
          .filter((item) => item.meal === meal)
          .sort(
            (left, right) =>
              left.createdAt.localeCompare(right.createdAt) ||
              left.id.localeCompare(right.id),
          );
        if (hideBreakfast && meal === "breakfast" && !items.length) return null;
        const repeat = items.length ? null : previousMeal(earlier, date, meal);
        const total = completeTotals(
          items.map((entry) => entry.calculation.nutrients),
        );
        return (
          <section className="meal" key={meal} data-meal={meal}>
            <header>
              <span className="meal-icon">
                <Icon name={mealIcons[meal]} />
              </span>
              <div className="meal-label">
                <h3>{mealLabels[meal]}</h3>
                {items.length > 0 && (
                  <p className="meal-total">
                    {displayNumber(total.kcal, display.kcal)} kcal ·{" "}
                    {displayNumber(total.protein, display.protein)}{" "}
                    {t("gramsProtein")}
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
            {repeat && (
              <button
                type="button"
                className="repeat-meal"
                onClick={() => onRepeat(meal, repeat.entries)}
              >
                <Icon name="history" />
                {repeat.date === yesterday
                  ? t("repeatYesterday", {
                      count: String(repeat.entries.length),
                    })
                  : t("repeatDay", {
                      day: (({ day, monthShort }) => `${day} ${monthShort}`)(
                        dateParts(repeat.date, language),
                      ),
                      count: String(repeat.entries.length),
                    })}
              </button>
            )}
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
                      <span className="entry-copy">
                        <strong>{foodName(item.food)}</strong>
                        <small>
                          {item.calculation.portion.amount}{" "}
                          {unitLabels[item.calculation.portion.unit]}
                        </small>
                      </span>
                      <span className="macro">
                        {displayNumber(
                          item.calculation.nutrients.kcal,
                          display.kcal,
                        )}{" "}
                        kcal ·{" "}
                        {displayNumber(
                          item.calculation.nutrients.protein,
                          display.protein,
                        )}{" "}
                        {t("gramsProtein")}
                      </span>
                      <Icon name="chevron" />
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
