import { useEffect, useState } from "react";
import { Gamepad2, Keyboard, Mouse, RefreshCw, Usb } from "lucide-react";
import { browserHidSupported, getBrowserInputDevices, requestHidDevice, type BrowserInputDevice } from "../hardware/DeviceRepository";

export function HardwareScreen() {
  const [devices, setDevices] = useState<BrowserInputDevice[]>([]);
  const [message, setMessage] = useState("");
  const [lastKey, setLastKey] = useState("No key pressed");
  const [pointer, setPointer] = useState("Move the pointer over the test area");
  const [gamepadState, setGamepadState] = useState("No active gamepad buttons");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setDevices(await getBrowserInputDevices());
  };

  useEffect(() => {
    void refresh();
    const handleKey = (event: KeyboardEvent) => setLastKey(event.code + " · " + event.key);
    const handleGamepad = () => {
      const gamepad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
      if (!gamepad) return setGamepadState("No active gamepad buttons");
      const pressed = gamepad.buttons.map((button, index) => button.pressed ? String(index + 1) : "").filter(Boolean);
      setGamepadState(pressed.length ? "Pressed buttons: " + pressed.join(", ") : "Connected · no buttons pressed");
    };
    window.addEventListener("keydown", handleKey);
    window.addEventListener("gamepadconnected", handleGamepad);
    window.addEventListener("gamepaddisconnected", handleGamepad);
    const timer = window.setInterval(handleGamepad, 100);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("gamepadconnected", handleGamepad);
      window.removeEventListener("gamepaddisconnected", handleGamepad);
      window.clearInterval(timer);
    };
  }, []);

  const pairDevice = async () => {
    setBusy(true);
    setMessage("");
    try {
      const selected = await requestHidDevice();
      setMessage(selected.length ? selected.length + " HID device(s) authorised for this browser." : "No device was selected.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The HID request failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-heading-row">
        <div><div className="eyebrow">INPUT HARDWARE</div><h1 className="page-title">Hardware</h1><p className="page-subtitle">Inspect browser-visible input devices and test keyboard, mouse and gamepad events.</p></div>
        <button className="button" type="button" onClick={() => void refresh()}><RefreshCw size={15} /> Refresh</button>
      </div>
      <section className="card stack">
        <div className="section-heading compact-heading"><h2>Detected devices</h2><span className="pill">{devices.length} visible</span></div>
        {devices.map(device => (
          <div className="device-summary-row" key={device.id}>
            {device.kind === "gamepad" ? <Gamepad2 size={19} /> : <Usb size={19} />}
            <span><strong>{device.name}</strong><small>{device.detail}</small></span>
            <span className="pill success">Connected to browser</span>
          </div>
        ))}
        {devices.length === 0 && <div className="empty-state">No gamepad or authorised HID device is currently visible.</div>}
        <button className="button" type="button" disabled={!browserHidSupported() || busy} onClick={() => void pairDevice()}><Usb size={16} /> {busy ? "Waiting for device…" : "Pair HID device"}</button>
        {message && <p className="inline-result" role="status">{message}</p>}
        <p className="small-note">WebHID requires a secure context and an explicit browser permission prompt. Browser device visibility is not equivalent to Android input-device enumeration.</p>
      </section>
      <div className="grid two hardware-test-grid">
        <section className="card stack"><h2><Keyboard size={18} /> Keyboard test</h2><p className="muted">Press any key while this page is focused.</p><div className="input-test-value">{lastKey}</div></section>
        <section className="card stack"><h2><Gamepad2 size={18} /> Gamepad test</h2><p className="muted">Press a gamepad button to inspect the active index.</p><div className="input-test-value">{gamepadState}</div></section>
      </div>
      <section className="card stack">
        <h2><Mouse size={18} /> Pointer test</h2>
        <div className="pointer-test-area" onPointerMove={event => setPointer("X " + Math.round(event.nativeEvent.offsetX) + " · Y " + Math.round(event.nativeEvent.offsetY))} onPointerDown={() => setPointer(current => current + " · pointer down")} onPointerUp={() => setPointer(current => current + " · pointer up")}>
          Move, click or drag inside this area.
        </div>
        <div className="input-test-value">{pointer}</div>
      </section>
    </div>
  );
}
