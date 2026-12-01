"use client";

import { useEffect, useState } from "react";
import { Brand, Icon, type IconName, Panel } from "./ui";

const navigation = {
  today: "ယနေ့",
  foods: "အစားအစာ",
  history: "မှတ်တမ်း",
  settings: "သတ်မှတ်ချက်များ",
};
type View = keyof typeof navigation;

const meals = [
  { id: "breakfast", title: "မနက်စာ", icon: "sun" },
  { id: "lunch", title: "နေ့လယ်စာ", icon: "bowl" },
  { id: "dinner", title: "ညစာ", icon: "moon" },
  { id: "snack", title: "သရေစာ", icon: "foods" },
] as const satisfies ReadonlyArray<{
  id: string;
  title: string;
  icon: IconName;
}>;

export function Journal() {
  const [view, setView] = useState<View>("today");
  const [meal, setMeal] = useState<string>();
  const [date, setDate] = useState("");

  useEffect(() => {
    const readLocation = () => {
      const name = window.location.hash.slice(1);
      setView(Object.hasOwn(navigation, name) ? (name as View) : "today");
    };
    readLocation();
    setDate(
      new Intl.DateTimeFormat("my-MM", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }).format(new Date()),
    );
    window.addEventListener("hashchange", readLocation);
    return () => window.removeEventListener("hashchange", readLocation);
  }, []);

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
            <p className="page-date">{date}</p>
            <h1>{navigation[view]}</h1>
          </div>
          {view === "today" && (
            <button
              className="primary page-add"
              type="button"
              onClick={() => setMeal("မနက်စာ")}
            >
              <Icon name="plus" />
              စားထားတာ ထည့်မယ်
            </button>
          )}
        </header>
        {view === "today" && (
          <div className="today-grid">
            <section className="totals" aria-labelledby="protein-heading">
              <h2 id="protein-heading">ပရိုတင်း</h2>
              <p className="protein-number">
                <strong>0</strong> <span>/ 130 g</span>
              </p>
              <progress value={0} max={130} aria-label="ပရိုတင်း ပန်းတိုင်" />
              <p className="remaining">
                ပန်းတိုင်ရောက်ဖို့ <strong>130 g</strong> လိုသေးတယ်
              </p>
              <div className="energy">
                <span>စားထားတဲ့ ကယ်လိုရီ</span>
                <strong>
                  0 <small>kcal</small>
                </strong>
              </div>
            </section>
            <section className="diary" aria-labelledby="diary-heading">
              <h2 id="diary-heading">စားသောက်မှတ်တမ်း</h2>
              {meals.map((item) => (
                <section className="meal" key={item.id}>
                  <header>
                    <span className="meal-icon">
                      <Icon name={item.icon} />
                    </span>
                    <h3>{item.title}</h3>
                    <button
                      className="icon-button"
                      aria-label={`${item.title} ထည့်မယ်`}
                      type="button"
                      onClick={() => setMeal(item.title)}
                    >
                      <Icon name="plus" />
                    </button>
                  </header>
                  <p className="empty-meal">စားထားတာ မထည့်ရသေးပါ</p>
                </section>
              ))}
            </section>
            <section className="saved" aria-labelledby="saved-heading">
              <div className="section-title">
                <Icon name="bookmark" />
                <h2 id="saved-heading">သိမ်းထားတဲ့ အတွဲများ</h2>
              </div>
              <p>သိမ်းထားတဲ့ အတွဲ မရှိသေးပါ</p>
            </section>
          </div>
        )}
      </main>
      {meal && (
        <Panel title="စားထားတာ ထည့်မယ်" onClose={() => setMeal(undefined)}>
          <div className="panel-body">
            <p>{meal}</p>
            <label className="field">
              အစားအစာ ရှာမယ်
              <input type="search" placeholder="ထမင်း၊ ကြက်ဥ…" />
            </label>
          </div>
        </Panel>
      )}
    </div>
  );
}
