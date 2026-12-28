"use client";

import button from "../components/button.module.css";

export default function ErrorPage() {
  return (
    <main style={{ display: "grid", justifyItems: "start", gap: "var(--s4)", padding: "var(--s7) var(--margin)" }}>
      <h1 style={{ font: "var(--large-title)" }}>The saleroom is not answering</h1>
      <p>It may be restarting. Your bids are safe on the server.</p>
      <button type="button" className={button.button} onClick={() => location.reload()}>
        Try again
      </button>
    </main>
  );
}
