"use client";

import { useState } from "react";
import {
  currentFoods,
  goalOn,
  type JournalData,
  preferences,
  type Save,
} from "@/domain/journal";
import {
  calculate,
  displayNumber,
  type Food,
  type Precision,
  parseAmount,
  preparationLabels,
  type Unit,
  unitLabels,
} from "@/domain/nutrition";
import { FoodEditor, sourceLabels } from "./food-editor";
import {
  conversionError,
  FoodSearch,
  Macro,
  QuantityFields,
  quantity,
} from "./food-fields";

export function Settings({
  data,
  save,
  today,
  calculation,
  initialFood,
}: {
  data: JournalData;
  save: Save;
  today: string;
  calculation: boolean;
  initialFood?: string;
}) {
  const foods = currentFoods(data.foods, data.recipes);
  const [foodId, setFoodId] = useState(initialFood ?? foods[0]?.id);
  const [editing, setEditing] = useState(false);
  const food = foods.find((item) => item.id === foodId);
  const display = preferences(data);

  return (
    <div className="settings stack">
      {!calculation ? (
        <>
          <a className="secondary" href="#calculations">
            တွက်နည်းနှင့် ယူနစ်များ
          </a>
          <Goals data={data} save={save} today={today} />
        </>
      ) : (
        <>
          <a href="#settings">သတ်မှတ်ချက်များ</a>
          <section className="subsection stack">
            <h2>တွက်နည်းနှင့် ယူနစ်များ</h2>
            <p>
              အညွှန်းပေါ်က အာဟာရတန်ဖိုး × (တူညီတဲ့ ယူနစ်ကို ပြောင်းထားတဲ့ စားသုံးပမာဏ ÷ အညွှန်းပမာဏ)
            </p>
            <p className="muted">
              ကယ်လိုရီနဲ့ ပရိုတင်းကို သီးခြား တွက်ပါတယ်။ မှတ်တမ်းမှာ တန်ဖိုးအပြည့် သိမ်းပြီး ပြတဲ့အခါမှ ဒဿမကို
              ဝိုင်းပါတယ်။
            </p>
            <details>
              <summary>စမ်းတွက်မယ့် အစားအစာ ရွေးမယ်</summary>
              <FoodSearch
                foods={foods}
                onSelect={(selected) => {
                  setFoodId(selected.id);
                  setEditing(false);
                }}
              />
            </details>
            {food && <Trial key={food.id} food={food} display={display} />}
            {food && (
              <div className="stack">
                <p>
                  {preparationLabels[food.preparation]} ·{" "}
                  {sourceLabels[food.source.kind]} · {food.source.detail}
                </p>
                {food.source.url && (
                  <a href={food.source.url} target="_blank" rel="noreferrer">
                    အချက်အလက် ရင်းမြစ် ကြည့်မယ်
                  </a>
                )}
                <p className="muted">တန်ဖိုးပြင်ဆင်ချက် · {food.revision}</p>
                {food.source.kind !== "recipe" &&
                  (editing ? (
                    <FoodEditor
                      key={food.id}
                      food={food}
                      personal={data.foods.find((item) => item.id === food.id)}
                      display={display}
                      onSave={(value) => {
                        save([{ collection: "foods", id: value.id, value }]);
                        setEditing(false);
                      }}
                      onRestore={() => {
                        save([{ collection: "foods", id: food.id }]);
                        setEditing(false);
                      }}
                      onCancel={() => setEditing(false)}
                    />
                  ) : (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => setEditing(true)}
                    >
                      အညွှန်းတန်ဖိုးနဲ့ အတိုင်းအတာ ပြင်မယ်
                    </button>
                  ))}
              </div>
            )}
          </section>
          <section className="subsection stack">
            <h2>ဒဿမ ပြသပုံ</h2>
            <div className="fields">
              {(["kcal", "protein"] as const).map((key) => (
                <label className="field" key={key}>
                  {key === "kcal" ? "ကယ်လိုရီ ဒဿမ" : "ပရိုတင်း ဒဿမ"}
                  <select
                    value={display[key]}
                    onChange={(event) =>
                      save([
                        {
                          collection: "preferences",
                          id: "display",
                          value: {
                            id: "display",
                            ...display,
                            [key]: Number(event.target.value) as Precision,
                          },
                        },
                      ])
                    }
                  >
                    {[0, 1, 2].map((places) => (
                      <option key={places} value={places}>
                        {places}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p>
              ပြမယ့်ပုံစံ ·{" "}
              <Macro
                value={{ kcal: 213.5, protein: 8.123 }}
                display={display}
              />
            </p>
          </section>
        </>
      )}
    </div>
  );
}

function Goals({
  data,
  save,
  today,
}: {
  data: JournalData;
  save: Save;
  today: string;
}) {
  const [date, setDate] = useState("");
  const effective = date || today;
  const goal = goalOn(data.goals, effective);
  return (
    <section className="subsection stack">
      <h2>နေ့စဉ် ပန်းတိုင်</h2>
      <label className="field">
        စသတ်မှတ်မယ့် နေ့
        <input
          type="date"
          value={effective}
          onChange={(event) => setDate(event.target.value)}
        />
      </label>
      <GoalForm
        key={`${effective}/${goal.protein}/${goal.kcal}`}
        protein={goal.protein}
        kcal={goal.kcal}
        onSave={(protein, kcal) => {
          if (effective)
            save([
              {
                collection: "goals",
                id: effective,
                value: { id: effective, protein, kcal },
              },
            ]);
        }}
      />
    </section>
  );
}

function GoalForm({
  protein,
  kcal,
  onSave,
}: {
  protein: number;
  kcal: number | null;
  onSave: (protein: number, kcal: number | null) => void;
}) {
  const [p, setP] = useState(String(protein));
  const [k, setK] = useState(kcal?.toString() ?? "");
  const [error, setError] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const nextP = parseAmount(p);
        const nextK = parseAmount(k);
        if (nextP === null || (k.trim() && nextK === null)) {
          setError(true);
          return;
        }
        onSave(nextP, nextK);
        setError(false);
      }}
    >
      <div className="fields">
        <label className="field">
          တစ်နေ့ ပရိုတင်း (g)
          <input
            inputMode="decimal"
            value={p}
            onChange={(event) => setP(event.target.value)}
          />
        </label>
        <label className="field">
          တစ်နေ့ ကယ်လိုရီ (kcal)
          <input
            inputMode="decimal"
            value={k}
            onChange={(event) => setK(event.target.value)}
            placeholder="မသတ်မှတ်ရင် ကွက်လပ်ထားပါ"
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="error">
          ပန်းတိုင်အတွက် သုညထက်ကြီးတဲ့ တန်ဖိုး ထည့်ပါ။
        </p>
      )}
      <button className="primary" type="submit">
        ပန်းတိုင် သိမ်းမယ်
      </button>
    </form>
  );
}

