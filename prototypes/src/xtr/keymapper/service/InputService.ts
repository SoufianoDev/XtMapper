import type { InputMode, PermissionState } from "../state/AppState";
import { getRootAccessStatus } from "./RootService";
import { getShizukuStatus } from "./ShizukuService";

export function getInputServiceStartBlocker(
  inputMode: InputMode,
  permissions: PermissionState
): string | null {
  if (inputMode === "root") {
    const status = getRootAccessStatus(permissions);
    return status.granted ? null : "Root access is missing in the simulation.";
  }
  const status = getShizukuStatus(permissions);
  return status.ready ? null : status.message;
}

export class InputService {
  private running = false;

  get isRunning(): boolean {
    return this.running;
  }

  start(inputMode: InputMode, permissions: PermissionState): { started: boolean; message: string } {
    const blocker = getInputServiceStartBlocker(inputMode, permissions);
    if (blocker) return { started: false, message: blocker };
    this.running = true;
    return { started: true, message: "Input service started in browser simulation." };
  }

  stop(): void {
    this.running = false;
  }
}
