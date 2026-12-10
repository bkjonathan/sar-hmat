"use client";

import { type CSSProperties, useState } from "react";
import { addDays, dateParts, diaryDateLabel, weekOf } from "@/domain/dates";
import { defaultPortion } from "@/domain/diary";
import {
  type Food,
  type Meal,
  type MenuItem,
  meals,
  type Nutrients,
  type Profile,
  type SavedMeal,
  type Week,
} from "@/domain/model";
import {
  displayNumber,
  nutrientsFor,
  parseAmount,
  sumNutrients,
  type Unit,
  unitsFor,
} from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import {
  type Change,
  itemsAt,
  maxMealItems,
} from "../../functions/menu-week.js";
import { mealIcons } from "./diary";
import { Icon, Nutrition, Panel, Segmented, Select } from "./ui";

export type MenuChange = Change<MenuItem>;
type Slot = { date: string; meal: Meal };
/** A planned item with what the menu shows for it. */
export type Planned = {
  item: MenuItem;
  name: string;
  /** The amount, for a planned food. */
  detail?: string;
  /** Its food or saved meal was deleted. */
  missing: boolean;
  nutrients: Nutrients;
};

const unknown: Nutrients = {
  kcal: null,
  protein: null,
  carbs: null,
  fat: null,
  fiber: null,
};
const singleDay = "(max-width: 720px)";

export function usePlanned(
  foods: readonly Food[],
  savedMeals: readonly SavedMeal[],
) {
  const { foodName, t, unitName } = useLanguage();
  const amountOf = (food: Food, amount: number, unit: Unit) =>
    nutrientsFor(food, amount, unit) ?? unknown;
  return (item: MenuItem): Planned => {
    if (item.kind === "dish")
      return { item, name: item.name, missing: false, nutrients: unknown };
    if (item.kind === "food") {
      const food = foods.find((each) => each.id === item.foodId);
      return {
        item,
        name: food ? foodName(food) : t("missingTemplate"),
        detail: `${item.amount} ${unitName(item.unit)}`,
        missing: !food,
        nutrients: food ? amountOf(food, item.amount, item.unit) : unknown,
      };
    }
    const saved = savedMeals.find((each) => each.id === item.mealId);
    return {
      item,
      name: saved ? foodName(saved) : t("missingTemplate"),
      missing: !saved,
      nutrients: saved
        ? sumNutrients(
            saved.items.map((part) => {
              const food = foods.find((each) => each.id === part.foodId);
              return food ? amountOf(food, part.amount, part.unit) : unknown;
            }),
          )
        : unknown,
    };
  };
}

/**
 * Sums what is known. A planned dish usually has no nutrition, so it is
 * counted separately instead of making the whole day unknown.
 */
function knownTotal(rows: readonly Nutrients[]) {
  const known = (key: "kcal" | "protein") =>
    rows.some((row) => row[key] !== null)
      ? rows.reduce((sum, row) => sum + (row[key] ?? 0), 0)
      : null;
  return {
    kcal: known("kcal"),
    protein: known("protein"),
    unknown: rows.filter((row) => row.kcal === null || row.protein === null)
      .length,
  };
}

type Goal = { kcal: number | null; protein: number | null };

function MenuNutrition({
  value,
  goal,
  unknownCount,
}: {
  value: Goal;
  goal?: Goal;
  /** Items without nutrition; when given, replaces the generic marker. */
  unknownCount?: number;
}) {
  const { t } = useLanguage();
  const of = (amount: number | null) =>
    amount === null ? "" : ` / ${displayNumber(amount)}`;
  return (
    <span className="macro">
      {displayNumber(value.kcal)}
      {goal && of(goal.kcal)} kcal · {displayNumber(value.protein)}
      {goal && of(goal.protein)} {t("gramsProtein")}
      {unknownCount === undefined
        ? (value.kcal === null || value.protein === null) &&
          ` · ${t("unknown")}`
        : unknownCount > 0 &&
          ` · ${t("menuUnknownItems", { count: String(unknownCount) })}`}
    </span>
  );
}

