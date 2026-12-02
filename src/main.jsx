import { Buffer } from "buffer";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { initMixpanel } from "./utils/mixpanel.js";
import "./index.css";
import "./styles/ui.css";
import "./styles/pregameControls.css";

window.Buffer = Buffer;
const startAnalytics = () => { void initMixpanel(); };
if ('requestIdleCallback' in window) window.requestIdleCallback(startAnalytics, { timeout: 2500 });
else window.setTimeout(startAnalytics, 800);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
