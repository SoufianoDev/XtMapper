import { SlidersHorizontal } from "lucide-react";
import type { KeymapConfig } from "../data/models/KeymapConfig";

type NumericKey = { [K in keyof KeymapConfig]: KeymapConfig[K] extends number ? K : never }[keyof KeymapConfig];
type BooleanKey = { [K in keyof KeymapConfig]: KeymapConfig[K] extends boolean ? K : never }[keyof KeymapConfig];

interface SettingsScreenProps {
  settings: KeymapConfig;
  onChange: (patch: Partial<KeymapConfig>) => void;
}

export function SettingsScreen({ settings, onChange }: SettingsScreenProps) {
  const range = (key: NumericKey, label: string, min: number, max: number, step: number, suffix = "") => (
    <label className="setting-range" key={key}>
      <span><strong>{label}</strong><small>{String(settings[key])}{suffix}</small></span>
      <input type="range" min={min} max={max} step={step} value={Number(settings[key])} onChange={event => onChange({ [key]: Number(event.target.value) } as Partial<KeymapConfig>)} />
    </label>
  );

  const toggle = (key: BooleanKey, label: string, description: string) => (
    <label className="setting-toggle" key={key}>
      <span><strong>{label}</strong><small>{description}</small></span>
      <input type="checkbox" checked={Boolean(settings[key])} onChange={event => onChange({ [key]: event.target.checked } as Partial<KeymapConfig>)} />
    </label>
  );

  return (
    <div className="page">
      <div className="eyebrow">CONFIGURATION</div>
      <h1 className="page-title">Settings</h1>
      <p className="page-subtitle">Browser-only settings mapped to the available XtMapper KeymapConfig options.</p>
      <div className="settings-columns">
        <section className="card stack">
          <div className="section-heading compact-heading"><h2><SlidersHorizontal size={17} /> Input and movement</h2></div>
          {range("mouseSensitivity", "Mouse sensitivity", 0, 5, 0.1, "×")}
          {range("scrollSpeed", "Scroll speed", 0, 5, 0.1, "×")}
          {range("swipeDelayMs", "Swipe delay", 0, 500, 1, " ms")}
          {range("shiftTransitionMs", "Shift transition", 0, 500, 10, " ms")}
          {range("floatingKeysSize", "Floating keys size", 0, 1, 0.05, "×")}
          {range("touchJitterSpread", "Touch jitter spread", 0, 50, 1, " px")}
        </section>
        <section className="card stack">
          <div className="section-heading compact-heading"><h2>Keymap behavior</h2></div>
          {toggle("showControls", "Show controls HUD", "Display mapped controls while the input service is active.")}
          {range("showControlsOpacity", "Controls opacity", 0, 1, 0.05)}
          {toggle("ctrlMouseWheelZoom", "Ctrl + mouse wheel zoom", "Use the modifier and wheel for zoom.")}
          {toggle("ctrlDragMouseGesture", "Ctrl + drag gesture", "Enable the configured mouse drag gesture.")}
          {toggle("rightClickMouseAim", "Right-click mouse aim", "Use right-click for the configured mouse aim action.")}
          {toggle("keyGraveMouseAim", "Grave key mouse aim", "Use the grave key for mouse aim.")}
          {toggle("mouseAimToggle", "Toggle mouse aim", "Toggle mouse aim instead of hold behavior.")}
          {toggle("disableAutoProfiling", "Disable automatic profiling", "Do not automatically select profiles when applications change.")}
          {toggle("useVirtualDesktop", "Launch profiles in Virtual Desktop", "Use the Virtual Desktop launch path when opening an assigned profile.")}
        </section>
        <section className="card stack">
          <div className="section-heading compact-heading"><h2>Advanced</h2></div>
          {toggle("editorOverlay", "Editor overlay", "Open the editor as an overlay in the Android application.")}
          {toggle("touchJitter", "Touch jitter", "Add a small randomized spread to touch coordinates.")}
          {toggle("blockKeyboardInput", "Block keyboard input", "This option is available in Root mode in XtMapper.")}
          <label className="field-label">Pointer mode
            <select className="field" value={settings.pointerMode} onChange={event => onChange({ pointerMode: Number(event.target.value) })}>
              <option value={8}>Combined</option><option value={7}>Overlay</option><option value={6}>System</option>
            </select>
          </label>
          <label className="field-label">Touchpad input
            <select className="field" value={settings.touchpadInputMode} onChange={event => onChange({ touchpadInputMode: Number(event.target.value) })}>
              <option value={3}>Direct</option><option value={4}>Relative</option><option value={5}>Disabled</option>
            </select>
          </label>
        </section>
        <section className="card stack">
          <div className="section-heading compact-heading"><h2>Shortcuts</h2></div>
          {(["launchEditorShortcutKey", "pauseResumeShortcutKey", "switchProfileShortcutKey", "blockKeyboardShortcutKey", "mouseAimShortcutKey"] as const).map(key => (
            <label className="field-label" key={key}>{key.replace("ShortcutKey", "").replace(/([A-Z])/g, " $1").trim()}
              <input className="field" value={settings[key]} placeholder="Click and press a key" onKeyDown={event => {
                event.preventDefault();
                onChange({ [key]: event.code });
              }} readOnly />
            </label>
          ))}
        </section>
      </div>
    </div>
  );
}
