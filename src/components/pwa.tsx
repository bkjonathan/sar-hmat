"use client";

import Image from "next/image";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
} from "react";
import { useOfflineShell } from "@/data/offline";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { Icon, Panel } from "./ui";

const installation = {
  ios: {
    label: "installIos",
    steps: ["installIosShare", "installIosHome", "installIosConfirm"],
  },
  android: {
    label: "installAndroid",
    steps: [
      "installAndroidMenu",
      "installAndroidHome",
      "installAndroidConfirm",
    ],
  },
  mac: {
    label: "installMac",
    steps: ["installMacSafari", "installMacDock", "installMacConfirm"],
  },
  desktop: {
    label: "installDesktop",
    steps: [
      "installDesktopPage",
      "installDesktopMenu",
      "installDesktopConfirm",
    ],
  },
} as const satisfies Record<
  string,
  { label: Message; steps: readonly Message[] }
>;

type Platform = keyof typeof installation;
type NativeInstallEvent = Event & {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
};
type InstallNavigator = Navigator & {
  standalone?: boolean;
  install?: () => Promise<unknown>;
};

const platforms = Object.keys(installation) as Platform[];
const suggestionKey = "sarhmat-install-suggestion-shown";

function currentPlatform(agent: string, touchPoints: number): Platform {
  if (
    /iPhone|iPad|iPod/i.test(agent) ||
    (/Macintosh/i.test(agent) && touchPoints > 1)
  )
    return "ios";
  if (/Android/i.test(agent)) return "android";
  if (
    /Macintosh/i.test(agent) &&
    /Safari/i.test(agent) &&
    !/Chrome|Chromium|Edg|Firefox|OPR/i.test(agent)
  )
    return "mac";
  return "desktop";
}

const PwaContext = createContext<{
  shell: ReturnType<typeof useOfflineShell>;
  canOffer: boolean;
  shouldSuggest: boolean;
  showInstall: () => void;
} | null>(null);

export function usePwa() {
  const context = useContext(PwaContext);
  if (!context) throw new Error("PwaProvider is missing");
  return context;
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const shell = useOfflineShell();
  const [platform, setPlatform] = useState<Platform>();
  const [standalone, setStandalone] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [seen, setSeen] = useState(true);
  const [visible, setVisible] = useState(false);
  const [webInstall, setWebInstall] = useState(false);
  const [prompt, setPrompt] = useState<NativeInstallEvent>();
  const canOffer = platform !== undefined && !standalone && !installed;
  const hasNativeInstall = webInstall || Boolean(prompt);

  useEffect(() => {
    const device = navigator as InstallNavigator;
    const mode = window.matchMedia(
      "(display-mode: standalone), (display-mode: window-controls-overlay)",
    );
    const readMode = () =>
      setStandalone(mode.matches || device.standalone === true);
    const capturePrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as NativeInstallEvent);
    };
    const finishInstall = () => {
      setInstalled(true);
      setPrompt(undefined);
      setVisible(false);
    };

    window.addEventListener("beforeinstallprompt", capturePrompt);
    window.addEventListener("appinstalled", finishInstall);
    mode.addEventListener("change", readMode);
    setPlatform(currentPlatform(device.userAgent, device.maxTouchPoints));
    setWebInstall(
      window.isSecureContext && typeof device.install === "function",
    );
    readMode();
    try {
      setSeen(localStorage.getItem(suggestionKey) === "yes");
    } catch {
      setSeen(false);
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", capturePrompt);
      window.removeEventListener("appinstalled", finishInstall);
      mode.removeEventListener("change", readMode);
    };
  }, []);

  const showInstall = useCallback(() => {
    setVisible(true);
    setSeen(true);
    try {
      localStorage.setItem(suggestionKey, "yes");
    } catch {
      // Remember the suggestion for this page if storage is unavailable.
    }
  }, []);

  async function install() {
    const device = navigator as InstallNavigator;
    let accepted = false;
    if (webInstall && device.install) {
      await device.install();
      accepted = true;
    } else if (prompt) {
      setPrompt(undefined);
      accepted = (await prompt.prompt()).outcome === "accepted";
    }
    if (accepted) {
      setInstalled(true);
      setVisible(false);
    }
  }

  return (
    <PwaContext
      value={{
        shell,
        canOffer,
        shouldSuggest:
          canOffer && !seen && (platform === "ios" || hasNativeInstall),
        showInstall,
      }}
    >
      {children}
      {visible && canOffer && platform && (
        <InstallDialog
          platform={platform}
          hasNativeInstall={hasNativeInstall}
          install={install}
          onClose={() => setVisible(false)}
        />
      )}
    </PwaContext>
  );
}

export function InstallButton({
  compact = false,
  suggest = false,
}: {
  compact?: boolean;
  suggest?: boolean;
}) {
  const { canOffer, shouldSuggest, showInstall } = usePwa();
  const { t } = useLanguage();

  useEffect(() => {
    if (!suggest || !shouldSuggest) return;
    const timer = window.setTimeout(() => {
      if (
        navigator.onLine &&
        document.visibilityState === "visible" &&
        document.activeElement === document.body &&
        !document.querySelector("dialog[open]")
      ) {
        showInstall();
      }
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [shouldSuggest, showInstall, suggest]);

  if (!canOffer) return null;
  return (
    <button
      type="button"
      className={compact ? "link-button account-install" : "secondary"}
      aria-haspopup="dialog"
      onClick={showInstall}
    >
      <Icon name="install" />
      {t("installApp")}
    </button>
  );
}

function InstallDialog({
  platform,
  hasNativeInstall,
  install,
  onClose,
}: {
  platform: Platform;
  hasNativeInstall: boolean;
  install: () => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState(platform);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = useId();
  const showNative =
    hasNativeInstall &&
    (platform === "android" || platform === "desktop") &&
    selected === platform;

  async function submit() {
    setWorking(true);
    setFailed(false);
    try {
      await install();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setFailed(true);
      }
    } finally {
      setWorking(false);
    }
  }

  return (
    <Panel
      title={t("installTitle")}
      className="install-dialog"
      onClose={onClose}
    >
      <div className="panel-body stack">
        <div className="install-intro">
          <Image
            src="/app-icon-192.png"
            alt=""
            width={64}
            height={64}
            unoptimized
          />
          <p>{t("installBenefit")}</p>
        </div>
        <fieldset className="install-platforms">
          <legend>{t("installDevice")}</legend>
          <div className="install-options">
            {platforms.map((option) => (
              <label key={option}>
                <input
                  type="radio"
                  name={name}
                  value={option}
                  checked={selected === option}
                  onChange={() => {
                    setSelected(option);
                    setFailed(false);
                  }}
                />
                <span>{t(installation[option].label)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <ol className="install-steps">
          {installation[selected].steps.map((step) => (
            <li key={step}>{t(step)}</li>
          ))}
        </ol>
        {failed && (
          <output className="error">{t("installPromptFailed")}</output>
        )}
      </div>
      <footer className="panel-footer actions">
        <button type="button" className="secondary" onClick={onClose}>
          {t("installLater")}
        </button>
        {(showNative || working) && (
          <button
            type="button"
            className="primary"
            disabled={working}
            onClick={() => void submit()}
          >
            <Icon name="install" />
            {t("installNow")}
          </button>
        )}
      </footer>
    </Panel>
  );
}
