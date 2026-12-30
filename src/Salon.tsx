import { MapPin, MessageCircle, Phone, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Business } from "../shared/business.ts";
import { clock, DAYS, money } from "../shared/format.ts";
import { Chat } from "./Chat.tsx";
import { HangingTag } from "./HangingTag.tsx";
import { MessageForm } from "./MessageForm.tsx";
import { useReveal } from "./useReveal.ts";

/** The salon's page. Its hours and prices are the same data the assistant reads. */
export function Salon({ business: b }: { business: Business }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const heroButton = useRef<HTMLButtonElement>(null);
  const [pastHero, setPastHero] = useState(false);
  const openChat = () => {
    dialog.current?.showModal();
    setChatOpen(true);
  };

  // The full-screen chat is hidden on wide screens but would stay modal, freezing
  // the page, so close it when the screen widens (a tablet turned sideways).
  useEffect(() => {
    const wide = matchMedia("(width >= 64rem)"); // Tailwind's lg
    const close = () => wide.matches && dialog.current?.close();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  // The floating button appears once the one in the hero has scrolled away.
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => setPastHero(!entry.isIntersecting));
    seen.observe(heroButton.current!);
    return () => seen.disconnect();
  }, []);

  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: b.timezone }).format(new Date());

  return (
    <div className="mx-auto w-full max-w-7xl px-5 lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-12">
      <main className="pb-16">
        <div className="relative pt-10 sm:min-h-96 sm:pt-14 xl:min-h-[30rem] xl:pt-20">
          <h1 className="text-[4rem] leading-[0.9] font-extrabold tracking-tight text-teal sm:text-7xl lg:text-6xl xl:text-8xl">
            Clean <br className="sm:hidden" />
            dog.
            <br />
            Calm <br className="sm:hidden" />
            dog.
          </h1>
          <p className="mt-6 max-w-md text-lg sm:max-w-xs xl:max-w-md xl:text-xl">Grooming by the harbour, at your dog’s pace. Ask anything before you book.</p>
          <p className="mt-6 flex flex-wrap gap-3">
            <button ref={heroButton} type="button" className="btn lg:hidden" onClick={openChat}>
              <MessageCircle aria-hidden size={20} /> Ask a question
            </button>
            <a className="btn-quiet" href={`tel:${b.phone.replaceAll(" ", "")}`}>
              <Phone aria-hidden size={18} /> {b.phone}
              <span className="sr-only">, call the salon</span>
            </a>
          </p>
          {/* Hangs from the line under the header. */}
          <div style={{ viewTransitionName: "tag" }} className="absolute top-0 right-0">
            <HangingTag view="hero" active={!chatOpen} className="h-[18.5rem] w-40 sm:h-96 sm:w-52 lg:w-48 xl:h-[30rem] xl:w-72" />
          </div>
        </div>

        {b.prices.length > 0 && (
          <Section title="Prices">
            <table className="w-full text-left">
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
              <tbody className="sm:text-lg">
                {b.prices.map((p) => (
                  <tr key={p.id} className="border-t border-ink/15">
                    <th className="py-4 pr-2 font-semibold">{p.service}</th>
                    {[p.small, p.medium, p.large].map((v, i) => (
                      <td key={i} className="py-4 pl-2 text-right tabular-nums">
                        {money(v, b)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        )}

        <Section title="Opening hours" className="rounded-3xl bg-teal p-6 text-paper sm:p-8">
          <div className="grid gap-8 xl:grid-cols-[3fr_2fr]">
            <dl>
              {b.hours.map((d, i) => (
                <div key={DAYS[i]} className={`flex justify-between gap-3 border-t border-paper/20 py-2.5 ${DAYS[i] === today ? "font-bold" : ""}`}>
                  <dt>
                    {DAYS[i]}
                    {DAYS[i] === today && <span className="ml-2 rounded-full bg-paper px-2 py-0.5 text-sm text-teal">Today</span>}
                  </dt>
                  <dd className="tabular-nums">{d.closed ? "Closed" : `${clock(d.open, b)} to ${clock(d.close, b)}`}</dd>
                </div>
              ))}
            </dl>
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold">
                <MapPin aria-hidden size={20} /> Find us
              </h3>
              <p className="mt-2">
                {b.address}
                <br />
                <a className="underline" href={`mailto:${b.email}`}>
                  {b.email}
                </a>
              </p>
            </div>
          </div>
        </Section>

        <Section title="For business owners">
          <p className="max-w-lg text-lg">
            This chat can sit on any website with one line of code.{" "}
            <a className="font-semibold text-teal underline" href="/embed-example.html">
              See it on a plain page
            </a>
            .
          </p>
        </Section>
      </main>

      <aside aria-label="Ask a question" className="sticky top-6 my-10 hidden h-[calc(100dvh-10rem)] max-h-[46rem] min-h-96 flex-col overflow-hidden rounded-3xl border border-ink/15 bg-paper shadow-2xl shadow-teal/20 lg:flex">
        <h2 className="bg-teal px-5 py-4 text-lg font-bold text-paper">Ask {b.name}</h2>
        <Chat name={b.name} followUp={(q) => <MessageForm question={q} />} />
      </aside>

      {pastHero && (
        <button type="button" onClick={openChat} className="arrive btn fixed right-4 bottom-4 z-1 shadow-lg lg:hidden">
          <MessageCircle aria-hidden size={20} /> Ask
        </button>
      )}
      <dialog ref={dialog} onClose={() => setChatOpen(false)} aria-label="Ask a question" className="chat-sheet m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-paper text-ink open:flex open:flex-col lg:hidden">
        <div className="z-1 flex items-center justify-between bg-teal py-2 pr-2 pl-4 text-paper">
          <h2 className="text-lg font-bold">Ask {b.name}</h2>
          <button type="button" onClick={() => dialog.current?.close()} className="grid size-11 cursor-pointer place-items-center" aria-label="Close">
            <X aria-hidden />
          </button>
        </div>
        {/* The same tag, so its turn to the source can be seen on a phone. Hidden when a keyboard leaves little room. */}
        <HangingTag view="chat" active={chatOpen} className="mx-auto h-36 w-40 shrink-0 [@media(height<34rem)]:hidden" />
        <Chat name={b.name} followUp={(q) => <MessageForm question={q} />} />
      </dialog>
    </div>
  );
}

function Section({ title, className = "", children }: { title: string; className?: string; children: ReactNode }) {
  const ref = useReveal<HTMLElement>();
  return (
    <section ref={ref} className={`mt-16 ${className}`}>
      <h2 className="mb-4 text-3xl font-bold">{title}</h2>
      {children}
    </section>
  );
}
