"use client";

import { useState } from "react";
import { defaultPortion, logFor, matches, savedMealLogs } from "@/domain/diary";
import {
  type Food,
  type Log,
  type Meal,
  type MenuItem,
  meals,
  type Nutrients,
  type SavedMeal,
} from "@/domain/model";
import {
  amountLimit,
  displayNumber,
  largeEntryKcal,
  nutrientKeys,
  nutrientsFor,
  parseAmount,
  sumNutrients,
  type Unit,
  unitsFor,
} from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import { type AiState, IngredientForm } from "./food-forms";
import { foodLook } from "./foods";
import { Icon, type IconName, Nutrition, Panel, Select } from "./ui";
import type { Planned } from "./weekly-menu";

export type LogDraft = {
  date: string;
  meal: Meal;
  /** The entry being edited. */
  log?: Log;
  /** Start with this food, in this amount when given. */
  food?: Food;
  portion?: { amount: number; unit: Unit };
  /** Start with this saved meal. */
  savedMeal?: SavedMeal;
  /** Start the search with this text, such as a planned dish's name. */
  query?: string;
  /** Start with a new food of this name, such as a planned dish's. */
  newFood?: string;
};

type Step =
  | { kind: "pick" }
  | { kind: "food"; food?: Food }
  | { kind: "saved"; saved: SavedMeal }
  | { kind: "newFood"; name?: string };

