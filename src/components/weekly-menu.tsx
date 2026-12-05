import type { Firestore } from "firebase/firestore";
import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import { useAccountDocument } from "@/data/account-document";
import { callFunction } from "@/data/call-function";
import {
  currentFoods,
  dateParts,
  diaryDateLabel,
  goalOn,
  type JournalData,
  type Meal,
  meals,
  preferences,
} from "@/domain/journal";
import {
  calculate,
  type Display,
  displayNumber,
  type Food,
  type Nutrients,
  parseAmount,
  type Quantity,
  totalNutrients,
} from "@/domain/nutrition";
import { currentPortion, resolvePlan } from "@/domain/plans";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { addDays, todayInZone, weekOf } from "../../functions/menu-calendar.js";
import { maxSlotItems, slotItems } from "../../functions/menu-slots.js";
import { mealIcons } from "./diary";
import { Icon, Panel, Segmented, Select } from "./ui";

type Item =
  | { kind: "dish"; name: string }
  | { kind: "meal"; name?: string; templateId: string }
  | { kind: "recipe"; name?: string; templateId: string; portion: Quantity };
// One item is stored as before; two or more as a list (see menu-slots.js).
type Week = { revision: number; slots: Record<string, Item | Item[]> };
const itemsIn = (week: Week, key: string) =>
  slotItems(week.slots[key]) as Item[];
type Slot = { date: string; meal: Meal };
type Props = {
  database: Firestore;
  uid: string;
  offline: boolean;
  templates: JournalData;
  onLog: (date: string, meal: Meal, item: Item) => void;
};
const empty: Week = { revision: 0, slots: {} };

