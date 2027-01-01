import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { APP_CATALOG, type LaunchableApp } from "../data/AppCatalog";

interface AppPickerDialogProps {
  title: string;
  onSelect: (app: LaunchableApp) => void;
  onClose: () => void;
}

export function AppPickerDialog({ title, onSelect, onClose }: AppPickerDialogProps) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return APP_CATALOG.filter(app =>
      !normalized ||
      app.name.toLowerCase().includes(normalized) ||
      app.packageName.toLowerCase().includes(normalized)
    );
  }, [query]);

  return (
    <div className="modal-scrim" role="presentation">
      <section className="dialog-card app-picker-dialog" role="dialog" aria-modal="true" aria-labelledby="app-picker-title">
        <header className="dialog-header">
          <div><div className="eyebrow">APPLICATION LIBRARY</div><h2 id="app-picker-title">{title}</h2></div>
          <button className="icon-button" type="button" aria-label="Close app picker" onClick={onClose}><X size={18} /></button>
        </header>
        <label className="search-field">
          <Search size={17} />
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search app name or package" autoFocus />
        </label>
        <div className="app-picker-list">
          {results.map(app => (
            <button key={app.packageName} type="button" className="app-picker-row" onClick={() => onSelect(app)}>
              <img src={app.image} alt="" loading="lazy" />
              <span><strong>{app.name}</strong><small>{app.packageName}</small></span>
              <span className="spacer" /><span className="pill">Select</span>
            </button>
          ))}
          {results.length === 0 && <div className="empty-state">No sample apps match this search.</div>}
        </div>
        <footer className="dialog-footer"><button className="button" type="button" onClick={onClose}>Close</button></footer>
      </section>
    </div>
  );
}
