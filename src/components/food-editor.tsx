"use client";

import { useState } from "react";
import { starterFoods } from "@/domain/catalogue";
import type { PersonalFood } from "@/domain/journal";
import {
  calculate,
  type Display,
  type Equivalents,
  type Food,
  householdUnits,
  type Preparation,
  parseAmount,
  preparationLabels,
  type Quantity,
  type Source,
  type Unit,
  unitLabels,
} from "@/domain/nutrition";
import { Macro, QuantityFields, quantity } from "./food-fields";

const metricUnits = ["g", "kg", "ml", "l"] as const;
export const sourceLabels: Record<Source["kind"], string> = {
  composition: "အစားအစာ အာဟာရဇယား",
  label: "ထုတ်ကုန်အညွှန်း",
  estimate: "ကိုယ်တိုင် ခန့်မှန်းချက်",
  recipe: "အိမ်ချက်နည်း",
};

export function FoodEditor({
  food,
  personal,
  display,
  onSave,
  onRestore,
  onCancel,
}: {
  food?: Food;
  personal?: PersonalFood;
  display: Display;
  onSave: (food: PersonalFood) => void;
  onRestore?: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(food?.name ?? "");
  const [english, setEnglish] = useState(food?.english ?? "");
  const [prep, setPrep] = useState<Preparation>(
    food?.preparation ?? "packaged",
  );
  const [amount, setAmount] = useState(String(food?.reference.amount ?? 100));
  const [unit, setUnit] = useState<Unit>(food?.reference.unit ?? "g");
  const [kcal, setKcal] = useState(food?.nutrients.kcal?.toString() ?? "");
  const [protein, setProtein] = useState(
    food?.nutrients.protein?.toString() ?? "",
  );
  const [kind, setKind] = useState<Source["kind"]>(
    food?.source.kind ?? "label",
  );
  const [detail, setDetail] = useState(food?.source.detail ?? "");
  const [portions, setPortions] = useState<Equivalents>(food?.portions ?? {});
  const [portionUnit, setPortionUnit] =
    useState<(typeof householdUnits)[number]>("cup");
  const [portionInput, setPortionInput] = useState(
    food?.portions.cup?.amount.toString() ?? "",
  );
  const [equivalent, setEquivalent] = useState<Unit>(
    food?.portions.cup?.unit ?? "g",
  );
  const [density, setDensity] = useState(food?.gramsPerMl?.toString() ?? "");
  const [error, setError] = useState("");
  const [restore, setRestore] = useState(false);
  const [basisReviewed, setBasisReviewed] = useState(false);

  const builtIn = starterFoods.find((item) => item.id === food?.id);
  const reference = quantity(amount, unit);
  const numbers = {
    kcal: parseAmount(kcal, true),
    protein: parseAmount(protein, true),
  };
  const gramsPerMl = parseAmount(density);
  const baseline = food
    ? { ...food, portions, gramsPerMl: gramsPerMl ?? undefined }
    : undefined;
  const converted =
    baseline && reference ? calculate(baseline, reference) : null;
  const changedBasis =
    food &&
    reference &&
    (food.reference.unit !== unit ||
      food.reference.amount !== reference.amount);
  const draft = reference ? makeFood(reference) : null;
  const example = food ? examplePortion(food, portions) : reference;
  const after = draft && example ? calculate(draft, example) : null;
  const before = food && example ? calculate(food, example) : null;

  function makeFood(basis: Quantity): Food {
    return {
      id: food?.id ?? "",
      name: name.trim(),
      english: english.trim(),
      aliases: food?.aliases ?? [],
      preparation: prep,
      reference: basis,
      nutrients: numbers,
      source:
        kind === food?.source.kind && detail.trim() === food.source.detail
          ? food.source
          : { kind, detail: detail.trim() || sourceLabels[kind] },
      portions,
      revision: food?.revision ?? "",
      ...(gramsPerMl === null ? {} : { gramsPerMl }),
    };
  }

  function selectPortion(selected: (typeof householdUnits)[number]) {
    setPortionUnit(selected);
    setPortionInput(portions[selected]?.amount.toString() ?? "");
    setEquivalent(portions[selected]?.unit ?? "g");
  }

  function updatePortion() {
    const definition = quantity(portionInput, equivalent);
    if (!definition) {
      setError("ညီမျှတဲ့ ပမာဏကို သုညထက်ကြီးအောင် ထည့်ပါ။");
      return;
    }
    setPortions({ ...portions, [portionUnit]: definition });
    setError("");
  }

  function save() {
    if (
      !draft ||
      !draft.name ||
      (kcal.trim() && numbers.kcal === null) ||
      (protein.trim() && numbers.protein === null) ||
      (density.trim() && gramsPerMl === null)
    ) {
      setError(
        "အမည်နဲ့ ပမာဏ စစ်ပါ။ အာဟာရတန်ဖိုးအတွက် သုည သို့မဟုတ် အပေါင်းကိန်း ထည့်ပါ။ မသိရင် ကွက်လပ်ထားပါ။",
      );
      return;
    }
    if (changedBasis && !basisReviewed) {
      setError(
        "ယူနစ် ဒါမှမဟုတ် အခြေခံပမာဏ ပြောင်းထားပါတယ်။ အချိုးနဲ့ ပြောင်းတွက်ပါ သို့မဟုတ် အညွှန်းအသစ်ရဲ့ တန်ဖိုးတွေ ထည့်ပါ။",
      );
      return;
    }
    if (kind === "composition" && food && prep !== food.preparation) {
      setError(
        "အစိမ်း၊ ချက်ပြီး အခြေအနေ ပြောင်းထားရင် ကိုက်ညီတဲ့ အညွှန်း သို့မဟုတ် ခန့်မှန်းချက် ထည့်ပါ။",
      );
      return;
    }
    if (
      kind === "composition" &&
      food &&
      (!converted ||
        converted.nutrients.kcal !== numbers.kcal ||
        converted.nutrients.protein !== numbers.protein)
    ) {
      setError("အာဟာရတန်ဖိုး ပြင်ထားရင် ထုတ်ကုန်အညွှန်း သို့မဟုတ် ကိုယ်တိုင် ခန့်မှန်းချက်ကို ရွေးပါ။");
      return;
    }
    onSave({
      ...draft,
      id: draft.id || crypto.randomUUID(),
      revision: crypto.randomUUID(),
    });
  }

  return (
    <div className="stack">
      <div className="fields">
        <label className="field">
          အစားအစာ အမည်
          <input
            value={name}
            maxLength={160}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="field">
          အင်္ဂလိပ် အမည်
          <input
            value={english}
            maxLength={160}
            onChange={(event) => setEnglish(event.target.value)}
          />
        </label>
      </div>
      <label className="field">
        အခြေအနေ
        <select
          value={prep}
          onChange={(event) => setPrep(event.target.value as Preparation)}
        >
          {Object.entries(preparationLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <QuantityFields
        value={amount}
        unit={unit}
        onChange={(value) => {
          setAmount(value);
          setBasisReviewed(false);
        }}
        onUnit={(value) => {
          setUnit(value);
          setBasisReviewed(false);
        }}
        label="အခြေခံပမာဏ"
      />
      {changedBasis && (
        <div className="actions">
          <button
            type="button"
            className="secondary"
            disabled={!converted}
            onClick={() => {
              setKcal(converted?.nutrients.kcal?.toString() ?? "");
              setProtein(converted?.nutrients.protein?.toString() ?? "");
              setBasisReviewed(true);
              setError("");
            }}
          >
            အချိုးနဲ့ ပြောင်းတွက်မယ်
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setKcal("");
              setProtein("");
              setKind(kind === "estimate" ? "estimate" : "label");
              setDetail("");
              setBasisReviewed(true);
              setError("");
            }}
          >
            အညွှန်းအသစ်ရဲ့ တန်ဖိုး ထည့်မယ်
          </button>
        </div>
      )}
      <div className="fields">
        <label className="field">
          ကယ်လိုရီ (kcal)
          <input
            inputMode="decimal"
            placeholder="မသိ"
            value={kcal}
            onChange={(event) => setKcal(event.target.value)}
          />
        </label>
        <label className="field">
          ပရိုတင်း (g)
          <input
            inputMode="decimal"
            placeholder="မသိ"
            value={protein}
            onChange={(event) => setProtein(event.target.value)}
          />
        </label>
      </div>
      <div className="fields">
        <label className="field">
          အချက်အလက် ရင်းမြစ်
          <select
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as Source["kind"]);
              setDetail("");
            }}
          >
            {Object.entries(sourceLabels)
              .filter(
                ([value]) =>
                  value === "estimate" ||
                  value === "label" ||
                  value === food?.source.kind,
              )
              .map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          ရင်းမြစ် အသေးစိတ်
          <input
            value={detail}
            maxLength={240}
            onChange={(event) => setDetail(event.target.value)}
          />
        </label>
      </div>
      <div className="subsection stack">
        <h3>အိမ်သုံး အတိုင်းအတာ</h3>
        <p className="muted">သတ်မှတ်ပြီးသား ယူနစ် · 1 kg = 1,000 g၊ 1 L = 1,000 ml</p>
        <label className="field">
          အိမ်သုံးယူနစ်
          <select
            value={portionUnit}
            onChange={(event) =>
              selectPortion(event.target.value as typeof portionUnit)
            }
          >
            {householdUnits.map((value) => (
              <option key={value} value={value}>
                {unitLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <QuantityFields
          label={`1 ${unitLabels[portionUnit]} နဲ့ ညီမျှတဲ့ ပမာဏ`}
          value={portionInput}
          unit={equivalent}
          choices={metricUnits}
          onChange={setPortionInput}
          onUnit={setEquivalent}
        />
        <div className="actions">
          <button className="secondary" type="button" onClick={updatePortion}>
            အချိုး ထည့်မယ်
          </button>
          {portions[portionUnit] && (
            <button
              className="secondary"
              type="button"
              onClick={() => {
                const next = { ...portions };
                delete next[portionUnit];
                setPortions(next);
                setPortionInput("");
              }}
            >
              အချိုး ဖယ်မယ်
            </button>
          )}
        </div>
        {Object.entries(portions).map(([key, value]) => (
          <p key={key}>
            1 {unitLabels[key as Unit]} = {value.amount}{" "}
            {unitLabels[value.unit]}
          </p>
        ))}
        <label className="field">
          1 ml နဲ့ ညီမျှတဲ့ ဂရမ်
          <input
            inputMode="decimal"
            placeholder="သိရင် ထည့်ပါ"
            value={density}
            onChange={(event) => setDensity(event.target.value)}
          />
        </label>
      </div>
      {builtIn && (
        <p className="muted">
          မူလ · {builtIn.reference.amount} {unitLabels[builtIn.reference.unit]} ·{" "}
          <Macro value={builtIn.nutrients} display={display} />
        </p>
      )}
      {example && (before || after) && (
        <div className="callout">
          <strong>
            {example.amount} {unitLabels[example.unit]}
          </strong>
          {before && (
            <p>
              အရင် · <Macro value={before.nutrients} display={display} />
            </p>
          )}
          {after && (
            <p>
              ပြင်ပြီး · <Macro value={after.nutrients} display={display} />
            </p>
          )}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {restore && (
        <output>ကိုယ်ပိုင်ပြင်ဆင်ချက်ကို ဖျက်ပြီး နောင်ထည့်မယ့် မှတ်တမ်းတွေအတွက် မူလတန်ဖိုး သုံးမလား။</output>
      )}
      <div className="actions">
        {restore ? (
          <>
            <button className="primary" type="button" onClick={onRestore}>
              မူလတန်ဖိုး ပြန်သုံးမယ်
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setRestore(false)}
            >
              မလုပ်တော့ဘူး
            </button>
          </>
        ) : (
          <>
            <button className="primary" type="button" onClick={save}>
              သိမ်းမယ်
            </button>
            <button className="secondary" type="button" onClick={onCancel}>
              မလုပ်တော့ဘူး
            </button>
            {builtIn && personal && onRestore && (
              <button
                className="secondary"
                type="button"
                onClick={() => setRestore(true)}
              >
                မူလအတိုင်း ပြန်ထားမယ်
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function examplePortion(food: Food, portions: Equivalents): Quantity {
  const unit = householdUnits.find(
    (key) => portions[key] || food.portions[key],
  );
  return unit ? { amount: 1, unit } : food.reference;
}
