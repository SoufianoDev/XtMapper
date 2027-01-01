import { useEffect, useState } from "react";
import { Activity, AlertTriangle, Gamepad2, Keyboard, Mouse, Play, ShieldCheck, Square, Usb } from "lucide-react";
import { getBrowserInputDevices, type BrowserInputDevice } from "../hardware/DeviceRepository";
import type { AppProfile } from "../data/models/AppProfile";
import type { InputMode, PermissionState } from "../state/AppState";

interface StatusScreenProps {
  profiles: AppProfile[];
  selectedId: string;
  serviceRunning: boolean;
  inputMode: InputMode;
  permissions: PermissionState;
  onStartService: () => void;
  onStopService: () => void;
  onInputModeChange: (mode: InputMode) => void;
  onSelectProfile: (id: string) => void;
  onAddGame: () => void;
  onGrantOverlay: () => void;
  onOpenProfiles: () => void;
  onOpenHardware: () => void;
}

export function StatusScreen(props: StatusScreenProps) {
  const [devices, setDevices] = useState<BrowserInputDevice[]>([]);
  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const found = await getBrowserInputDevices();
      if (!cancelled) setDevices(found);
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 2500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const shizukuReady = props.permissions.shizukuInstalled &&
    props.permissions.shizukuRunning && props.permissions.shizukuAuthorized;
  const inputReady = props.inputMode === "root" ? props.permissions.rootAccess : shizukuReady;
  const activeProfile = props.profiles.find(profile => profile.id === props.selectedId);

  return (
    <div className="page status-page">
      <div className="eyebrow">OVERVIEW</div>
      <h1 className="page-title">Status</h1>
      <p className="page-subtitle">Input service, profile library and connected hardware.</p>

      <section className="status-hero card">
        <div className="status-hero-copy">
          <div className="row"><span className={"status-dot " + (props.serviceRunning ? "active" : "")} /><span className="eyebrow">{props.serviceRunning ? "INPUT SERVICE ACTIVE" : "INPUT SERVICE STOPPED"}</span></div>
          <h2>{props.serviceRunning ? "Keyboard and mouse mapping is running" : "Start the input service"}</h2>
          <p>{props.serviceRunning ? "Current profile: " + (activeProfile?.profileName ?? "No active profile") : "The browser prototype simulates the service lifecycle. It does not start the Android foreground service."}</p>
          {!inputReady && <div className="inline-warning"><AlertTriangle size={16} /> {props.inputMode === "root" ? "Root access is not available in the simulation." : "Shizuku must be installed, running and authorised."}</div>}
        </div>
        <button className={"button service-large-button " + (props.serviceRunning ? "" : "primary")} type="button" onClick={props.serviceRunning ? props.onStopService : props.onStartService}>
          {props.serviceRunning ? <><Square size={16} /> Stop service</> : <><Play size={16} /> Start service</>}
        </button>
      </section>

      <div className="grid two status-grid">
        <section className="card stack">
          <div className="section-heading compact-heading"><h2>Input mode</h2><span className={"pill " + (inputReady ? "success" : "warning")}>{inputReady ? "Ready in simulation" : "Setup required"}</span></div>
          <div className="segmented-control">
            <button className={props.inputMode === "root" ? "active" : ""} type="button" onClick={() => props.onInputModeChange("root")}>Root</button>
            <button className={props.inputMode === "shizuku" ? "active" : ""} type="button" onClick={() => props.onInputModeChange("shizuku")}>Shizuku (ADB)</button>
          </div>
          <div className="permission-summary"><ShieldCheck size={18} /><span>{props.inputMode === "root" ? (props.permissions.rootAccess ? "Root access granted in simulation." : "Root access has not been granted.") : (shizukuReady ? "Shizuku is ready in simulation." : "Shizuku setup is incomplete.")}</span></div>
        </section>
        <section className="card stack">
          <div className="section-heading compact-heading"><h2>Active profile</h2><button className="button text" type="button" onClick={props.onOpenProfiles}>Manage</button></div>
          {activeProfile ? (
            <div className="active-profile-row"><img src={activeProfile.image} alt="" /><div><strong>{activeProfile.name}</strong><small>{activeProfile.profileName}</small></div></div>
          ) : (
            <div className="empty-inline"><span>No profile selected</span><button className="button tonal" type="button" onClick={props.onAddGame}><Gamepad2 size={15} /> Add game</button></div>
          )}
          {props.profiles.length > 0 && (
            <label className="field-label">Select profile
              <select className="field" value={props.selectedId} onChange={event => props.onSelectProfile(event.target.value)}>
                {props.profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.profileName}</option>)}
              </select>
            </label>
          )}
        </section>
      </div>

      <div className="section-heading"><h2>Connected devices</h2><button className="button text" type="button" onClick={props.onOpenHardware}>View hardware</button></div>
      <section className="card device-summary-card">
        {devices.length ? devices.map(device => (
          <div className="device-summary-row" key={device.id}>
            {device.kind === "gamepad" ? <Gamepad2 size={18} /> : <Usb size={18} />}
            <span><strong>{device.name}</strong><small>{device.detail}</small></span>
            <span className="pill success">Browser-visible</span>
          </div>
        )) : (
          <div className="device-empty"><div className="row"><Keyboard size={18} /><Mouse size={18} /><Gamepad2 size={18} /></div><span>No authorised HID device or active gamepad is visible to this browser.</span></div>
        )}
        <p className="small-note">The browser cannot enumerate every Android input device or identify all USB and Bluetooth connections. Root and Shizuku remain simulated.</p>
      </section>

      {!props.permissions.overlay && (
        <section className="permission-banner">
          <div className="permission-banner-icon"><Activity size={19} /></div>
          <div><strong>Display over other apps</strong><p>Android uses this permission to display mapped touch controls over games. This toggle only changes prototype state.</p></div>
          <button className="button tonal" type="button" onClick={props.onGrantOverlay}>Grant</button>
        </section>
      )}
    </div>
  );
}
