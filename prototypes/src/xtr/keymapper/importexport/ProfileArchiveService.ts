import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { APP_CATALOG } from "../data/AppCatalog";
import type { AppProfile } from "../data/models/AppProfile";

const MAX_ARCHIVE_BYTES = 10 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 20 * 1024 * 1024;
const MAX_ENTRIES = 500;

function readU16(view: DataView, offset: number): number {
  if (offset + 2 > view.byteLength) throw new Error("The ZIP directory is truncated.");
  return view.getUint16(offset, true);
}

function readU32(view: DataView, offset: number): number {
  if (offset + 4 > view.byteLength) throw new Error("The ZIP directory is truncated.");
  return view.getUint32(offset, true);
}

function validateArchive(data: Uint8Array): void {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const minimumEocdOffset = Math.max(0, data.byteLength - 22 - 0xffff);
  let eocdOffset = -1;

  for (let offset = data.byteLength - 22; offset >= minimumEocdOffset; offset -= 1) {
    if (readU32(view, offset) === 0x06054b50) {
      eocdOffset = offset;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("The selected file is not a valid ZIP archive.");

  const diskNumber = readU16(view, eocdOffset + 4);
  const directoryDisk = readU16(view, eocdOffset + 6);
  const entriesOnDisk = readU16(view, eocdOffset + 8);
  const entryCount = readU16(view, eocdOffset + 10);
  const directorySize = readU32(view, eocdOffset + 12);
  const directoryOffset = readU32(view, eocdOffset + 16);

  if (diskNumber !== 0 || directoryDisk !== 0 || entriesOnDisk !== entryCount) {
    throw new Error("Multi-disk ZIP archives are not supported.");
  }
  if (entryCount > MAX_ENTRIES) throw new Error("The archive contains too many entries.");
  if (directoryOffset + directorySize > data.byteLength) throw new Error("The ZIP directory points outside the archive.");

  let offset = directoryOffset;
  let expandedBytes = 0;
  const decoder = new TextDecoder();

  for (let index = 0; index < entryCount; index += 1) {
    if (readU32(view, offset) !== 0x02014b50) throw new Error("The ZIP directory contains an invalid entry.");
    const flags = readU16(view, offset + 8);
    const method = readU16(view, offset + 10);
    const expandedSize = readU32(view, offset + 24);
    const fileNameLength = readU16(view, offset + 28);
    const extraLength = readU16(view, offset + 30);
    const commentLength = readU16(view, offset + 32);

    if ((flags & 1) !== 0) throw new Error("Password-protected ZIP archives are not supported.");
    if (method !== 0 && method !== 8) throw new Error("The ZIP archive uses an unsupported compression method.");
    if (expandedSize === 0xffffffff) throw new Error("ZIP64 archives are not supported by this prototype.");

    expandedBytes += expandedSize;
    if (expandedBytes > MAX_EXPANDED_BYTES) throw new Error("The expanded archive exceeds the 20 MB safety limit.");

    const nameStart = offset + 46;
    const nameEnd = nameStart + fileNameLength;
    if (nameEnd > view.byteLength) throw new Error("A ZIP entry name is truncated.");
    const name = decoder.decode(data.subarray(nameStart, nameEnd));
    if (name.includes("/") || name.includes("\\")) {
      throw new Error("Profile archive entries must be flat files, not nested paths.");
    }
    offset = nameEnd + extraLength + commentLength;
  }
  if (offset > directoryOffset + directorySize) throw new Error("The ZIP directory size is inconsistent.");
}

export function createProfileArchive(profiles: AppProfile[]): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  profiles.forEach(profile => {
    const safeName = profile.profileName.trim().replace(/[\\/]/g, "_");
    if (!safeName || safeName === "." || safeName === "..") return;
    const lines = profile.lines.filter(line => !line.startsWith("APPLICATION ") && line !== "ENABLED");
    lines.unshift("APPLICATION " + profile.packageName);
    if (profile.enabled) lines.push("ENABLED");
    files[safeName] = strToU8(lines.join("\n"));
  });
  if (Object.keys(files).length === 0) throw new Error("There are no valid profiles to export.");
  return zipSync(files, { level: 0 });
}

export function parseProfileArchive(data: Uint8Array): AppProfile[] {
  if (data.byteLength > MAX_ARCHIVE_BYTES) throw new Error("The archive exceeds the 10 MB prototype limit.");
  validateArchive(data);

  const entries = unzipSync(data);
  const names = Object.keys(entries);
  const imported: AppProfile[] = [];

  for (const name of names) {
    if (name.endsWith("/") || name.includes("/") || name.includes("\\")) continue;
    const bytes = entries[name];
    if (!bytes) continue;
    const lines = strFromU8(bytes).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const applicationLine = lines.find(line => line.startsWith("APPLICATION "));
    const packageName = applicationLine?.slice("APPLICATION ".length).trim();
    if (!packageName) continue;
    const profileName = name.replace(/\.(txt|profile)$/i, "").trim();
    if (!profileName) continue;
    const app = APP_CATALOG.find(item => item.packageName === packageName);

    imported.push({
      id: globalThis.crypto?.randomUUID?.() ?? "import-" + Date.now() + "-" + imported.length,
      name: app?.name ?? packageName,
      profileName,
      packageName,
      image: app?.image ?? "",
      enabled: lines.includes("ENABLED"),
      lines,
      keymapElements: []
    });
  }
  if (!imported.length) throw new Error("No valid XtMapper profile entries were found in this ZIP archive.");
  return imported;
}