function SummaryTile({
  label,
  value,
  goal,
  unit,
  tone,
}: {
  label: string;
  value: number | null;
  goal: number | null;
  unit: string;
  tone: "orange" | "accent";
}) {
  const { t } = useLanguage();
  const share =
    value !== null && goal ? Math.min(100, (value / goal) * 100) : 0;
  return (
    <div className="summary-tile" data-tone={tone}>
      <span className="summary-label">{label}</span>
      <strong>
        {displayNumber(value)} <small>{unit}</small>
      </strong>
      <span
        className="meter"
        aria-hidden="true"
        style={{ "--fill": `${share}%` } as CSSProperties}
      />
      <span className="summary-goal">
        {goal !== null &&
          t("menuGoal", { amount: `${displayNumber(goal)} ${unit}` })}
      </span>
    </div>
  );
}

/** The week's planner: a day strip on a phone, columns on a wide screen. */
export function WeeklyMenu({
  start,
  today,
  week,
  foods,
  savedMeals,
  profile,
  onWeek,
  onChange,
  onLog,
}: {
  /** The Monday of the week shown. */
  start: string;
  today: string;
  /** Undefined until the week has loaded. */
  week?: Week;
  foods: readonly Food[];
  savedMeals: readonly SavedMeal[];
  profile: Profile;
  /** Shows another week, or this week without an argument. */
  onWeek: (start?: string) => void;
  onChange: (change: MenuChange) => void;
  onLog: (date: string, meal: Meal, item: MenuItem) => void;
}) {
  const { t, language, labels } = useLanguage();
  const describe = usePlanned(foods, savedMeals);
  const [editing, setEditing] = useState<Slot>();
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  // Phones show one day at a time; the strip picks it.
  const [focus, setFocus] = useState(() =>
    days.includes(today) ? today : start,
  );
  const shownMeals = meals.filter(
    (meal) => !(profile.hideBreakfast && meal === "breakfast"),
  );
  const goal = profile.goals;
  const plannedDays = days.map((date) => {
    const slots = shownMeals.map((meal) => {
      const items = week ? itemsAt(week.days, date, meal).map(describe) : [];
      return {
        meal,
        items,
        nutrients: items.length
          ? knownTotal(items.map((item) => item.nutrients))
          : undefined,
      };
    });
    const total = knownTotal(
      slots.flatMap((slot) => slot.items.map((item) => item.nutrients)),
    );
    return { date, slots, total };
  });
  const allSlots = plannedDays.flatMap((day) => day.slots);
  const plannedCount = allSlots.filter((slot) => slot.items.length).length;
  const weekTotal = knownTotal(
    allSlots.flatMap((slot) => slot.items.map((item) => item.nutrients)),
  );
  const weekly = (value: number | null) => (value === null ? null : value * 7);
  const first = dateParts(start, language);
  const last = dateParts(days[6], language);
  // The year only matters when the week is not in the current one.
  const year = last.year === today.slice(0, 4) ? "" : ` ${last.year}`;
  const range =
    first.month === last.month
      ? `${first.day} – ${last.day} ${last.monthShort}${year}`
      : `${first.day} ${first.monthShort} – ${last.day} ${last.monthShort}${year}`;

  return (
    <div className="week">
      <div className="week-toolbar">
        <button
          type="button"
          className="icon-button"
          aria-label={t("menuPrev")}
          onClick={() => onWeek(addDays(start, -7))}
        >
          <Icon name="back" />
        </button>
        <h2 className="week-range">
          <span className="visually-hidden">
            {diaryDateLabel(start, language)} –{" "}
            {diaryDateLabel(days[6], language)}
          </span>
          <span aria-hidden="true">{range}</span>
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t("menuNext")}
          onClick={() => onWeek(addDays(start, 7))}
        >
          <Icon name="chevron" />
        </button>
        <button
          type="button"
          className="secondary compact week-current"
          disabled={start === weekOf(today)}
          onClick={() => onWeek()}
        >
          {t("menuCurrent")}
        </button>
      </div>
      <ol className="week-strip">
        {plannedDays.map(({ date, slots }) => {
          const parts = dateParts(date, language);
          const count = slots.filter((slot) => slot.items.length).length;
          return (
            <li key={date}>
              <button
                type="button"
                className="week-day"
                data-today={date === today || undefined}
                aria-current={date === focus || undefined}
                aria-label={`${t("menuJumpToDay", { day: diaryDateLabel(date, language) })} · ${t("menuPlannedCount", { count: String(count), total: String(slots.length) })}`}
                onClick={() => {
                  setFocus(date);
                  if (!window.matchMedia(singleDay).matches)
                    document
                      .getElementById(`menu-${date}`)
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                <span className="week-day-name">{parts.weekdayShort}</span>
                <span className="week-day-number">{parts.day}</span>
                <span className="week-day-dots" aria-hidden="true">
                  {slots.map((slot) => (
                    <i
                      key={slot.meal}
                      data-filled={slot.items.length > 0 || undefined}
                    />
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {!week ? (
        <output className="status-note">{t("menuLoading")}</output>
      ) : (
        <>
          <section className="week-summary" aria-label={t("plannedWeek")}>
            <div className="summary-tiles">
              <SummaryTile
                label={t("calories")}
                value={weekTotal.kcal}
                goal={weekly(goal.kcal)}
                unit="kcal"
                tone="orange"
              />
              <SummaryTile
                label={t("protein")}
                value={weekTotal.protein}
                goal={weekly(goal.protein)}
                unit="g"
                tone="accent"
              />
              <div className="summary-tile" data-tone="green">
                <span className="summary-label">{t("menuPlanned")}</span>
                <strong>
                  {plannedCount} <small>/ {allSlots.length}</small>
                </strong>
                <span
                  className="meter"
                  aria-hidden="true"
                  style={
                    {
                      "--fill": `${(plannedCount / allSlots.length) * 100}%`,
                    } as CSSProperties
                  }
                />
                <span className="summary-goal">
                  {weekTotal.unknown > 0
                    ? t("menuUnknownItems", {
                        count: String(weekTotal.unknown),
                      })
                    : t("menuPlannedCount", {
                        count: String(plannedCount),
                        total: String(allSlots.length),
                      })}
                </span>
              </div>
            </div>
          </section>
          <div className="menu-days">
            {plannedDays.map(({ date, slots, total }) => {
              const parts = dateParts(date, language);
              const isToday = date === today;
              const proteinShare =
                total.protein !== null && goal.protein
                  ? Math.min(100, (total.protein / goal.protein) * 100)
                  : 0;
              return (
                <section
                  className="menu-day"
                  id={`menu-${date}`}
                  key={date}
                  data-today={isToday || undefined}
                  data-focus={date === focus || undefined}
                  aria-labelledby={`menu-${date}-heading`}
                >
                  <header className="menu-day-header">
                    <h3 id={`menu-${date}-heading`}>
                      <span className="menu-day-weekday">{parts.weekday}</span>
                      <span className="menu-day-date">
                        {parts.day} {parts.month}
                      </span>
                    </h3>
                    {isToday && <span className="badge">{t("today")}</span>}
                  </header>
                  <p className="menu-day-total">
                    <span className="visually-hidden">
                      {t("plannedDay")} ·{" "}
                    </span>
                    <MenuNutrition
                      value={total}
                      goal={goal}
                      unknownCount={total.unknown}
                    />
                  </p>
                  <span
                    className="meter"
                    aria-hidden="true"
                    style={{ "--fill": `${proteinShare}%` } as CSSProperties}
                  />
                  <ul className="menu-slots">
                    {slots.map(({ meal, items, nutrients }) => {
                      const names = items.map((item) => item.name).join(" + ");
                      const only = items.length === 1 ? items[0] : undefined;
                      const known =
                        nutrients &&
                        (nutrients.kcal !== null || nutrients.protein !== null);
                      return (
                        <li
                          className="menu-slot"
                          key={meal}
                          data-meal={meal}
                          data-planned={items.length ? true : undefined}
                        >
                          <button
                            className="menu-slot-main"
                            type="button"
                            aria-label={`${t("menuEdit")} · ${date} · ${labels.meals[meal]}${names ? ` · ${names}` : ""}`}
                            onClick={() => setEditing({ date, meal })}
                          >
                            <span className="meal-icon">
                              <Icon name={mealIcons[meal]} />
                            </span>
                            <span className="menu-slot-copy">
                              <small>{labels.meals[meal]}</small>
                              <strong>
                                {items.length ? names : t("menuOpen")}
                              </strong>
                              {items.some((item) => item.missing) && (
                                <em>{t("missingTemplate")}</em>
                              )}
                              {(only?.detail || known) && (
                                <span className="macro">
                                  {only?.detail}
                                  {only?.detail && known && " · "}
                                  {known && <MenuNutrition value={nutrients} />}
                                </span>
                              )}
                            </span>
                            <Icon name={items.length ? "chevron" : "plus"} />
                          </button>
                          {only && !only.missing && (
                            <button
                              type="button"
                              className="menu-log"
                              title={t("menuLog")}
                              aria-label={`${t("menuLog")} · ${only.name} · ${labels.meals[meal]} · ${date}`}
                              onClick={() => onLog(date, meal, only.item)}
                            >
                              <Icon name="check" />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}
      {editing && week && (
        <SlotEditor
          slot={editing}
          week={week}
          days={days}
          meals={shownMeals}
          foods={foods}
          savedMeals={savedMeals}
          describe={describe}
          onChange={onChange}
          onLog={onLog}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}

function SlotEditor({
  slot,
  week,
  days,
  meals: shownMeals,
  foods,
  savedMeals,
  describe,
  onChange,
  onLog,
  onClose,
}: {
  slot: Slot;
  week: Week;
  days: string[];
  meals: readonly Meal[];
  foods: readonly Food[];
  savedMeals: readonly SavedMeal[];
  describe: (item: MenuItem) => Planned;
  onChange: (change: MenuChange) => void;
  onLog: (date: string, meal: Meal, item: MenuItem) => void;
  onClose: () => void;
}) {
  const { t, labels, foodName, language } = useLanguage();
  const items = itemsAt(week.days, slot.date, slot.meal).map(describe);
  const full = items.length >= maxMealItems;
  // With items already planned, adding is the usual intent; replacing is explicit.
  const [mode, setMode] = useState<"add" | "replace">(
    items.length && !full ? "add" : "replace",
  );
  const [choice, setChoice] = useState("dish");
  const [swapping, setSwapping] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState<Unit>("g");
  const [target, setTarget] = useState("");
  const [tried, setTried] = useState(false);
  const [kind, id] = choice.split("/");
  const food =
    kind === "food" ? foods.find((each) => each.id === id) : undefined;
  const parsed = parseAmount(amount);
  const preview = food && parsed !== null && nutrientsFor(food, parsed, unit);
  const active = foods
    .filter((each) => !each.archived)
    .sort((left, right) =>
      foodName(left).localeCompare(foodName(right), language),
    );

  function choose(next: string) {
    setChoice(next);
    setTried(false);
    const [nextKind, nextId] = next.split("/");
    const picked =
      nextKind === "food" && foods.find((each) => each.id === nextId);
    if (!picked) return;
    const portion = defaultPortion(picked);
    setAmount(String(portion.amount));
    setUnit(portion.unit);
  }

  function content(): MenuItem | null {
    if (kind === "dish")
      return name.trim() ? { kind: "dish", name: name.trim() } : null;
    if (kind === "meal") return { kind: "savedMeal", mealId: id };
    return food && parsed !== null && preview
      ? { kind: "food", foodId: id, amount: parsed, unit }
      : null;
  }

  function save() {
    setTried(true);
    if (swapping) {
      if (!target) return;
      const [date, meal] = target.split("_");
      onChange({ ...slot, op: "swap", with: { date, meal } });
    } else {
      const item = content();
      if (!item) return;
      onChange(
        items.length && mode === "add" && !full
          ? { ...slot, op: "add", content: item }
          : { ...slot, op: "set", content: item },
      );
    }
    onClose();
  }

  return (
    <Panel
      title={`${labels.meals[slot.meal]} · ${diaryDateLabel(slot.date, language)}`}
      onClose={onClose}
    >
      <form
        className="panel-body stack"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        {items.length > 0 && (
          <section className="stack" aria-label={t("menuItemsInMeal")}>
            <h3 className="card-eyebrow">{t("menuItemsInMeal")}</h3>
            <ul className="item-list list">
              {items.map((entry, index) => (
                <li
                  className="row menu-item-row"
                  // Items can repeat, so position is part of their identity.
                  // biome-ignore lint/suspicious/noArrayIndexKey: see above.
                  key={index}
                >
                  <span className="row-label">
                    <strong>{entry.name}</strong>
                    {entry.detail && <small> · {entry.detail}</small>}
                    {(entry.nutrients.kcal !== null ||
                      entry.nutrients.protein !== null) && (
                      <small>
                        {" "}
                        · <MenuNutrition value={entry.nutrients} />
                      </small>
                    )}
                  </span>
                  {!entry.missing && (
                    <button
                      type="button"
                      className="secondary compact"
                      aria-label={`${t("menuLog")} · ${entry.name}`}
                      onClick={() => {
                        onClose();
                        onLog(slot.date, slot.meal, entry.item);
                      }}
                    >
                      {t("menuLog")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="link-button destructive"
                    aria-label={`${t("menuRemoveItem")} · ${entry.name}`}
                    onClick={() => {
                      onChange({ ...slot, op: "remove", index });
                      onClose();
                    }}
                  >
                    {t("menuRemoveItem")}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {swapping ? (
          <Select
            label={t("menuSwap")}
            required
            placeholder="—"
            value={target}
            onChange={setTarget}
            options={days.flatMap((date) =>
              shownMeals
                .filter((meal) => meal !== slot.meal || date !== slot.date)
                .map((meal) => {
                  const names = itemsAt(week.days, date, meal)
                    .map((item) => describe(item).name)
                    .join(" + ");
                  return {
                    value: `${date}_${meal}`,
                    label: `${labels.meals[meal]} · ${names || t("menuOpen")}`,
                    group: diaryDateLabel(date, language),
                  };
                }),
            )}
          />
        ) : (
          <>
            <Select
              label={t("menuWhat")}
              value={choice}
              options={[
                { value: "dish", label: t("menuDish") },
                ...savedMeals.map((meal) => ({
                  value: `meal/${meal.id}`,
                  label: foodName(meal),
                  group: t("savedMeals"),
                })),
                ...active
                  .filter((each) => each.type === "recipe")
                  .map((each) => ({
                    value: `food/${each.id}`,
                    label: foodName(each),
                    group: t("recipes"),
                  })),
                ...active
                  .filter((each) => each.type === "ingredient")
                  .map((each) => ({
                    value: `food/${each.id}`,
                    label: foodName(each),
                    group: t("ingredients"),
                  })),
              ]}
              onChange={choose}
            />
            {items.length > 0 && (
              <>
                <Segmented
                  label={t("menuAddOrReplace")}
                  value={full ? "replace" : mode}
                  options={[
                    ...(full
                      ? []
                      : [{ value: "add" as const, label: t("menuAddToMeal") }]),
                    { value: "replace" as const, label: t("menuReplaceMeal") },
                  ]}
                  onChange={setMode}
                />
                {full && (
                  <p className="muted">
                    {t("menuFull", { count: String(maxMealItems) })}
                  </p>
                )}
              </>
            )}
            {kind === "dish" && (
              <label className="field">
                {t("menuDish")}
                <input
                  required
                  maxLength={160}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
            )}
            {food && (
              <>
                <div className="fields">
                  <label className="field">
                    {t("amount")}
                    <input
                      required
                      inputMode="decimal"
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                    />
                  </label>
                  <Select
                    label={t("unit")}
                    value={unit}
                    options={unitsFor(food).map((value) => ({
                      value,
                      label: labels.units[value],
                    }))}
                    onChange={setUnit}
                  />
                </div>
                {preview ? (
                  <output className="callout">
                    <Nutrition value={preview} />
                  </output>
                ) : (
                  tried && (
                    <p role="alert" className="error">
                      {t(parsed === null ? "amountError" : "conversionError")}
                    </p>
                  )
                )}
              </>
            )}
          </>
        )}
        {tried &&
          ((swapping && !target) ||
            (!swapping && kind === "dish" && !name.trim())) && (
            <p role="alert" className="error">
              {t("fieldRequired")}
            </p>
          )}
        <button type="submit" className="primary block">
          {t("save")}
        </button>
        {items.length > 0 && (
          <div className="slot-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setSwapping(!swapping)}
            >
              <Icon name={swapping ? "back" : "swap"} />
              {swapping ? t("menuBackToPlan") : t("menuSwap")}
            </button>
            <button
              type="button"
              className="link-button destructive"
              onClick={() => {
                onChange({ ...slot, op: "clear" });
                onClose();
              }}
            >
              {t("menuClear")}
            </button>
          </div>
        )}
      </form>
    </Panel>
  );
}
