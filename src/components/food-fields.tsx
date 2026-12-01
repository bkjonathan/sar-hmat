"use client";

import { useState } from "react";
import { searchFoods } from "@/domain/catalogue";
import {
  type Display,
  displayNumber,
  type Food,
  type Nutrients,
  parseAmount,
  preparationLabels,
  type Quantity,
  type Unit,
  unitLabels,
  units,
} from "@/domain/nutrition";

export const amountError = "သုညထက်ကြီးတဲ့ ပမာဏ ထည့်ပါ။ ဥပမာ ၀.၅၊ ½၊ 100";
export const conversionError =
  "ဒီယူနစ်ကို ပြောင်းတွက်လို့မရသေးပါ။ ကိုက်ညီတဲ့ ယူနစ်ရွေးပါ၊ သို့မဟုတ် တွက်နည်းမှာ အချိုး သတ်မှတ်ပါ။";

export function FoodSearch({
  foods,
  onSelect,
  recent = [],
  offline = false,
}: {
  foods: readonly Food[];
  onSelect: (food: Food) => void;
  recent?: readonly Food[];
  offline?: boolean;
}) {
  const [query, setQuery] = useState("");
  const matches =
    query.trim() || !recent.length ? searchFoods(foods, query) : recent;
  return (
    <div className="stack">
      <label className="field">
        အစားအစာ ရှာမယ်
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ထမင်း၊ peanut butter…"
        />
      </label>
      {!query && recent.length > 0 && (
        <p className="muted">မကြာခင်က ထည့်ခဲ့တာများ</p>
      )}
      {matches.length === 0 && (
        <output className="muted">
          {offline
            ? "အော့ဖ်လိုင်းဖြစ်နေပါတယ်။ ဒီစက်မှာ ရှိတဲ့ အစားအစာတွေထဲမှာ မတွေ့ပါ။"
            : "ရှာတာ မတွေ့ပါ။"}
        </output>
      )}
      <ul className="item-list">
        {matches.map((food) => (
          <li key={food.id}>
            <button
              className="list-button"
              type="button"
              onClick={() => onSelect(food)}
            >
              <strong>{food.name}</strong>
              <span>
                {preparationLabels[food.preparation]}
                {food.english && (
                  <>
                    {" "}
                    · <span lang="en">{food.english}</span>
                  </>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function QuantityFields({
  value,
  unit,
  onChange,
  onUnit,
  choices = units,
  label = "ပမာဏ",
}: {
  value: string;
  unit: Unit;
  onChange: (value: string) => void;
  onUnit: (unit: Unit) => void;
  choices?: readonly Unit[];
  label?: string;
}) {
  return (
    <div className="fields">
      <label className="field">
        {label}
        <input
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <label className="field">
        ယူနစ်
        <select
          aria-label="ယူနစ်"
          value={unit}
          onChange={(event) => onUnit(event.target.value as Unit)}
        >
          {choices.map((choice) => (
            <option key={choice} value={choice}>
              {unitLabels[choice]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function quantity(value: string, unit: Unit): Quantity | null {
  const amount = parseAmount(value);
  return amount === null ? null : { amount, unit };
}

export function Macro({
  value,
  display,
}: {
  value: Nutrients;
  display: Display;
}) {
  return (
    <span className="macro">
      {displayNumber(value.kcal, display.kcal)} kcal ·{" "}
      {displayNumber(value.protein, display.protein)} g ပရိုတင်း
    </span>
  );
}
