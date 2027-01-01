import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import type { AppProfile, KeymapElement, KeymapElementKind } from "../data/models/AppProfile";

interface KeymapEditorProps {
  profile: AppProfile;
  onSave: (profile: AppProfile) => void;
  onClose: () => void;
}

const ELEMENT_TYPES: Array<{ kind: KeymapElementKind; label: string }> = [
  { kind: "key", label: "Key" },
  { kind: "dpad", label: "D-pad" },
  { kind: "camera", label: "Camera" },
  { kind: "mouse-walk", label: "Mouse walk" },
  { kind: "shift-key", label: "Shift key" },
  { kind: "swipe-key", label: "Swipe key" }
];

function createElement(kind: KeymapElementKind, index: number): KeymapElement {
  return {
    id: "keymap-" + Date.now() + "-" + index,
    kind,
    label: kind === "key" ? "New key" : kind.replaceAll("-", " "),
    key: "",
    x: 50 + (index % 3) * 8,
    y: 48 + (index % 3) * 8
  };
}

export function KeymapEditor({ profile, onSave, onClose }: KeymapEditorProps) {
  const [elements, setElements] = useState<KeymapElement[]>(profile.keymapElements ?? []);
  const [selectedId, setSelectedId] = useState<string | null>(elements[0]?.id ?? null);
  const [captureKey, setCaptureKey] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const selected = elements.find(element => element.id === selectedId) ?? null;

  const updateSelected = (patch: Partial<KeymapElement>) => {
    if (!selectedId) return;
    setElements(current => current.map(element => element.id === selectedId ? { ...element, ...patch } : element));
  };

  const addElement = (kind: KeymapElementKind) => {
    const next = createElement(kind, elements.length);
    setElements(current => [...current, next]);
    setSelectedId(next.id);
  };

  const removeSelected = () => {
    if (!selectedId) return;
    setElements(current => current.filter(element => element.id !== selectedId));
    setSelectedId(null);
  };

  const beginDrag = (event: ReactPointerEvent<HTMLButtonElement>, element: KeymapElement) => {
    event.preventDefault();
    event.stopPropagation();
    setSelectedId(element.id);
    const board = boardRef.current;
    if (!board) return;
    const bounds = board.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = element.x;
    const originY = element.y;
    event.currentTarget.setPointerCapture(event.pointerId);

    const handleMove = (move: PointerEvent) => {
      const x = Math.min(96, Math.max(4, originX + ((move.clientX - startX) / bounds.width) * 100));
      const y = Math.min(94, Math.max(6, originY + ((move.clientY - startY) / bounds.height) * 100));
      setElements(current => current.map(item => item.id === element.id ? { ...item, x, y } : item));
    };
    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp, { once: true });
    window.addEventListener("pointercancel", handleUp, { once: true });
  };

  return (
    <div className="modal-scrim editor-scrim" role="presentation">
      <section className="keymap-editor" role="dialog" aria-modal="true" aria-labelledby="keymap-title">
        <header className="editor-header">
          <div>
            <div className="eyebrow">KEYMAP EDITOR</div>
            <h2 id="keymap-title">{profile.profileName}</h2>
            <p>{profile.name} · {profile.packageName}</p>
          </div>
          <button className="icon-button" type="button" aria-label="Close editor" onClick={onClose}><X size={19} /></button>
        </header>
        <div className="editor-body">
          <div className="editor-board-wrap">
            <div className="editor-toolbar"><span>Touch layout</span><span className="muted">{elements.length} elements</span></div>
            <div className="keymap-board" ref={boardRef}>
              <div className="game-preview-label">GAME SURFACE PREVIEW</div>
              {elements.map(element => (
                <button
                  key={element.id}
                  type="button"
                  className={"keymap-node kind-" + element.kind + (selectedId === element.id ? " selected" : "")}
                  style={{ left: element.x + "%", top: element.y + "%" }}
                  onPointerDown={event => beginDrag(event, element)}
                  onClick={() => setSelectedId(element.id)}
                  aria-label={element.label + " mapping"}
                >
                  <strong>{element.key || element.label.slice(0, 3).toUpperCase()}</strong>
                  <small>{element.label}</small>
                </button>
              ))}
              {elements.length === 0 && <div className="board-empty">Add a control from the toolbar to begin.</div>}
            </div>
          </div>
          <aside className="editor-inspector">
            <div className="editor-toolbar"><span>Add control</span></div>
            <div className="element-add-grid">
              {ELEMENT_TYPES.map(item => (
                <button className="button" type="button" key={item.kind} onClick={() => addElement(item.kind)}>
                  <Plus size={14} /> {item.label}
                </button>
              ))}
            </div>
            <div className="divider" />
            <div className="editor-toolbar"><span>Selected control</span></div>
            {selected ? (
              <div className="stack">
                <label className="field-label">Name
                  <input className="field" value={selected.label} onChange={event => updateSelected({ label: event.target.value })} />
                </label>
                <label className="field-label">Assigned key
                  <input
                    className="field"
                    value={selected.key}
                    placeholder="Click and press a key"
                    onFocus={() => setCaptureKey(true)}
                    onKeyDown={event => {
                      if (!captureKey) return;
                      event.preventDefault();
                      updateSelected({ key: event.code });
                      setCaptureKey(false);
                    }}
                    onBlur={() => setCaptureKey(false)}
                  />
                </label>
                <button className="button danger" type="button" onClick={removeSelected}><Trash2 size={15} /> Remove control</button>
              </div>
            ) : <p className="muted">Select a control or add a new one.</p>}
          </aside>
        </div>
        <footer className="editor-footer">
          <span className="muted">Changes are stored in this browser prototype.</span><span className="spacer" />
          <button className="button" type="button" onClick={onClose}>Cancel</button>
          <button className="button primary" type="button" onClick={() => onSave({ ...profile, keymapElements: elements })}><Save size={16} /> Save keymap</button>
        </footer>
      </section>
    </div>
  );
}
