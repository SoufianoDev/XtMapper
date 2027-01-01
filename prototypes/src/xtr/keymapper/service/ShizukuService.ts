import type { PermissionState } from "../state/AppState";

export type ShizukuState = "not-installed" | "not-running" | "permission-required" | "ready";

export interface ShizukuStatus {
  state: ShizukuState;
  ready: boolean;
  message: string;
}

export function getShizukuStatus(permissions: PermissionState): ShizukuStatus {
  if (!permissions.shizukuInstalled) {
    return { state: "not-installed", ready: false, message: "Shizuku is not installed." };
  }
  if (!permissions.shizukuRunning) {
    return { state: "not-running", ready: false, message: "Shizuku is installed but its service is not running." };
  }
  if (!permissions.shizukuAuthorized) {
    return { state: "permission-required", ready: false, message: "XtMapper has not been authorised in Shizuku." };
  }
  return { state: "ready", ready: true, message: "Shizuku is connected and authorised in the simulation." };
}
