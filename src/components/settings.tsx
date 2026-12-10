"use client";

import type { User } from "firebase/auth";
import { type Firestore, waitForPendingWrites } from "firebase/firestore";
import { type ReactNode, useEffect, useState } from "react";
import { callFunction } from "@/data/call-function";
import { UnsyncedChanges } from "@/data/firebase";
import { starterPackSize } from "@/data/repo";
import type { Profile } from "@/domain/model";
import { goalLimits, parseAmount } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { AccountTools } from "./account-tools";
import { AiSettings } from "./ai-settings";
import { LanguageSwitch } from "./language-switch";
import { InstallButton } from "./pwa";
import { DocumentLinks } from "./subpage";
import { Icon, Panel, Select } from "./ui";

/**
 * "Set up starter foods": a confirm sheet with the counts, then one batch
 * write. The parent shows the outcome, which may arrive after reconnecting.
 */
export function StarterPack({
  card = false,
  onConfirm,
}: {
  /** The empty-state card on Diary and Foods instead of a settings row. */
  card?: boolean;
  onConfirm: () => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const button = (
    <button
      type="button"
      className={card ? "primary" : "row row-button"}
      onClick={() => setOpen(true)}
    >
      {!card && (
        <span className="row-icon" data-tone="green">
          <Icon name="seed" />
        </span>
      )}
      <span className={card ? undefined : "row-label"}>
        {t("starterTitle")}
      </span>
      {!card && <Icon name="chevron" />}
    </button>
  );
  return (
    <>
      {card ? (
        <section className="card stack starter-card">
          <p>{t("starterEmpty")}</p>
          {button}
        </section>
      ) : (
        <div className="list">{button}</div>
      )}
      {open && (
        <Panel title={t("starterTitle")} onClose={() => setOpen(false)}>
          <div className="panel-body stack">
            <p>
              {t("starterConfirm", {
                foods: String(starterPackSize.foods),
                meals: String(starterPackSize.savedMeals),
              })}
            </p>
          </div>
          <footer className="panel-footer actions">
            <button
              type="button"
              className="primary"
              onClick={() => {
                setOpen(false);
                onConfirm();
              }}
            >
              {t("starterAdd")}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setOpen(false)}
            >
              {t("cancel")}
            </button>
          </footer>
        </Panel>
      )}
    </>
  );
}

export function GoalForm({
  goals,
  bare = false,
  requireProtein = false,
  onSave,
}: {
  goals: Profile["goals"];
  /** Without its own card, inside another one. */
  bare?: boolean;
  /** Save stays off until a protein goal is entered. */
  requireProtein?: boolean;
  onSave: (goals: Profile["goals"]) => void;
}) {
  const { t } = useLanguage();
  const [protein, setProtein] = useState(goals.protein?.toString() ?? "");
  const [kcal, setKcal] = useState(goals.kcal?.toString() ?? "");
  const [error, setError] = useState<Message>();
  const [saved, setSaved] = useState(false);
  const parse = (value: string) =>
    value.trim() ? parseAmount(value) : undefined;
  return (
    <form
      className={bare ? "stack" : "card stack"}
      onSubmit={(event) => {
        event.preventDefault();
        const next = { protein: parse(protein), kcal: parse(kcal) };
        if (next.protein === null || next.kcal === null) {
          setError("goalError");
          return;
        }
        if (
          (next.protein ?? 0) > goalLimits.protein ||
          (next.kcal ?? 0) > goalLimits.kcal
        ) {
          setError("goalLimitError");
          return;
        }
        onSave({ protein: next.protein ?? null, kcal: next.kcal ?? null });
        setError(undefined);
        setSaved(true);
      }}
    >
      <div className="fields">
        <label className="field">
          {t("dailyProtein")}
          <input
            inputMode="decimal"
            value={protein}
            onChange={(event) => {
              setProtein(event.target.value);
              setSaved(false);
            }}
          />
        </label>
        <label className="field">
          {t("dailyCalories")}
          <input
            inputMode="decimal"
            value={kcal}
            placeholder={t("leaveGoalBlank")}
            onChange={(event) => {
              setKcal(event.target.value);
              setSaved(false);
            }}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="error">
          {t(error, {
            protein: String(goalLimits.protein),
            kcal: goalLimits.kcal.toLocaleString("en"),
          })}
        </p>
      )}
      {saved && <output className="muted">{t("goalsSaved")}</output>}
      <button
        className="primary block"
        type="submit"
        disabled={requireProtein && !protein.trim()}
      >
        {t("saveGoals")}
      </button>
    </form>
  );
}

type ClientId = "chatgpt" | "claude";

