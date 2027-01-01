import assert from "node:assert/strict";
import { deviceGroups, devices } from "../devices/index.mjs";

const errors = [];
const groupIds = new Set();
const deviceIds = new Set();
const supportedTypes = new Set(["phone", "tablet", "foldable"]);
const assetPrefix = "https://www.webmobilefirst.com/img/mockups/";
const sourcePrefix = "https://www.webmobilefirst.com/en/mockups/";

for (const group of deviceGroups) {
  if (!group.id || groupIds.has(group.id)) errors.push("Duplicate or empty device group id: " + group.id);
  groupIds.add(group.id);
  if (!group.label || !Array.isArray(group.devices) || group.devices.length === 0) {
    errors.push("Invalid or empty device group: " + group.id);
  }
}

for (const device of devices) {
  const label = device.id || device.name || "(unnamed device)";
  if (!device.id || deviceIds.has(device.id)) errors.push("Duplicate or empty device id: " + label);
  deviceIds.add(device.id);

  if (!device.name) errors.push("Missing display name: " + label);
  if (!supportedTypes.has(device.type)) errors.push("Unsupported device type: " + label + " (" + device.type + ")");

  const viewport = device.viewport;
  if (!viewport || !Number.isInteger(viewport.width) || !Number.isInteger(viewport.height) ||
      viewport.width < 280 || viewport.height < 400 ||
      viewport.width > 2000 || viewport.height > 2400) {
    errors.push("Invalid viewport dimensions: " + label);
  }

  const mockup = device.mockup;
  if (!mockup || typeof mockup.asset !== "string" || !mockup.asset.startsWith(assetPrefix)) {
    errors.push("Missing or unexpected mockup asset URL: " + label);
  }
  if (typeof mockup?.sourcePageUrl !== "string" || !mockup.sourcePageUrl.startsWith(sourcePrefix)) {
    errors.push("Missing original artwork source page: " + label);
  }
  if (!mockup?.screenRect) {
    errors.push("Missing screen geometry: " + label);
    continue;
  }

  const rect = mockup.screenRect;
  if (![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) ||
      rect.x < 0 || rect.y < 0 || rect.width <= 0 || rect.height <= 0) {
    errors.push("Invalid screen rectangle: " + label);
  }

  if (!Number.isFinite(mockup.screenRadiusRatio) ||
      mockup.screenRadiusRatio <= 0 ||
      mockup.screenRadiusRatio >= 0.12) {
    errors.push("Invalid screen radius ratio: " + label);
  }
}

assert.ok(deviceGroups.length > 0, "The device catalogue contains no groups.");
assert.ok(devices.length >= 25, "The device catalogue is unexpectedly small.");
assert.equal(deviceIds.size, devices.length, "Device ids must be unique.");
assert.deepEqual(errors, [], errors.join("\n"));

console.log(
  "Device catalogue passed: " +
  devices.length + " devices across " +
  deviceGroups.length + " groups; all IDs, viewport dimensions, artwork sources and screen geometries are valid."
);
