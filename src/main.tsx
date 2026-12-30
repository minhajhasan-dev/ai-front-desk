import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Business } from "../shared/business.ts";
import { getBusiness } from "./api.ts";
import { Owner } from "./Owner.tsx";
import { Salon } from "./Salon.tsx";
import { Widget } from "./Widget.tsx";
import "./index.css";

function App() {
  const [business, setBusiness] = useState<Business>();
  const [error, setError] = useState<string>();

  function load() {
    setError(undefined);
    getBusiness().then(setBusiness, (e: Error) => setError(e.message));
  }
  useEffect(load, []);

  const owner = location.pathname === "/owner";
  if (error)
    return (
      <main className="mx-auto max-w-md p-6">
        <h1 className="text-2xl font-bold">The demo did not load</h1>
        <p className="mt-2 mb-4">{error}</p>
        <button type="button" className="btn" onClick={load}>
          Try again
        </button>
      </main>
    );
  if (!business) return <p className="p-6 text-muted">Opening the salon…</p>;
  if (location.pathname === "/widget") return <Widget business={business} />;

  return (
    <>
      <header>
        <p className="bg-teal-deep px-4 py-2 text-center text-sm text-paper">Concept project. Tidewell is not a real business.</p>
        <nav aria-label="View" className="mx-auto flex max-w-6xl justify-end gap-1 px-5 pt-3 font-semibold">
          {[
            ["/", "Customer view"],
            ["/owner", "Owner view"],
          ].map(([href, label]) => (
            <a key={href} href={href} aria-current={owner === (href === "/owner") ? "page" : undefined} className="flex min-h-11 items-center rounded-full px-4 text-teal aria-[current]:bg-sand">
              {label}
            </a>
          ))}
        </nav>
      </header>
      {owner ? <Owner business={business} onChange={setBusiness} /> : <Salon business={business} />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