/** ChatGPT and Claude links to the weekly menu, with disconnect. */
function ChatConnections({ offline }: { offline: boolean }) {
  const { t } = useLanguage();
  const [status, setStatus] = useState<Record<ClientId, boolean>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: retry performs a fresh status request.
  useEffect(() => {
    if (offline) return;
    let active = true;
    callFunction<Record<string, never>, Record<ClientId, boolean>>(
      "getMenuConnectionStatus",
      {},
      15000,
    ).then(
      (latest) => {
        if (!active) return;
        setStatus(latest);
        setError(false);
      },
      () => {
        if (active) setError(true);
      },
    );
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
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="group">
      <h2 className="group-title">{title}</h2>
      {children}
    </section>
  );
}

export function Settings({
  database,
  user,
  profile,
  offline,
  onProfile,
  onStarterPack,
  onSignOut,
}: {
  database: Firestore;
  user: User;
  profile: Profile;
  offline: boolean;
  /** Saves only the fields that changed. */
  onProfile: (changes: Partial<Profile>) => void;
  onStarterPack: () => void;
  /** Pass true to sign out even with changes that have not synced. */
  onSignOut: (force?: boolean) => Promise<void>;
}) {
  const { setLanguage, t } = useLanguage();
  const [zones] = useState(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [profile.timeZone];
    }
  });
  const [signingOut, setSigningOut] = useState(false);
  // Sign out asks first, and asks again if changes have not synced.
  const [leaving, setLeaving] = useState<"confirm" | "unsynced">();

  function signOut(force: boolean) {
    setSigningOut(true);
    onSignOut(force).catch((cause) => {
      setSigningOut(false);
      setLeaving(cause instanceof UnsyncedChanges ? "unsynced" : undefined);
    });
  }
  return (
    <div className="settings-layout">
      <section className="card profile-card" aria-label={t("account")}>
        <span className="avatar" aria-hidden="true">
          {(user.email ?? "?").slice(0, 1).toUpperCase()}
        </span>
        <span className="profile-copy">
          <strong className="account-email">{user.email}</strong>
          <span className="muted">{t("profileSynced")}</span>
        </span>
      </section>
      <Group title={t("preferencesGroup")}>
        <div className="list">
          <div className="row settings-language">
            <span className="row-icon" data-tone="blue">
              <Icon name="globe" />
            </span>
            <h3 className="row-label">{t("language")}</h3>
            <LanguageSwitch
              onChange={(language) => {
                setLanguage(language);
                onProfile({ language });
              }}
            />
          </div>
        </div>
        <InstallButton />
      </Group>
      <Group title={t("dailyGoals")}>
        <GoalForm
          goals={profile.goals}
          onSave={(goals) => onProfile({ goals })}
        />
      </Group>
      <Group title={t("aiSettings")}>
        <AiSettings database={database} uid={user.uid} offline={offline} />
      </Group>
      <Group title={t("menuSettings")}>
        <div className="list">
          <label className="row checkbox">
            <span className="row-icon" data-tone="orange">
              <Icon name="sun" />
            </span>
            <span className="row-label">{t("hideBreakfast")}</span>
            <input
              type="checkbox"
              checked={profile.hideBreakfast}
              onChange={(event) =>
                onProfile({ hideBreakfast: event.target.checked })
              }
            />
          </label>
          <div className="row">
            <span className="row-icon" data-tone="purple">
              <Icon name="clock" />
            </span>
            <Select
              inline
              searchable
              label={t("menuZone")}
              value={profile.timeZone}
              options={zones.map((zone) => ({ value: zone, label: zone }))}
              onChange={(timeZone) => onProfile({ timeZone })}
            />
          </div>
        </div>
      </Group>
      <Group title={t("menuConnectionsTitle")}>
        <ChatConnections offline={offline} />
      </Group>
      <Group title={t("starterFoods")}>
        <StarterPack onConfirm={onStarterPack} />
      </Group>
      <Group title={t("account")}>
        <AccountTools
          user={user}
          timeZone={profile.timeZone}
          disabled={offline || signingOut}
          finishPending={() => waitForPendingWrites(database)}
          onDeleted={() => onSignOut(true)}
          signOut={
            leaving ? (
              <div className="row stack delete-confirm">
                <p role={leaving === "unsynced" ? "alert" : undefined}>
                  {t(
                    leaving === "unsynced"
                      ? "unsyncedSignOut"
                      : "signOutConfirm",
                  )}
                </p>
                {signingOut && (
                  <output className="muted">{t("authWorking")}</output>
                )}
                <div className="actions">
                  <button
                    className="danger"
                    type="button"
                    disabled={offline || signingOut}
                    onClick={() => signOut(leaving === "unsynced")}
                  >
                    {t(leaving === "unsynced" ? "signOutAnyway" : "signOut")}
                  </button>
                  <button
                    className="secondary"
                    type="button"
                    disabled={signingOut}
                    onClick={() => setLeaving(undefined)}
                  >
                    {t("cancel")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="row row-button destructive"
                disabled={offline || signingOut}
                onClick={() => setLeaving("confirm")}
              >
                <span className="row-icon" data-tone="red">
                  <Icon name="logout" />
                </span>
                <span className="row-label">{t("signOut")}</span>
              </button>
            )
          }
        />
        {offline && <p className="group-footer">{t("signOutWait")}</p>}
      </Group>
      <Group title={t("helpAndLegal")}>
        <DocumentLinks fromSettings />
      </Group>
    </div>
  );
}
