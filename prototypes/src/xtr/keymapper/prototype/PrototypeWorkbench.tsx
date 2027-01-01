import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, RotateCw, Smartphone, SlidersHorizontal, Tablet, RefreshCw, AppWindow, Play, XCircle } from "lucide-react";
import { deviceGroups, getDeviceById, type AndroidDevice } from "../../../../devices/index.mjs";
import { DevicePreview, type DeviceOrientation } from "./DevicePreview";
import type { LibraryScenario, PermissionState } from "../state/AppState";

type SimulatorState = Partial<PermissionState> & { libraryScenario: LibraryScenario };
type AppPickerOutcome = "success" | "partial" | "empty" | "failure";

interface AppPickerTestConfig {
  discoveryDurationMs: number;
  skeletonThresholdMs: number;
  minimumFeedbackEnabled: boolean;
  minimumFeedbackMs: number;
  forceSkeleton: boolean;
  reducedMotion: boolean;
  outcome: AppPickerOutcome;
}

interface SavedDevicePreview {
  version: 1;
  deviceId: string;
  orientation: DeviceOrientation;
  customViewport?: { width: number; height: number };
}

const DEFAULT_SIMULATOR: SimulatorState = {
  libraryScenario: "empty",
  androidApi: 35,
  rootAccess: true,
  shizukuInstalled: false,
  shizukuRunning: false,
  shizukuAuthorized: false,
  overlay: false,
  notifications: null,
  allFiles: false,
  logSinkAvailable: true
};

const DEFAULT_PICKER_CONFIG: AppPickerTestConfig = {
  discoveryDurationMs: 150,
  skeletonThresholdMs: 180,
  minimumFeedbackEnabled: false,
  minimumFeedbackMs: 350,
  forceSkeleton: false,
  reducedMotion: false,
  outcome: "success"
};

const SIMULATOR_STORAGE_KEY = "xtmapper-next-workbench-v1";
const DEVICE_STORAGE_KEY = "xtmapper.device-preview.state.v1";

function loadSimulatorState(): SimulatorState {
  try {
    const stored = localStorage.getItem(SIMULATOR_STORAGE_KEY);
    return stored ? { ...DEFAULT_SIMULATOR, ...JSON.parse(stored) } : DEFAULT_SIMULATOR;
  } catch {
    return DEFAULT_SIMULATOR;
  }
}

function loadDevicePreview(): SavedDevicePreview {
  try {
    const stored = JSON.parse(localStorage.getItem(DEVICE_STORAGE_KEY) || "null") as SavedDevicePreview | null;
    if (stored?.version === 1 &&
        (stored.orientation === "portrait" || stored.orientation === "landscape")) {
      if (stored.deviceId === "custom" &&
          Number.isInteger(stored.customViewport?.width) &&
          Number.isInteger(stored.customViewport?.height) &&
          (stored.customViewport?.width ?? 0) >= 280 &&
          (stored.customViewport?.width ?? 0) <= 1600 &&
          (stored.customViewport?.height ?? 0) >= 400 &&
          (stored.customViewport?.height ?? 0) <= 2400) {
        const width = stored.customViewport!.width;
        const height = stored.customViewport!.height;
        return {
          ...stored,
          customViewport: width <= height ? { width, height } : { width: height, height: width }
        };
      }
      if (stored.deviceId !== "custom" && getDeviceById(stored.deviceId)) {
        return { version: 1, deviceId: stored.deviceId, orientation: stored.orientation };
      }
    }
  } catch {
    // Corrupt or blocked local storage falls back to the canonical preview device.
  }
  return { version: 1, deviceId: "google-pixel-10-pro", orientation: "portrait" };
}

function createCustomDevice(viewport: { width: number; height: number }): AndroidDevice {
  const type = Math.min(viewport.width, viewport.height) >= 600 ? "tablet" : "phone";
  return {
    id: "custom",
    name: "Custom Android viewport",
    type,
    viewport,
    frame: { renderer: "mockup", padding: type === "tablet" ? 12 : 9 }
  };
}

