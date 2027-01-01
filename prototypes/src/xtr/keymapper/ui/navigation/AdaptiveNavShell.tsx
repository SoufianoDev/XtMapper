import { useEffect, useState, type ReactNode } from "react";
import { installTouchPreview } from "../../prototype/TouchPreview";
import { Activity, AppWindow, FileArchive, Gamepad2, HelpCircle, Logs, Settings, Usb, Menu, X } from "lucide-react";

export type DestinationId = "Status" | "Profiles" | "Virtual Desktop" | "Hardware" | "Import / Export" | "Logs" | "Settings" | "Help";
export interface Destination { id: DestinationId; label: string; icon: ReactNode; }

export const DESTINATIONS: Destination[] = [
  { id: "Status", label: "Status", icon: <Activity size={19} /> },
  { id: "Profiles", label: "Profiles", icon: <Gamepad2 size={19} /> },
  { id: "Virtual Desktop", label: "Virtual Desktop", icon: <AppWindow size={19} /> },
  { id: "Hardware", label: "Hardware", icon: <Usb size={19} /> },
  { id: "Import / Export", label: "Import / Export", icon: <FileArchive size={19} /> },
  { id: "Logs", label: "Logs", icon: <Logs size={19} /> },
  { id: "Settings", label: "Settings", icon: <Settings size={19} /> },
  { id: "Help", label: "Help", icon: <HelpCircle size={19} /> }
];

interface AdaptiveNavShellProps {
  active: DestinationId;
  onNavigate: (destination: DestinationId) => void;
  serviceRunning: boolean;
  children: ReactNode;
}

export function AdaptiveNavShell({ active, onNavigate, serviceRunning, children }: AdaptiveNavShellProps) {
  const [width, setWidth] = useState(() => window.innerWidth);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const updateWidth = () => setWidth(window.innerWidth);
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  useEffect(() => setDrawerOpen(false), [active]);

  useEffect(() => {
    const root = document.getElementById("app");
    if (!root) return;
    const controller = installTouchPreview(root);
    return () => controller.destroy();
  }, []);

  const compact = width < 600;
  const medium = width >= 600 && width < 840;
  const primary = DESTINATIONS.slice(0, 4);
  const secondary = DESTINATIONS.slice(4);

  const navigate = (destination: DestinationId) => {
    onNavigate(destination);
    setDrawerOpen(false);
  };

  const navItem = (destination: Destination, compactMode = false) => (
    <button
      key={destination.id}
      type="button"
      className={"nav-item " + (active === destination.id ? "selected " : "") + (compactMode ? "compact" : "")}
      aria-current={active === destination.id ? "page" : undefined}
      onClick={() => navigate(destination.id)}
    >
      {destination.icon}
      <span>{destination.label}</span>
    </button>
  );

  return (
    <div id="app" className={"app-shell " + (compact ? "layout-compact" : medium ? "layout-medium" : "layout-expanded")}>
      <header className="app-topbar">
        <div className="brand-mark">X</div>
        <div className="brand-copy"><strong>XtMapper</strong><span>Interactive prototype</span></div>
        <div className="spacer" />
        <span className={"service-chip " + (serviceRunning ? "is-running" : "")}>
          <span className="status-dot" />
          {serviceRunning ? "Service running" : "Service stopped"}
        </span>
        {compact && (
          <button className="icon-button" type="button" aria-label="Open navigation" onClick={() => setDrawerOpen(true)}>
            <Menu size={20} />
          </button>
        )}
      </header>

      {medium && <aside className="navigation-rail" aria-label="Main navigation">{DESTINATIONS.map(item => navItem(item))}</aside>}
      {!compact && !medium && <aside className="navigation-drawer" aria-label="Main navigation"><div className="drawer-label">WORKSPACE</div>{DESTINATIONS.map(item => navItem(item))}</aside>}

      {compact && drawerOpen && (
        <div className="drawer-scrim" onClick={() => setDrawerOpen(false)}>
          <aside className="compact-drawer" onClick={event => event.stopPropagation()} aria-label="More destinations">
            <div className="row drawer-header"><strong>XtMapper</strong><span className="spacer" />
              <button type="button" className="icon-button" aria-label="Close navigation" onClick={() => setDrawerOpen(false)}><X size={18} /></button>
            </div>
            <div className="drawer-label">ALL DESTINATIONS</div>
            {secondary.map(item => navItem(item))}
            <div className="drawer-label">PRIMARY</div>
            {primary.map(item => navItem(item))}
          </aside>
        </div>
      )}

      <main className="app-content">{children}</main>
      {compact && <nav className="bottom-navigation" aria-label="Primary navigation">{primary.map(item => navItem(item, true))}</nav>}
    </div>
  );
}
