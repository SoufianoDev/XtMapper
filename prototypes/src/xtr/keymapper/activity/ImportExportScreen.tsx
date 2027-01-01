import { useRef, useState } from "react";
import { Download, FileArchive, Upload } from "lucide-react";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { AppProfile } from "../data/models/AppProfile";

interface ImportExportScreenProps {
  profiles: AppProfile[];
  onImport: (profiles: AppProfile[]) => void;
}

function downloadArchive(profiles: AppProfile[]) {
  const files: Record<string, Uint8Array> = {};
  profiles.forEach(profile => {
    const safeName = profile.profileName.trim().replace(/[\\/]/g, "_");
    if (!safeName || safeName === "." || safeName === "..") return;
    const lines = profile.lines.filter(line => !line.startsWith("APPLICATION ") && line !== "ENABLED");
    lines.unshift("APPLICATION " + profile.packageName);
    if (profile.enabled) lines.push("ENABLED");
    files[safeName] = strToU8(lines.join("\n"));
  });
  const archive = zipSync(files, { level: 0 });
  const url = URL.createObjectURL(new Blob([archive], { type: "application/zip" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "XtMapper-profiles-" + new Date().toISOString().slice(0, 10) + ".zip";
  anchor.click();
  URL.revokeObjectURL(url);
}

async function readArchive(file: File): Promise<AppProfile[]> {
  if (file.size > 10 * 1024 * 1024) throw new Error("The archive exceeds the 10 MB prototype limit.");
  const data = new Uint8Array(await file.arrayBuffer());
  const entries = unzipSync(data);
  const names = Object.keys(entries);
  if (names.length > 500) throw new Error("The archive contains too many entries.");
  let totalBytes = 0;
  const imported: AppProfile[] = [];

  for (const name of names) {
    if (name.endsWith("/") || name.includes("/") || name.includes("\\")) continue;
    const bytes = entries[name];
    if (!bytes) continue;
    totalBytes += bytes.byteLength;
    if (totalBytes > 20 * 1024 * 1024) throw new Error("The expanded archive exceeds the 20 MB safety limit.");
    const lines = strFromU8(bytes).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const applicationLine = lines.find(line => line.startsWith("APPLICATION "));
    const packageName = applicationLine?.slice("APPLICATION ".length).trim();
    if (!packageName) continue;
    const profileName = name.replace(/\.(txt|profile)$/i, "").trim();
    if (!profileName) continue;
    imported.push({
      id: globalThis.crypto?.randomUUID?.() ?? "import-" + Date.now() + "-" + imported.length,
      name: packageName,
      profileName,
      packageName,
      image: "",
      enabled: lines.includes("ENABLED"),
      lines,
      keymapElements: []
    });
  }
  if (!imported.length) throw new Error("No valid XtMapper profile entries were found in this ZIP archive.");
  return imported;
}

export function ImportExportScreen({ profiles, onImport }: ImportExportScreenProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setMessage("");
    try {
      const imported = await readArchive(file);
      onImport(imported);
      setMessage(imported.length + " profile(s) imported. Existing profile names were preserved when possible.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The ZIP archive could not be read.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="page">
      <div className="eyebrow">BACKUP</div>
      <h1 className="page-title">Import / Export</h1>
      <p className="page-subtitle">Create profile archives and restore them in this browser prototype.</p>
      <div className="grid two import-export-grid">
        <section className="card stack">
          <div className="feature-icon"><Download size={22} /></div>
          <h2>Export profiles</h2>
          <p className="muted">Export selected profile data using the XtMapper ZIP entry format. Each profile is stored as one entry named after its profile key.</p>
          <div className="row"><span className="pill">{profiles.length} available</span><span className="spacer" /></div>
          <button className="button primary" type="button" disabled={!profiles.length} onClick={() => downloadArchive(profiles)}><FileArchive size={16} /> Export ZIP</button>
        </section>
        <section className="card stack">
          <div className="feature-icon"><Upload size={22} /></div>
          <h2>Import profiles</h2>
          <p className="muted">Restore a ZIP archive containing profile entries. Invalid entries are skipped; existing names are not overwritten.</p>
          <input ref={inputRef} type="file" accept=".zip,application/zip" hidden onChange={event => void handleImport(event.target.files?.[0])} />
          <button className="button" type="button" disabled={busy} onClick={() => inputRef.current?.click()}><Upload size={16} /> {busy ? "Reading archive…" : "Choose ZIP archive"}</button>
        </section>
      </div>
      {message && <p className="inline-result" role="status">{message}</p>}
      <p className="small-note">Prototype archive limit: 10 MB compressed and 20 MB expanded. Password-protected archives are not supported.</p>
    </div>
  );
}
