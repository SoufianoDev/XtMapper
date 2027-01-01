export interface AndroidDevice {
  id: string;
  name: string;
  type: "phone" | "tablet" | "foldable";
  viewport: { width: number; height: number };
  frame?: { renderer: "mockup" | "css"; padding?: number };
  mockup?: {
    provider: string;
    asset: string;
    screenRect: { x: number; y: number; width: number; height: number };
    sourcePageUrl: string;
    screenRadiusRatio: number;
    reuseNote: string;
  };
}

export interface AndroidDeviceGroup {
  id: string;
  label: string;
  devices: AndroidDevice[];
}

export const deviceGroups: AndroidDeviceGroup[];
export const devices: AndroidDevice[];
export function getDeviceById(id: string): AndroidDevice | null;
export function getDevicesByType(type: AndroidDevice["type"]): AndroidDevice[];
export function getAllDevices(): AndroidDevice[];
