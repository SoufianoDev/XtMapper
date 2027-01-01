import type { AppProfile } from "../data/models/AppProfile";

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DesktopWindowState {
  id: string;
  packageName: string;
  title: string;
  icon: string;
  bounds: WindowBounds;
  restoreBounds: WindowBounds | null;
  minimized: boolean;
  maximized: boolean;
  fullscreen: boolean;
  zIndex: number;
  profileId: string | null;
  keymapEnabled: boolean;
  controlsHudVisible: boolean;
  editorOpen: boolean;
  lastInput: string;
}

export interface WindowProfileOption {
  profile: AppProfile;
  selected: boolean;
}
