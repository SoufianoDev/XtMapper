import { useEffect, useMemo, useState } from "react";
import { Search, X, RotateCw } from "lucide-react";
import { APP_CATALOG, type LaunchableApp } from "../data/AppCatalog";
import type { AppProfile } from "../data/models/AppProfile";

export type AppPickerOutcome = "success" | "partial" | "empty" | "failure";

export interface AppPickerTestConfig {
  discoveryDurationMs: number;
  skeletonThresholdMs: number;
  minimumFeedbackEnabled: boolean;
  minimumFeedbackMs: number;
  forceSkeleton: boolean;
  reducedMotion: boolean;
  outcome: AppPickerOutcome;
}

interface AppPickerDialogProps {
  title: string;
  onSelect: (app: LaunchableApp) => void;
  onClose: () => void;
  config: AppPickerTestConfig;
  retryToken: number;
  onRetry: () => void;
  profiles: AppProfile[];
  profileId?: string;
}

function publishState(phase: string, details: Record<string, unknown> = {}) {
  if (window.parent === window) return;
  window.parent.postMessage({
    type: "xtmapper-app-picker-state",
    phase,
    ...details
  }, window.location.origin);
}

export function AppPickerDialog({ title, onSelect, onClose, config, retryToken, onRetry, profiles, profileId }: AppPickerDialogProps) {
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState<"loading" | "success" | "empty" | "error">("loading");
  const [skeletonVisible, setSkeletonVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const availableApps = useMemo(() => {
    const catalog = config.outcome === "partial"
      ? APP_CATALOG.slice(0, 3)
      : config.outcome === "empty" || config.outcome === "failure"
        ? []
        : APP_CATALOG;
    const assignedPackages = new Set(
      profiles
        .filter(profile => profile.id !== profileId)
        .map(profile => profile.packageName)
    );
    return catalog.filter(app => !assignedPackages.has(app.packageName));
  }, [profiles, profileId, config.outcome]);

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return availableApps.filter(app =>
      !normalized ||
      app.name.toLowerCase().includes(normalized) ||
      app.packageName.toLowerCase().includes(normalized)
    );
  }, [availableApps, query]);

  useEffect(() => {
    let active = true;
    let skeletonTimer = 0;
    let discoveryTimer = 0;
    let feedbackTimer = 0;
    const startedAt = performance.now();
    let skeletonShownAt = 0;
    let visibleSkeleton = config.forceSkeleton || config.minimumFeedbackEnabled;

    setPhase("loading");
    setSkeletonVisible(visibleSkeleton);
    setErrorMessage("");
    setQuery("");

    const showSkeleton = () => {
      if (!active || visibleSkeleton) return;
      visibleSkeleton = true;
      skeletonShownAt = performance.now();
      setSkeletonVisible(true);
      publishState("loading", { skeletonVisible: true, elapsedMs: Math.round(skeletonShownAt - startedAt) });
    };

    if (visibleSkeleton) {
      skeletonShownAt = startedAt;
      publishState("loading", { skeletonVisible: true, elapsedMs: 0 });
    } else if (config.discoveryDurationMs > config.skeletonThresholdMs) {
      skeletonTimer = window.setTimeout(showSkeleton, config.skeletonThresholdMs);
    }

    publishState("discovering", {
      discoveryDurationMs: config.discoveryDurationMs,
      skeletonThresholdMs: config.skeletonThresholdMs,
      minimumFeedbackEnabled: config.minimumFeedbackEnabled
    });

    discoveryTimer = window.setTimeout(() => {
      if (!active) return;
      const elapsed = performance.now() - startedAt;
      const minimumVisible = config.minimumFeedbackEnabled
        ? Math.max(0, config.minimumFeedbackMs)
        : 180;
      const skeletonAge = visibleSkeleton ? performance.now() - skeletonShownAt : minimumVisible;
      const remaining = visibleSkeleton ? Math.max(0, minimumVisible - skeletonAge) : 0;

      const finish = () => {
        if (!active) return;
        window.clearTimeout(skeletonTimer);
        if (config.outcome === "failure") {
          setPhase("error");
          setErrorMessage("Could not discover sample apps. Check the simulated error state and retry.");
          publishState("error", {
            message: "The simulated app discovery failed.",
            durationMs: Math.round(performance.now() - startedAt)
          });
          return;
        }
        const discoveredCount = config.outcome === "partial" ? 3 : config.outcome === "empty" ? 0 : APP_CATALOG.length;
        const availableCount = availableApps.length;
        setPhase(availableCount === 0 ? "empty" : "success");
        publishState(availableCount === 0 ? "empty" : "complete", {
          durationMs: Math.round(performance.now() - startedAt),
          skeletonVisible: visibleSkeleton,
          discoveredCount,
          availableCount
        });
      };

      if (remaining > 0) {
        feedbackTimer = window.setTimeout(finish, remaining);
      } else {
        finish();
      }
    }, Math.max(0, config.discoveryDurationMs));

    return () => {
      active = false;
      window.clearTimeout(skeletonTimer);
      window.clearTimeout(discoveryTimer);
      window.clearTimeout(feedbackTimer);
    };
  }, [config, retryToken, availableApps.length]);

  const isLoading = phase === "loading";
  const visibleResults = phase === "success" ? results : [];

  return (
    <div className="modal-scrim" role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className={"dialog-card app-picker-dialog" + (config.reducedMotion ? " app-picker-dialog--reduced-motion" : "")} role="dialog" aria-modal="true" aria-labelledby="app-picker-title">
        <header className="dialog-header">
          <div><div className="eyebrow">APPLICATION LIBRARY</div><h2 id="app-picker-title">{title}</h2></div>
          <button className="icon-button" type="button" aria-label="Close app picker" onClick={onClose}><X size={18} /></button>
        </header>
        <label className="search-field">
          <Search size={17} />
          <input aria-label="Search app name or package" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search app name or package" autoFocus disabled={isLoading} />
        </label>
        <p className="app-picker-phase" role="status" aria-live="polite">
          {isLoading ? (skeletonVisible ? "Discovering available apps…" : "Preparing app discovery…")
            : phase === "error" ? errorMessage
              : phase === "empty" ? (config.outcome === "empty" ? "No sample apps were discovered." : "All discovered apps are already linked to profiles.")
                : visibleResults.length + " available apps."}
        </p>
        <div className="app-picker-list" aria-busy={isLoading}>
          {isLoading && Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="app-picker-skeleton-row" aria-hidden="true">
              <span className="app-picker-skeleton-icon" />
              <span className="app-picker-skeleton-copy"><span /><span /></span>
            </div>
          ))}
          {!isLoading && phase === "error" && (
            <div className="app-picker-empty-state"><span>Discovery failed</span><button className="button" type="button" onClick={onRetry}><RotateCw size={14} /> Retry</button></div>
          )}
          {!isLoading && phase === "empty" && <div className="app-picker-empty-state">{config.outcome === "empty" ? "No apps are available in this simulated discovery result." : "Every discovered app is already linked to another profile."}</div>}
          {!isLoading && phase === "success" && visibleResults.map(app => (
            <button key={app.packageName} type="button" className="app-picker-row" onClick={() => onSelect(app)}>
              <img src={app.image} alt="" loading="lazy" decoding="async" />
              <span><strong>{app.name}</strong><small>{app.packageName}</small></span>
              <span className="spacer" /><span className="pill">Select</span>
            </button>
          ))}
          {!isLoading && phase === "success" && visibleResults.length === 0 && query.trim() && (
            <div className="app-picker-empty-state">No apps match this search.</div>
          )}
        </div>
        <footer className="dialog-footer">
          <span className="muted">{config.reducedMotion ? "Reduced motion test enabled" : "Interactive browser simulation"}</span>
          <button className="button" type="button" onClick={onClose}>Close</button>
        </footer>
      </section>
    </div>
  );
}
