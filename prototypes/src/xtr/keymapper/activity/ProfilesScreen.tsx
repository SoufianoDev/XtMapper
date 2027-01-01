import { useMemo, useState } from "react";
import { Check, MoreVertical, Pencil, Play, Plus, Power, Trash2 } from "lucide-react";
import type { AppProfile } from "../data/models/AppProfile";

interface ProfilesScreenProps {
  profiles: AppProfile[];
  selectedId: string;
  onAdd: () => void;
  onSelect: (id: string) => void;
  onLaunch: (profile: AppProfile) => void;
  onEdit: (profile: AppProfile) => void;
  onRename: (profile: AppProfile) => void;
  onAssign: (profile: AppProfile) => void;
  onDelete: (profile: AppProfile) => void;
  onToggle: (profile: AppProfile) => void;
}

export function ProfilesScreen(props: ProfilesScreenProps) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    return props.profiles.filter(profile =>
      !value ||
      profile.name.toLowerCase().includes(value) ||
      profile.profileName.toLowerCase().includes(value) ||
      profile.packageName.toLowerCase().includes(value)
    );
  }, [props.profiles, query]);

  return (
    <div className="page">
      <div className="page-heading-row">
        <div><div className="eyebrow">LIBRARY</div><h1 className="page-title">Profiles</h1><p className="page-subtitle">Manage game assignments and keymap profiles.</p></div>
        <button className="button primary" type="button" onClick={props.onAdd}><Plus size={17} /> Add game</button>
      </div>
      <label className="search-field profiles-search">
        <input aria-label="Search profiles" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search games, package names or profiles" />
      </label>
      {filtered.length === 0 ? (
        <div className="empty-state profile-empty">
          <div className="empty-graphic">XT</div>
          <strong>{props.profiles.length ? "No matching profiles" : "No game profiles yet"}</strong>
          <p>{props.profiles.length ? "Try another search term." : "Add a game to create its first keymap profile."}</p>
          {!props.profiles.length && <button className="button primary" type="button" onClick={props.onAdd}><Plus size={16} /> Add your first game</button>}
        </div>
      ) : (
        <div className="profile-grid">
          {filtered.map(profile => {
            const selected = profile.id === props.selectedId;
            return (
              <article className={"profile-card" + (selected ? " selected" : "") + (!profile.enabled ? " disabled" : "")} key={profile.id}>
                <div className="profile-card-top">
                  <img src={profile.image} alt="" loading="lazy" decoding="async" />
                  <div className="profile-card-copy">
                    <strong>{profile.name}</strong><small>{profile.packageName}</small>
                    <span className={"pill " + (profile.enabled ? "success" : "")}>{profile.enabled ? "Enabled" : "Disabled"}</span>
                  </div>
                  {selected && <span className="selected-check"><Check size={16} /></span>}
                </div>
                <div className="profile-name">Profile · {profile.profileName}</div>
                <div className="profile-actions-row">
                  <button className="button" type="button" onClick={() => props.onSelect(profile.id)}>{selected ? "Selected" : "Select"}</button>
                  <button className="button tonal" type="button" disabled={!profile.enabled} onClick={() => props.onLaunch(profile)}><Play size={14} /> Launch</button>
                  <button className="icon-button" type="button" aria-label="Edit keymap" title="Edit keymap" onClick={() => props.onEdit(profile)}><Pencil size={16} /></button>
                  <details className="profile-menu">
                    <summary aria-label="Profile actions"><MoreVertical size={17} /></summary>
                    <div className="profile-menu-popover">
                      <button type="button" onClick={() => props.onRename(profile)}>Rename profile</button>
                      <button type="button" onClick={() => props.onAssign(profile)}>Change assigned app</button>
                      <button type="button" onClick={() => props.onToggle(profile)}><Power size={14} /> {profile.enabled ? "Disable" : "Enable"}</button>
                      <button className="danger" type="button" onClick={() => props.onDelete(profile)}><Trash2 size={14} /> Delete profile</button>
                    </div>
                  </details>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
