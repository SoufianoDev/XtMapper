import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AppWindow, BatteryFull, ChevronDown, Files, Maximize2, Minimize2, Monitor, MoreHorizontal, Power, Settings, Wifi, X } from "lucide-react";
import { APP_CATALOG, type LaunchableApp } from "../data/AppCatalog";
import type { AppProfile } from "../data/models/AppProfile";
import type { DesktopWindowState, WindowBounds } from "./DesktopWindowState";
import { bringWindowToFront, createDesktopWindow, toggleWindowMaximize } from "./DesktopWindowController";

interface VirtualDesktopActivityProps {
  profiles: AppProfile[];
  androidApi: number;
  onClose: () => void;
  onLog: (message: string, level?: "info" | "warning" | "error") => void;
  onEditProfile: (profile: AppProfile) => void;
  initialApp?: LaunchableApp | null;
}

interface WindowGesture {
  windowId: string;
  mode: "move" | "resize";
  pointerId: number;
  startX: number;
  startY: number;
  startBounds: WindowBounds;
}

const DEFAULT_WORKSPACE: WindowBounds = { x: 0, y: 0, width: 1100, height: 720 };

function clampWindowBounds(bounds: WindowBounds, workspace: WindowBounds): WindowBounds {
  const workspaceWidth = Math.max(1, workspace.width);
  const workspaceHeight = Math.max(1, workspace.height);
  const width = Math.max(Math.min(260, workspaceWidth), Math.min(workspaceWidth, bounds.width));
  const height = Math.max(Math.min(220, workspaceHeight), Math.min(workspaceHeight, bounds.height));
  return {
    x: Math.min(Math.max(0, workspaceWidth - width), Math.max(0, bounds.x)),
    y: Math.min(Math.max(0, workspaceHeight - height), Math.max(0, bounds.y)),
    width,
    height
  };
}

function sameBounds(left: WindowBounds, right: WindowBounds): boolean {
  return left.x === right.x &&
    left.y === right.y &&
    left.width === right.width &&
    left.height === right.height;
}

