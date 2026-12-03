"use client";

import { useState } from "react";
import { entryFor, type Meal, meals } from "@/domain/journal";
import {
  availableUnits,
  calculate,
  type Display,
  type Food,
  parseAmount,
  suggestedAmount,
  type Unit,
} from "@/domain/nutrition";
import {
  currentPortion,
  maxPlanItems,
  type PlanItem,
  type Recipe,
  type RecipeYield,
  recipeBasis,
  resolvePlan,
  type SavedMeal,
} from "@/domain/plans";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { FoodSearch, Macro, QuantityFields, quantity } from "./food-fields";
import { Icon, Panel } from "./ui";

type DraftRow = { key: string; id: string; amount: string; unit: Unit };
export type PlanDraft =
  | { kind: "recipe"; record?: Recipe }
  | { kind: "meal"; record?: SavedMeal }
  | { kind: "log"; record: SavedMeal; date: string; meal?: Meal };

export function PlanEditor({
  view,
  foods,
  display,
  onClose,
  onSave: initialSave,
  onRemove: initialRemove,
  defaultMeal,
}: {
  view: PlanDraft;
  defaultMeal: Meal;
  foods: readonly Food[];
  display: Display;
  onClose: () => void;
  onSave: (
    value:
      | { type: "recipe"; recipe: Recipe }
      | { type: "meal"; meal: SavedMeal }
      | { type: "log"; entries: NonNullable<ReturnType<typeof entryFor>>[] },
  ) => void;
  onRemove: () => void;
}) {
  const {
    foodName,
    labels: { meals: mealLabels },
    t,
  } = useLanguage();
  // The write callback captures the Firestore revision that supplied this draft.
  // Keep it when a listener refreshes the parent while the editor is open.
  const [{ onSave, onRemove }] = useState(() => ({
    onSave: initialSave,
    onRemove: initialRemove,
  }));
  const isRecipe = view.kind === "recipe";
  const logging = view.kind === "log";
  const initialYield = isRecipe ? view.record?.yield : undefined;
  const available = isRecipe
    ? foods.filter((food) => food.source.kind !== "recipe")
    : foods;
  const [name, setName] = useState(view.record?.name ?? "");
  const [english, setEnglish] = useState(view.record?.english ?? "");
  const [rows, setRows] = useState<DraftRow[]>(() =>
    (view.record?.items ?? []).map((item, index) => ({
      key: String(index),
      id: item.foodId,
      amount: String(item.portion.amount),
      unit: currentPortion(
        item.portion,
        foods.find((food) => food.id === item.foodId),
      ).unit,
    })),
  );
  const [choosing, setChoosing] = useState<string>();
  const [method, setMethod] = useState<RecipeYield["method"]>(
    initialYield?.method ?? "servings",
  );
  const [yieldAmount, setYieldAmount] = useState(
    String(initialYield?.amount ?? ""),
  );
  const [meal, setMeal] = useState<Meal>(
    view.kind === "log" ? (view.meal ?? defaultMeal) : defaultMeal,
  );
  const [error, setError] = useState<Message>();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const items: PlanItem[] = rows.flatMap((row) => {
    const portion = quantity(row.amount, row.unit);
    const food = available.find((item) => item.id === row.id);
    return portion && food
      ? [
          {
            foodId: row.id,
            catalog: food.catalog ?? "personal",
            foodRevision: food.revision,
            portion,
          },
        ]
      : [];
  });
  const resolved = resolvePlan(items, available);
  const yieldInfo = { amount: parseAmount(yieldAmount) ?? 0, method };
  const basis =
    isRecipe && items.length === rows.length
      ? recipeBasis(items, available, yieldInfo, {
          name: name.trim(),
          english: english.trim(),
          id: "",
          revision: "",
        })
      : null;

  const perServing =
    basis &&
    calculate(basis, {
      amount: method === "servings" ? 1 : 100,
      unit: basis.reference.unit,
    });

  function choose(food: Food) {
    const amount = suggestedAmount(food);
    const row = {
      key: choosing ?? "",
      id: food.id,
      amount: String(amount),
      unit: food.reference.unit,
    };
    setRows(
      choosing === "new"
        ? [...rows, { ...row, key: crypto.randomUUID() }]
        : rows.map((old) => (old.key === choosing ? row : old)),
    );
    setChoosing(undefined);
  }

  function change(row: DraftRow, updates: Partial<DraftRow>) {
    setRows(
      rows.map((item) =>
        item.key === row.key ? { ...item, ...updates } : item,
      ),
    );
  }

  function submit() {
    if (
      (!logging && !name.trim()) ||
      !items.length ||
      items.length !== rows.length ||
      resolved.some((item) => !item.calculation)
    ) {
      setError("planItemsError");
      return;
    }
    const id = view.record?.id ?? crypto.randomUUID();
    if (view.kind === "log") {
      const entries = resolved.flatMap(({ food, portion }) => {
        const entry = food && entryFor(view.date, meal, food, portion);
        return entry ? [{ ...entry, savedMealId: view.record.id }] : [];
      });
      if (entries.length === items.length) onSave({ type: "log", entries });
      return;
    }
    if (view.kind === "meal") {
      onSave({
        type: "meal",
        meal: { id, name: name.trim(), english: english.trim(), items },
      });
      return;
    }
    if (!basis) {
      setError("recipeYieldError");
      return;
    }
    onSave({
      type: "recipe",
      recipe: {
        id,
        name: name.trim(),
        english: english.trim(),
        items,
        yield: yieldInfo,
        food: { ...basis, id, revision: crypto.randomUUID() },
      },
    });
  }

  return (
    <Panel
      title={
        isRecipe
          ? t("recipe")
          : logging
            ? foodName(view.record)
            : t("savedMeal")
      }
      onClose={onClose}
    >
      <form
        className="panel-form"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="panel-body stack">
          {!logging && (
            <label className="field">
              {t("nameMy")}
              <input
                value={name}
                maxLength={160}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}
          {!logging && (
            <label className="field">
              {t("englishName")}
              <input
                maxLength={160}
                value={english}
                onChange={(e) => setEnglish(e.target.value)}
              />
            </label>
          )}
          {logging && (
            <label className="field">
              {t("meal")}
              <select
                value={meal}
                onChange={(event) => setMeal(event.target.value as Meal)}
              >
                {meals.map((option) => (
                  <option value={option} key={option}>
                    {mealLabels[option]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <h3>{isRecipe ? t("ingredients") : t("planFoods")}</h3>
          {isRecipe && <p className="muted">{t("ingredientInstructions")}</p>}
          {rows.map((row) => {
            const food = available.find((item) => item.id === row.id);
            const portion = quantity(row.amount, row.unit);
            const result =
              food && portion
                ? resolvePlan([{ foodId: food.id, portion }], available)[0]
                    ?.calculation
                : null;
            return (
              <section className="subsection stack" key={row.key}>
                <div className="actions">
                  <strong>
                    {food ? foodName(food) : t("unavailableFood")}
                  </strong>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => setChoosing(row.key)}
                  >
                    {t("chooseAgain")}
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={t("removeFood", {
                      food: food ? foodName(food) : t("food"),
                    })}
                    onClick={() => {
                      setRows(rows.filter((item) => item.key !== row.key));
                      if (choosing === row.key) setChoosing(undefined);
                    }}
                  >
                    <Icon name="close" />
                  </button>
                </div>
                <QuantityFields
                  choices={food ? availableUnits(food) : [row.unit]}
                  value={row.amount}
                  unit={row.unit}
                  onChange={(amount) => change(row, { amount })}
                  onUnit={(unit) => change(row, { unit })}
                />
                {result ? (
                  <Macro value={result.nutrients} display={display} />
                ) : (
                  <p className="error">
                    {t(
                      !food
                        ? "reselectFood"
                        : portion
                          ? "conversionError"
                          : "amountError",
                    )}
                  </p>
                )}
                {choosing === row.key && (
                  <FoodSearch foods={available} onSelect={choose} />
                )}
              </section>
            );
          })}
          {choosing === "new" ? (
            <FoodSearch foods={available} onSelect={choose} />
          ) : (
            <button
              type="button"
              className="secondary"
              disabled={rows.length >= maxPlanItems}
              onClick={() => setChoosing("new")}
            >
              <Icon name="plus" />
              {isRecipe ? t("addIngredient") : t("addFood")}
            </button>
          )}
          {rows.length >= maxPlanItems && (
            <output>{t("planLimit", { count: String(maxPlanItems) })}</output>
          )}
          {isRecipe && (
            <section className="subsection stack">
              <h3>{t("recipeYield")}</h3>
              <label className="field">
                {t("yieldMethod")}
                <select
                  value={method}
                  onChange={(event) =>
                    setMethod(event.target.value as RecipeYield["method"])
                  }
                >
                  <option value="servings">{t("equalServings")}</option>
                  <option value="weight">{t("cookedWeight")}</option>
                </select>
              </label>
              <label className="field">
                {method === "weight"
                  ? t("totalCookedWeight")
                  : t("totalServings")}
                <input
                  inputMode="decimal"
                  value={yieldAmount}
                  onChange={(event) => setYieldAmount(event.target.value)}
                />
              </label>
              {perServing && (
                <p>
                  {method === "servings"
                    ? t("perServing")
                    : t("perQuantity", { amount: "100", unit: "g" })}{" "}
                  <Macro value={perServing.nutrients} display={display} />
                </p>
              )}
              {basis && (
                <p className="callout">
                  {t("wholeRecipe")}{" "}
                  <Macro value={basis.nutrients} display={display} />
                </p>
              )}
            </section>
          )}
          {error && (
            <p className="error" role="alert">
              {t(error)}
            </p>
          )}
          {confirmRemove && (
            <div className="callout stack">
              <p>{t("deletePlanPrompt")}</p>
              <button className="danger" type="button" onClick={onRemove}>
                {t("confirmDelete")}
              </button>
            </div>
          )}
        </div>
        <footer className="panel-footer actions">
          <button className="primary" type="submit">
            {logging ? t("saveEntry") : t("save")}
          </button>
          {view.record && !logging && (
            <button
              className="secondary"
              type="button"
              onClick={() => setConfirmRemove(!confirmRemove)}
            >
              {t("delete")}
            </button>
          )}
        </footer>
      </form>
    </Panel>
  );
}
