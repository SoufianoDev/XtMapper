import { useRef, useState } from "react";
import { Download, FileArchive, Upload } from "lucide-react";
import type { AppProfile } from "../data/models/AppProfile";
import { createProfileArchive, parseProfileArchive } from "../importexport/ProfileArchiveService";

interface ImportExportScreenProps {
  profiles: AppProfile[];
  onImport: (profiles: AppProfile[]) => void;
}

function downloadArchive(profiles: AppProfile[]) {
  const archive = createProfileArchive(profiles);
  const url = URL.createObjectURL(new Blob([archive.slice().buffer as ArrayBuffer], { type: "application/zip" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "XtMapper-profiles-" + new Date().toISOString().slice(0, 10) + ".zip";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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
      const imported = parseProfileArchive(new Uint8Array(await file.arrayBuffer()));
      onImport(imported);
      setMessage(imported.length + " profile(s) imported. Existing profile names were preserved when possible.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The ZIP archive could not be read.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleExport = () => {
    try {
      downloadArchive(profiles);
      setMessage("Export archive created.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The archive could not be created.");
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
          <p className="muted">Export profile data using the XtMapper ZIP entry format. Each profile is stored as one entry named after its profile key.</p>
          <div className="row"><span className="pill">{profiles.length} available</span><span className="spacer" /></div>
          <button className="button primary" type="button" disabled={!profiles.length} onClick={handleExport}><FileArchive size={16} /> Export ZIP</button>
        </section>
        <section className="card stack">
          <div className="feature-icon"><Upload size={22} /></div>
          <h2>Import profiles</h2>
          <p className="muted">Restore a ZIP archive containing profile entries. Invalid entries are skipped; existing profile names are not overwritten.</p>
          <input ref={inputRef} type="file" accept=".zip,application/zip" hidden onChange={event => void handleImport(event.target.files?.[0])} />
          <button className="button" type="button" disabled={busy} onClick={() => inputRef.current?.click()}><Upload size={16} /> {busy ? "Reading archive…" : "Choose ZIP archive"}</button>
        </section>
      </div>
      {message && <p className="inline-result" role="status">{message}</p>}
      <p className="small-note">Prototype archive limit: 10 MB compressed and 20 MB expanded. Password-protected and ZIP64 archives are not supported.</p>
    </div>
  );
}
