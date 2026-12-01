"use client";

import { useState } from "react";
import { entryFor, type Meal, mealLabels } from "@/domain/journal";
import {
  type Display,
  type Food,
  parseAmount,
  type Unit,
} from "@/domain/nutrition";
import {
  maxPlanItems,
  type PlanItem,
  type Recipe,
  type RecipeYield,
  recipeBasis,
  resolvePlan,
  type SavedMeal,
} from "@/domain/plans";
import {
  amountError,
  conversionError,
  FoodSearch,
  Macro,
  QuantityFields,
  quantity,
} from "./food-fields";
import { Icon, Panel } from "./ui";

type DraftRow = { key: string; id: string; amount: string; unit: Unit };
export type PlanDraft =
  | { kind: "recipe"; record?: Recipe }
  | { kind: "meal"; record?: SavedMeal }
  | { kind: "log"; record: SavedMeal; date: string };

export function PlanEditor({
  view,
  foods,
  display,
  onClose,
  onSave,
  onRemove,
}: {
  view: PlanDraft;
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
  const isRecipe = view.kind === "recipe";
  const logging = view.kind === "log";
  const initialYield = isRecipe ? view.record?.yield : undefined;
  const available = isRecipe
    ? foods.filter((food) => food.source.kind !== "recipe")
    : foods;
  const [name, setName] = useState(view.record?.name ?? "");
  const [rows, setRows] = useState<DraftRow[]>(() =>
    (view.record?.items ?? []).map((item, index) => ({
      key: String(index),
      id: item.foodId,
      amount: String(item.portion.amount),
      unit: item.portion.unit,
    })),
  );
  const [choosing, setChoosing] = useState<string>();
  const [method, setMethod] = useState<RecipeYield["method"]>(
    initialYield?.method ?? "servings",
  );
  const [yieldAmount, setYieldAmount] = useState(
    String(initialYield?.amount ?? ""),
  );
  const [meal, setMeal] = useState<Meal>("breakfast");
  const [error, setError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const items: PlanItem[] = rows.flatMap((row) => {
    const portion = quantity(row.amount, row.unit);
    return portion ? [{ foodId: row.id, portion }] : [];
  });
  const resolved = resolvePlan(items, available);
  const yieldInfo = { amount: parseAmount(yieldAmount) ?? 0, method };
  const basis =
    isRecipe && items.length === rows.length
      ? recipeBasis(items, available, yieldInfo, {
          name: name.trim(),
          id: "",
          revision: "",
        })
      : null;

  function choose(food: Food) {
    const amount =
      food.source.kind === "recipe"
        ? food.reference.unit === "piece"
          ? 1
          : Math.min(100, food.reference.amount)
        : food.reference.amount;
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
      setError("အမည်၊ အစားအစာနဲ့ ပမာဏတွေကို ပြန်စစ်ပါ။");
      return;
    }
    const id = view.record?.id ?? crypto.randomUUID();
    if (view.kind === "log") {
      const entries = resolved.flatMap(({ food, portion }) => {
        const entry = food && entryFor(view.date, meal, food, portion);
        return entry ? [entry] : [];
      });
      if (entries.length === items.length) onSave({ type: "log", entries });
      return;
    }
    if (view.kind === "meal") {
      onSave({ type: "meal", meal: { id, name: name.trim(), items } });
      return;
    }
    if (!basis) {
      setError("ချက်ပြီး ရရှိတဲ့ ဂရမ် သို့မဟုတ် သုညထက်ကြီးတဲ့ အပိုင်း အရေအတွက် အပြည့် ထည့်ပါ။");
      return;
    }
    onSave({
      type: "recipe",
      recipe: {
        id,
        name: name.trim(),
        items,
        yield: yieldInfo,
        food: { ...basis, id, revision: crypto.randomUUID() },
      },
    });
  }

  return (
    <Panel
      title={isRecipe ? "အိမ်ချက်နည်း" : logging ? view.record.name : "သိမ်းထားတဲ့ အတွဲ"}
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
              အမည်
              <input
                value={name}
                maxLength={160}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}
          {logging && (
            <label className="field">
              အစားအစာ အချိန်
              <select
                value={meal}
                onChange={(event) => setMeal(event.target.value as Meal)}
              >
                {Object.entries(mealLabels).map(([id, label]) => (
                  <option value={id} key={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <h3>{isRecipe ? "ပါဝင်ပစ္စည်းများ" : "အစားအစာများ"}</h3>
          {isRecipe && (
            <p className="muted">
              ဆီအပါအဝင် ပါဝင်ပစ္စည်း ပမာဏကို ထည့်ပါ။ အစိမ်းကို ချိန်ထားရင် အစိမ်းအမျိုးအစား ရွေးပါ။
            </p>
          )}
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
                  <strong>{food?.name ?? "စာရင်းမှာ မရှိတော့တဲ့ အစားအစာ"}</strong>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => setChoosing(row.key)}
                  >
                    ပြန်ရွေးမယ်
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`${food?.name ?? "အစားအစာ"} ဖယ်မယ်`}
                    onClick={() => {
                      setRows(rows.filter((item) => item.key !== row.key));
                      if (choosing === row.key) setChoosing(undefined);
                    }}
                  >
                    <Icon name="close" />
                  </button>
                </div>
                <QuantityFields
                  value={row.amount}
                  unit={row.unit}
                  onChange={(amount) => change(row, { amount })}
                  onUnit={(unit) => change(row, { unit })}
                />
                {result ? (
                  <Macro value={result.nutrients} display={display} />
                ) : (
                  <p className="error">
                    {!food
                      ? "အစားအစာ ပြန်ရွေးပါ။"
                      : portion
                        ? conversionError
                        : amountError}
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
              disabled={rows.length === maxPlanItems}
              onClick={() => setChoosing("new")}
            >
              <Icon name="plus" />
              {isRecipe ? "ပါဝင်ပစ္စည်း ထည့်မယ်" : "အစားအစာ ထည့်မယ်"}
            </button>
          )}
          {isRecipe && (
            <section className="subsection stack">
              <h3>ချက်ပြီး ရရှိတဲ့ ပမာဏ</h3>
              <label className="field">
                တွက်မယ့်ပုံစံ
                <select
                  value={method}
                  onChange={(event) =>
                    setMethod(event.target.value as RecipeYield["method"])
                  }
                >
                  <option value="servings">ညီမျှတဲ့ အပိုင်းများ</option>
                  <option value="weight">ချက်ပြီး အလေးချိန်</option>
                </select>
              </label>
              <label className="field">
                {method === "weight"
                  ? "ချက်ပြီး စုစုပေါင်း အလေးချိန် (g)"
                  : "စုစုပေါင်း အပိုင်း အရေအတွက်"}
                <input
                  inputMode="decimal"
                  value={yieldAmount}
                  onChange={(event) => setYieldAmount(event.target.value)}
                />
              </label>
              {basis && (
                <p className="callout">
                  တစ်အိုးလုံး · <Macro value={basis.nutrients} display={display} />
                </p>
              )}
            </section>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {confirmRemove && (
            <div className="callout stack">
              <p>သိမ်းထားတာ ဖျက်မလား။ စားသောက်မှတ်တမ်းတွေ ဆက်ရှိပါမယ်။</p>
              <button className="danger" type="button" onClick={onRemove}>
                အတည်ပြု ဖျက်မယ်
              </button>
            </div>
          )}
        </div>
        <footer className="panel-footer actions">
          <button className="primary" type="submit">
            {logging ? "မှတ်တမ်း သိမ်းမယ်" : "သိမ်းမယ်"}
          </button>
          {view.record && !logging && (
            <button
              className="secondary"
              type="button"
              onClick={() => setConfirmRemove(!confirmRemove)}
            >
              ဖျက်မယ်
            </button>
          )}
        </footer>
      </form>
    </Panel>
  );
}
