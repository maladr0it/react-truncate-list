import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "react-truncate-list/dist/styles.css";
import "./App.css";
import { App } from "./App";
import { Stress } from "./Stress";

const stress = location.pathname === "/stress";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main>
      <header>
        <h1>TruncatedRows</h1>
        <a href="/" aria-current={!stress ? "page" : undefined}>
          Playground
        </a>
        <a href="/stress" aria-current={stress ? "page" : undefined}>
          Stress test
        </a>
      </header>
      {stress ? <Stress /> : <App />}
    </main>
  </StrictMode>,
);
