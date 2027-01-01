import type { DesktopWindowState, WindowBounds } from "./DesktopWindowState";

export function createDesktopWindow(
  id: string,
  app: { packageName: string; title: string; icon: string },
  bounds: WindowBounds,
  zIndex: number,
  profileId: string | null
): DesktopWindowState {
  return {
    id,
    packageName: app.packageName,
    title: app.title,
    icon: app.icon,
    bounds,
    restoreBounds: null,
    minimized: false,
    maximized: false,
    fullscreen: false,
    zIndex,
    profileId,
    keymapEnabled: true,
    controlsHudVisible: false,
    editorOpen: false,
    lastInput: "No input received"
  };
}

export function bringWindowToFront(
  windows: DesktopWindowState[],
  windowId: string
): DesktopWindowState[] {
  const nextZ = Math.max(0, ...windows.map(window => window.zIndex)) + 1;
  return windows.map(window => window.id === windowId
    ? { ...window, minimized: false, zIndex: nextZ }
    : window
  );
}

export function toggleWindowMaximize(window: DesktopWindowState, workspace: WindowBounds): DesktopWindowState {
  if (window.maximized) {
    return {
      ...window,
      maximized: false,
      bounds: window.restoreBounds ?? window.bounds,
      restoreBounds: null
    };
  }
  return {
    ...window,
    maximized: true,
    fullscreen: false,
    restoreBounds: window.bounds,
    bounds: workspace
  };
}
