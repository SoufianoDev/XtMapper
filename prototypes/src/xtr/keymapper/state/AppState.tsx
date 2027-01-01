import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode
} from "react";
import { APP_CATALOG } from "../data/AppCatalog";
import type { AppProfile } from "../data/models/AppProfile";
import { DEFAULT_KEYMAP_CONFIG, type KeymapConfig } from "../data/models/KeymapConfig";

export type LibraryScenario = "samples" | "empty" | "current";
export type InputMode = "root" | "shizuku";

export interface PermissionState {
  rootAccess: boolean;
  shizukuInstalled: boolean;
  shizukuRunning: boolean;
  shizukuAuthorized: boolean;
  overlay: boolean;
  notifications: boolean | null;
  allFiles: boolean;
  logSinkAvailable: boolean;
  androidApi: number;
}

export interface PrototypeLog {
  id: string;
  timestamp: number;
  level: "info" | "warning" | "error";
  message: string;
}

export interface PrototypeAppState {
  version: 11;
  games: AppProfile[];
  previewGames: AppProfile[];
  previewCatalogVersion: number;
  libraryScenario: LibraryScenario;
  selectedId: string;
  inputMode: InputMode;
  permissions: PermissionState;
  settings: KeymapConfig;
  designatedProfiles: Record<string, string>;
  logs: PrototypeLog[];
}

