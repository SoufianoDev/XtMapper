import { BookOpen, ExternalLink, ShieldAlert } from "lucide-react";

export function HelpScreen() {
  return (
    <div className="page">
      <div className="eyebrow">DOCUMENTATION</div>
      <h1 className="page-title">Help</h1>
      <p className="page-subtitle">How to interpret this browser prototype and where to find the Android implementation.</p>
      <div className="grid two help-grid">
        <section className="card stack"><BookOpen size={23} /><h2>About XtMapper</h2><p>XtMapper maps keyboard and mouse input to touch interactions for Android games. The Android application contains the privileged input service, keymap editor and profile storage.</p><a className="button" href="https://github.com/Xtr126/XtMapper" target="_blank" rel="noreferrer">Android source repository <ExternalLink size={14} /></a></section>
        <section className="card stack"><ShieldAlert size={23} /><h2>Prototype limitations</h2><p>This website cannot start an Android foreground service, request Root or Shizuku, change Android permissions, launch installed APKs, or create a real Android Virtual Display. Those capabilities are represented as labelled simulations.</p><a className="button" href="https://xtr126.github.io/XtMapper-docs/features/virtual_desktop/" target="_blank" rel="noreferrer">Virtual Desktop documentation <ExternalLink size={14} /></a></section>
      </div>
      <section className="card stack">
        <h2>Browser capabilities versus Android capabilities</h2>
        <p><strong>Real browser APIs:</strong> Gamepad, WebHID (with permission), keyboard and pointer events, local storage, file selection, ZIP reading and downloading.</p>
        <p><strong>Simulated Android behavior:</strong> Root, Shizuku, Android permissions, foreground service lifecycle, app installation and launch, virtual displays, and privileged input injection.</p>
        <p className="small-note">The legacy Workbench remains available for the original device-preview and touch-simulation test suite.</p>
        <a className="button" href="../legacy/index.html">Open legacy Workbench</a>
      </section>
    </div>
  );
}
