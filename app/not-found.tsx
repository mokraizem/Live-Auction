import Link from "next/link";
import button from "../components/button.module.css";

export default function NotFound() {
  return (
    <main style={{ display: "grid", justifyItems: "start", gap: "var(--s4)", padding: "var(--s7) var(--margin)" }}>
      <h1 style={{ font: "var(--large-title)" }}>There is no lot here</h1>
      <p>The address may be mistyped.</p>
      <Link href="/" className={button.button} style={{ textDecoration: "none" }}>
        See what is on sale
      </Link>
    </main>
  );
}
