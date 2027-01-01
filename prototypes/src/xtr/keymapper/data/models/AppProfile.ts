export type KeymapElementKind =
  | "key"
  | "dpad"
  | "camera"
  | "mouse-walk"
  | "shift-key"
  | "swipe-key";

export interface KeymapElement {
  id: string;
  kind: KeymapElementKind;
  label: string;
  key: string;
  x: number;
  y: number;
}

export interface AppProfile {
  id: string;
  name: string;
  profileName: string;
  packageName: string;
  image: string;
  enabled: boolean;
  lines: string[];
  keymapElements: KeymapElement[];
}
