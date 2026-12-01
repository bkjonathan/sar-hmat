"use client";

import type { User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useJournalStore } from "@/data/journal-store";
import { preparationKey, useOfflineShell } from "@/data/offline";
import {
  currentFoods,
  diaryDateLabel,
  goalOn,
  localDate,
  preferences,
} from "@/domain/journal";
import { Diary, Totals } from "./diary";
import { FoodEditor } from "./food-editor";
import { FoodSearch, Macro } from "./food-fields";
import { type LogDraft, Logger } from "./logger";
import { type PlanDraft, PlanEditor } from "./plan-editor";
import { Settings } from "./settings";
import { Brand, Icon, Panel } from "./ui";

const navigation = {
  today: "ယနေ့",
  foods: "အစားအစာ",
  history: "မှတ်တမ်း",
  settings: "သတ်မှတ်ချက်များ",
};
type View = keyof typeof navigation;

export function Journal({
  database,
  user,
  trusted,
  persistent,
  onSignOut,
}: {
  database: Firestore;
  user: User;
  trusted: boolean;
  persistent: boolean;
  onSignOut: () => Promise<void>;
}) {
  const [view, setView] = useState<View>("today");
  const [draft, setDraft] = useState<LogDraft>();
  const [paused, setPaused] = useState<View>();
  const [today, setToday] = useState("");
  const [history, setHistory] = useState("");
  const [addingFood, setAddingFood] = useState(false);
  const [foodDetails, setFoodDetails] = useState<string>();
  const [archive, setArchive] = useState(false);
  const [plan, setPlan] = useState<PlanDraft>();
  const [calculation, setCalculation] = useState(false);
  const [initialFood, setInitialFood] = useState<string>();
  const [offline, setOffline] = useState(false);
  const store = useJournalStore(database, user.uid, persistent);
  const shell = useOfflineShell();
  const [prepared, setPrepared] = useState(false);
  const { data, error, save } = store;
  const [signOutError, setSignOutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const date = view === "history" ? history || today : today;
  const diaryView = view === "today" || view === "history";
  const entries = data.entries.filter((item) => item.date === date);
  const foods = currentFoods(data.foods, data.recipes);
  const display = preferences(data);
  const details = foods.find((food) => food.id === foodDetails);
  const recipeDetails = data.recipes.find((item) => item.id === foodDetails);
  const personalDetails = data.foods.find((item) => item.id === foodDetails);
  const recent = [
    ...new Set(
      [...data.entries]
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .map((item) => item.food.id),
    ),
  ]
    .flatMap((id) => foods.filter((food) => food.id === id))
    .slice(0, 6);

  useEffect(() => {
    const readLocation = () => {
      const [name, detail] = window.location.hash.slice(1).split("/");
      if (name === "main-content") return;
      setCalculation(name === "calculations");
      setInitialFood(name === "calculations" ? detail : undefined);
      if (name === "history") {
        const selected =
          detail && /^\d{4}-\d{2}-\d{2}$/.test(detail)
            ? new Date(`${detail}T12:00:00`)
            : undefined;
        setHistory(
          selected &&
            Number.isFinite(selected.getTime()) &&
            localDate(selected) === detail
            ? detail
            : "",
        );
      }
      setView(
        name === "calculations"
          ? "settings"
          : Object.hasOwn(navigation, name)
            ? (name as View)
            : "today",
      );
    };
    const readDate = () => setToday(localDate());
    const readConnection = () => setOffline(!navigator.onLine);
    readLocation();
    readDate();
    readConnection();
    const clock = window.setInterval(readDate, 30_000);
    window.addEventListener("focus", readDate);
    window.addEventListener("hashchange", readLocation);
    window.addEventListener("online", readConnection);
    window.addEventListener("offline", readConnection);
    return () => {
      window.clearInterval(clock);
      window.removeEventListener("focus", readDate);
      window.removeEventListener("hashchange", readLocation);
      window.removeEventListener("online", readConnection);
      window.removeEventListener("offline", readConnection);
    };
  }, []);

  useEffect(() => {
    if (!persistent) return;
    try {
      const key = preparationKey(user.uid);
      if (store.loaded && !store.fromCache) localStorage.setItem(key, "yes");
      setPrepared(localStorage.getItem(key) === "yes");
    } catch {
      setPrepared(false);
    }
  }, [persistent, store.fromCache, store.loaded, user.uid]);

  function clearDraft() {
    setDraft(undefined);
    setPaused(undefined);
  }

  async function exit() {
    if (store.pending || store.failed || store.checkingRecovery) return;
    setSigningOut(true);
    try {
      await store.finishPending();
      await onSignOut();
    } catch {
      setSigningOut(false);
      setSignOutError("အကောင့်ထွက်မရသေးပါ။ ထပ်စမ်းပါ။");
    }
  }

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">
        အဓိက အကြောင်းအရာသို့
      </a>
      <aside className="rail">
        <Brand />
        <nav aria-label="အဓိက မီနူး">
          {(Object.keys(navigation) as View[]).map((name) => (
            <a
              key={name}
              href={`#${name}`}
              aria-current={view === name ? "page" : undefined}
            >
              <Icon name={name} />
              <span>{navigation[name]}</span>
            </a>
          ))}
        </nav>
      </aside>
      <main id="main-content" className="main-content" tabIndex={-1}>
        <header className="page-heading">
          <div>
            <p className="page-date">{diaryView ? diaryDateLabel(date) : ""}</p>
            <h1>{navigation[view]}</h1>
            <output className="sync-status">
              {store.pending
                ? persistent && store.savedLocally
                  ? "ဒီစက်မှာ သိမ်းပြီး · Sync စောင့်နေတယ်"
                  : persistent
                    ? "ဒီစက်မှာ သိမ်းနေပါတယ်…"
                    : "Sync စောင့်နေတယ်"
                : error
                  ? "မှတ်တမ်း ဖွင့်မရပါ"
                  : !store.loaded
                    ? "မှတ်တမ်း ဖွင့်နေပါတယ်…"
                    : store.fromCache || offline
                      ? "အော့ဖ်လိုင်း · ဒီစက်က မှတ်တမ်း"
                      : store.failed
                        ? "Sync မပြီးသေးပါ"
                        : store.checkingRecovery
                          ? "Sync စစ်နေပါတယ်…"
                          : "Sync ပြီး"}
            </output>
          </div>
          {diaryView && (
            <button
              className="primary page-add"
              type="button"
              onClick={() => {
                setPaused(undefined);
                setDraft({ date, meal: "breakfast" });
              }}
            >
              <Icon name="plus" />
              စားထားတာ ထည့်မယ်
            </button>
          )}
          {view === "foods" && (
            <button
              className="primary page-add"
              type="button"
              onClick={() => setAddingFood(true)}
            >
              <Icon name="plus" />
              အသစ် ထည့်မယ်
            </button>
          )}
        </header>
        {error && (
          <div className="callout stack">
            <p role="alert" className="error">
              {error === "denied"
                ? "Firestore စည်းမျဉ်းအရ ဒီမှတ်တမ်းကို ဖွင့်ခွင့် မရသေးပါ။ ခွင့်ပြုချက် ရလာရင် ပြန်ဖွင့်ပါ။"
                : "မှတ်တမ်း ဖွင့်မရသေးပါ။ ချိတ်ဆက်မှု စစ်ပြီး ထပ်ဖွင့်ပါ။"}
            </p>
            <button
              className="secondary"
              type="button"
              onClick={store.retryRead}
            >
              ပြန်ဖွင့်မယ်
            </button>
          </div>
        )}
        {store.recoveryWarning && (
          <p className="callout">
            ပြန်ယူဖို့ သိမ်းထားတဲ့ ပြောင်းလဲမှုတွေကို ဒီစက်မှာ သိမ်းတာ၊ ဖွင့်တာ အဆင်မပြေပါ။ ဒီစာမျက်နှာကို
            ဖွင့်ထားပြီး Sync ပြီးအောင် စောင့်ပါ။
          </p>
        )}
        {store.failed && (
          <div className="callout stack">
            <p role="alert" className="error">
              {store.writeDenied || error === "denied"
                ? "Firestore က ဒီပြောင်းလဲမှုကို လက်မခံပါ။ ပြန်စမ်းနိုင်သလို ထည့်ထားတာကိုလည်း ပြန်ပြင်နိုင်ပါတယ်။"
                : "သိမ်းထားတာ Sync မဖြစ်ပါ။ ပြန်စမ်းပါ သို့မဟုတ် ထည့်ထားတာကို ပြန်ပြင်ပါ။"}
            </p>
            <div className="actions">
              {store.canRetry && (
                <button
                  type="button"
                  className="secondary"
                  onClick={store.retry}
                >
                  ထပ်စမ်းမယ်
                </button>
              )}
              <button
                type="button"
                className="link-button"
                onClick={store.dismiss}
              >
                ပယ်မယ်
              </button>
              {store.recoverableEntry && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    const recovery = store.recoverableEntry;
                    if (!recovery) return;
                    const { entry, id } = recovery;
                    setPaused(undefined);
                    setDraft({
                      date: entry.date,
                      meal: entry.meal,
                      entry,
                      recoveryId: id,
                    });
                  }}
                >
                  ထည့်ထားတာ ပြန်ပြင်မယ်
                </button>
              )}
            </div>
          </div>
        )}
        {shell.update && (
          <p className="callout">
            ဗားရှင်းအသစ် ရပါပြီ။ ထည့်လက်စ မှတ်တမ်းကို သိမ်းပြီး စားမှတ်ဖွင့်ထားတဲ့ စာမျက်နှာတွေကို ပိတ်ပါ။
            ပြီးရင် ပြန်ဖွင့်ပါ။
          </p>
        )}
        {paused && (
          <div className="draft-bar actions">
            <button
              className="secondary"
              type="button"
              onClick={() => {
                window.location.hash = paused;
                setPaused(undefined);
              }}
            >
              မှတ်တမ်း ဆက်ထည့်မယ်
            </button>
            <button className="link-button" type="button" onClick={clearDraft}>
              မလုပ်တော့ဘူး
            </button>
          </div>
        )}
        {view === "history" && (
          <label className="field history-date">
            နေ့ရက် ရွေးမယ်
            <input
              type="date"
              value={date}
              onChange={(event) => {
                const selected = event.target.value;
                setHistory(selected);
                window.history.replaceState(
                  null,
                  "",
                  selected ? `#history/${selected}` : "#history",
                );
              }}
            />
          </label>
        )}
        {view === "settings" && (
          <Settings
            key={`${calculation}/${initialFood ?? ""}`}
            data={data}
            save={save}
            today={today}
            calculation={calculation}
            initialFood={initialFood}
          />
        )}
        {view === "settings" && !calculation && (
          <section className="settings subsection stack">
            <h2>အော့ဖ်လိုင်း သုံးမယ်</h2>
            <output>
              {shell.status === "ready"
                ? "အက်ပ်နဲ့ အစားအစာစာရင်း အဆင်သင့်"
                : shell.status === "waiting"
                  ? "အက်ပ် ဖိုင်တွေ ပြင်ဆင်နေပါတယ်…"
                  : "အက်ပ် ဖိုင်တွေ သိမ်းမရသေးပါ"}
            </output>
            {shell.status === "error" && (
              <button className="secondary" type="button" onClick={shell.retry}>
                အက်ပ် ဖိုင်တွေ ပြန်သိမ်းမယ်
              </button>
            )}
            <output>
              {prepared
                ? "ဒီအကောင့်ရဲ့ မှတ်တမ်းတွေ အော့ဖ်လိုင်း ဖွင့်လို့ရပါပြီ"
                : trusted && !persistent
                  ? "ဒီဘရောက်ဇာမှာ အော့ဖ်လိုင်း မှတ်တမ်း သိမ်းမရပါ။ နေရာလွတ်နဲ့ ဘရောက်ဇာ သတ်မှတ်ချက်ကို စစ်ပါ။"
                  : persistent
                    ? "မှတ်တမ်းတွေ ပြင်ဆင်ဖို့ အင်တာနက် ချိတ်ပါ"
                    : "ဒီစက်မှာ မှတ်တမ်းကို အော့ဖ်လိုင်း သိမ်းထားခြင်း မရှိပါ"}
            </output>
            <p className="muted">
              iPhone မှာ Safari ရဲ့ Share မီနူးက Add to Home Screen ကို ရွေးပါ။ Mac ရဲ့
              Safari မှာ File မီနူးက Add to Dock ကို ရွေးပါ။
            </p>
            <h2>အကောင့်</h2>
            <p>{user.email}</p>
            <p className="muted">
              {trusted
                ? "ဒီစက်မှာ အော့ဖ်လိုင်း သုံးဖို့ ခွင့်ပြုထားပါတယ်။"
                : "မျှဝေသုံးတဲ့ စက်အတွက် အော့ဖ်လိုင်း သိမ်းဆည်းမှု ပိတ်ထားပါတယ်။"}
            </p>
            <p className="muted">
              မှတ်တမ်းတစ်ခုကို စက်နှစ်လုံးက ပြင်ရင် ဆာဗာဆီ နောက်ဆုံးရောက်တဲ့ ပြောင်းလဲမှုကို သုံးပါတယ်။
            </p>
            {(store.pending || store.failed || store.checkingRecovery) && (
              <p>အကောင့်မထွက်ခင် Sync လုပ်တာ ပြီးအောင် စောင့်ပါ။</p>
            )}
            {signOutError && (
              <p role="alert" className="error">
                {signOutError}
              </p>
            )}
            <button
              type="button"
              className="secondary"
              disabled={
                store.pending ||
                store.failed ||
                store.checkingRecovery ||
                signingOut
              }
              onClick={() => void exit()}
            >
              အကောင့် ထွက်မယ်
            </button>
          </section>
        )}
        {view === "foods" && (
          <section className="settings stack">
            <button
              type="button"
              className="secondary"
              onClick={() => setPlan({ kind: "recipe" })}
            >
              <Icon name="plus" />
              အိမ်ချက်နည်း အသစ်
            </button>
            <FoodSearch
              foods={foods}
              offline={offline}
              onSelect={(food) => {
                setArchive(false);
                setFoodDetails(food.id);
              }}
            />
          </section>
        )}
        {diaryView && (
          <div className="today-grid">
            <Totals
              entries={entries}
              goal={goalOn(data.goals, date)}
              display={display}
            />
            <Diary
              entries={entries}
              display={display}
              onAdd={(meal) => {
                setPaused(undefined);
                setDraft({ date, meal });
              }}
              onEdit={(entry) => {
                setPaused(undefined);
                setDraft({ date, meal: entry.meal, entry });
              }}
            />
            <section className="saved" aria-labelledby="saved-heading">
              <div className="section-title">
                <Icon name="bookmark" />
                <h2 id="saved-heading">သိမ်းထားတဲ့ အတွဲများ</h2>
              </div>
              {data.meals.length === 0 && <p>သိမ်းထားတဲ့ အတွဲ မရှိသေးပါ</p>}
              <ul className="item-list">
                {[...data.meals]
                  .sort((left, right) => left.name.localeCompare(right.name))
                  .map((item) => (
                    <li key={item.id} className="saved-row">
                      <button
                        className="list-button"
                        type="button"
                        onClick={() =>
                          setPlan({ kind: "log", record: item, date })
                        }
                      >
                        <strong>{item.name}</strong>
                        <span>မှတ်တမ်း ထည့်မယ်</span>
                      </button>
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`${item.name} အတွဲ ပြင်မယ်`}
                        onClick={() => setPlan({ kind: "meal", record: item })}
                      >
                        <Icon name="more" />
                      </button>
                    </li>
                  ))}
              </ul>
              <button
                type="button"
                className="link-button"
                onClick={() => setPlan({ kind: "meal" })}
              >
                အတွဲ အသစ် သိမ်းမယ်
              </button>
            </section>
          </div>
        )}
      </main>
      {draft && (
        <Logger
          key={draft.entry?.id ?? `${draft.date}/${draft.meal}`}
          draft={draft}
          foods={foods}
          recent={recent}
          display={display}
          offline={offline}
          visible={!paused}
          onClose={clearDraft}
          onSave={(value) => {
            save(
              [{ collection: "entries", id: value.id, value }],
              draft.recoveryId,
            );
            clearDraft();
          }}
          onDelete={(item) => {
            save([{ collection: "entries", id: item.id }], draft.recoveryId);
            clearDraft();
          }}
          onFood={(value) =>
            save([{ collection: "foods", id: value.id, value }])
          }
          onCalculations={(id) => {
            setPaused(view);
            window.location.hash = `calculations/${encodeURIComponent(id)}`;
          }}
        />
      )}
      {plan && (
        <PlanEditor
          view={plan}
          foods={foods}
          display={display}
          onClose={() => setPlan(undefined)}
          onSave={(item) => {
            if (item.type === "recipe")
              save([
                {
                  collection: "recipes",
                  id: item.recipe.id,
                  value: item.recipe,
                },
              ]);
            if (item.type === "meal")
              save([
                { collection: "meals", id: item.meal.id, value: item.meal },
              ]);
            if (item.type === "log")
              save(
                item.entries.map((value) => ({
                  collection: "entries",
                  id: value.id,
                  value,
                })),
              );
            setPlan(undefined);
          }}
          onRemove={() => {
            if (plan.kind === "recipe" && plan.record)
              save([{ collection: "recipes", id: plan.record.id }]);
            if (plan.kind === "meal" && plan.record)
              save([{ collection: "meals", id: plan.record.id }]);
            setPlan(undefined);
          }}
        />
      )}
      {addingFood && (
        <Panel title="အစားအစာ အသစ်" onClose={() => setAddingFood(false)}>
          <div className="panel-body">
            <FoodEditor
              display={display}
              onCancel={() => setAddingFood(false)}
              onSave={(value) => {
                save([{ collection: "foods", id: value.id, value }]);
                setAddingFood(false);
              }}
            />
          </div>
        </Panel>
      )}
      {details && (
        <Panel title={details.name} onClose={() => setFoodDetails(undefined)}>
          <div className="panel-body stack">
            <p>
              <Macro value={details.nutrients} display={display} />
            </p>
            <a
              href={`#calculations/${encodeURIComponent(details.id)}`}
              onClick={() => setFoodDetails(undefined)}
            >
              တွက်နည်းနှင့် ယူနစ်များ
            </a>
            <button
              type="button"
              className="primary"
              onClick={() => {
                setFoodDetails(undefined);
                setDraft({ date: today, meal: "breakfast", food: details });
              }}
            >
              စားထားတာ ထည့်မယ်
            </button>
            {recipeDetails && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setFoodDetails(undefined);
                  setPlan({ kind: "recipe", record: recipeDetails });
                }}
              >
                အိမ်ချက်နည်း ပြင်မယ်
              </button>
            )}
            {personalDetails && !archive && (
              <button
                className="secondary"
                type="button"
                onClick={() => setArchive(true)}
              >
                စာရင်းထဲက ဖယ်မယ်
              </button>
            )}
            {personalDetails && archive && (
              <div className="callout stack">
                <p>အစားအစာစာရင်းက ဖယ်မလား။ အရင် စားသောက်မှတ်တမ်းတွေကို ဆက်ကြည့်လို့ရပါတယ်။</p>
                <button
                  className="danger"
                  type="button"
                  onClick={() => {
                    save([
                      {
                        collection: "foods",
                        id: personalDetails.id,
                        value: { ...personalDetails, archived: true },
                      },
                    ]);
                    setFoodDetails(undefined);
                  }}
                >
                  အတည်ပြု ဖယ်မယ်
                </button>
              </div>
            )}
          </div>
        </Panel>
      )}
    </div>
  );
}
