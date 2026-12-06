import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthProvider";
import App from "./App";
import "./styles/index.css";

// The legacy dashboards run inside an iframe. When one of them signs out or
// finds its session expired, it navigates to /login.html, which the dev
// server answers with this React app. Rendering the whole app inside the
// frame would nest a second shell, so send the top window to /login instead.
const embedded = window.self !== window.top;

if (embedded) {
  window.top.location.assign("/login");
} else {
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>
  );
}
