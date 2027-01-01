import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { AppWindow, FileArchive, Gamepad2, Settings } from "lucide-react";
import { AdaptiveNavShell, type DestinationId } from "../ui/navigation/AdaptiveNavShell";
const StatusScreen = lazy(() => import("./StatusScreen").then(module => ({ default: module.StatusScreen })));
const ProfilesScreen = lazy(() => import("./ProfilesScreen").then(module => ({ default: module.ProfilesScreen })));
const SettingsScreen = lazy(() => import("./SettingsScreen").then(module => ({ default: module.SettingsScreen })));
const HardwareScreen = lazy(() => import("./HardwareScreen").then(module => ({ default: module.HardwareScreen })));
const LogsScreen = lazy(() => import("./LogsScreen").then(module => ({ default: module.LogsScreen })));
const HelpScreen = lazy(() => import("./HelpScreen").then(module => ({ default: module.HelpScreen })));
const ImportExportScreen = lazy(() => import("./ImportExportScreen").then(module => ({ default: module.ImportExportScreen })));
const AppPickerDialog = lazy(() => import("./AppPickerDialog").then(module => ({ default: module.AppPickerDialog })));
const KeymapEditor = lazy(() => import("./KeymapEditor").then(module => ({ default: module.KeymapEditor })));
const VirtualDesktopActivity = lazy(() => import("../desktop/VirtualDesktopActivity").then(module => ({ default: module.VirtualDesktopActivity })));
import type { AppPickerTestConfig } from "./AppPickerDialog";
import { useAppState, visibleProfiles, createAppProfile } from "../state/AppState";
import type { AppProfile } from "../data/models/AppProfile";
import type { LaunchableApp } from "../data/AppCatalog";
import { assignProfileToApp, renameProfile, setProfileEnabled } from "../data/repositories/ProfileRepository";
import { getInputServiceStartBlocker } from "../service/InputService";

type PickerMode = "create" | "assign";

const DEFAULT_APP_PICKER_CONFIG: AppPickerTestConfig = {
  discoveryDurationMs: 150,
  skeletonThresholdMs: 180,
  minimumFeedbackEnabled: false,
  minimumFeedbackMs: 350,
  forceSkeleton: false,
  reducedMotion: false,
  outcome: "success"
};

