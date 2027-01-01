export interface KeymapConfig {
  showControls: boolean;
  showControlsOpacity: number;
  floatingKeysSize: number;
  mouseSensitivity: number;
  scrollSpeed: number;
  swipeDelayMs: number;
  shiftTransitionMs: number;
  ctrlMouseWheelZoom: boolean;
  ctrlDragMouseGesture: boolean;
  rightClickMouseAim: boolean;
  keyGraveMouseAim: boolean;
  mouseAimToggle: boolean;
  mouseAimShortcutKey: string;
  disableAutoProfiling: boolean;
  useShizuku: boolean;
  useVirtualDesktop: boolean;
  editorOverlay: boolean;
  touchJitter: boolean;
  touchJitterSpread: number;
  blockKeyboardInput: boolean;
  pointerMode: number;
  touchpadInputMode: number;
  launchEditorShortcutKey: string;
  pauseResumeShortcutKey: string;
  switchProfileShortcutKey: string;
  blockKeyboardShortcutKey: string;
  launchEditorShortcutKeyModifier: "Ctrl" | "Alt";
  pauseResumeShortcutKeyModifier: "Ctrl" | "Alt";
  switchProfileShortcutKeyModifier: "Ctrl" | "Alt";
  blockKeyboardShortcutKeyModifier: "Ctrl" | "Alt";
}

export const DEFAULT_KEYMAP_CONFIG: KeymapConfig = {
  showControls: false,
  showControlsOpacity: 0.2,
  floatingKeysSize: 1,
  mouseSensitivity: 1,
  scrollSpeed: 1,
  swipeDelayMs: 10,
  shiftTransitionMs: 100,
  ctrlMouseWheelZoom: false,
  ctrlDragMouseGesture: true,
  rightClickMouseAim: true,
  keyGraveMouseAim: true,
  mouseAimToggle: true,
  mouseAimShortcutKey: "",
  disableAutoProfiling: true,
  useShizuku: false,
  useVirtualDesktop: false,
  editorOverlay: false,
  touchJitter: false,
  touchJitterSpread: 15,
  blockKeyboardInput: false,
  pointerMode: 7,
  touchpadInputMode: 5,
  launchEditorShortcutKey: "KEY_E",
  pauseResumeShortcutKey: "KEY_P",
  switchProfileShortcutKey: "KEY_S",
  blockKeyboardShortcutKey: "KEY_B",
  launchEditorShortcutKeyModifier: "Ctrl",
  pauseResumeShortcutKeyModifier: "Ctrl",
  switchProfileShortcutKeyModifier: "Ctrl",
  blockKeyboardShortcutKeyModifier: "Ctrl"
};
