import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, RotateCw, Smartphone, SlidersHorizontal, Tablet, RefreshCw } from "lucide-react";
import type { LibraryScenario, PermissionState } from "../state/AppState";

interface DevicePreset {
  id: string;
  name: string;
  width: number;
  height: number;
  type: "phone" | "tablet" | "foldable";
}

const DEVICES: DevicePreset[] = [
  { id: "galaxy-s26-ultra", name: "Samsung Galaxy S26 Ultra", width: 412, height: 891, type: "phone" },
  { id: "galaxy-a17", name: "Samsung Galaxy A17", width: 412, height: 892, type: "phone" },
  { id: "galaxy-s24", name: "Samsung Galaxy S24", width: 360, height: 780, type: "phone" },
  { id: "pixel-10", name: "Google Pixel 10", width: 412, height: 924, type: "phone" },
  { id: "pixel-8", name: "Google Pixel 8", width: 412, height: 915, type: "phone" },
  { id: "xiaomi-15", name: "Xiaomi 15", width: 393, height: 873, type: "phone" },
  { id: "fold-unfolded", name: "Galaxy Z Fold · unfolded", width: 768, height: 1076, type: "foldable" },
  { id: "tablet-10", name: "Android tablet · 10 inch", width: 800, height: 1280, type: "tablet" }
];

type SimulatorState = Partial<PermissionState> & { libraryScenario: LibraryScenario };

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

const SIMULATOR_STORAGE_KEY = "xtmapper-next-workbench-v1";

function loadSimulatorState(): SimulatorState {
  try {
    const stored = localStorage.getItem(SIMULATOR_STORAGE_KEY);
    return stored ? { ...DEFAULT_SIMULATOR, ...JSON.parse(stored) } : DEFAULT_SIMULATOR;
  } catch {
    return DEFAULT_SIMULATOR;
  }
}

export function PrototypeWorkbench() {
  const [simulator, setSimulator] = useState<SimulatorState>(loadSimulatorState);
  const [deviceId, setDeviceId] = useState(DEVICES[0]?.id ?? "galaxy-s26-ultra");
  const [landscape, setLandscape] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [scale, setScale] = useState(0.58);
  const [stageSize, setStageSize] = useState({ width: 800, height: 760 });
  const frameRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const device = useMemo(() => DEVICES.find(item => item.id === deviceId) ?? DEVICES[0] ?? { id: "fallback", name: "Generic Android device", width: 393, height: 852, type: "phone" as const }, [deviceId]);
  const viewport = landscape
    ? { width: device.height, height: device.width }
    : { width: device.width, height: device.height };

  useEffect(() => {
    try {
      localStorage.setItem(SIMULATOR_STORAGE_KEY, JSON.stringify(simulator));
    } catch {
      // The workbench remains usable without persistent browser storage.
    }
  }, [simulator]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (rect) setStageSize({ width: rect.width, height: rect.height });
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const availableWidth = Math.max(180, stageSize.width - 48);
    const availableHeight = Math.max(240, stageSize.height - 54);
    const nextScale = Math.min(availableWidth / viewport.width, availableHeight / viewport.height, 1);
    setScale(Math.max(0.18, nextScale));
  }, [stageSize, viewport.width, viewport.height]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame?.contentWindow) return;
    frame.contentWindow.postMessage({ type: "xtmapper-next-control", state: simulator }, window.location.origin);
  }, [simulator]);

  const update = (patch: Partial<SimulatorState>) => setSimulator(current => ({ ...current, ...patch }));
  const reset = () => setSimulator(DEFAULT_SIMULATOR);
  const browserApi = typeof navigator !== "undefined";
  const requestNotifications = async () => {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setSimulator(current => ({ ...current, notifications: result === "granted" }));
  };
  const requestPersistentStorage = async () => {
    const persisted = await navigator.storage?.persist?.();
    update({ logSinkAvailable: Boolean(persisted) });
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
            <div><strong>Device preview</strong><span>Live Main Activity render</span></div>
            <div className="row">
              <label className="device-select">
                {device.type === "tablet" ? <Tablet size={16} /> : <Smartphone size={16} />}
                <select value={deviceId} onChange={event => setDeviceId(event.target.value)} aria-label="Preview device">
                  {DEVICES.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <button className={"icon-button " + (landscape ? "selected" : "")} type="button" onClick={() => setLandscape(value => !value)} title="Rotate device" aria-label="Rotate device"><RotateCw size={18} /></button>
            </div>
          </div>
          <div className="preview-stage" ref={stageRef}>
            <div className={"device-frame " + device.type} style={{ width: viewport.width * scale + 20, height: viewport.height * scale + 20 }}>
              <div className="device-screen-clip" style={{ width: viewport.width, height: viewport.height, transform: "scale(" + scale + ")", transformOrigin: "top left" }}>
                <iframe
                  ref={frameRef}
                  src="./activities/MainActivity.html"
                  title="XtMapper Main Activity preview"
                  width={viewport.width}
                  height={viewport.height}
                  onLoad={() => frameRef.current?.contentWindow?.postMessage({ type: "xtmapper-next-control", state: simulator }, window.location.origin)}
                />
              </div>
            </div>
            <div className="preview-dimensions">{viewport.width} × {viewport.height} px · {Math.round(scale * 100)}% preview</div>
          </div>
          <div className="preview-footer">
            <span className="pill success">Live interaction</span>
            <span className="muted">The controls on the right modify the app simulation, not an Android device.</span>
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
              <h3>Browser capabilities · real</h3>
              <button className="button" type="button" disabled={!browserApi} onClick={() => void requestNotifications()}>Request browser notifications</button>
              <button className="button" type="button" disabled={!browserApi || !navigator.storage?.persist} onClick={() => void requestPersistentStorage()}>Request persistent storage</button>
              <small className="muted">These are browser permissions and are separate from simulated Android permissions.</small>
            </section>
            <p className="controls-footnote">Changes are saved in this browser. Root, Shizuku, Android permissions and service access are simulated.</p>
          </aside>
        )}
      </div>
    </div>
  );
}
