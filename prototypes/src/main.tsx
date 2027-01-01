import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { AppStateProvider } from "./xtr/keymapper/state/AppState";
import "./styles/theme.css";

const MainActivity = lazy(() => import("./xtr/keymapper/activity/MainActivity").then(module => ({ default: module.MainActivity })));
const PrototypeWorkbench = lazy(() => import("./xtr/keymapper/prototype/PrototypeWorkbench").then(module => ({ default: module.PrototypeWorkbench })));

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The prototype root element was not found.");
}

const entry = document.documentElement.dataset.entry;

createRoot(rootElement).render(
  <React.StrictMode>
    <Suspense fallback={<div className="app-bootstrap-loading" role="status">Loading XtMapper prototype…</div>}>
      <AppStateProvider>
        {entry === "workbench" ? <PrototypeWorkbench /> : <MainActivity />}
      </AppStateProvider>
    </Suspense>
  </React.StrictMode>
);
