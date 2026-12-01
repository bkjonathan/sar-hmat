import type { User } from "firebase/auth";
import { useEffect, useState } from "react";
import { useLanguage } from "@/i18n/language";
import { Panel } from "./ui";

const permissions = {
  "menu:read": "menuReadPermission",
  "templates:read": "menuTemplatePermission",
  "menu:write": "menuWritePermission",
} as const;
type Scope = keyof typeof permissions;
type Request = { client: string; scopes: Scope[] };

async function consent(user: User, ticket: string, decision: string) {
  if (window.top !== window.self) throw new Error("Open Sar Hmat directly.");
  const response = await fetch("/menu-consent", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await user.getIdToken()}`,
    },
    body: JSON.stringify({ ticket, decision }),
  });
  if (!response.ok) throw new Error("Connection request unavailable.");
  return response.json();
}

export function MenuConsent({
  user,
  ticket,
  onClose,
}: {
  user: User;
  ticket: string;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [request, setRequest] = useState<Request>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    consent(user, ticket, "view").then(
      (details) => {
        if (active) setRequest(details);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [user, ticket]);
  async function decide(decision: string) {
    if (!request || busy) return;
    setBusy(true);
    try {
      const { redirect } = await consent(user, ticket, decision);
      window.location.replace(redirect);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return (
    <Panel title={t("menuConnect")} onClose={onClose}>
      <div className="panel-body stack">
        {failed ? (
          <p role="alert">{t("menuConnectFailed")}</p>
        ) : !request ? (
          <output>{t("menuLoading")}</output>
        ) : (
          <>
            <p>
              {t("menuAllowPrompt", {
                client: request.client,
                account: user.email ?? user.uid,
              })}
            </p>
            <ul>
              {request.scopes.map((scope) => (
                <li key={scope}>{t(permissions[scope])}</li>
              ))}
            </ul>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => void decide("allow")}
            >
              {t("menuAllow")}
            </button>
            {request.scopes.includes("menu:write") &&
              request.scopes.length > 1 && (
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => void decide("read")}
                >
                  {t("menuReadOnly")}
                </button>
              )}
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => void decide("deny")}
            >
              {t("cancel")}
            </button>
          </>
        )}
      </div>
    </Panel>
  );
}
