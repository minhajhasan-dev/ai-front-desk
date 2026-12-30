import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type { Business } from "../shared/business.ts";
import { getBusiness } from "./api.ts";
import { Owner } from "./Owner.tsx";
import { Salon } from "./Salon.tsx";
import { Widget } from "./Widget.tsx";
import "./index.css";

/** Changes the page with a cross-fade where the browser supports it. */
function change(update: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return update();
  document.startViewTransition(() => flushSync(update));
}

function App() {
  const [business, setBusiness] = useState<Business>();
  const [error, setError] = useState<string>();
  const [path, setPath] = useState(location.pathname);

  function load() {
    setError(undefined);
    getBusiness().then(
      (b) =>
        change(() => {
          document.getElementById("loader")?.remove();
          setBusiness(b);
        }),
      (e: Error) => {
        document.getElementById("loader")?.remove();
        setError(e.message);
      },
    );
  }
  useEffect(load, []);

  // Moves between the two views without reloading, so the loader is not shown again.
  useEffect(() => {
    const go = () =>
      change(() => {
        setPath(location.pathname);
        scrollTo(0, 0);
      });
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a");
      if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (link.origin !== location.origin || !["/", "/owner"].includes(link.pathname)) return;
      e.preventDefault();
      if (link.pathname === location.pathname) return;
      history.pushState(null, "", link.href);
      go();
    };
    document.addEventListener("click", onClick);
    addEventListener("popstate", go);
    return () => {
      document.removeEventListener("click", onClick);
      removeEventListener("popstate", go);
    };
  }, []);

  const owner = path === "/owner";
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
  if (!business) return null; // The loader in index.html is still showing.
  if (path === "/widget") return <Widget business={business} />;

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header>
        <p className="bg-teal-deep px-4 py-2 text-center text-sm text-paper">Concept project. Tidewell is not a real business.</p>
        <div className="border-b border-ink/10">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-2">
            <a href="/" className="flex min-h-11 items-center gap-2 font-display text-xl font-extrabold text-teal">
              <img src="/favicon.svg" alt="" width="28" height="28" style={owner ? { viewTransitionName: "tag" } : undefined} />
              Tidewell
            </a>
            <nav aria-label="View" className="flex rounded-full bg-sand p-1 text-sm font-semibold sm:text-base">
              {[
                ["/", "Customer"],
                ["/owner", "Owner"],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  aria-current={owner === (href === "/owner") ? "page" : undefined}
                  className="flex min-h-11 items-center rounded-full px-4 text-teal aria-[current]:bg-teal aria-[current]:text-paper"
                >
                  {label}
                  <span className="sr-only"> view</span>
                </a>
              ))}
            </nav>
          </div>
        </div>
      </header>
      {owner ? <Owner business={business} onChange={setBusiness} /> : <Salon business={business} />}
      <footer className="mt-auto bg-teal-deep text-paper">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 pt-8 pb-24 sm:flex-row sm:justify-between lg:pb-8">
          <p>
            <strong className="font-display">{business.name}</strong> is a fictional salon.
          </p>
          <p>
            Designed and built by{" "}
            <a className="underline" href="https://minhajhasan.com">
              Minhajul Hasan
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