export function LogSheet({
  draft,
  foods,
  savedMeals,
  recentIds,
  planned = [],
  ai,
  offline,
  onSave,
  onDelete,
  onNewFood,
  onClose,
}: {
  draft: LogDraft;
  /** Every food, archived ones included. */
  foods: readonly Food[];
  savedMeals: readonly SavedMeal[];
  recentIds: readonly string[];
  /** What the weekly menu plans for this meal. */
  planned?: readonly Planned[];
  ai: AiState;
  offline: boolean;
  onSave: (logs: Log[], previous?: Log) => void;
  onDelete: (log: Log) => void;
  onNewFood: (food: Food) => void;
  onClose: () => void;
}) {
  const { foodName, labels, t, unitName } = useLanguage();
  const previous = draft.log;
  const start =
    draft.food ??
    (previous && foods.find((item) => item.id === previous.foodId));
  const [step, setStep] = useState<Step>(
    previous || start
      ? { kind: "food", food: start }
      : draft.savedMeal
        ? { kind: "saved", saved: draft.savedMeal }
        : draft.newFood
          ? { kind: "newFood", name: draft.newFood }
          : { kind: "pick" },
  );
  const [meal, setMeal] = useState(draft.meal);
  const [query, setQuery] = useState(draft.query ?? "");
  const first = previous ?? draft.portion ?? (start && defaultPortion(start));
  const [amount, setAmount] = useState(first ? String(first.amount) : "");
  const [unit, setUnit] = useState<Unit>(first?.unit ?? "g");
  const [tried, setTried] = useState(false);
  // Set once the person has seen the large-entry warning for this amount.
  const [confirmed, setConfirmed] = useState(false);
  // The person changed the amount, unit or meal, so closing should ask.
  const [edited, setEdited] = useState(false);

  function choose(food: Food, planned?: { amount: number; unit: Unit }) {
    const portion = planned ?? defaultPortion(food);
    setAmount(String(portion.amount));
    setUnit(portion.unit);
    setTried(false);
    setEdited(false);
    setStep({ kind: "food", food });
  }

  const mealField = (
    <Select
      label={t("meal")}
      value={meal}
      options={meals.map((value) => ({
        value,
        label: labels.meals[value],
      }))}
      onChange={(next) => {
        setMeal(next);
        setEdited(true);
      }}
    />
  );

  if (step.kind === "newFood")
    return (
      <Panel title={t("newFood")} onClose={onClose}>
        <IngredientForm
          name={step.name}
          ai={ai}
          offline={offline}
          onCancel={() => setStep({ kind: "pick" })}
          onSave={(food) => {
            onNewFood(food);
            choose(food);
          }}
        />
      </Panel>
    );

  if (step.kind === "pick") {
    const active = foods.filter((food) => !food.archived);
    const text = query.trim();
    const find = (item: { name: string; nameEn: string }) =>
      matches(text, item.name, item.nameEn);
    const recent = recentIds
      .flatMap((id) => active.filter((food) => food.id === id))
      .slice(0, 8);
    const byName = (left: Food, right: Food) =>
      foodName(left).localeCompare(foodName(right));
    const groups: {
      title: string;
      icon: IconName;
      items: (Food | SavedMeal)[];
    }[] = text
      ? [
          {
            title: t("foods"),
            icon: "seed",
            items: active.filter(find).sort(byName),
          },
          {
            title: t("savedMeals"),
            icon: "bookmark",
            items: savedMeals.filter(find),
          },
        ]
      : [
          { title: t("recentFoods"), icon: "clock", items: recent },
          { title: t("savedMeals"), icon: "bookmark", items: [...savedMeals] },
          {
            title: t("recipes"),
            icon: "bowl",
            items: active.filter((food) => food.type === "recipe").sort(byName),
          },
          {
            title: t("ingredients"),
            icon: "seed",
            items: active
              .filter((food) => food.type === "ingredient")
              .sort(byName),
          },
        ];
    const shown = groups.filter((group) => group.items.length);
    const pickPlanned = (item: MenuItem) => {
      if (item.kind === "dish") {
        setStep({ kind: "newFood", name: item.name });
        return;
      }
      if (item.kind === "food") {
        const food = foods.find((each) => each.id === item.foodId);
        if (food) choose(food, { amount: item.amount, unit: item.unit });
        return;
      }
      const saved = savedMeals.find((each) => each.id === item.mealId);
      if (saved) setStep({ kind: "saved", saved });
    };
    return (
      <Panel title={t("logFood")} onClose={onClose}>
        <div className="panel-body stack log-pick">
          <label className="field search-field">
            <span className="visually-hidden">{t("searchFoods")}</span>
            <span className="input-icon">
              <Icon name="search" />
              <input
                type="search"
                value={query}
                placeholder={t("searchExample")}
                onChange={(event) => setQuery(event.target.value)}
              />
            </span>
          </label>
          {!text && planned.length > 0 && (
            <section className="stack">
              <h3 className="group-title">{t("menuItemsInMeal")}</h3>
              <ul className="item-list list">
                {planned.map((each, index) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: A meal may plan the same item twice; the order is fixed.
                  <li key={index}>
                    <button
                      type="button"
                      className="list-button"
                      onClick={() => pickPlanned(each.item)}
                    >
                      <span className="row-icon" data-tone="purple">
                        <Icon name="menu" />
                      </span>
                      <span className="row-label">
                        {each.name}
                        {each.detail && <small> · {each.detail}</small>}
                      </span>
                      <Icon name="chevron" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {shown.map((group) => (
            <section key={group.title} className="stack">
              <h3 className="group-title">{group.title}</h3>
              <ul className="item-list list">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="list-button"
                      onClick={() =>
                        "items" in item
                          ? setStep({ kind: "saved", saved: item })
                          : choose(item)
                      }
                    >
                      <span
                        className="row-icon"
                        data-tone={
                          "items" in item ? "blue" : foodLook(item).tone
                        }
                      >
                        <Icon
                          name={
                            "items" in item ? "bookmark" : foodLook(item).icon
                          }
                        />
                      </span>
                      <span className="row-label">{foodName(item)}</span>
                      <Icon name="chevron" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!shown.length && (
            <output className="muted">
              {offline ? t("noFoodOffline") : t("noFoodMatches")}
            </output>
          )}
          <button
            className="secondary"
            type="button"
            onClick={() =>
              setStep({ kind: "newFood", name: query.trim() || undefined })
            }
          >
            <Icon name="plus" />
            {t("addNewFood")}
          </button>
        </div>
      </Panel>
    );
  }

  if (step.kind === "saved") {
    const logs = savedMealLogs(step.saved, foods, draft.date, meal);
    return (
      <Panel title={foodName(step.saved)} unsaved={edited} onClose={onClose}>
        <form
          className="panel-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (logs.length) onSave(logs);
          }}
        >
          <div className="panel-body stack">
            {mealField}
            <ul className="item-list list">
              {step.saved.items.map((item, index) => {
                const food = foods.find((each) => each.id === item.foodId);
                const value =
                  food && nutrientsFor(food, item.amount, item.unit);
                return (
                  <li className="row" key={`${item.foodId}-${index}`}>
                    <span className="row-label">
                      {food ? foodName(food) : t("unavailableFood")}
                      <small>
                        {" "}
                        · {item.amount} {unitName(item.unit)}
                      </small>
                    </span>
                    {value && <Nutrition value={value} />}
                  </li>
                );
              })}
            </ul>
            <output className="callout">
              <Nutrition
                value={sumNutrients(logs.map((log) => log.nutrients))}
              />
            </output>
          </div>
          <footer className="panel-footer actions">
            <button className="primary" type="submit" disabled={!logs.length}>
              {t("logItems", { count: String(logs.length) })}
            </button>
            <button
              className="secondary"
              type="button"
              onClick={() => setStep({ kind: "pick" })}
            >
              {t("chooseAgain")}
            </button>
          </footer>
        </form>
      </Panel>
    );
  }

  // One food: its amount, unit and a live preview.
  const food = step.food;
  const typed = parseAmount(amount);
  const limit = amountLimit(unit);
  const tooMuch = typed !== null && typed > limit;
  const parsed = tooMuch ? null : typed;
  let entry: Log | null = null;
  if (parsed !== null && food)
    entry = logFor(food, parsed, unit, draft.date, meal, previous);
  else if (parsed !== null && previous) {
    // The food is gone: scale what was logged.
    const scale = parsed / previous.amount;
    const nutrients = Object.fromEntries(
      nutrientKeys.map((key) => {
        const value = previous.nutrients[key];
        return [key, value === null ? null : value * scale];
      }),
    ) as Nutrients;
    entry = {
      ...previous,
      meal,
      amount: parsed,
      grams: previous.grams === null ? null : previous.grams * scale,
      nutrients,
    };
  }
  const kcal = entry?.nutrients.kcal ?? null;
  const large = kcal !== null && kcal > largeEntryKcal;
  const asking = large && confirmed;
  return (
    <Panel
      title={previous ? t("editFoodEntry") : t("logFood")}
      unsaved={edited}
      onClose={onClose}
    >
      <form
        className="panel-form"
        onSubmit={(event) => {
          event.preventDefault();
          setTried(true);
          if (!entry) return;
          if (large && !confirmed) {
            setConfirmed(true);
            return;
          }
          onSave([entry], previous);
        }}
      >
        <div className="panel-body stack">
          <div className="actions log-food-heading">
            <h3>{food ? foodName(food) : (previous?.name ?? "")}</h3>
            {!previous && (
              <button
                className="link-button"
                type="button"
                onClick={() => setStep({ kind: "pick" })}
              >
                {t("chooseAgain")}
              </button>
            )}
          </div>
          {mealField}
          <div className="fields">
            <label className="field">
              {t("amount")}
              <input
                inputMode="decimal"
                // biome-ignore lint/a11y/noAutofocus: The amount is the one thing left to enter.
                autoFocus
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setConfirmed(false);
                  setEdited(true);
                }}
              />
            </label>
            <Select
              label={t("unit")}
              value={unit}
              options={(food ? unitsFor(food) : [unit]).map((value) => ({
                value,
                label: labels.units[value],
              }))}
              onChange={(next) => {
                setUnit(next);
                setConfirmed(false);
                setEdited(true);
              }}
            />
          </div>
          {entry ? (
            <output className="callout">
              <Nutrition value={entry.nutrients} />
            </output>
          ) : (
            (tried || amount) && (
              <p role="alert" className="error">
                {tooMuch
                  ? t("amountLimitError", {
                      max: limit.toLocaleString("en"),
                      unit: unitName(unit),
                    })
                  : t(parsed === null ? "amountError" : "conversionError")}
              </p>
            )
          )}
          {asking && (
            <p role="alert" className="callout" data-tone="error">
              {t("largeEntryConfirm", { kcal: displayNumber(kcal) })}
            </p>
          )}
        </div>
        <footer className="panel-footer actions">
          <button className="primary" type="submit" disabled={tooMuch}>
            {t(asking ? "saveAnyway" : "saveEntry")}
          </button>
          {previous && (
            <button
              className="secondary"
              type="button"
              onClick={() => onDelete(previous)}
            >
              {t("delete")}
            </button>
          )}
        </footer>
      </form>
    </Panel>
  );
}