function Trial({
  food,
  display,
}: {
  food: Food;
  display: ReturnType<typeof preferences>;
}) {
  const [unit, setUnit] = useState<Unit>(food.reference.unit);
  const [amount, setAmount] = useState(String(food.reference.amount));
  const portion = quantity(amount, unit);
  const result = portion && calculate(food, portion);
  return (
    <div className="callout stack">
      <h3>{food.name}</h3>
      <QuantityFields
        value={amount}
        unit={unit}
        onChange={setAmount}
        onUnit={setUnit}
      />
      {result ? (
        (["kcal", "protein"] as const).map((key) => (
          <p key={key} className="formula">
            {food.nutrients[key] ?? "—"} {key === "kcal" ? "kcal" : "g ပရိုတင်း"} ×
            ({result.normalized.amount} {unitLabels[result.normalized.unit]} ÷{" "}
            {food.reference.amount} {unitLabels[food.reference.unit]}) ={" "}
            {result.nutrients[key] ?? "—"}
            {" · ပြမယ့်တန်ဖိုး "}
            {displayNumber(result.nutrients[key], display[key])}
          </p>
        ))
      ) : (
        <p className="error">
          {portion ? conversionError : "မှန်ကန်တဲ့ ပမာဏ ထည့်ပါ။"}
        </p>
      )}
    </div>
  );
}
