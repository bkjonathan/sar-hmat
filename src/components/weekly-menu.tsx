import { doc, type Firestore, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import { callFunction } from "@/data/call-function";
import {
  currentFoods,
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
import { Panel } from "./ui";

type Item =
  | { kind: "dish"; name: string }
  | { kind: "meal"; name?: string; templateId: string }
  | { kind: "recipe"; name?: string; templateId: string; portion: Quantity };
type Week = { revision: number; slots: Record<string, Item> };
type Slot = { date: string; meal: Meal };
type Props = {
  database: Firestore;
  uid: string;
  offline: boolean;
  templates: JournalData;
  onLog: (date: string, meal: Meal, item: Item) => void;
};
const empty: Week = { revision: 0, slots: {} };

function useAccountDocument<T>(database: Firestore, path: string) {
  const [state, setState] = useState<{
    path: string;
    value?: T;
    cached: boolean;
    failed?: boolean;
  }>();
  useEffect(
    () =>
      onSnapshot(
        doc(database, path),
        { includeMetadataChanges: true },
        (snap) =>
          setState({
            path,
            value: snap.data() as T | undefined,
            cached: snap.metadata.fromCache,
          }),
        () => setState({ path, cached: false, failed: true }),
      ),
    [database, path],
  );
  return state?.path === path ? state : undefined;
}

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
  if (!setting) return <output>{t("menuLoading")}</output>;
  if (setting.failed) return <p role="alert">{t("readFailed")}</p>;
  if (!zone && setting.cached) return <output>{t("menuUnknown")}</output>;
  if (!today)
    return (
      <a className="secondary" href="#settings">
        {t("setMenuZone")}
      </a>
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
  if (!setting) return <output>{t("menuLoading")}</output>;
  if (setting.failed) return <p role="alert">{t("readFailed")}</p>;
  return (
    <div className="stack">
      <label>
        <input
          type="checkbox"
          checked={hidden}
          onChange={(e) => {
            setHidden(e.target.checked);
            changeBreakfast(e.target.checked);
          }}
        />{" "}
        {t("hideBreakfast")}
      </label>
      <form
        className="actions"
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
        <label className="field">
          {t("menuZone")}
          <input
            value={zoneValue}
            maxLength={100}
            required
            onChange={(event) => setInput(event.target.value)}
          />
        </label>
        {zoneValue !== zone && (
          <button
            className="secondary"
            disabled={offline || busy}
            type="submit"
          >
            {t("save")}
          </button>
        )}
        {error && <span role="alert">{t("menuFailed")}</span>}
      </form>
      <MenuConnections offline={offline} />
    </div>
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
        const item = week.slots[`${date}_${meal}`];
        const template =
          item && item.kind !== "dish"
            ? (item.kind === "meal" ? templates.meals : templates.recipes).find(
                (r) => r.id === item.templateId,
              )
            : undefined;
        return {
          meal,
          item,
          missing: item && item.kind !== "dish" && !template,
          incomplete:
            item?.kind === "recipe" &&
            foods.find((food) => food.id === item.templateId)
              ?.missingIngredients,
          name: template ? foodName(template) : item?.name,
          portion:
            item?.kind === "recipe"
              ? currentPortion(
                  item.portion,
                  foods.find((f) => f.id === item.templateId),
                )
              : undefined,
          nutrients: item ? slotNutrients(item, templates, foods) : undefined,
        };
      });
    const total = sumPlanned(
      slots.flatMap((s) => (s.nutrients ? [s.nutrients] : [])),
    );
    return { date, goal, slots, total };
  });
  return (
    <>
      <div className="actions">
        <button
          type="button"
          className="secondary"
          onClick={() => navigate(addDays(start, -7))}
        >
          {t("menuPrev")}
        </button>
        <button type="button" className="secondary" onClick={() => navigate()}>
          {t("menuCurrent")}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => navigate(addDays(start, 7))}
        >
          {t("menuNext")}
        </button>
      </div>
      <h2>
        {diaryDateLabel(start, language)} – {diaryDateLabel(days[6], language)}
      </h2>
      {!data ? (
        <output>{t("menuLoading")}</output>
      ) : data.failed ? (
        <p role="alert">{t("readFailed")}</p>
      ) : unknown ? (
        <output>{t("menuUnknown")}</output>
      ) : (
        <>
          {cached && <output>{t("menuOffline")}</output>}
          <p className="callout">
            <strong>{t("plannedWeek")}</strong> ·{" "}
            <MenuNutrition
              value={sumPlanned(plannedDays.map((day) => day.total))}
              goal={sumPlanned(plannedDays.map((day) => day.goal))}
              display={display}
              period="weeklyGoalBasis"
            />
          </p>
          {plannedDays.map(({ date, goal, slots, total }) => {
            return (
              <section className="settings-card" key={date}>
                <h3>
                  {diaryDateLabel(date, language)}{" "}
                  {date === today && t("today")}
                </h3>
                <p>
                  <strong>{t("plannedDay")}</strong> ·{" "}
                  <MenuNutrition value={total} goal={goal} display={display} />
                </p>
                {slots.map(
                  ({
                    meal,
                    item,
                    name,
                    nutrients,
                    missing,
                    incomplete,
                    portion,
                  }) => {
                    return (
                      <div className="menu-slot" key={meal}>
                        <span>
                          <strong>{labels.meals[meal]}</strong>
                          <br />
                          {name ?? (missing ? "" : t("menuOpen"))}
                          {missing && <em> {t("missingTemplate")}</em>}
                          {incomplete && <em> {t("missingIngredient")}</em>}
                          {portion &&
                            ` · ${portion.amount} ${labels.units[portion.unit]}`}
                          {nutrients && (
                            <>
                              <br />
                              <MenuNutrition
                                value={nutrients}
                                goal={goal}
                                display={display}
                              />
                            </>
                          )}
                        </span>
                        <div className="actions">
                          {item && !missing && !incomplete && (
                            <button
                              type="button"
                              className="link-button"
                              aria-label={`${t("menuLog")} · ${name} · ${labels.meals[meal]} · ${date}`}
                              onClick={() => onLog(date, meal, item)}
                            >
                              {t("menuLog")}
                            </button>
                          )}
                          <button
                            className="secondary"
                            type="button"
                            disabled={cached}
                            aria-label={`${t("menuEdit")} · ${date} · ${labels.meals[meal]}`}
                            onClick={() =>
                              setEditing({ slot: { date, meal }, week })
                            }
                          >
                            {t("menuEdit")}
                          </button>
                        </div>
                      </div>
                    );
                  },
                )}
              </section>
            );
          })}
        </>
      )}
      {editing && (
        <SlotEditor
          {...editing}
          start={start}
          days={days}
          templates={templates}
          disabled={!!cached || !data || !!data.failed}
          stale={week.revision !== editing.week.revision}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}

const unknownNutrition: Nutrients = { kcal: null, protein: null };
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
  period = "dailyGoalBasis",
  value,
  goal,
  display,
}: {
  value: Nutrients;
  goal: Nutrients;
  period?: "dailyGoalBasis" | "weeklyGoalBasis";
  display: Display;
}) {
  const { t } = useLanguage();
  return (
    <span className="macro">
      {displayNumber(value.kcal, display.kcal)}
      {goal.kcal !== null && ` / ${displayNumber(goal.kcal, display.kcal)}`}{" "}
      kcal · {displayNumber(value.protein, display.protein)} /{" "}
      {displayNumber(goal.protein, display.protein)} {t("gramsProtein")} ·{" "}
      {t(period)}
      {(value.kcal === null || value.protein === null) && ` · ${t("unknown")}`}
    </span>
  );
}