export function MainActivity() {
  const { state, updateState, addLog } = useAppState();
  const [destination, setDestination] = useState<DestinationId>("Status");
  const [serviceRunning, setServiceRunning] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [desktopInitialApp, setDesktopInitialApp] = useState<LaunchableApp | null>(null);
  const [editorProfile, setEditorProfile] = useState<AppProfile | null>(null);
  const [pickerMode, setPickerMode] = useState<PickerMode | null>(null);
  const [pickerConfig, setPickerConfig] = useState<AppPickerTestConfig>(DEFAULT_APP_PICKER_CONFIG);
  const [pickerRetryToken, setPickerRetryToken] = useState(0);
  const [assignProfileId, setAssignProfileId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const profiles = useMemo(() => visibleProfiles(state), [state.games, state.previewGames, state.libraryScenario]);

  useEffect(() => {
    if (window.parent === window) return;
    window.parent.postMessage({
      type: "xtmapper-next-state",
      state: {
        libraryScenario: state.libraryScenario,
        androidApi: state.permissions.androidApi,
        rootAccess: state.permissions.rootAccess,
        shizukuInstalled: state.permissions.shizukuInstalled,
        shizukuRunning: state.permissions.shizukuRunning,
        shizukuAuthorized: state.permissions.shizukuAuthorized,
        overlay: state.permissions.overlay,
        notifications: state.permissions.notifications,
        allFiles: state.permissions.allFiles,
        logSinkAvailable: state.permissions.logSinkAvailable
      }
    }, window.location.origin);
  }, [state]);

  useEffect(() => {
    if (window.parent === window) return;
    const handlePickerControl = (event: MessageEvent<unknown>) => {
      if (event.source !== window.parent || event.origin !== window.location.origin) return;
      if (!event.data || typeof event.data !== "object") return;
      const message = event.data as {
        type?: string;
        action?: string;
        config?: Partial<AppPickerTestConfig>;
      };
      if (message.type !== "xtmapper-app-picker-test-control") return;

      if (message.action === "configure" && message.config) {
        const incoming = message.config;
        setPickerConfig({
          discoveryDurationMs: Math.min(10000, Math.max(0, Number(incoming.discoveryDurationMs) || 0)),
          skeletonThresholdMs: Math.min(3000, Math.max(0, Number(incoming.skeletonThresholdMs) || 0)),
          minimumFeedbackEnabled: Boolean(incoming.minimumFeedbackEnabled),
          minimumFeedbackMs: Math.min(3000, Math.max(0, Number(incoming.minimumFeedbackMs) || 0)),
          forceSkeleton: Boolean(incoming.forceSkeleton),
          reducedMotion: Boolean(incoming.reducedMotion),
          outcome: ["success", "partial", "empty", "failure"].includes(String(incoming.outcome))
            ? incoming.outcome as AppPickerTestConfig["outcome"]
            : "success"
        });
      } else if (message.action === "open") {
        setPickerMode("create");
        setAssignProfileId(null);
      } else if (message.action === "retry") {
        setPickerMode(current => current ?? "create");
        setPickerRetryToken(current => current + 1);
      } else if (message.action === "cancel" || message.action === "close") {
        window.parent.postMessage({
          type: "xtmapper-app-picker-state",
          phase: message.action === "cancel" ? "cancelled" : "closed"
        }, window.location.origin);
        setPickerMode(null);
        setAssignProfileId(null);
      }
    };
    window.addEventListener("message", handlePickerControl);
    return () => window.removeEventListener("message", handlePickerControl);
  }, []);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const grantOverlayPermission = () => {
    updateState(current => ({ ...current, permissions: { ...current.permissions, overlay: true } }));
    addLog("Display over other apps permission granted in simulation");
  };

  const changeInputMode = (mode: "root" | "shizuku") => {
    updateState(current => ({
      ...current,
      inputMode: mode,
      settings: { ...current.settings, useShizuku: mode === "shizuku" }
    }));
    addLog("Input mode changed to " + (mode === "root" ? "Root" : "Shizuku"));
  };

  const startService = () => {
    const blocker = getInputServiceStartBlocker(state.inputMode, state.permissions);
    if (blocker) {
      showNotice(blocker);
      addLog("Input service start blocked: " + blocker, "warning");
      return;
    }
    setServiceRunning(true);
    addLog("Input service started in browser simulation");
  };

  const stopService = () => {
    setServiceRunning(false);
    addLog("Input service stopped in browser simulation");
  };

  const selectProfile = (profileId: string) => {
    const profile = profiles.find(item => item.id === profileId);
    if (!profile) return;
    updateState(current => ({
      ...current,
      selectedId: profileId,
      designatedProfiles: { ...current.designatedProfiles, [profile.packageName]: profile.profileName }
    }));
    addLog("Selected profile " + profile.profileName);
  };

  const openCreatePicker = () => setPickerMode("create");

  const openAssignPicker = (profile: AppProfile) => {
    setAssignProfileId(profile.id);
    setPickerMode("assign");
  };

  const handleAppSelected = (app: LaunchableApp) => {
    if (pickerMode === "create") {
      const profileName = window.prompt("Profile name", app.packageName)?.trim();
      if (!profileName) {
        setPickerMode(null);
        return;
      }
      const currentProfiles = visibleProfiles(state);
      if (currentProfiles.some(profile => profile.profileName.toLowerCase() === profileName.toLowerCase())) {
        showNotice("A profile with that name already exists.");
        return;
      }
      const created = createAppProfile(app.packageName, profileName);
      updateState(current => {
        const next = { ...current, libraryScenario: "current" as const, games: [...current.games, created], selectedId: created.id };
        return next;
      });
      addLog("Created profile " + profileName + " for " + app.name);
      setDestination("Profiles");
    } else if (pickerMode === "assign" && assignProfileId) {
      updateState(current => {
        const sampleMode = current.libraryScenario === "samples";
        const collection = sampleMode ? current.previewGames : current.games;
        const updated = assignProfileToApp(collection, assignProfileId, app.packageName);
        return sampleMode
          ? { ...current, previewGames: updated }
          : { ...current, libraryScenario: "current", games: updated };
      });
      addLog("Changed app assignment to " + app.name);
    }
    setPickerMode(null);
    setAssignProfileId(null);
  };

  const rename = (profile: AppProfile) => {
    const nextName = window.prompt("New profile name", profile.profileName);
    if (nextName === null) return;
    try {
      updateState(current => {
        const collection = current.libraryScenario === "samples" ? current.previewGames : current.games;
        const next = renameProfile(collection, profile.id, nextName);
        return current.libraryScenario === "samples"
          ? { ...current, previewGames: next }
          : { ...current, libraryScenario: current.libraryScenario === "empty" ? "current" : current.libraryScenario, games: next };
      });
      addLog("Renamed profile to " + nextName.trim());
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "The profile could not be renamed.");
    }
  };

  const deleteProfile = (profile: AppProfile) => {
    if (!window.confirm("Delete profile " + profile.profileName + "?")) return;
    updateState(current => {
      const collection = current.libraryScenario === "samples" ? current.previewGames : current.games;
      const next = collection.filter(item => item.id !== profile.id);
      const selectedId = current.selectedId === profile.id ? (next[0]?.id ?? "") : current.selectedId;
      return current.libraryScenario === "samples"
        ? { ...current, previewGames: next, selectedId }
        : { ...current, games: next, libraryScenario: "current", selectedId };
    });
    addLog("Deleted profile " + profile.profileName, "warning");
  };

  const toggleProfile = (profile: AppProfile) => {
    updateState(current => {
      const collection = current.libraryScenario === "samples" ? current.previewGames : current.games;
      const next = collection.map(item => item.id === profile.id ? setProfileEnabled(item, !item.enabled) : item);
      return current.libraryScenario === "samples"
        ? { ...current, previewGames: next }
        : { ...current, games: next };
    });
    addLog((profile.enabled ? "Disabled " : "Enabled ") + "profile " + profile.profileName);
  };

  const saveKeymap = (updated: AppProfile) => {
    updateState(current => {
      const collection = current.libraryScenario === "samples" ? current.previewGames : current.games;
      const next = collection.map(item => item.id === updated.id ? updated : item);
      return current.libraryScenario === "samples"
        ? { ...current, previewGames: next }
        : { ...current, games: next };
    });
    setEditorProfile(null);
    addLog("Saved keymap for " + updated.profileName);
    showNotice("Keymap saved in browser storage.");
  };

  const importProfiles = (incoming: AppProfile[]) => {
    updateState(current => {
      const existingNames = new Set(current.games.map(profile => profile.profileName.toLowerCase()));
      const imported = incoming.map(profile => {
        let name = profile.profileName;
        let index = 1;
        while (existingNames.has(name.toLowerCase())) {
          name = profile.profileName + " (Imported " + index + ")";
          index += 1;
        }
        existingNames.add(name.toLowerCase());
        return { ...profile, profileName: name };
      });
      return { ...current, libraryScenario: "current", games: [...current.games, ...imported], selectedId: imported[0]?.id ?? current.selectedId };
    });
    addLog("Imported " + incoming.length + " profile(s) from ZIP archive");
  };

  const updateSetting = (patch: Partial<typeof state.settings>) => {
    updateState(current => ({
      ...current,
      settings: { ...current.settings, ...patch },
      inputMode: patch.useShizuku === undefined ? current.inputMode : patch.useShizuku ? "shizuku" : "root"
    }));
    if (patch.useVirtualDesktop !== undefined) addLog("Launch profiles in Virtual Desktop " + (patch.useVirtualDesktop ? "enabled" : "disabled"));
  };

  const launchProfile = (profile: AppProfile) => {
    if (state.permissions.androidApi < 31) {
      showNotice("Virtual Desktop requires Android 12 (API 31) or newer.");
      addLog("Launch blocked: Virtual Desktop is unavailable on this API level", "warning");
      return;
    }
    selectProfile(profile.id);
    if (!state.settings.useVirtualDesktop && !window.confirm(
      "The browser cannot launch an installed Android package. Open this app in the Virtual Desktop browser simulation?"
    )) return;

    const app: LaunchableApp = {
      name: profile.name,
      packageName: profile.packageName,
      image: profile.image
    };
    setDesktopInitialApp(app);
    setDesktopOpen(true);
    addLog("Launching " + profile.name + " in the Virtual Desktop simulation");
  };

  if (desktopOpen) {
    return (
      <Suspense fallback={<div className="route-loading" role="status">Loading Virtual Desktop…</div>}>
      <>
        <VirtualDesktopActivity
          profiles={profiles}
          androidApi={state.permissions.androidApi}
          initialApp={desktopInitialApp}
          onClose={() => {
            setDesktopOpen(false);
            setDesktopInitialApp(null);
          }}
          onLog={addLog}
          onEditProfile={profile => setEditorProfile(profile)}
        />
        {editorProfile && <KeymapEditor profile={editorProfile} onSave={saveKeymap} onClose={() => setEditorProfile(null)} />}
      </>
      </Suspense>
    );
  }

  const serviceActive = serviceRunning;
  let content;
  switch (destination) {
    case "Status":
      content = <StatusScreen
        profiles={profiles}
        selectedId={state.selectedId}
        serviceRunning={serviceRunning}
        inputMode={state.inputMode}
        permissions={state.permissions}
        onStartService={startService}
        onStopService={stopService}
        onInputModeChange={changeInputMode}
        onSelectProfile={selectProfile}
        onAddGame={openCreatePicker}
        onGrantOverlay={grantOverlayPermission}
        onOpenProfiles={() => setDestination("Profiles")}
        onOpenHardware={() => setDestination("Hardware")}
      />;
      break;
    case "Profiles":
      content = <ProfilesScreen
        profiles={profiles}
        selectedId={state.selectedId}
        onAdd={openCreatePicker}
        onSelect={selectProfile}
        onLaunch={launchProfile}
        onEdit={profile => setEditorProfile(profile)}
        onRename={rename}
        onAssign={openAssignPicker}
        onDelete={deleteProfile}
        onToggle={toggleProfile}
      />;
      break;
    case "Virtual Desktop":
      content = (
        <div className="page">
          <div className="eyebrow">ANDROID 12+</div>
          <h1 className="page-title">Virtual Desktop</h1>
          <p className="page-subtitle">Host Android applications in movable virtual-display windows with per-window keymapping.</p>
          <section className="card virtual-desktop-card">
            <div className="virtual-desktop-illustration"><AppWindow size={38} /></div>
            <div className="virtual-desktop-copy">
              <h2>Virtual Desktop environment</h2>
              <p>{state.permissions.androidApi >= 31
                ? "Available in this Android version simulation. The browser workspace below models the Compound-desktop window manager."
                : "XtMapper Virtual Desktop requires Android 12 (API 31) or newer."}</p>
              <span className={"pill " + (state.permissions.androidApi >= 31 ? "success" : "warning")}>{state.permissions.androidApi >= 31 ? "Supported in simulation" : "Unsupported API level"}</span>
            </div>
            <div className="virtual-desktop-controls">
              <label className="toggle-row"><span>Launch profiles in Virtual Desktop</span><input type="checkbox" checked={state.settings.useVirtualDesktop} disabled={state.permissions.androidApi < 31} onChange={event => updateSetting({ useVirtualDesktop: event.target.checked })} /></label>
              <button className="button primary" type="button" disabled={state.permissions.androidApi < 31} onClick={() => {
                setDesktopOpen(true);
                addLog("Opened Virtual Desktop workspace");
              }}>Open Virtual Desktop</button>
            </div>
          </section>
          <div className="section-heading"><h2>What is simulated?</h2></div>
          <div className="grid two">
            <section className="card"><h3>Window management</h3><p className="muted">Multiple application windows, focus, taskbar, Start Menu, resize, minimize, maximize and fullscreen.</p></section>
            <section className="card"><h3>Per-window mapping</h3><p className="muted">Independent profile selection, mapping state, Controls HUD and in-window editor entry.</p></section>
          </div>
          <p className="small-note">The browser cannot create Android Virtual Displays or run installed APKs. This is an interactive simulation of the Android feature.</p>
        </div>
      );
      break;
    case "Hardware":
      content = <HardwareScreen />;
      break;
    case "Import / Export":
      content = <ImportExportScreen profiles={profiles} onImport={importProfiles} />;
      break;
    case "Logs":
      content = <LogsScreen logs={state.logs} onClear={() => updateState(current => ({ ...current, logs: [] }))} />;
      break;
    case "Settings":
      content = <SettingsScreen settings={state.settings} onChange={updateSetting} />;
      break;
    case "Help":
      content = <HelpScreen />;
      break;
    default:
      content = null;
  }

  return (
    <>
      <AdaptiveNavShell active={destination} onNavigate={setDestination} serviceRunning={serviceActive}>
        <Suspense fallback={<div className="route-loading route-loading--inline" role="status">Loading screen…</div>}>
          {content}
        </Suspense>
      </AdaptiveNavShell>
      {notice && <div className="prototype-toast" role="status">{notice}</div>}
      <Suspense fallback={null}>
        {pickerMode && <AppPickerDialog title={pickerMode === "create" ? "Add a game" : "Change assigned app"} onSelect={handleAppSelected} onClose={() => { window.parent !== window && window.parent.postMessage({ type: "xtmapper-app-picker-state", phase: "cancelled" }, window.location.origin); setPickerMode(null); setAssignProfileId(null); }} config={pickerConfig} retryToken={pickerRetryToken} onRetry={() => setPickerRetryToken(current => current + 1)} profiles={profiles} profileId={assignProfileId ?? undefined} />}
        {editorProfile && <KeymapEditor profile={editorProfile} onSave={saveKeymap} onClose={() => setEditorProfile(null)} />}
      </Suspense>
    </>
  );
}