export function VirtualDesktopActivity({ profiles, androidApi, onClose, onLog, onEditProfile, initialApp = null }: VirtualDesktopActivityProps) {
  const [windows, setWindows] = useState<DesktopWindowState[]>([]);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [startMenuOpen, setStartMenuOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showAllTasks, setShowAllTasks] = useState(true);
  const [iconsOnly, setIconsOnly] = useState(false);
  const [wallpaper, setWallpaper] = useState("aurora");
  const [clock, setClock] = useState(() => new Date());
  const workspaceRef = useRef<HTMLDivElement>(null);
  const workspaceSize = useRef({ width: DEFAULT_WORKSPACE.width, height: DEFAULT_WORKSPACE.height });
  const gestureRef = useRef<WindowGesture | null>(null);
  const initialAppOpened = useRef(false);
  const gestureStarter = useRef<((event: ReactPointerEvent, item: DesktopWindowState, mode: "move" | "resize") => void) | null>(null);

  const supported = androidApi >= 31;
  const visibleWindows = useMemo(() => windows.filter(window => !window.minimized).sort((a, b) => a.zIndex - b.zIndex), [windows]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const element = workspaceRef.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      const bounds = entries[0]?.contentRect;
      if (!bounds) return;
      const size = {
        width: Math.max(1, bounds.width),
        height: Math.max(1, bounds.height)
      };
      workspaceSize.current = size;
      const workspace = { x: 0, y: 0, ...size };

      setWindows(current => {
        let changed = false;
        const next = current.map(window => {
          const nextBounds = window.maximized || window.fullscreen
            ? workspace
            : clampWindowBounds(window.bounds, workspace);
          const nextRestoreBounds = window.restoreBounds
            ? clampWindowBounds(window.restoreBounds, workspace)
            : null;
          if (sameBounds(window.bounds, nextBounds) &&
              (window.restoreBounds === null
                ? nextRestoreBounds === null
                : nextRestoreBounds !== null && sameBounds(window.restoreBounds, nextRestoreBounds))) {
            return window;
          }
          changed = true;
          return {
            ...window,
            bounds: nextBounds,
            restoreBounds: nextRestoreBounds
          };
        });
        return changed ? next : current;
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleMove = (event: PointerEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      const dx = event.clientX - gesture.startX;
      const dy = event.clientY - gesture.startY;
      setWindows(current => current.map(window => {
        if (window.id !== gesture.windowId) return window;
        if (gesture.mode === "move") {
          const maxX = Math.max(0, workspaceSize.current.width - 120);
          const maxY = Math.max(0, workspaceSize.current.height - 48);
          return {
            ...window,
            bounds: {
              ...window.bounds,
              x: Math.min(maxX, Math.max(0, gesture.startBounds.x + dx)),
              y: Math.min(maxY, Math.max(0, gesture.startBounds.y + dy))
            }
          };
        }
        return {
          ...window,
          bounds: {
            ...window.bounds,
            width: Math.max(Math.min(260, workspaceSize.current.width), Math.min(workspaceSize.current.width, gesture.startBounds.width + dx)),
            height: Math.max(Math.min(220, workspaceSize.current.height), Math.min(workspaceSize.current.height, gesture.startBounds.height + dy))
          }
        };
      }));
    };
    const handleUp = (event: PointerEvent) => {
      if (gestureRef.current?.pointerId !== event.pointerId) return;
      gestureRef.current = null;
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
    const beginGesture = (event: ReactPointerEvent, windowState: DesktopWindowState, mode: "move" | "resize") => {
      event.preventDefault();
      event.stopPropagation();
      setFocusedId(windowState.id);
      setWindows(current => bringWindowToFront(current, windowState.id));
      setStartMenuOpen(false);
      gestureRef.current = {
        windowId: windowState.id,
        mode,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startBounds: { ...windowState.bounds }
      };
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      globalThis.window.addEventListener("pointermove", handleMove);
      globalThis.window.addEventListener("pointerup", handleUp);
      globalThis.window.addEventListener("pointercancel", handleUp);
    };
    gestureStarter.current = beginGesture;
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, []);


  const focusWindow = (windowId: string) => {
    setFocusedId(windowId);
    setWindows(current => bringWindowToFront(current, windowId).map(window =>
      window.id === windowId ? window : { ...window, lastInput: "Input released after focus changed" }
    ));
    setStartMenuOpen(false);
  };

  const openApp = (app: typeof APP_CATALOG[number]) => {
    const existing = windows.find(window => window.packageName === app.packageName);
    if (existing) {
      focusWindow(existing.id);
      return;
    }
    const measuredWorkspace = workspaceRef.current?.getBoundingClientRect();
    if (measuredWorkspace && measuredWorkspace.width > 0 && measuredWorkspace.height > 0) {
      workspaceSize.current = {
        width: measuredWorkspace.width,
        height: measuredWorkspace.height
      };
    }
    const id = globalThis.crypto?.randomUUID?.() ?? "desktop-window-" + Date.now();
    const size = workspaceSize.current;
    const width = Math.max(1, Math.min(560, size.width - 24));
    const height = Math.max(1, Math.min(430, size.height - 72));
    const offset = (windows.length % 5) * 28;
    const maxX = Math.max(0, size.width - width);
    const maxY = Math.max(0, size.height - height);
    const x = Math.min(maxX, Math.max(0, (size.width - width) / 2 + offset));
    const y = Math.min(maxY, Math.max(0, (size.height - height) / 2 + offset));
    const assignedProfile = profiles.find(profile => profile.packageName === app.packageName && profile.enabled);
    const next = createDesktopWindow(
      id,
      { packageName: app.packageName, title: app.name, icon: app.image },
      { x, y, width, height },
      Math.max(0, ...windows.map(window => window.zIndex)) + 1,
      assignedProfile?.id ?? null
    );
    setWindows(current => [...current, next]);
    setFocusedId(id);
    setStartMenuOpen(false);
    onLog("Virtual Desktop: opened " + app.name);
  };

  useEffect(() => {
    if (!initialApp || initialAppOpened.current) return;
    initialAppOpened.current = true;
    openApp(initialApp);
  }, [initialApp]);

  const updateWindow = (windowId: string, patch: Partial<DesktopWindowState>) => {
    setWindows(current => current.map(window => window.id === windowId ? { ...window, ...patch } : window));
  };

  const closeWindow = (windowId: string) => {
    const item = windows.find(window => window.id === windowId);
    const remaining = windows.filter(window => window.id !== windowId);
    setWindows(remaining);
    if (focusedId === windowId) {
      const nextFocus = remaining.filter(window => !window.minimized).sort((a, b) => a.zIndex - b.zIndex).at(-1);
      setFocusedId(nextFocus?.id ?? null);
    }
    if (item) onLog("Virtual Desktop: closed " + item.title);
  };

  const minimizeWindow = (windowId: string) => {
    const next = windows.map(window => window.id === windowId ? { ...window, minimized: true, lastInput: "Input released after window minimized" } : window);
    setWindows(next);
    if (focusedId === windowId) {
      const nextFocus = next.filter(window => !window.minimized).sort((a, b) => a.zIndex - b.zIndex).at(-1);
      setFocusedId(nextFocus?.id ?? null);
    }
  };

  const maximizeWindow = (windowId: string) => {
    const size = workspaceSize.current;
    setWindows(current => current.map(window => window.id === windowId
      ? toggleWindowMaximize(window, { x: 0, y: 0, width: size.width, height: size.height })
      : window
    ));
    setFocusedId(windowId);
  };

  const toggleFullscreen = (windowId: string) => {
    const size = workspaceSize.current;
    setWindows(current => current.map(window => {
      if (window.id !== windowId) return window;
      if (window.fullscreen) {
        return { ...window, fullscreen: false, bounds: window.restoreBounds ?? window.bounds, restoreBounds: null };
      }
      return { ...window, fullscreen: true, maximized: false, restoreBounds: window.bounds, bounds: { x: 0, y: 0, width: size.width, height: size.height } };
    }));
    setFocusedId(windowId);
  };

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "F11" && focusedId) {
        event.preventDefault();
        toggleFullscreen(focusedId);
      } else if (event.key === "Escape") {
        const fullscreen = windows.find(window => window.fullscreen);
        if (fullscreen) toggleFullscreen(fullscreen.id);
        else setStartMenuOpen(false);
      }
    };
    const releaseInputs = () => {
      if (document.visibilityState !== "visible") {
        setWindows(current => current.map(window => ({ ...window, lastInput: "Input released after focus loss" })));
      }
    };
    window.addEventListener("keydown", handleKey);
    window.addEventListener("blur", releaseInputs);
    document.addEventListener("visibilitychange", releaseInputs);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("blur", releaseInputs);
      document.removeEventListener("visibilitychange", releaseInputs);
    };
  }, [focusedId, windows]);

  const activeProfileFor = (window: DesktopWindowState) => profiles.find(profile => profile.id === window.profileId) ?? null;

  if (!supported) {
    return (
      <div className="desktop-unsupported">
        <Monitor size={42} />
        <h1>Virtual Desktop is unavailable</h1>
        <p>The Android application requires Android 12 (API 31) or newer for Virtual Desktop.</p>
        <p className="muted">Current simulation: Android API {androidApi}</p>
        <button className="button primary" type="button" onClick={onClose}>Back to XtMapper</button>
      </div>
    );
  }

  return (
    <div className="virtual-desktop" data-wallpaper={wallpaper}>
      <div className="desktop-topline">
        <span className="desktop-brand"><Monitor size={16} /> XtMapper Virtual Desktop</span>
        <span className="spacer" />
        <span className="desktop-system-state"><Wifi size={14} /> Connected <BatteryFull size={16} /> 100%</span>
        <button className="icon-button" type="button" aria-label="Exit Virtual Desktop" onClick={onClose}><X size={18} /></button>
      </div>

      <main className="desktop-workspace" ref={workspaceRef} onPointerDown={() => setStartMenuOpen(false)}>
        {visibleWindows.map(window => {
          const profile = activeProfileFor(window);
          const active = focusedId === window.id;
          const boundsStyle = window.fullscreen
            ? { left: 0, top: 0, width: "100%", height: "100%", zIndex: window.zIndex + 20 }
            : { left: window.bounds.x, top: window.bounds.y, width: window.bounds.width, height: window.bounds.height, zIndex: window.zIndex };
          return (
            <section
              key={window.id}
              className={"desktop-window" + (active ? " focused" : "") + (window.maximized ? " maximized" : "") + (window.fullscreen ? " fullscreen" : "")}
              style={boundsStyle}
              onPointerDown={() => focusWindow(window.id)}
              onKeyDown={event => {
                if (event.target instanceof HTMLInputElement) return;
                if (event.key.length === 1) updateWindow(window.id, { lastInput: "Key input: " + event.key });
              }}
              tabIndex={0}
              aria-label={window.title + " window"}
            >
              <header className="desktop-window-titlebar" onPointerDown={event => gestureStarter.current?.(event, window, "move")}>
                <div className="desktop-window-app"><img src={window.icon} alt="" loading="lazy" decoding="async" /><strong>{window.title}</strong></div>
                <div className="desktop-window-actions" onPointerDown={event => event.stopPropagation()}>
                  <button type="button" title="Minimize" aria-label="Minimize window" onClick={() => minimizeWindow(window.id)}><Minimize2 size={14} /></button>
                  <button type="button" title={window.maximized ? "Restore" : "Maximize"} aria-label={window.maximized ? "Restore window" : "Maximize window"} onClick={() => maximizeWindow(window.id)}><Maximize2 size={14} /></button>
                  <button type="button" title="Fullscreen" aria-label="Toggle fullscreen" onClick={() => toggleFullscreen(window.id)}><AppWindow size={14} /></button>
                  <button type="button" title="Close" aria-label="Close window" onClick={() => closeWindow(window.id)}><X size={15} /></button>
                </div>
              </header>

              <div className="desktop-app-surface">
                <div className="simulated-app-banner"><span className="app-icon-letter">{window.title.slice(0, 1)}</span><div><strong>{window.title}</strong><small>{window.packageName}</small></div></div>
                <div className="simulated-game-preview">
                  <div className="simulated-game-crosshair" />
                  <span>ANDROID VIRTUAL DISPLAY</span>
                  <small>Browser simulation · no APK is running</small>
                </div>
                <div className="window-mapping-controls">
                  <label className="field-label">Window profile
                    <select className="field" value={window.profileId ?? ""} onChange={event => updateWindow(window.id, { profileId: event.target.value || null })}>
                      <option value="">No profile</option>
                      {profiles.filter(item => item.packageName === window.packageName || item.packageName === "").map(item => <option key={item.id} value={item.id}>{item.profileName}</option>)}
                      {profiles.filter(item => item.packageName !== window.packageName && item.packageName !== "").length > 0 && profiles.filter(item => item.packageName !== window.packageName && item.packageName !== "").map(item => <option key={item.id} value={item.id}>{item.profileName} · other app</option>)}
                    </select>
                  </label>
                  <div className="row wrap">
                    <button className={"button " + (window.keymapEnabled ? "tonal" : "")} type="button" onClick={() => updateWindow(window.id, { keymapEnabled: !window.keymapEnabled })}>{window.keymapEnabled ? "Pause mapping" : "Resume mapping"}</button>
                    <button className={"button " + (window.controlsHudVisible ? "tonal" : "")} type="button" onClick={() => updateWindow(window.id, { controlsHudVisible: !window.controlsHudVisible })}>Controls HUD</button>
                    <button className={"button " + (window.editorOpen ? "tonal" : "")} type="button" onClick={() => updateWindow(window.id, { editorOpen: !window.editorOpen })}>In-window editor</button>
                  </div>
                  <div className="window-session-status">
                    <span className={"status-dot " + (window.keymapEnabled && profile?.enabled ? "active" : "")} />
                    {window.keymapEnabled && profile?.enabled ? "Mapping enabled · " + profile.profileName : "Mapping paused or no active profile"}
                  </div>
                  <small className="muted">{window.lastInput}</small>
                </div>
                {window.controlsHudVisible && <div className="controls-hud"><span>W</span><span>A</span><span>S</span><span>D</span><span>SPACE</span><span>CTRL</span></div>}
                {window.editorOpen && (
                  <div className="window-editor-panel">
                    <div className="row"><strong>Keymap editor</strong><span className="spacer" /><button type="button" className="icon-button" onClick={() => updateWindow(window.id, { editorOpen: false })}><X size={14} /></button></div>
                    {profile ? <><p>Editing {profile.profileName}</p><button className="button primary" type="button" onClick={() => onEditProfile(profile)}>Open full keymap editor</button></> : <p className="muted">Assign a profile to this window before editing its keymap.</p>}
                  </div>
                )}
              </div>

              {!window.maximized && !window.fullscreen && (
                <button className="window-resize-handle" type="button" aria-label="Resize window" onPointerDown={event => gestureStarter.current?.(event, window, "resize")} />
              )}
            </section>
          );
        })}

        {startMenuOpen && (
          <div className="start-menu" onPointerDown={event => event.stopPropagation()}>
            <div className="start-menu-sidebar">
              <strong>XtMapper</strong>
              <button type="button" onClick={() => setSettingsOpen(true)}><Settings size={16} /> Device settings</button>
              <button type="button" onClick={() => setSettingsOpen(true)}><AppWindow size={16} /> Appearance</button>
              <button type="button" onClick={() => setSettingsOpen(true)}><MoreHorizontal size={16} /> Configure</button>
              <button type="button" onClick={() => setSettingsOpen(true)}><Files size={16} /> Files</button>
              <button type="button" onClick={onClose}><Power size={16} /> Exit desktop</button>
            </div>
            <div className="start-menu-app-list">
              <div className="start-menu-heading">Applications</div>
              {APP_CATALOG.map(app => (
                <button type="button" key={app.packageName} onClick={() => openApp(app)}>
                  <img src={app.image} alt="" loading="lazy" decoding="async" /><span>{app.name}</span>
                </button>
              ))}
            </div>
            <div className="start-menu-grid">
              <div className="start-menu-heading">Launch an application</div>
              <div>
                {APP_CATALOG.map(app => (
                  <button type="button" key={app.packageName} onClick={() => openApp(app)}>
                    <img src={app.image} alt="" loading="lazy" decoding="async" /><span>{app.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {settingsOpen && (
          <div className="desktop-settings-panel">
            <div className="row"><strong>Desktop settings</strong><span className="spacer" /><button className="icon-button" type="button" aria-label="Close desktop settings" onClick={() => setSettingsOpen(false)}><X size={16} /></button></div>
            <label className="field-label">Wallpaper
              <select className="field" value={wallpaper} onChange={event => setWallpaper(event.target.value)}>
                <option value="aurora">Aurora</option><option value="graphite">Graphite</option><option value="plum">Plum</option>
              </select>
            </label>
            <label className="toggle-row"><span>Show all running tasks</span><input type="checkbox" checked={showAllTasks} onChange={event => setShowAllTasks(event.target.checked)} /></label>
            <label className="toggle-row"><span>Taskbar icons only</span><input type="checkbox" checked={iconsOnly} onChange={event => setIconsOnly(event.target.checked)} /></label>
            <p className="small-note">These settings affect only this browser session.</p>
          </div>
        )}
      </main>

      <footer className="desktop-taskbar">
        <button className={"desktop-start-button " + (startMenuOpen ? "active" : "")} type="button" onClick={() => setStartMenuOpen(open => !open)}><ChevronDown size={16} /> Start</button>
        <button className="taskbar-system-button" type="button" title="Minimize all windows" aria-label="Minimize all windows" onClick={() => { setWindows(current => current.map(window => ({ ...window, minimized: true }))); setFocusedId(null); }}><Minimize2 size={16} /></button>
        <button className="taskbar-system-button" type="button" title="Refresh running tasks" aria-label="Refresh running tasks" onClick={() => onLog("Virtual Desktop: refreshed task list")}><MoreHorizontal size={16} /></button>
        <div className="taskbar-window-list">
          {(showAllTasks ? windows : windows.filter(window => !window.minimized)).map(window => (
            <button className={"taskbar-window " + (focusedId === window.id ? "active" : "")} type="button" key={window.id} onClick={() => {
              if (window.minimized) updateWindow(window.id, { minimized: false });
              focusWindow(window.id);
            }}>
              <img src={window.icon} alt="" loading="lazy" decoding="async" />{!iconsOnly && <span>{window.title}</span>}
            </button>
          ))}
        </div>
        <div className="taskbar-clock"><span>{clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span><small>{clock.toLocaleDateString()}</small></div>
      </footer>
    </div>
  );
}
