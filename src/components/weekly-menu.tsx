import { doc, type Firestore, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import { callFunction } from "@/data/call-function";
import {
  diaryDateLabel,
  type JournalData,
  type Meal,
  meals,
} from "@/domain/journal";
import { parseAmount, type Quantity } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { addDays, todayInZone, weekOf } from "../../functions/menu-calendar.js";
import { Panel } from "./ui";

type Item =
  | { kind: "dish"; name: string }
  | { kind: "meal"; name: string; templateId: string }
  | { kind: "recipe"; name: string; templateId: string; portion: Quantity };
type Week = { revision: number; slots: Record<string, Item> };
type Slot = { date: string; meal: Meal };
type Props = {
  database: Firestore;
  uid: string;
  offline: boolean;
  templates: Pick<JournalData, "meals" | "recipes">;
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
  const { uid, database, offline } = props;
  const { t } = useLanguage();
  const setting = useAccountDocument<{ timeZone: string }>(
    database,
    `users/${uid}/settings/planning`,
  );
  const zone = setting?.value?.timeZone;
  const [input, setInput] = useState<string>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const today = zone && todayInZone(zone, now);
  const suggestedZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zoneValue = input ?? zone ?? suggestedZone;
  if (!setting) return <output>{t("menuLoading")}</output>;
  if (setting.failed) return <p role="alert">{t("readFailed")}</p>;
  if (!zone && setting.cached) return <output>{t("menuUnknown")}</output>;
  return (
    <div className="stack">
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
      <div className="actions">
        {(["chatgpt", "claude"] as const).map((clientId) => (
          <MenuConnection
            key={clientId}
            clientId={clientId}
            database={database}
            uid={uid}
            offline={offline}
          />
        ))}
      </div>
      {today && (
        <WeekView
          key={selected ?? weekOf(today)}
          {...props}
          today={today}
          start={selected ?? weekOf(today)}
          navigate={setSelected}
        />
      )}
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
  const { t, language, labels } = useLanguage();
  const data = useAccountDocument<Week>(
    database,
    `users/${uid}/weeklyMenus/${start}`,
  );
  const [editing, setEditing] = useState<{ slot: Slot; week: Week }>();
  const week = data?.value ?? empty;
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const cached = offline || data?.cached;
  const unknown = !data?.value && data?.cached;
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
          {days.map((date) => (
            <section className="settings-card" key={date}>
              <h3>
                {diaryDateLabel(date, language)} {date === today && t("today")}
              </h3>
              {meals.map((meal) => {
                const item = week.slots[`${date}_${meal}`];
                return (
                  <div className="menu-slot" key={meal}>
                    <span>
                      <strong>{labels.meals[meal]}</strong>
                      <br />
                      {item?.name ?? t("menuOpen")}
                      {item?.kind === "recipe" &&
                        ` · ${item.portion.amount} ${labels.units[item.portion.unit]}`}
                    </span>
                    <div className="actions">
                      {item && (
                        <button
                          type="button"
                          className="link-button"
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
              })}
            </section>
          ))}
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
  const { t, labels } = useLanguage();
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
      ? original.portion.unit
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
                {t("savedMeal")} · {m.name}
              </option>
            ))}
            {templates.recipes.map((r) => (
              <option key={r.id} value={`recipe/${r.id}`}>
                {t("recipe")} · {r.name}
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
                  .filter((meal) => meal !== slot.meal || date !== slot.date)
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

function MenuConnection({
  database,
  uid,
  offline,
  clientId,
}: Pick<Props, "database" | "uid" | "offline"> & {
  clientId: "chatgpt" | "claude";
}) {
  const { t } = useLanguage();
  const connection = useAccountDocument<{
    expiresAt: { toMillis: () => number };
  }>(database, `users/${uid}/menuConnections/${clientId}`);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!connection?.value || connection.value.expiresAt.toMillis() <= Date.now())
    return null;
  return (
    <div>
      <button
        type="button"
        className="secondary"
        disabled={busy || offline}
        onClick={async () => {
          setBusy(true);
          setFailed(false);
          try {
            await callFunction("disconnectMenuClient", { clientId }, 15000);
          } catch {
            setFailed(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        {t("menuDisconnect", {
          client: clientId === "chatgpt" ? "ChatGPT" : "Claude",
        })}
      </button>
      {failed && <p role="alert">{t("menuFailed")}</p>}
    </div>
  );
}
