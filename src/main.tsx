import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Business } from "../shared/business.ts";
import { getBusiness } from "./api.ts";
import { Salon } from "./Salon.tsx";
import "./index.css";

function App() {
  const [business, setBusiness] = useState<Business>();
  const [error, setError] = useState<string>();

  function load() {
    setError(undefined);
    getBusiness().then(setBusiness, (e: Error) => setError(e.message));
  }
  useEffect(load, []);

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

  return (
    <>
      <header>
        <p className="bg-teal-deep px-4 py-2 text-center text-sm text-paper">Concept project. Tidewell is not a real business.</p>
      </header>
      <Salon business={business} />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
