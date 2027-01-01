import type { PermissionState } from "../state/AppState";

export interface RootAccessStatus {
  granted: boolean;
  state: "granted" | "permission-required";
}

export function getRootAccessStatus(permissions: PermissionState): RootAccessStatus {
  return permissions.rootAccess
    ? { granted: true, state: "granted" }
    : { granted: false, state: "permission-required" };
}
