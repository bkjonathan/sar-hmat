"use client";

import { addDays, dateParts } from "@/domain/dates";
import { byCreation, previousMeal } from "@/domain/diary";
import {
  type Food,
  type Log,
  type Meal,
  type MenuItem,
  meals,
  type Profile,
} from "@/domain/model";
import { displayNumber, sumNutrients } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import { GoalForm } from "./settings";
import { Icon, type IconName, Nutrition } from "./ui";
import type { Planned } from "./weekly-menu";

export const mealIcons: Record<Meal, IconName> = {
  breakfast: "sun",
  lunch: "bowl",
  dinner: "moon",
  snack: "foods",
};

const extraNutrients = ["carbs", "fat", "fiber"] as const;

/** The day's protein ring, calories and other nutrients. */
export function Totals({
  logs,
  goals,
}: {
  logs: readonly Log[];
  goals: Profile["goals"];
}) {
  const { t } = useLanguage();
  const total = sumNutrients(logs.map((log) => log.nutrients));
  // Known amounts only; an unknown value is flagged below.
  const known = (key: "protein" | "kcal") =>
    logs.reduce((sum, log) => sum + (log.nutrients[key] ?? 0), 0);
  const protein = known("protein");
  const kcal = known("kcal");
  const unknown = total.protein === null || total.kcal === null;
  const target = goals.protein;
  const delta = target === null ? null : target - protein;
  const percent =
    target === null || target <= 0
      ? 0
      : Math.min(100, (protein / target) * 100);
  const energyPercent =
    goals.kcal && goals.kcal > 0
      ? Math.min(100, (kcal / goals.kcal) * 100)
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
            <strong>{displayNumber(protein)}</strong>{" "}
            <span>
              {target === null ? "g" : `/ ${displayNumber(target)} g`}
            </span>
          </p>
          <p
            className="remaining"
            data-done={(delta !== null && delta <= 0) || undefined}
          >
            {delta === null
              ? t("noProteinGoal")
              : Math.round(Math.abs(delta)) === 0
                ? t("proteinGoalReached")
                : t(delta > 0 ? "proteinRemaining" : "proteinOver", {
                    amount: displayNumber(Math.abs(delta)),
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
          {displayNumber(kcal)}{" "}
          <small>
            kcal
            {goals.kcal !== null && <> / {displayNumber(goals.kcal)}</>}
          </small>
        </strong>
      </div>
      <dl className="macro-tiles">
        {extraNutrients.map((key) => (
          <div key={key} data-nutrient={key}>
            <dt>{t(key)}</dt>
            <dd>
              {displayNumber(total[key], 1)} <small>g</small>
            </dd>
          </div>
        ))}
      </dl>
      {unknown && <p className="footnote">{t("unknownNutrients")}</p>}
    </section>
  );
}

/** The day's meals, each with its entries and a "+" button. */
export function Diary({
  date,
  logs,
  earlier,
  foods,
  hideBreakfast,
  planned,
  onLogPlanned,
  onAdd,
  onEdit,
  onRepeat,
}: {
  date: string;
  /** The logs of this date. */
  logs: readonly Log[];
  /** Logs of earlier days, for repeating a meal. */
  earlier: readonly Log[];
  foods: readonly Food[];
  hideBreakfast: boolean;
  /** What the weekly menu plans for each meal, shown while a meal is empty. */
  planned?: (meal: Meal) => Planned[];
  onLogPlanned: (meal: Meal, item: MenuItem) => void;
  onAdd: (meal: Meal) => void;
  onEdit: (log: Log) => void;
  onRepeat: (meal: Meal, source: Log[]) => void;
}) {
  const { foodName, labels, language, t, unitName } = useLanguage();
  const yesterday = addDays(date, -1);
  const name = (log: Log) => {
    const food = foods.find((item) => item.id === log.foodId);
    return food ? foodName(food) : log.name;
  };
  return (
    <section className="diary" aria-labelledby="diary-heading">
      <h2 id="diary-heading" className="group-title">
        {t("foodDiary")}
      </h2>
      {meals.map((meal) => {
        const items = logs
          .filter((item) => item.meal === meal)
          .sort(byCreation);
        if (hideBreakfast && meal === "breakfast" && !items.length) return null;
        const repeat = items.length ? null : previousMeal(earlier, date, meal);
        const plan = items.length ? [] : (planned?.(meal) ?? []);
        const total = sumNutrients(items.map((item) => item.nutrients));
        return (
          <section className="meal" key={meal} data-meal={meal}>
            <header>
              <span className="meal-icon">
                <Icon name={mealIcons[meal]} />
              </span>
              <div className="meal-label">
                <h3>{labels.meals[meal]}</h3>
                {items.length > 0 ? (
                  <p className="meal-total">
                    <Nutrition value={total} />
                  </p>
                ) : (
                  <p className="empty-meal">{t("emptyMeal")}</p>
                )}
              </div>
              <button
                className="icon-button"
                aria-label={t("addToMeal", { meal: labels.meals[meal] })}
                type="button"
                onClick={() => onAdd(meal)}
              >
                <Icon name="plus" />
              </button>
            </header>
            {plan.map((each, index) => (
              <button
                // biome-ignore lint/suspicious/noArrayIndexKey: A meal may plan the same item twice; the order is fixed.
                key={index}
                type="button"
                className="repeat-meal planned-meal"
                onClick={() => onLogPlanned(meal, each.item)}
              >
                <Icon name="menu" />
                {t("plannedLog", {
                  name: each.detail ? `${each.name} ${each.detail}` : each.name,
                })}
              </button>
            ))}
            {repeat && (
              <button
                type="button"
                className="repeat-meal"
                onClick={() => onRepeat(meal, repeat.logs)}
              >
                <Icon name="history" />
                {repeat.date === yesterday
                  ? t("repeatYesterday", { count: String(repeat.logs.length) })
                  : t("repeatDay", {
                      day: (({ day, monthShort }) => `${day} ${monthShort}`)(
                        dateParts(repeat.date, language),
                      ),
                      count: String(repeat.logs.length),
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
                      aria-label={t("editEntryFor", { food: name(item) })}
                      onClick={() => onEdit(item)}
                    >
                      <span className="entry-copy">
                        <strong>{name(item)}</strong>
                        <small>
                          {item.amount} {unitName(item.unit)}
                        </small>
                      </span>
                      <Nutrition value={item.nutrients} />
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

/** First-run card that asks for a daily goal. */
export function GoalSetup({
  onSave,
  onSkip,
}: {
  onSave: (goals: Profile["goals"]) => void;
  onSkip: () => void;
}) {
  const { t } = useLanguage();
  return (
    <section
      className="card stack goal-setup"
      aria-labelledby="goal-setup-heading"
    >
      <h2 id="goal-setup-heading">{t("goalSetupTitle")}</h2>
      <p className="muted">{t("goalSetupDetail")}</p>
      <GoalForm
        bare
        requireProtein
        goals={{ protein: null, kcal: null }}
        onSave={onSave}
      />
      <button type="button" className="link-button" onClick={onSkip}>
        {t("notNow")}
      </button>
    </section>
  );
}

/** The History date: previous day, a date field and next day. */
export function DayPicker({
  date,
  today,
  onDate,
}: {
  date: string;
  today: string;
  onDate: (date: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="history-date">
      <button
        type="button"
        className="icon-button previous-day"
        aria-label={t("previousDay")}
        onClick={() => onDate(addDays(date, -1))}
      >
        <Icon name="chevron" />
      </button>
      <label className="field">
        <span className="visually-hidden">{t("chooseDate")}</span>
        <input
          type="date"
          value={date}
          max={today}
          onChange={(event) =>
            event.target.value &&
            onDate(event.target.value > today ? today : event.target.value)
          }
        />
      </label>
      <button
        type="button"
        className="icon-button"
        aria-label={t("nextDay")}
        disabled={date >= today}
        onClick={() => onDate(addDays(date, 1))}
      >
        <Icon name="chevron" />
      </button>
    </div>
  );
}
