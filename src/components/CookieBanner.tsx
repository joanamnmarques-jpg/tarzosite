import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { Cookie, Lock, Settings2 } from "lucide-react";
import { needsAnswer, onConsentChange, readChoice, saveChoices } from "@/lib/consent";
import { Switch } from "@/components/ui/switch";

const PURPOSES = ["analytics"] as const;
const OPEN_EVENT = "tarzo:open-cookie-settings";

/** Opens the cookie settings panel from anywhere in the app, without clearing storage or reloading. */
export const openCookieSettings = () => {
  window.dispatchEvent(new Event(OPEN_EVENT));
};

const CARD =
  "relative w-full overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card";
const GLOW =
  "pointer-events-none absolute -top-28 left-1/2 h-56 w-80 -translate-x-1/2 rounded-full bg-gradient-blue opacity-25 blur-3xl";
const ACCENT = "pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-blue";
const BADGE =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-blue text-primary-foreground";

const CHOICE_BUTTON =
  "flex-1 rounded-lg border border-border bg-secondary px-5 py-3 text-sm font-medium text-secondary-foreground transition-colors hover:border-primary/60 hover:bg-muted";
const ACCEPT_BUTTON =
  "flex-1 rounded-lg bg-gradient-blue px-5 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90";
const SAVE_BUTTON =
  "rounded-lg bg-gradient-blue px-5 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90";
const QUIET_BUTTON =
  "mt-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground";

const ROW =
  "flex items-start justify-between gap-4 rounded-xl border border-border/70 bg-secondary/40 p-4 transition-colors hover:border-border";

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
      <div className={GLOW} />
      <div className={ACCENT} />
      <div className="relative p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <span className={BADGE}>
            <Settings2 className="h-5 w-5" />
          </span>
          <div>
            <h2 id="cookie-settings-title" className="font-display text-3xl leading-none tracking-wide text-foreground">
              Configurações de cookies
            </h2>
            <p className="mt-1.5 text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Escolha o que autoriza
            </p>
          </div>
        </div>

        {gpc && (
          <p className="mt-5 text-sm text-muted-foreground">
            O sinal de privacidade do seu navegador está ativo, por isso as opções abaixo estão desativadas.
          </p>
        )}

        <div className="mt-6 space-y-3">
          <div className={ROW}>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/60 text-muted-foreground">
                <Lock className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">Necessário</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Essenciais ao funcionamento do site. Sempre ativos.
                </p>
              </div>
            </div>
            <span className="mt-1 shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] uppercase tracking-wide text-muted-foreground">
              Sempre ativo
            </span>
          </div>

          <div className={ROW}>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/60 text-muted-foreground">
                <Cookie className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">Analytics</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Cookies do Google Analytics para contar visitas e perceber como o site é usado. Analytics,
                  fornecido pelo Google Analytics.
                </p>
              </div>
            </div>
            <Switch
              checked={analyticsOn}
              onCheckedChange={setAnalyticsOn}
              disabled={gpc}
              aria-label="Analytics"
              className="mt-1 shrink-0"
            />
          </div>
        </div>

        <p className="mt-5 text-sm text-muted-foreground">
          Se rejeitar, continuamos a contar visitas sem o identificar.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button type="button" onClick={saveSettings} className={SAVE_BUTTON}>
            Guardar preferências
          </button>
          <button type="button" onClick={closeSettings} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
            Voltar
          </button>
        </div>
      </div>
    </>
  ) : (
    <>
      <div className={GLOW} />
      <div className={ACCENT} />
      <div className="relative p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <span className={BADGE}>
            <Cookie className="h-5 w-5" />
          </span>
          <div>
            <h2 id="cookie-title" className="font-display text-3xl leading-none tracking-wide text-foreground">
              Cookies
            </h2>
            <p className="mt-1.5 text-xs uppercase tracking-[0.18em] text-muted-foreground">
              A sua escolha
            </p>
          </div>
        </div>

        <p id="cookie-desc" className="mt-5 text-sm leading-relaxed text-muted-foreground">
          Usamos cookies do Google Analytics para contar visitas e perceber como o site é usado, sem o identificar
          pessoalmente. Pode aceitar ou rejeitar.{" "}
          <Link to="/privacidade" className="text-primary underline underline-offset-4 hover:text-accent">
            Política de Privacidade
          </Link>
          .
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Isto ajuda-nos a melhorar o site.
        </p>

        <div className="mt-6 h-px bg-border/70" />

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={() => choose("denied")} className={CHOICE_BUTTON}>
            Rejeitar tudo
          </button>
          <button type="button" onClick={() => choose("granted")} className={ACCEPT_BUTTON}>
            Aceitar tudo
          </button>
        </div>

        <button type="button" onClick={() => setSettingsOpen(true)} className={QUIET_BUTTON}>
          <Settings2 className="h-4 w-4" />
          Configurações de cookies
        </button>
      </div>
    </>
  );

  return createPortal(
    onPolicyPage ? (
      <div ref={panelRef} className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4">
        <div
          ref={dialogRef}
          role="dialog"
          aria-labelledby={labelledBy}
          className={`${CARD} mx-auto max-w-2xl animate-fade-in`}
        >
          {body}
        </div>
      </div>
    ) : (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" />
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          className={`${CARD} max-w-lg animate-scale-in`}
        >
          {body}
        </div>
      </div>
    ),
    document.body,
  );
};

export default CookieBanner;
