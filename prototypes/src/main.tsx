import React from "react";
import { createRoot } from "react-dom/client";
import { AppStateProvider } from "./xtr/keymapper/state/AppState";
import { MainActivity } from "./xtr/keymapper/activity/MainActivity";
import { PrototypeWorkbench } from "./xtr/keymapper/prototype/PrototypeWorkbench";
import "./styles/theme.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The prototype root element was not found.");
}

const entry = document.documentElement.dataset.entry;

createRoot(rootElement).render(
  <React.StrictMode>
    <AppStateProvider>
      {entry === "workbench" ? <PrototypeWorkbench /> : <MainActivity />}
    </AppStateProvider>
  </React.StrictMode>
);
