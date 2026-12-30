import { MessageCircle, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Business } from "../shared/business.ts";
import { clock, DAYS, money } from "../shared/format.ts";
import { Chat } from "./Chat.tsx";
import { MessageForm } from "./MessageForm.tsx";

/** The salon's page. Its hours and prices are the same data the assistant reads. */
export function Salon({ business: b }: { business: Business }) {
  const dialog = useRef<HTMLDialogElement>(null);

  // The full-screen chat is hidden on wide screens but would stay modal, freezing
  // the page, so close it when the screen widens (a tablet turned sideways).
  useEffect(() => {
    const wide = matchMedia("(width >= 64rem)"); // Tailwind's lg
    const close = () => wide.matches && dialog.current?.close();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-5 lg:grid lg:grid-cols-[1fr_25rem] lg:gap-12">
      <main className="pt-8 pb-28 lg:pb-16">
        <h1 className="text-5xl leading-[0.95] font-extrabold tracking-tight text-teal sm:text-7xl">
          Clean dog.
          <br />
          Calm dog.
        </h1>
        <p className="mt-5 max-w-md text-lg">Grooming by the harbour, at your dog’s pace. Ask anything before you book.</p>
        <p className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="btn lg:hidden" onClick={() => dialog.current?.showModal()}>
            <MessageCircle aria-hidden size={20} /> Ask a question
          </button>
          <a className="btn-quiet" href={`tel:${b.phone.replaceAll(" ", "")}`}>
            Call {b.phone}
          </a>
        </p>

        {b.prices.length > 0 && (
          <>
            <h2 className="mt-14 text-2xl font-bold">Prices</h2>
            <table className="mt-3 w-full text-left">
              <thead className="text-sm text-muted">
                <tr>
                  <th className="py-2 font-medium">Service</th>
                  {["Small", "Medium", "Large"].map((s) => (
                    <th key={s} className="py-2 pl-2 text-right font-medium">
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.prices.map((p) => (
                  <tr key={p.id} className="border-t border-ink/10">
                    <th className="py-3 pr-2 font-semibold">{p.service}</th>
                    {[p.small, p.medium, p.large].map((v, i) => (
                      <td key={i} className="py-3 pl-2 text-right tabular-nums">
                        {money(v, b)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <h2 className="mt-12 text-2xl font-bold">Opening hours</h2>
        <dl className="mt-3 max-w-md">
          {b.hours.map((d, i) => (
            <div key={DAYS[i]} className="flex justify-between border-t border-ink/10 py-2">
              <dt>{DAYS[i]}</dt>
              <dd className={d.closed ? "text-muted" : "tabular-nums"}>{d.closed ? "Closed" : `${clock(d.open, b)} to ${clock(d.close, b)}`}</dd>
            </div>
          ))}
        </dl>

        <h2 className="mt-12 text-2xl font-bold">Find us</h2>
        <p className="mt-2">
          {b.address}
          <br />
          <a className="underline" href={`mailto:${b.email}`}>
            {b.email}
          </a>
        </p>

        <h2 className="mt-12 text-2xl font-bold">For business owners</h2>
        <p className="mt-2 max-w-md">
          This chat can sit on any website with one line of code.{" "}
          <a className="underline" href="/embed-example.html">
            See it on a plain page
          </a>
          .
        </p>
      </main>

      <aside aria-label="Ask a question" className="sticky top-4 my-8 hidden h-[calc(100dvh-7rem)] max-h-[46rem] flex-col overflow-hidden rounded-2xl border border-ink/15 bg-paper shadow-xl shadow-teal/10 lg:flex">
        <h2 className="bg-teal px-4 py-3 text-lg font-bold text-paper">Ask {b.name}</h2>
        <Chat name={b.name} followUp={(q) => <MessageForm question={q} />} />
      </aside>

      <button type="button" onClick={() => dialog.current?.showModal()} className="btn fixed right-4 bottom-4 shadow-lg lg:hidden">
        <MessageCircle aria-hidden size={20} /> Ask
      </button>
      <dialog ref={dialog} aria-label="Ask a question" className="m-0 h-dvh max-h-none w-full max-w-none bg-paper text-ink open:flex open:flex-col lg:hidden">
        <div className="flex items-center justify-between bg-teal py-2 pr-2 pl-4 text-paper">
          <h2 className="text-lg font-bold">Ask {b.name}</h2>
          <button type="button" onClick={() => dialog.current?.close()} className="grid size-11 cursor-pointer place-items-center" aria-label="Close">
            <X aria-hidden />
          </button>
        </div>
        <Chat name={b.name} followUp={(q) => <MessageForm question={q} />} />
      </dialog>
    </div>
  );
}