const STORAGE_KEY = "xtmapper-main-prototype-v10";
const LEGACY_STORAGE_KEYS = [
  STORAGE_KEY,
  "xtmapper-main-prototype-v9",
  "xtmapper-main-prototype-v8"
];
const DEFAULT_PERMISSIONS: PermissionState = {
  rootAccess: true,
  shizukuInstalled: false,
  shizukuRunning: false,
  shizukuAuthorized: false,
  overlay: false,
  notifications: null,
  allFiles: false,
  logSinkAvailable: true,
  androidApi: 35
};

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `profile-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function createSampleProfiles(): AppProfile[] {
  return APP_CATALOG.map((app, index) => ({
    id: `sample-${index + 1}`,
    name: app.name,
    profileName: app.packageName,
    packageName: app.packageName,
    image: app.image,
    enabled: true,
    lines: [`APPLICATION ${app.packageName}`, "ENABLED"],
    keymapElements: []
  }));
}

export function createDefaultAppState(): PrototypeAppState {
  return {
    version: 11,
    games: [],
    previewGames: createSampleProfiles(),
    previewCatalogVersion: 2,
    libraryScenario: "empty",
    selectedId: "",
    inputMode: "root",
    permissions: { ...DEFAULT_PERMISSIONS },
    settings: { ...DEFAULT_KEYMAP_CONFIG },
    designatedProfiles: {},
    logs: []
  };
}

function normalizeProfile(value: unknown): AppProfile | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<AppProfile>;
  if (typeof candidate.id !== "string" ||
      typeof candidate.name !== "string" ||
      typeof candidate.packageName !== "string") return null;

  return {
    id: candidate.id,
    name: candidate.name,
    profileName: typeof candidate.profileName === "string" ? candidate.profileName : candidate.packageName,
    packageName: candidate.packageName,
    image: typeof candidate.image === "string" ? candidate.image : "",
    enabled: candidate.enabled !== false,
    lines: Array.isArray(candidate.lines) ? candidate.lines.filter((line): line is string => typeof line === "string") : [],
    keymapElements: Array.isArray(candidate.keymapElements) ? candidate.keymapElements : []
  };
}

function normalizeSavedState(saved: Record<string, unknown>): PrototypeAppState {
  const defaults = createDefaultAppState();
  const savedGames = Array.isArray(saved.games) ? saved.games.map(normalizeProfile).filter((profile): profile is AppProfile => profile !== null) : [];
  const savedPreview = Array.isArray(saved.previewGames)
    ? saved.previewGames.map(normalizeProfile).filter((profile): profile is AppProfile => profile !== null)
    : defaults.previewGames;
  const scenario = ["samples", "empty", "current"].includes(String(saved.libraryScenario))
    ? saved.libraryScenario as LibraryScenario
    : (savedGames.length ? "current" : "samples");
  const visible = scenario === "empty" ? [] : scenario === "samples" ? savedPreview : savedGames;
  const selectedId = typeof saved.selectedId === "string" && visible.some(profile => profile.id === saved.selectedId)
    ? saved.selectedId
    : visible[0]?.id ?? "";

  return {
    ...defaults,
    ...saved,
    version: 11,
    games: savedGames.filter(profile => !profile.id.startsWith("sample-")),
    previewGames: savedPreview,
    previewCatalogVersion: 2,
    libraryScenario: scenario,
    selectedId,
    inputMode: saved.inputMode === "shizuku" ? "shizuku" : "root",
    permissions: {
      ...DEFAULT_PERMISSIONS,
      ...(saved.permissions && typeof saved.permissions === "object" ? saved.permissions : {})
    } as PermissionState,
    settings: {
      ...DEFAULT_KEYMAP_CONFIG,
      ...(saved.settings && typeof saved.settings === "object" ? saved.settings : {})
    } as KeymapConfig,
    designatedProfiles: saved.designatedProfiles && typeof saved.designatedProfiles === "object"
      ? saved.designatedProfiles as Record<string, string>
      : {},
    logs: Array.isArray(saved.logs)
      ? saved.logs.filter((entry): entry is PrototypeLog =>
          !!entry && typeof entry === "object" &&
          typeof (entry as PrototypeLog).message === "string"
        ).slice(-250)
      : []
  };
}

export function loadAppState(): PrototypeAppState {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const saved = JSON.parse(raw) as Record<string, unknown>;
      if (![8, 9, 10, 11].includes(Number(saved.version))) continue;
      const normalized = normalizeSavedState(saved);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      return normalized;
    }
  } catch {
    // Keep the prototype usable when storage is disabled or contains invalid data.
  }
  return createDefaultAppState();
}

export type AppAction =
  | { type: "update"; updater: (state: PrototypeAppState) => PrototypeAppState }
  | { type: "sync-simulator"; payload: Partial<PermissionState> & { libraryScenario?: LibraryScenario } };

function appReducer(state: PrototypeAppState, action: AppAction): PrototypeAppState {
  switch (action.type) {
    case "update":
      return action.updater(state);
    case "sync-simulator": {
      const { libraryScenario, ...permissionPatch } = action.payload;
      const next: PrototypeAppState = {
        ...state,
        permissions: { ...state.permissions, ...permissionPatch }
      };
      if (libraryScenario) {
        next.libraryScenario = libraryScenario;
        const visible = libraryScenario === "empty"
          ? []
          : libraryScenario === "samples"
            ? next.previewGames
            : next.games;
        next.selectedId = visible.some(profile => profile.id === next.selectedId)
          ? next.selectedId
          : visible[0]?.id ?? "";
      }
      return next;
    }
    default:
      return state;
  }
}

interface AppStateContextValue {
  state: PrototypeAppState;
  dispatch: Dispatch<AppAction>;
  updateState: (updater: (state: PrototypeAppState) => PrototypeAppState) => void;
  addLog: (message: string, level?: PrototypeLog["level"]) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, undefined, loadAppState);
  const updateState = useCallback((updater: (current: PrototypeAppState) => PrototypeAppState) => {
    dispatch({ type: "update", updater });
  }, []);
  const addLog = useCallback((message: string, level: PrototypeLog["level"] = "info") => {
    updateState(current => ({
      ...current,
      logs: [...current.logs, { id: createId(), timestamp: Date.now(), level, message }].slice(-250)
    }));
  }, [updateState]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, version: 11 }));
    } catch {
      // The in-memory prototype remains functional when persistent storage is unavailable.
    }
  }, [state]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== window.parent || event.origin !== window.location.origin) return;
      if (!event.data || typeof event.data !== "object") return;
      const message = event.data as { type?: string; state?: Partial<PermissionState> & { libraryScenario?: LibraryScenario } };
      if (message.type !== "xtmapper-next-control" || !message.state) return;
      dispatch({ type: "sync-simulator", payload: message.state });
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const value = useMemo(() => ({ state, dispatch, updateState, addLog }), [state, updateState, addLog]);
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateContextValue {
  const context = useContext(AppStateContext);
  if (!context) throw new Error("useAppState must be used inside AppStateProvider.");
  return context;
}

export function visibleProfiles(state: PrototypeAppState): AppProfile[] {
  if (state.libraryScenario === "empty") return [];
  return state.libraryScenario === "samples" ? state.previewGames : state.games;
}

export function createAppProfile(packageName: string, profileName = packageName): AppProfile {
  const app = APP_CATALOG.find(item => item.packageName === packageName);
  const normalizedName = profileName.trim();
  return {
    id: createId(),
    name: app?.name ?? packageName,
    profileName: normalizedName,
    packageName,
    image: app?.image ?? "",
    enabled: true,
    lines: [`APPLICATION ${packageName}`, "ENABLED"],
    keymapElements: []
  };
}
