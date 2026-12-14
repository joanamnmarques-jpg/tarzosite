import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { needsAnswer, onConsentChange, readChoice, saveChoices } from "@/lib/consent";
import { Switch } from "@/components/ui/switch";

const PURPOSES = ["analytics"] as const;
const OPEN_EVENT = "tarzo:open-cookie-settings";

/** Opens the cookie settings panel from anywhere in the app, without clearing storage or reloading. */
export const openCookieSettings = () => {
  window.dispatchEvent(new Event(OPEN_EVENT));
};

const CHOICE_BUTTON =
  "flex-1 rounded-md border border-border bg-secondary px-4 py-2.5 text-sm font-medium text-secondary-foreground transition-colors hover:bg-muted";
const SAVE_BUTTON =
  "rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90";
const QUIET_BUTTON =
  "mt-4 text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground";

const CookieBanner = () => {
  const [needed, setNeeded] = useState(false);
  const [requested, setRequested] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [analyticsOn, setAnalyticsOn] = useState(false);
  const [gpc, setGpc] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const onPolicyPage = pathname === "/privacidade";

  const showSettings = settingsOpen || requested;
  const showChoice = needed && !showSettings;
  const open = showSettings || showChoice;

  useEffect(() => {
    let active = true;
    const check = () =>
      needsAnswer([...PURPOSES]).then((value) => {
        if (active) setNeeded(value);
      });
    check();
    const onOpen = () => {
      setRequested(true);
      setSettingsOpen(true);
    };
    const unsubscribe = onConsentChange(check);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    if (!showSettings) return;
    setAnalyticsOn(readChoice("analytics") === "granted");
    setGpc((navigator as unknown as { globalPrivacyControl?: boolean }).globalPrivacyControl === true);
  }, [showSettings]);

  // Blocking mode: dim the page, lock scrolling, keep focus inside the dialog.
  useEffect(() => {
    if (!open || onPolicyPage) return;
    const root = document.getElementById("root");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root?.setAttribute("inert", "");
    dialogRef.current?.querySelector<HTMLElement>("button, a[href]")?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])",
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      root?.removeAttribute("inert");
    };
  }, [open, onPolicyPage]);

  // On the policy page the banner is a plain bottom panel that must never cover the text.
  useEffect(() => {
    if (!open || !onPolicyPage) return;
    const panel = panelRef.current;
    if (!panel) return;
    const apply = () => {
      document.body.style.paddingBottom = `${panel.offsetHeight + 32}px`;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(panel);
    return () => {
      observer.disconnect();
      document.body.style.paddingBottom = "";
    };
  }, [open, onPolicyPage]);

  if (!open) return null;

  const choose = (choice: "granted" | "denied") => saveChoices({ analytics: choice });
  const closeSettings = () => {
    setSettingsOpen(false);
    setRequested(false);
  };
  const saveSettings = () => {
    saveChoices({ analytics: analyticsOn ? "granted" : "denied" });
    closeSettings();
  };

  const labelledBy = showSettings ? "cookie-settings-title" : "cookie-title";

  const body = showSettings ? (
    <>
      <h2 id="cookie-settings-title" className="font-display text-2xl text-foreground">
        Configurações de cookies
      </h2>
      {gpc && (
        <p className="mt-3 text-sm text-muted-foreground">
          O sinal de privacidade do seu navegador está ativo, por isso as opções abaixo estão desativadas.
        </p>
      )}
      <div className="mt-5 space-y-3">
        <div className="flex items-start justify-between gap-4 rounded-md border border-border bg-secondary/40 p-4">
          <div>
            <p className="text-sm font-medium text-foreground">Necessário</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Essenciais ao funcionamento do site. Sempre ativos.
            </p>
          </div>
          <span className="shrink-0 text-xs uppercase tracking-wide text-muted-foreground">Sempre ativo</span>
        </div>
        <div className="flex items-start justify-between gap-4 rounded-md border border-border bg-secondary/40 p-4">
          <div>
            <p className="text-sm font-medium text-foreground">Analytics</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Cookies do Google Analytics para contar visitas e perceber como o site é usado. Analytics, fornecido
              pelo Google Analytics.
            </p>
          </div>
          <Switch
            checked={analyticsOn}
            onCheckedChange={setAnalyticsOn}
            disabled={gpc}
            aria-label="Analytics"
          />
        </div>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Se rejeitar, continuamos a contar visitas sem o identificar.
      </p>
      <div className="mt-6">
        <button type="button" onClick={saveSettings} className={SAVE_BUTTON}>
          Guardar preferências
        </button>
      </div>
      <button type="button" onClick={closeSettings} className={QUIET_BUTTON}>
        Voltar
      </button>
    </>
  ) : (
    <>
      <h2 id="cookie-title" className="font-display text-2xl text-foreground">
        Cookies
      </h2>
      <p id="cookie-desc" className="mt-3 text-sm text-muted-foreground">
        Usamos cookies do Google Analytics para contar visitas e perceber como o site é usado, sem o identificar
        pessoalmente. Pode aceitar ou rejeitar.{" "}
        <Link to="/privacidade" className="text-primary underline underline-offset-4">
          Política de Privacidade
        </Link>
        .
      </p>
      <p className="mt-2 text-sm text-muted-foreground">Isto ajuda-nos a melhorar o site.</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => choose("denied")} className={CHOICE_BUTTON}>
          Rejeitar tudo
        </button>
        <button type="button" onClick={() => choose("granted")} className={CHOICE_BUTTON}>
          Aceitar tudo
        </button>
      </div>
      <button type="button" onClick={() => setSettingsOpen(true)} className={QUIET_BUTTON}>
        Configurações de cookies
      </button>
    </>
  );

  return createPortal(
    onPolicyPage ? (
      <div ref={panelRef} className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4">
        <div
          ref={dialogRef}
          role="dialog"
          aria-labelledby={labelledBy}
          className="mx-auto w-full max-w-2xl rounded-lg border border-border bg-card p-6 shadow-card"
        >
          {body}
        </div>
      </div>
    ) : (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/70" />
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          className="relative w-full max-w-lg rounded-lg border border-border bg-card p-6 shadow-card"
        >
          {body}
        </div>
      </div>
    ),
    document.body,
  );
};

export default CookieBanner;