function SlotEditor({
  slot,
  week,
  start,
  days,
  templates,
  disabled,
  stale,
  onClose,
}: {
  slot: Slot;
  week: Week;
  start: string;
  days: string[];
  templates: Props["templates"];
  disabled: boolean;
  stale: boolean;
  onClose: () => void;
}) {
  const { t, labels, foodName } = useLanguage();
  const original = week.slots[`${slot.date}_${slot.meal}`];
  const hasTemplate =
    original?.kind === "meal"
      ? templates.meals.some((item) => item.id === original.templateId)
      : original?.kind === "recipe" &&
        templates.recipes.some((item) => item.id === original.templateId);
  const [choice, setChoice] = useState(
    hasTemplate && original && original.kind !== "dish"
      ? `${original.kind}/${original.templateId}`
      : "dish",
  );
  const [name, setName] = useState(original?.name ?? "");
  const [amount, setAmount] = useState(
    original?.kind === "recipe" ? String(original.portion.amount) : "1",
  );
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Message>();
  const [last, setLast] = useState<{ payload: string; requestId: string }>();
  const [kind, templateId] = choice.split("/");
  const recipe = templates.recipes.find((r) => r.id === templateId);
  const unit =
    original?.kind === "recipe" && original.templateId === templateId
      ? recipe?.yield.method === "servings" && original.portion.unit === "piece"
        ? "serving"
        : original.portion.unit
      : recipe?.yield.method === "servings"
        ? "serving"
        : recipe?.food.reference.unit;
  async function save() {
    if (disabled || busy || stale) return;
    const [date, meal] = target.split("_");
    const content =
      kind === "dish"
        ? { kind, name: name.trim() }
        : kind === "recipe"
          ? { kind, templateId, portion: { amount: parseAmount(amount), unit } }
          : { kind, templateId };
    const change =
      kind === "clear"
        ? { ...slot, op: "clear" }
        : kind === "swap"
          ? { ...slot, op: "swap", with: { date, meal } }
          : { ...slot, op: "set", content };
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
  return (
    <Panel
      title={`${slot.date} · ${labels.meals[slot.meal]}`}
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
        <label className="field">
          {t("menuEdit")}
          <select
            aria-label={t("menuEdit")}
            value={choice}
            onChange={(e) => {
              setChoice(e.target.value);
              setAmount("1");
            }}
          >
            <option value="dish">{t("menuDish")}</option>
            {templates.meals.map((m) => (
              <option key={m.id} value={`meal/${m.id}`}>
                {t("savedMeal")} · {foodName(m)}
              </option>
            ))}
            {templates.recipes.map((r) => (
              <option key={r.id} value={`recipe/${r.id}`}>
                {t("recipe")} · {foodName(r)}
              </option>
            ))}
            {original && <option value="clear">{t("menuClear")}</option>}
            {original && <option value="swap">{t("menuSwap")}</option>}
          </select>
        </label>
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
        {kind === "swap" && (
          <label className="field">
            {t("menuSwap")}
            <select
              aria-label={t("menuSwap")}
              required
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            >
              <option value="">—</option>
              {days.flatMap((date) =>
                meals
                  .filter(
                    (meal) =>
                      !(
                        meal === "breakfast" &&
                        preferences(templates).hideBreakfast
                      ) &&
                      (meal !== slot.meal || date !== slot.date),
                  )
                  .map((meal) => {
                    const key = `${date}_${meal}`;
                    return (
                      <option key={key} value={key}>
                        {date} · {labels.meals[meal]} ·{" "}
                        {week.slots[key]?.name ?? t("menuOpen")}
                      </option>
                    );
                  }),
              )}
            </select>
          </label>
        )}
        {(error || stale) && (
          <p role="alert">{t(stale ? "menuStale" : (error ?? "menuFailed"))}</p>
        )}
        <button
          type="submit"
          className="primary"
          disabled={busy || disabled || stale}
        >
          {t("save")}
        </button>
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
    <div className="stack">
      <h3>{t("menuConnectionsTitle")}</h3>
      {offline && <p>{t("connectionOffline")}</p>}
      {!offline && !status && !error && <output>{t("appLoading")}</output>}
      {status &&
        (["chatgpt", "claude"] as const).map((id) => {
          const client = id === "chatgpt" ? "ChatGPT" : "Claude";
          return status[id] ? (
            <button
              className="secondary"
              key={id}
              type="button"
              disabled={busy || offline}
              onClick={() => void disconnect(id)}
            >
              {t("menuDisconnect", { client })}
            </button>
          ) : (
            <p key={id}>{t("menuDisconnected", { client })}</p>
          );
        })}
      {error && (
        <div className="actions">
          <p role="alert">{t("connectionFailed")}</p>
          <button
            className="secondary"
            type="button"
            disabled={offline || busy}
            onClick={() => setAttempt((n) => n + 1)}
          >
            {t("retry")}
          </button>
        </div>
      )}
    </div>
  );
}
