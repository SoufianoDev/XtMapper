export interface BrowserInputDevice {
  id: string;
  name: string;
  kind: "gamepad" | "hid";
  detail: string;
}

interface HidDeviceLike {
  productName?: string;
  vendorId?: number;
  productId?: number;
}

interface HidNavigator extends Navigator {
  hid?: {
    getDevices: () => Promise<HidDeviceLike[]>;
    requestDevice: (options: { filters: Array<Record<string, number>> }) => Promise<HidDeviceLike[]>;
  };
}

export async function getBrowserInputDevices(): Promise<BrowserInputDevice[]> {
  const devices: BrowserInputDevice[] = [];
  const gamepads = navigator.getGamepads?.() ?? [];
  gamepads.forEach((gamepad, index) => {
    if (!gamepad) return;
    devices.push({
      id: `gamepad-${gamepad.index}`,
      name: gamepad.id || `Gamepad ${index + 1}`,
      kind: "gamepad",
      detail: `${gamepad.buttons.length} buttons · ${gamepad.axes.length} axes`
    });
  });

  const hid = (navigator as HidNavigator).hid;
  if (hid) {
    try {
      const paired = await hid.getDevices();
      paired.forEach((device, index) => devices.push({
        id: `hid-${device.vendorId ?? 0}-${device.productId ?? 0}-${index}`,
        name: device.productName || "Authorised HID device",
        kind: "hid",
        detail: `Vendor ${device.vendorId ?? "unknown"} · Product ${device.productId ?? "unknown"}`
      }));
    } catch {
      // Browser permissions can be revoked while the device list is read.
    }
  }
  return devices;
}

export async function requestHidDevice(): Promise<BrowserInputDevice[]> {
  const hid = (navigator as HidNavigator).hid;
  if (!hid) throw new Error("WebHID is not supported in this browser.");
  const selected = await hid.requestDevice({ filters: [] });
  return selected.map((device, index) => ({
    id: `hid-${device.vendorId ?? 0}-${device.productId ?? 0}-${index}`,
    name: device.productName || "Authorised HID device",
    kind: "hid",
    detail: `Vendor ${device.vendorId ?? "unknown"} · Product ${device.productId ?? "unknown"}`
  }));
}

export function browserHidSupported(): boolean {
  return "hid" in navigator;
}