export function WeeklyMenu(props: Props) {
  const { uid, database } = props;
  const { t } = useLanguage();
  const setting = useAccountDocument<{ timeZone: string }>(
    database,
    `users/${uid}/settings/planning`,
  );
  const zone = setting?.value?.timeZone;
  const [selected, setSelected] = useState<string>();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const today = zone && todayInZone(zone, now);
  // Save the device's zone on first use instead of sending people to Settings.
  const [autoZone, setAutoZone] = useState<"saving" | "failed">();
  const attempted = useRef(false);
  const needsZone = Boolean(
    setting && !setting.failed && !setting.cached && !zone,
  );
  useEffect(() => {
    if (!needsZone || props.offline || attempted.current) return;
    attempted.current = true;
    setAutoZone("saving");
    callFunction(
      "setPlanningZone",
      { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      15000,
    ).catch(() => setAutoZone("failed"));
  }, [needsZone, props.offline]);
  if (!setting)
    return <output className="status-note">{t("menuLoading")}</output>;
  if (setting.failed)
    return (
      <p role="alert" className="callout error">
        {t("readFailed")}
      </p>
    );
  if (!zone && setting.cached)
    return <output className="status-note">{t("menuUnknown")}</output>;
  if (!today && autoZone === "saving")
    return <output className="status-note">{t("menuZoneSaving")}</output>;
  if (!today)
    return (
      <div className="card empty-state">
        <span className="empty-icon">
          <Icon name="clock" />
        </span>
        <a className="primary" href="#settings">
          {t("setMenuZone")}
        </a>
      </div>
    );
  return (
    <WeekView
      key={selected ?? weekOf(today)}
      {...props}
      today={today}
      start={selected ?? weekOf(today)}
      navigate={setSelected}
    />
  );
}

export function PlanningSettings({
  database,
  uid,
  offline,
  hideBreakfast,
  changeBreakfast,
}: Pick<Props, "uid" | "database" | "offline"> & {
  hideBreakfast: boolean;
  changeBreakfast: (hide: boolean) => void;
}) {
  const { t } = useLanguage();
  const [hidden, setHidden] = useState(hideBreakfast);
  useEffect(() => setHidden(hideBreakfast), [hideBreakfast]);
  const setting = useAccountDocument<{ timeZone: string }>(
    database,
    `users/${uid}/settings/planning`,
  );
  const zone = setting?.value?.timeZone;
  const [input, setInput] = useState<string>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const suggestedZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zoneValue = input ?? zone ?? suggestedZone;
  const zoneField = useId();
  const [zones] = useState(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [];
    }
  });
  // Engines can canonicalize names differently, so always offer the saved value.
  const zoneOptions = zones.length
    ? [...new Set([zoneValue, ...zones])].sort()
    : [];
  if (!setting)
    return <output className="status-note">{t("menuLoading")}</output>;
  if (setting.failed)
    return (
      <p role="alert" className="callout error">
        {t("readFailed")}
      </p>
    );
  return (
    <>
      <div className="list">
        <label className="row checkbox">
          <span className="row-icon" data-tone="orange">
            <Icon name="sun" />
          </span>
          <span className="row-label">{t("hideBreakfast")}</span>
          <input
            type="checkbox"
            checked={hidden}
            onChange={(e) => {
              setHidden(e.target.checked);
              changeBreakfast(e.target.checked);
            }}
          />
        </label>
        <form
          className="row zone-row"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setError(false);
            try {
              await callFunction(
                "setPlanningZone",
                { timeZone: zoneValue.trim() },
                15000,
              );
              setInput(undefined);
            } catch {
              setError(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          <span className="row-icon" data-tone="blue">
            <Icon name="clock" />
          </span>
          {zoneOptions.length ? (
            <Select
              inline
              label={t("menuZone")}
              value={zoneValue}
              options={zoneOptions.map((name) => ({
                value: name,
                label: name.replaceAll("_", " "),
              }))}
              onChange={setInput}
            />
          ) : (
            <label className="inline-field" htmlFor={zoneField}>
              <span className="row-label">{t("menuZone")}</span>
              <input
                id={zoneField}
                value={zoneValue}
                maxLength={100}
                required
                onChange={(event) => setInput(event.target.value)}
              />
            </label>
          )}
          {zoneValue !== zone && (
            <button
              className="primary compact"
              disabled={offline || busy}
              type="submit"
            >
              {t("save")}
            </button>
          )}
        </form>
      </div>
      {error && (
        <p role="alert" className="group-footer error">
          {t("menuFailed")}
        </p>
      )}
      <MenuConnections offline={offline} />
    </>
  );
}

function WeekView({
  database,
  uid,
  offline,
  templates,
  onLog,
  today,
  start,
  navigate,
}: Props & {
  today: string;
  start: string;
  navigate: (week?: string) => void;
}) {
  const { t, language, labels, foodName } = useLanguage();
  const data = useAccountDocument<Week>(
    database,
    `users/${uid}/weeklyMenus/${start}`,
  );
  const [editing, setEditing] = useState<{ slot: Slot; week: Week }>();
  const week = data?.value ?? empty;
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const cached = offline || data?.cached;
  const foods = currentFoods(templates.foods, templates.recipes);
  const display = preferences(templates);
  const unknown = !data?.value && data?.cached;
  const plannedDays = days.map((date) => {
    const goal = goalOn(templates.goals, date);
    const slots = meals
      .filter((meal) => !(display.hideBreakfast && meal === "breakfast"))
      .map((meal) => {
        const items = itemsIn(week, `${date}_${meal}`).map((item) =>
          plannedItem(item, templates, foods, foodName),
        );
        return {
          meal,
          items,
          nutrients: items.length
            ? sumPlanned(items.map((item) => item.nutrients))
            : undefined,
        };
      });
    const total = knownTotal(
      slots.flatMap((slot) => slot.items.map((item) => item.nutrients)),
    );
    return { date, goal, slots, total };
  });
  const isCurrentWeek = start === weekOf(today);
  const allSlots = plannedDays.flatMap((day) => day.slots);
  const plannedCount = allSlots.filter((slot) => slot.items.length).length;
  const weekTotal = knownTotal(
    allSlots.flatMap((slot) => slot.items.map((item) => item.nutrients)),
  );
  const weekGoal = sumPlanned(plannedDays.map((day) => day.goal));
  const first = dateParts(start, language);
  const last = dateParts(days[6], language);
  // The year only matters when the week is not in the current one.
  const year = last.year === today.slice(0, 4) ? "" : ` ${last.year}`;
  const range =
    first.month === last.month
      ? `${first.day} – ${last.day} ${last.monthShort}${year}`
      : `${first.day} ${first.monthShort} – ${last.day} ${last.monthShort}${year}`;
  // Phones show one day at a time; the strip picks it.
  const [focus, setFocus] = useState(() =>
    days.includes(today) ? today : start,
  );
  return (
    <div className="week">
      <div className="week-toolbar">
        <button
          type="button"
          className="icon-button"
          aria-label={t("menuPrev")}
          onClick={() => navigate(addDays(start, -7))}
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
          onClick={() => navigate(addDays(start, 7))}
        >
          <Icon name="chevron" />
        </button>
        <button
          type="button"
          className="secondary compact week-current"
          disabled={isCurrentWeek}
          onClick={() => navigate()}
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
      {!data ? (
        <output className="status-note">{t("menuLoading")}</output>
      ) : data.failed ? (
        <p role="alert" className="callout error">
          {t("readFailed")}
        </p>
      ) : unknown ? (
        <output className="status-note">{t("menuUnknown")}</output>
      ) : (
        <>
          {cached && <output className="callout">{t("menuOffline")}</output>}
          <section className="week-summary" aria-label={t("plannedWeek")}>
            <div className="summary-tiles">
              <SummaryTile
                label={t("calories")}
                value={weekTotal.kcal}
                goal={weekGoal.kcal}
                precision={display.kcal}
                unit="kcal"
                tone="orange"
              />
              <SummaryTile
                label={t("protein")}
                value={weekTotal.protein}
                goal={weekGoal.protein}
                precision={display.protein}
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
                      "--fill": `${allSlots.length ? (plannedCount / allSlots.length) * 100 : 0}%`,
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
            {plannedDays.map(({ date, goal, slots, total }) => {
              const parts = dateParts(date, language);
              const isToday = date === today;
              const proteinShare =
                total.protein !== null &&
                goal.protein !== null &&
                goal.protein > 0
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
                      display={display}
                      unknown={total.unknown}
                    />
                  </p>
                  <span
                    className="meter"
                    aria-hidden="true"
                    style={{ "--fill": `${proteinShare}%` } as CSSProperties}
                  />
                  <ul className="menu-slots">
                    {slots.map(({ meal, items, nutrients }) => {
                      const names = items
                        .map((entry) => entry.name)
                        .filter(Boolean)
                        .join(" + ");
                      const title = items.length ? names : t("menuOpen");
                      const only = items.length === 1 ? items[0] : undefined;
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
                            disabled={cached}
                            aria-label={`${t("menuEdit")} · ${date} · ${labels.meals[meal]}${names ? ` · ${names}` : ""}`}
                            onClick={() =>
                              setEditing({ slot: { date, meal }, week })
                            }
                          >
                            <span className="meal-icon">
                              <Icon name={mealIcons[meal]} />
                            </span>
                            <span className="menu-slot-copy">
                              <small>{labels.meals[meal]}</small>
                              <strong>{title}</strong>
                              {items.some((entry) => entry.missing) && (
                                <em>{t("missingTemplate")}</em>
                              )}
                              {items.some((entry) => entry.incomplete) && (
                                <em>{t("missingIngredient")}</em>
                              )}
                              {(only?.portion ||
                                (nutrients &&
                                  (nutrients.kcal !== null ||
                                    nutrients.protein !== null))) && (
                                <span className="macro">
                                  {only?.portion &&
                                    `${only.portion.amount} ${labels.units[only.portion.unit]}`}
                                  {only?.portion &&
                                    nutrients &&
                                    (nutrients.kcal !== null ||
                                      nutrients.protein !== null) &&
                                    " · "}
                                  {nutrients &&
                                    (nutrients.kcal !== null ||
                                      nutrients.protein !== null) && (
                                      <MenuNutrition
                                        value={nutrients}
                                        display={display}
                                      />
                                    )}
                                </span>
                              )}
                            </span>
                            <Icon name={items.length ? "chevron" : "plus"} />
                          </button>
                          {only && !only.missing && !only.incomplete && (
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
      {editing && (
        <SlotEditor
          {...editing}
          start={start}
          days={days}
          templates={templates}
          onLog={onLog}
          disabled={!!cached || !data || !!data.failed}
          stale={week.revision !== editing.week.revision}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}

function SummaryTile({
  label,
  value,
  goal,
  precision,
  unit,
  tone,
}: {
  label: string;
  value: number | null;
  goal: number | null;
  precision: Display["kcal"];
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
        {displayNumber(value, precision)} <small>{unit}</small>
      </strong>
      <span
        className="meter"
        aria-hidden="true"
        style={{ "--fill": `${share}%` } as CSSProperties}
      />
      <span className="summary-goal">
        {goal !== null &&
          t("menuGoal", {
            amount: `${displayNumber(goal, precision)} ${unit}`,
          })}
      </span>
    </div>
  );
}

const unknownNutrition: Nutrients = { kcal: null, protein: null };

/** One planned item with its current template name, portion and nutrition. */
function plannedItem(
  item: Item,
  templates: Props["templates"],
  foods: Food[],
  foodName: (value: { name: string; english?: string }) => string,
) {
  const template =
    item.kind === "dish"
      ? undefined
      : (item.kind === "meal" ? templates.meals : templates.recipes).find(
          (r) => r.id === item.templateId,
        );
  const recipe =
    item.kind === "recipe"
      ? foods.find((food) => food.id === item.templateId)
      : undefined;
  return {
    item,
    missing: item.kind !== "dish" && !template,
    incomplete: Boolean(recipe?.missingIngredients),
    name: template ? foodName(template) : item.name,
    portion:
      item.kind === "recipe" ? currentPortion(item.portion, recipe) : undefined,
    nutrients: slotNutrients(item, templates, foods),
  };
}
const singleDay = "(max-width: 720px)";

/**
 * Sums what is known. A planned dish usually has no nutrition, so it is
 * counted separately instead of making the whole day unknown.
 */
function knownTotal(rows: Nutrients[]) {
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

function sumPlanned(rows: Nutrients[]): Nutrients {
  const sum = totalNutrients(rows);
  return {
    kcal: sum.unknownKcal ? null : sum.kcal,
    protein: sum.unknownProtein ? null : sum.protein,
  };
}

function slotNutrients(
  item: Item,
  templates: Props["templates"],
  foods: Food[],
): Nutrients {
  if (item.kind === "recipe") {
    const recipe = foods.find(
      (r) => r.catalog === "recipe" && r.id === item.templateId,
    );
    return (
      (recipe &&
        calculate(recipe, currentPortion(item.portion, recipe))?.nutrients) ||
      unknownNutrition
    );
  }
  if (item.kind === "meal") {
    const meal = templates.meals.find((m) => m.id === item.templateId);
    if (meal)
      return sumPlanned(
        resolvePlan(meal.items, foods).map(
          (row) => row.calculation?.nutrients ?? unknownNutrition,
        ),
      );
  }
  return unknownNutrition;
}

function MenuNutrition({
  value,
  goal,
  display,
  unknown,
}: {
  value: Nutrients;
  goal?: Nutrients;
  display: Display;
  /** Items without nutrition; when given, replaces the generic marker. */
  unknown?: number;
}) {
  const { t } = useLanguage();
  return (
    <span className="macro">
      {displayNumber(value.kcal, display.kcal)}
      {goal &&
        goal.kcal !== null &&
        ` / ${displayNumber(goal.kcal, display.kcal)}`}{" "}
      kcal · {displayNumber(value.protein, display.protein)}
      {goal &&
        goal.protein !== null &&
        ` / ${displayNumber(goal.protein, display.protein)}`}{" "}
      {t("gramsProtein")}
      {unknown === undefined
        ? (value.kcal === null || value.protein === null) &&
          ` · ${t("unknown")}`
        : unknown > 0 &&
          ` · ${t("menuUnknownItems", { count: String(unknown) })}`}
    </span>
  );
}

type Change =
  | { date: string; meal: Meal; op: "clear" }
  | { date: string; meal: Meal; op: "remove"; index: number }
  | { date: string; meal: Meal; op: "swap"; with: Slot }
  | { date: string; meal: Meal; op: "set" | "add"; content: unknown };

function SlotEditor({
  slot,
  week,
  start,
  days,
  templates,
  onLog,
  disabled,
  stale,
  onClose,
}: {
  slot: Slot;
  week: Week;
  start: string;
  days: string[];
  templates: Props["templates"];
  onLog: Props["onLog"];
  disabled: boolean;
  stale: boolean;
  onClose: () => void;
}) {
  const { t, labels, foodName, language } = useLanguage();
  const foods = currentFoods(templates.foods, templates.recipes);
  const display = preferences(templates);
  const items = itemsIn(week, `${slot.date}_${slot.meal}`).map((item) =>
    plannedItem(item, templates, foods, foodName),
  );
  const full = items.length >= maxSlotItems;
  // With items already planned, adding is the usual intent; replacing is explicit.
  const [mode, setMode] = useState<"add" | "replace">(
    items.length && !full ? "add" : "replace",
  );
  const [choice, setChoice] = useState("dish");
  const [swapping, setSwapping] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("1");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Message>();
  const [last, setLast] = useState<{ payload: string; requestId: string }>();
  const [kind, templateId] = choice.split("/");
  const recipe = templates.recipes.find((r) => r.id === templateId);
  const unit =
    recipe?.yield.method === "servings"
      ? "serving"
      : recipe?.food.reference.unit;
  const blocked = disabled || busy || stale;

  async function send(change: Change) {
    if (blocked) return;
    const payload = JSON.stringify(change);
    const requestId =
      last?.payload === payload ? last.requestId : crypto.randomUUID();
    setLast({ payload, requestId });
    setError(undefined);
    setBusy(true);
    try {
      await callFunction(
        "updateWeekMenu",
        {
          weekStart: start,
          expectedRevision: week.revision,
          requestId,
          changes: [change],
        },
        20000,
      );
      onClose();
    } catch (err) {
      setError(
        (err as { code?: string }).code === "functions/aborted"
          ? "menuStale"
          : "menuFailed",
      );
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (swapping) {
      const [date, meal] = target.split("_");
      return send({ ...slot, op: "swap", with: { date, meal: meal as Meal } });
    }
    const content =
      kind === "dish"
        ? { kind, name: name.trim() }
        : kind === "recipe"
          ? { kind, templateId, portion: { amount: parseAmount(amount), unit } }
          : { kind, templateId };
    return send({
      ...slot,
      op: items.length && mode === "add" && !full ? "add" : "set",
      content,
    });
  }

  return (
    <Panel
      title={`${labels.meals[slot.meal]} · ${diaryDateLabel(slot.date, language)}`}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form
        className="panel-body stack"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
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
                    <strong>{entry.name ?? t("missingTemplate")}</strong>
                    {entry.portion && (
                      <small>
                        {" "}
                        · {entry.portion.amount}{" "}
                        {labels.units[entry.portion.unit]}
                      </small>
                    )}
                    {(entry.nutrients.kcal !== null ||
                      entry.nutrients.protein !== null) && (
                      <small>
                        {" "}
                        ·{" "}
                        <MenuNutrition
                          value={entry.nutrients}
                          display={display}
                        />
                      </small>
                    )}
                    {entry.missing && <em> {t("missingTemplate")}</em>}
                    {entry.incomplete && <em> {t("missingIngredient")}</em>}
                  </span>
                  {!entry.missing && !entry.incomplete && (
                    <button
                      type="button"
                      className="secondary compact"
                      disabled={busy}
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
                    disabled={blocked}
                    aria-label={`${t("menuRemoveItem")} · ${entry.name ?? ""}`}
                    onClick={() => void send({ ...slot, op: "remove", index })}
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
              meals
                .filter(
                  (meal) =>
                    !(meal === "breakfast" && display.hideBreakfast) &&
                    (meal !== slot.meal || date !== slot.date),
                )
                .map((meal) => {
                  const key = `${date}_${meal}`;
                  const names = itemsIn(week, key)
                    .map(
                      (item) =>
                        plannedItem(item, templates, foods, foodName).name,
                    )
                    .filter(Boolean)
                    .join(" + ");
                  return {
                    value: key,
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
                ...templates.meals.map((m) => ({
                  value: `meal/${m.id}`,
                  label: foodName(m),
                  group: t("savedMeal"),
                })),
                ...templates.recipes.map((r) => ({
                  value: `recipe/${r.id}`,
                  label: foodName(r),
                  group: t("recipe"),
                })),
              ]}
              onChange={(next) => {
                setChoice(next);
                setAmount("1");
              }}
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
                    {t("menuFull", { count: String(maxSlotItems) })}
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
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}
            {kind === "recipe" && unit && (
              <label className="field">
                {t("amount")} ({labels.units[unit]})
                <input
                  required
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
            )}
          </>
        )}
        {(error || stale) && (
          <p role="alert" className="callout error">
            {t(stale ? "menuStale" : (error ?? "menuFailed"))}
          </p>
        )}
        <button type="submit" className="primary block" disabled={blocked}>
          {t("save")}
        </button>
        {items.length > 0 && (
          <div className="slot-actions">
            <button
              type="button"
              className="secondary"
              disabled={blocked}
              onClick={() => setSwapping(!swapping)}
            >
              <Icon name={swapping ? "back" : "swap"} />
              {swapping ? t("menuBackToPlan") : t("menuSwap")}
            </button>
            <button
              type="button"
              className="link-button destructive"
              disabled={blocked}
              onClick={() => void send({ ...slot, op: "clear" })}
            >
              {t("menuClear")}
            </button>
          </div>
        )}
      </form>
    </Panel>
  );
}

type ClientId = "chatgpt" | "claude";

function MenuConnections({ offline }: { offline: boolean }) {
  const { t } = useLanguage();
  const [status, setStatus] = useState<Record<ClientId, boolean>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: retry performs a fresh status request.
  useEffect(() => {
    if (offline) return;
    let active = true;
    async function refresh() {
      try {
        const latest = await callFunction<
          Record<string, never>,
          Record<ClientId, boolean>
        >("getMenuConnectionStatus", {}, 15000);
        if (active) {
          setStatus(latest);
          setError(false);
        }
      } catch {
        if (active) setError(true);
      }
    }
    void refresh();
    return () => {
      active = false;
    };
  }, [offline, attempt]);

  async function disconnect(clientId: ClientId) {
    setBusy(true);
    try {
      await callFunction("disconnectMenuClient", { clientId }, 15000);
      setStatus((current) => current && { ...current, [clientId]: false });
      setError(false);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="group">
      <h3 className="group-title">{t("menuConnectionsTitle")}</h3>
      <div className="list">
        {offline && <p className="row muted">{t("connectionOffline")}</p>}
        {!offline && !status && !error && (
          <output className="row muted">{t("appLoading")}</output>
        )}
        {status &&
          (["chatgpt", "claude"] as const).map((id) => {
            const client = id === "chatgpt" ? "ChatGPT" : "Claude";
            return status[id] ? (
              <button
                className="row row-button destructive"
                key={id}
                type="button"
                disabled={busy || offline}
                onClick={() => void disconnect(id)}
              >
                <span className="row-icon" data-tone="green">
                  <Icon name="link" />
                </span>
                <span className="row-label">
                  {t("menuDisconnect", { client })}
                </span>
              </button>
            ) : (
              <p className="row" key={id}>
                <span className="row-icon" data-tone="gray">
                  <Icon name="link" />
                </span>
                <span className="row-label muted">
                  {t("menuDisconnected", { client })}
                </span>
              </p>
            );
          })}
        {error && (
          <div className="row">
            <p role="alert" className="row-label error">
              {t("connectionFailed")}
            </p>
            <button
              className="secondary compact"
              type="button"
              disabled={offline || busy}
              onClick={() => setAttempt((n) => n + 1)}
            >
              {t("retry")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