export function PrototypeWorkbench() {
  const [simulator, setSimulator] = useState<SimulatorState>(loadSimulatorState);
  const [savedPreview, setSavedPreview] = useState<SavedDevicePreview>(loadDevicePreview);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [stageSize, setStageSize] = useState({ width: 820, height: 720 });
  const [appPickerConfig, setAppPickerConfig] = useState(DEFAULT_PICKER_CONFIG);
  const [appPickerStatus, setAppPickerStatus] = useState("Ready. Open the App Picker in the device preview.");
  const [appPickerPhase, setAppPickerPhase] = useState("idle");
  const [browserNotification, setBrowserNotification] = useState("Checking…");
  const [storageStatus, setStorageStatus] = useState("Checking…");
  const frameRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const device = useMemo(() => {
    if (savedPreview.deviceId === "custom" && savedPreview.customViewport) {
      return createCustomDevice(savedPreview.customViewport);
    }
    return getDeviceById(savedPreview.deviceId) ?? getDeviceById("google-pixel-10-pro") ?? deviceGroups[0]!.devices[0]!;
  }, [savedPreview]);
  const orientation = savedPreview.orientation;
  const viewport = useMemo(() => {
    const base = device.viewport;
    return orientation === "landscape"
      ? { width: base.height, height: base.width }
      : { width: base.width, height: base.height };
  }, [device, orientation]);

  useEffect(() => {
    try {
      localStorage.setItem(SIMULATOR_STORAGE_KEY, JSON.stringify(simulator));
    } catch {
      // The workbench remains usable without persistent browser storage.
    }
  }, [simulator]);

  useEffect(() => {
    try {
      localStorage.setItem(DEVICE_STORAGE_KEY, JSON.stringify(savedPreview));
    } catch {
      // Device controls remain functional if storage is blocked.
    }
  }, [savedPreview]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const updateSize = () => {
      const rect = stage.getBoundingClientRect();
      setStageSize(current =>
        Math.abs(current.width - rect.width) < 1 && Math.abs(current.height - rect.height) < 1
          ? current
          : { width: rect.width, height: rect.height }
      );
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(stage);
    window.addEventListener("resize", updateSize, { passive: true });
    window.visualViewport?.addEventListener("resize", updateSize, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateSize);
      window.visualViewport?.removeEventListener("resize", updateSize);
    };
  }, [settingsOpen]);

  const sendToFrame = useCallback((message: Record<string, unknown>) => {
    frameRef.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);

  const sendPickerControl = useCallback((action: string, extra: Record<string, unknown> = {}) => {
    sendToFrame({ type: "xtmapper-app-picker-test-control", action, ...extra });
  }, [sendToFrame]);

  useEffect(() => {
    sendToFrame({ type: "xtmapper-next-control", state: simulator });
  }, [simulator, sendToFrame]);

  useEffect(() => {
    sendPickerControl("configure", { config: appPickerConfig });
  }, [appPickerConfig, sendPickerControl]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let activePointerId: number | null = null;

    const cancelChildGesture = (reason: string) => {
      if (activePointerId === null) return;
      frame.contentWindow?.postMessage({
        type: "xtmapper-touch-cancel",
        pointerId: activePointerId,
        reason
      }, window.location.origin);
      activePointerId = null;
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; pointerId?: number; phase?: string; message?: string; durationMs?: number } | null;
      if (data?.type === "xtmapper-touch-gesture-start" && Number.isInteger(data.pointerId)) {
        activePointerId = data.pointerId as number;
      } else if ((data?.type === "xtmapper-touch-gesture-end" || data?.type === "xtmapper-touch-gesture-cancelled") &&
                 data.pointerId === activePointerId) {
        activePointerId = null;
      } else if (data?.type === "xtmapper-app-picker-state") {
        setAppPickerPhase(data.phase || "unknown");
        const details = [
          data.phase?.replaceAll("-", " "),
          Number.isFinite(data.durationMs) ? String(data.durationMs) + " ms" : "",
          data.message || ""
        ].filter(Boolean);
        setAppPickerStatus(details.join(" · ") || "App Picker state updated.");
      }
    };
    const onFrameLeave = () => cancelChildGesture("pointer-left-preview-frame");
    const onPointerCancel = () => cancelChildGesture("parent-pointer-cancel");
    const onBlur = () => cancelChildGesture("workbench-window-blur");
    const onVisibility = () => { if (document.hidden) cancelChildGesture("workbench-hidden"); };
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerId !== activePointerId) return;
      const rect = frame.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) {
        cancelChildGesture("released-outside-preview-frame");
      }
    };

    window.addEventListener("message", onMessage);
    frame.addEventListener("pointerleave", onFrameLeave);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerCancel, true);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelChildGesture("workbench-unmounted");
      window.removeEventListener("message", onMessage);
      frame.removeEventListener("pointerleave", onFrameLeave);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerCancel, true);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!("Notification" in window)) {
      setBrowserNotification("Unsupported");
      return;
    }
    setBrowserNotification(Notification.permission);
  }, []);

  const update = (patch: Partial<SimulatorState>) => setSimulator(current => ({ ...current, ...patch }));
  const reset = () => {
    setSimulator(DEFAULT_SIMULATOR);
    setAppPickerConfig(DEFAULT_PICKER_CONFIG);
    sendPickerControl("close");
  };

  const setDevice = (id: string) => {
    if (id === "custom") {
      const widthValue = window.prompt("Viewport width in CSS pixels", String(viewport.width));
      if (widthValue === null) return;
      const width = Number(widthValue);
      const heightValue = window.prompt("Viewport height in CSS pixels", String(viewport.height));
      if (heightValue === null) return;
      const height = Number(heightValue);
      if (!Number.isInteger(width) || width < 280 || width > 1600 ||
          !Number.isInteger(height) || height < 400 || height > 2400) {
        window.alert("Enter a width from 280–1600 and height from 400–2400 CSS pixels.");
        return;
      }
      const orientation = width > height ? "landscape" : "portrait";
      const customViewport = orientation === "landscape"
        ? { width: height, height: width }
        : { width, height };
      setSavedPreview({
        version: 1,
        deviceId: "custom",
        orientation,
        customViewport
      });
      return;
    }
    setSavedPreview(current => ({
      version: 1,
      deviceId: id,
      orientation: current.orientation
    }));
  };

  const rotate = () => setSavedPreview(current => ({
    ...current,
    orientation: current.orientation === "portrait" ? "landscape" : "portrait"
  }));

  const requestNotifications = async () => {
    if (!( "Notification" in window)) {
      setBrowserNotification("Unsupported");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setBrowserNotification(permission);
    } catch {
      setBrowserNotification("Unavailable");
    }
  };

  const requestPersistentStorage = async () => {
    try {
      if (!navigator.storage?.persist) {
        setStorageStatus("Unsupported");
        return;
      }
      const persisted = await navigator.storage.persist();
      setStorageStatus(persisted ? "Persistent" : "Not granted");
    } catch {
      setStorageStatus("Unavailable");
    }
  };

  const testConfigNumber = (key: "discoveryDurationMs" | "skeletonThresholdMs" | "minimumFeedbackMs", value: string) => {
    const number = Math.min(10000, Math.max(0, Number(value) || 0));
    setAppPickerConfig(current => ({ ...current, [key]: number }));
  };

  return (
    <div className="workbench">
      <header className="workbench-header">
        <div className="brand-mark">X</div>
        <div className="brand-copy"><strong>XtMapper Workbench</strong><span>Responsive browser prototype environment</span></div>
        <span className="spacer" />
        <a className="button text" href="./legacy/index.html" target="_blank" rel="noreferrer">Legacy Workbench <ExternalLink size={14} /></a>
        <button className="button" type="button" onClick={() => setSettingsOpen(open => !open)}><SlidersHorizontal size={16} /> Controls</button>
      </header>

      <div className="workbench-layout">
        <main className="device-preview-panel">
          <div className="preview-toolbar">
            <div><strong>Device preview</strong><span>{device.name} · interactive Main Activity</span></div>
            <div className="row">
              <label className="device-select">
                {device.type === "tablet" ? <Tablet size={16} /> : <Smartphone size={16} />}
                <select value={savedPreview.deviceId} onChange={event => setDevice(event.target.value)} aria-label="Preview device">
                  {deviceGroups.map(group => (
                    <optgroup key={group.id} label={group.label}>
                      {group.devices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </optgroup>
                  ))}
                  <option value="custom">Custom viewport…</option>
                </select>
              </label>
              <button className={"icon-button " + (orientation === "landscape" ? "selected" : "")} type="button" onClick={rotate} title="Rotate device" aria-label="Rotate device"><RotateCw size={18} /></button>
            </div>
          </div>

          <div className="wb-preview-stage" ref={stageRef} data-testid="preview-stage">
            <DevicePreview
              device={device}
              viewport={viewport}
              orientation={orientation}
              stageSize={stageSize}
              iframeRef={frameRef}
              onFrameLoad={() => {
                sendToFrame({ type: "xtmapper-next-control", state: simulator });
                sendPickerControl("configure", { config: appPickerConfig });
              }}
            />
            <div className="wb-preview-dimensions">{viewport.width} × {viewport.height} CSS px · {orientation} · {Math.round(Math.min(
              1,
              Math.max(1, stageSize.width - 54) / (orientation === "landscape" ? viewport.height : viewport.width),
              Math.max(1, stageSize.height - 82) / (orientation === "landscape" ? viewport.width : viewport.height)
            ) * 100)}% scale</div>
          </div>

          <div className="preview-footer">
            <span className="pill success">Live interaction</span>
            <span className="muted">Drag inside the screen to test touch scrolling. Android-only APIs remain simulated.</span>
            {device.mockup && <a className="muted wb-frame-source" href={device.mockup.sourcePageUrl} target="_blank" rel="noreferrer">Device frame source · Mobile FIRST</a>}
          </div>
        </main>

        {settingsOpen && (
          <aside className="workbench-controls">
            <div className="controls-heading"><div><div className="eyebrow">SIMULATION</div><h2>Prototype controls</h2></div><button className="icon-button" type="button" onClick={reset} title="Reset simulation"><RefreshCw size={16} /></button></div>

            <section className="control-group">
              <h3>Profile library</h3>
              <select className="field" value={simulator.libraryScenario} onChange={event => update({ libraryScenario: event.target.value as LibraryScenario })}>
                <option value="samples">Sample profiles</option><option value="empty">No profiles · first launch</option><option value="current">Current profiles</option>
              </select>
            </section>

            <section className="control-group">
              <h3>Android device</h3>
              <select className="field" value={simulator.androidApi} onChange={event => update({ androidApi: Number(event.target.value) })}>
                {Array.from({ length: 8 }, (_, index) => 29 + index).map(api => <option key={api} value={api}>Android API {api}</option>)}
              </select>
              <small className="muted">Virtual Desktop requires API 31 or newer. Notifications access is available from API 33.</small>
            </section>

            <section className="control-group">
              <h3>Input access · simulated</h3>
              <label className="toggle-row"><span>Root access</span><input type="checkbox" checked={Boolean(simulator.rootAccess)} onChange={event => update({ rootAccess: event.target.checked })} /></label>
              <label className="toggle-row"><span>Shizuku installed</span><input type="checkbox" checked={Boolean(simulator.shizukuInstalled)} onChange={event => update({ shizukuInstalled: event.target.checked })} /></label>
              <label className="toggle-row"><span>Shizuku running</span><input type="checkbox" checked={Boolean(simulator.shizukuRunning)} onChange={event => update({ shizukuRunning: event.target.checked })} /></label>
              <label className="toggle-row"><span>XtMapper authorised</span><input type="checkbox" checked={Boolean(simulator.shizukuAuthorized)} onChange={event => update({ shizukuAuthorized: event.target.checked })} /></label>
            </section>

            <section className="control-group">
              <h3>Android permissions · simulated</h3>
              <label className="toggle-row"><span>Display over other apps</span><input type="checkbox" checked={Boolean(simulator.overlay)} onChange={event => update({ overlay: event.target.checked })} /></label>
              <label className="toggle-row"><span>Notifications</span><input type="checkbox" checked={simulator.notifications === true} onChange={event => update({ notifications: event.target.checked })} /></label>
              <label className="toggle-row"><span>All files access</span><input type="checkbox" checked={Boolean(simulator.allFiles)} onChange={event => update({ allFiles: event.target.checked })} /></label>
              <label className="toggle-row"><span>Persistent log sink</span><input type="checkbox" checked={Boolean(simulator.logSinkAvailable)} onChange={event => update({ logSinkAvailable: event.target.checked })} /></label>
            </section>

            <section className="control-group">
              <h3>App Picker · asynchronous states</h3>
              <label className="control-field">Discovery duration
                <select className="field" value={appPickerConfig.discoveryDurationMs} onChange={event => testConfigNumber("discoveryDurationMs", event.target.value)}>
                  <option value={0}>Instant · 0 ms</option><option value={50}>50 ms</option><option value={100}>100 ms</option><option value={150}>150 ms</option><option value={300}>300 ms</option><option value={500}>500 ms</option><option value={1000}>1 second</option><option value={2000}>2 seconds</option>
                </select>
              </label>
              <label className="control-field">Skeleton threshold (ms)
                <input className="field" type="number" min="0" max="3000" step="10" value={appPickerConfig.skeletonThresholdMs} onChange={event => testConfigNumber("skeletonThresholdMs", event.target.value)} />
              </label>
              <label className="control-field">Discovery outcome
                <select className="field" value={appPickerConfig.outcome} onChange={event => setAppPickerConfig(current => ({ ...current, outcome: event.target.value as AppPickerOutcome }))}>
                  <option value="success">Success · all catalog apps</option><option value="partial">Partial · first 3</option><option value="empty">Empty · no apps</option><option value="failure">Failure · simulate error</option>
                </select>
              </label>
              <label className="toggle-row"><span>Minimum feedback time</span><input type="checkbox" checked={appPickerConfig.minimumFeedbackEnabled} onChange={event => setAppPickerConfig(current => ({ ...current, minimumFeedbackEnabled: event.target.checked }))} /></label>
              <label className="control-field">Minimum feedback (ms)
                <input className="field" type="number" min="0" max="3000" step="10" value={appPickerConfig.minimumFeedbackMs} onChange={event => testConfigNumber("minimumFeedbackMs", event.target.value)} />
              </label>
              <label className="toggle-row"><span>Force skeleton for inspection</span><input type="checkbox" checked={appPickerConfig.forceSkeleton} onChange={event => setAppPickerConfig(current => ({ ...current, forceSkeleton: event.target.checked }))} /></label>
              <label className="toggle-row"><span>Reduced motion simulation</span><input type="checkbox" checked={appPickerConfig.reducedMotion} onChange={event => setAppPickerConfig(current => ({ ...current, reducedMotion: event.target.checked }))} /></label>
              <div className="button-row">
                <button className="button primary" type="button" onClick={() => sendPickerControl("open")}><Play size={14} /> Open picker</button>
                <button className="button" type="button" onClick={() => sendPickerControl("retry")}>Retry</button>
              </div>
              <div className="button-row">
                <button className="button" type="button" onClick={() => sendPickerControl("cancel")}>Cancel</button>
                <button className="button" type="button" onClick={() => sendPickerControl("close")}><XCircle size={14} /> Close</button>
              </div>
              <div className="app-picker-test-status" role="status">
                <span className="pill">{appPickerPhase}</span><span>{appPickerStatus}</span>
              </div>
            </section>

            <section className="control-group">
              <h3>Browser capabilities · real</h3>
              <div className="capability-status"><span>Notifications</span><strong>{browserNotification}</strong></div>
              <button className="button" type="button" disabled={!("Notification" in window)} onClick={() => void requestNotifications()}>Request browser notifications</button>
              <div className="capability-status"><span>Persistent storage</span><strong>{storageStatus}</strong></div>
              <button className="button" type="button" disabled={!navigator.storage?.persist} onClick={() => void requestPersistentStorage()}>Request persistent storage</button>
              <small className="muted">Browser permissions are real and separate from simulated Android permissions.</small>
            </section>
            <p className="controls-footnote">Changes are saved in this browser. Root, Shizuku, Android permissions and service access are simulated.</p>
          </aside>
        )}
      </div>
    </div>
  );
}
