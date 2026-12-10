"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { callFunction } from "@/data/call-function";
import { useLanguage } from "@/i18n/language";

/** Replaces a blank screen after a rendering error and reports it once. */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  reported = false;

  static getDerivedStateFromError() {
    return { failed: true };
  }

  // A link may have caused the crash. Going somewhere else tries again.
  retry = () => {
    if (this.state.failed) this.setState({ failed: false });
  };

  componentDidMount() {
    window.addEventListener("hashchange", this.retry);
  }

  componentWillUnmount() {
    window.removeEventListener("hashchange", this.retry);
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (this.reported) return;
    this.reported = true;
    // Sign-in is required server side; signed-out crashes are only logged locally.
    console.error(error, info.componentStack);
    void callFunction(
      "reportClientError",
      {
        message: String(error?.message ?? error).slice(0, 500),
        stack: `${error?.stack ?? ""}\n${info.componentStack ?? ""}`.slice(
          0,
          4000,
        ),
        view: window.location.hash.slice(0, 100),
      },
      10000,
    ).catch(() => {});
  }

  render() {
    return this.state.failed ? <CrashScreen /> : this.props.children;
  }
}

function CrashScreen() {
  const { t } = useLanguage();
  return (
    <main className="account-frame">
      <div className="launch-splash" role="alert">
        <strong>{t("crashTitle")}</strong>
        <p>{t("crashDetail")}</p>
        <button
          type="button"
          className="primary"
          onClick={() => {
            // Reload on Today, so a bad link cannot crash the app again.
            window.history.replaceState(
              null,
              "",
              `${window.location.pathname}${window.location.search}#today`,
            );
            window.location.reload();
          }}
        >
          {t("reloadApp")}
        </button>
      </div>
    </main>
  );
}
