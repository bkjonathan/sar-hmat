"use client";

import type { User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useJournalStore } from "@/data/journal-store";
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
  onSignOut,
}: {
  database: Firestore;
  user: User;
  trusted: boolean;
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
  const store = useJournalStore(database, user.uid);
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
      const [name, food] = window.location.hash.slice(1).split("/");
      if (name === "main-content") return;
      setCalculation(name === "calculations");
      setInitialFood(food);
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

  function clearDraft() {
    setDraft(undefined);
    setPaused(undefined);
  }

  async function exit() {
    if (store.pending || store.failed) return;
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
                ? trusted
                  ? "ဒီစက်မှာ သိမ်းပြီး · Sync စောင့်နေတယ်"
                  : "Sync စောင့်နေတယ်"
                : !store.loaded
                  ? "မှတ်တမ်း ဖွင့်နေပါတယ်…"
                  : store.fromCache || offline
                    ? "အော့ဖ်လိုင်း · ဒီစက်က မှတ်တမ်း"
                    : store.failed
                      ? "Sync မပြီးသေးပါ"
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
              {error}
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
        {store.failed && (
          <div className="callout stack">
            <p role="alert" className="error">
              သိမ်းထားတာ Sync မဖြစ်ပါ။ ချိတ်ဆက်မှု စစ်ပြီး ထပ်စမ်းပါ။
            </p>
            <div className="actions">
              <button type="button" className="secondary" onClick={store.retry}>
                ထပ်စမ်းမယ်
              </button>
              <button
                type="button"
                className="link-button"
                onClick={store.dismiss}
              >
                ပယ်မယ်
              </button>
            </div>
          </div>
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
              onChange={(event) => setHistory(event.target.value)}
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
            {(store.pending || store.failed) && (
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
              disabled={store.pending || store.failed || signingOut}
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
            save([{ collection: "entries", id: value.id, value }]);
            clearDraft();
          }}
          onDelete={(item) => {
            save([{ collection: "entries", id: item.id }]);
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
