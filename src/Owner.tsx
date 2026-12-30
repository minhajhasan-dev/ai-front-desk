import { Check, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Business } from "../shared/business.ts";
import { DAYS } from "../shared/format.ts";
import { deleteMessage, getMessages, resetDemo, saveBusiness, setDone, type Message } from "./api.ts";

export function Owner({ business, onChange }: { business: Business; onChange: (b: Business) => void }) {
  return (
    <main className="mx-auto max-w-3xl space-y-12 px-5 py-8">
      <div>
        <h1 className="text-4xl font-extrabold text-teal">Front desk</h1>
        <p className="mt-2">Change anything, save, then ask the assistant again. This copy is yours alone and lasts a day.</p>
      </div>
      <Inbox business={business} />
      <Editor business={business} onChange={onChange} />
    </main>
  );
}

function Inbox({ business }: { business: Business }) {
  const [messages, setMessages] = useState<Message[]>();
  const [error, setError] = useState<string>();

  const load = () => getMessages().then(setMessages, (e: Error) => setError(e.message));
  useEffect(() => void load(), []);

  const act = (work: Promise<void>) => {
    setError(undefined);
    work.then(load, (e: Error) => setError(e.message));
  };

  const when = new Intl.DateTimeFormat(business.locale, {
    timeZone: business.timezone,
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
    hour12: business.hour12,
  });

  return (
    <section aria-labelledby="inbox">
      <h2 id="inbox" className="text-2xl font-bold">
        Messages
      </h2>
      <p className="text-muted">Questions the assistant would not guess at.</p>
      {error && (
        <p role="alert" className="mt-2 text-tomato">
          {error}
        </p>
      )}
      {!messages && !error && (
        <div role="status" className="mt-3 rounded-xl border border-ink/15 bg-white p-4">
          <span className="sr-only">Loading messages</span>
          <div className="skeleton h-5 w-3/5" />
          <div className="skeleton mt-3 h-4 w-2/5" />
          <div className="mt-4 flex gap-2">
            <div className="skeleton h-11 w-40 rounded-full" />
            <div className="skeleton h-11 w-28 rounded-full" />
          </div>
        </div>
      )}
      {messages?.length === 0 && (
        <p className="mt-3 rounded-xl border border-dashed border-ink/30 p-4">
          No messages yet. Ask the <a className="underline" href="/">assistant</a> something the salon never wrote down, such as “Do you groom cats?”
        </p>
      )}
      <ul className="mt-3 space-y-3">
        {messages?.map((m) => (
          <li key={m.id} className="arrive rounded-xl border border-ink/15 bg-white p-4">
            <p className={m.done ? "text-muted line-through" : "font-medium"}>{m.text}</p>
            <p className="mt-1 text-sm text-muted break-words">
              {m.name}, {m.contact}. {when.format(new Date(m.createdAt))}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn-quiet" onClick={() => act(setDone(m.id, !m.done))}>
                {m.done ? "Mark as waiting" : "Mark as replied"}
              </button>
              <button type="button" className="btn-quiet" onClick={() => act(deleteMessage(m.id))}>
                <Trash2 aria-hidden size={18} /> Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const CURRENCIES = { GBP: "Pounds (£)", EUR: "Euros (€)", USD: "US dollars ($)", CAD: "Canadian dollars", AUD: "Australian dollars" };
const LOCALES = { "en-GB": "United Kingdom", "en-IE": "Ireland", "en-US": "United States", "en-CA": "Canada", "en-AU": "Australia" };

function Editor({ business, onChange }: { business: Business; onChange: (b: Business) => void }) {
  const [form, setForm] = useState(business);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string>();
  // Bumped after a save or reset, so price fields re-read the stored value.
  const [version, setVersion] = useState(0);
  const set = (patch: Partial<Business>) => {
    setForm((f) => ({ ...f, ...patch }));
    setStatus("idle");
  };
  const setAt = <K extends "hours" | "prices" | "notes">(key: K, index: number, patch: Partial<Business[K][number]>) =>
    set({ [key]: form[key].map((row, i) => (i === index ? { ...row, ...patch } : row)) });

  async function run(work: Promise<Business>) {
    setStatus("saving");
    setError(undefined);
    try {
      const saved = await work;
      setForm(saved);
      setVersion((v) => v + 1);
      onChange(saved);
      setStatus("saved");
    } catch (e) {
      setError((e as Error).message);
      setStatus("idle");
    }
  }

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void run(saveBusiness(form));
      }}
      className="space-y-10"
    >
      <Group title="Opening hours">
        {form.hours.map((d, i) => (
          <fieldset key={DAYS[i]} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ink/10 py-2">
            <legend className="sr-only">{DAYS[i]}</legend>
            <span className="w-24 font-semibold" aria-hidden>
              {DAYS[i]}
            </span>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="size-5 accent-teal" checked={!d.closed} onChange={(e) => setAt("hours", i, { closed: !e.target.checked })} />
              Open
            </label>
            {!d.closed && (
              <div className="flex items-center gap-2">
                <input type="time" aria-label="Opens" className="field w-36" required value={d.open} onChange={(e) => setAt("hours", i, { open: e.target.value })} />
                <span>to</span>
                <input type="time" aria-label="Closes" className="field w-36" required value={d.close} onChange={(e) => setAt("hours", i, { close: e.target.value })} />
              </div>
            )}
          </fieldset>
        ))}
      </Group>

      <Group key={version} title="Prices">
        {form.prices.map((p, i) => (
          <fieldset key={p.id} className="space-y-2 border-t border-ink/10 py-3">
            <legend className="sr-only">{p.service || "New service"}</legend>
            <div className="flex gap-2">
              <input aria-label="Service" className="field font-semibold" required maxLength={60} value={p.service} onChange={(e) => setAt("prices", i, { service: e.target.value })} />
              <Remove label={`Remove ${p.service}`} onClick={() => set({ prices: form.prices.filter((x) => x.id !== p.id) })} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(["small", "medium", "large"] as const).map((size) => (
                <label key={size} className="text-sm capitalize">
                  {size}
                  <Amount value={p[size]} onChange={(v) => setAt("prices", i, { [size]: v })} />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        {form.prices.length < 12 && (
          <Add onClick={() => set({ prices: [...form.prices, { id: newId(), service: "", small: 0, medium: 0, large: 0 }] })}>Add a service</Add>
        )}
      </Group>

      <Group title="Things customers ask">
        {form.notes.map((n, i) => (
          <fieldset key={n.id} className="space-y-2 border-t border-ink/10 py-3">
            <legend className="sr-only">{n.title || "New topic"}</legend>
            <div className="flex gap-2">
              <input aria-label="Topic" className="field font-semibold" required maxLength={60} value={n.title} onChange={(e) => setAt("notes", i, { title: e.target.value })} />
              <Remove label={`Remove ${n.title}`} onClick={() => set({ notes: form.notes.filter((x) => x.id !== n.id) })} />
            </div>
            <textarea aria-label="What the assistant may say" className="field field-sizing-content min-h-24" rows={3} required maxLength={500} value={n.text} onChange={(e) => setAt("notes", i, { text: e.target.value })} />
          </fieldset>
        ))}
        {form.notes.length < 15 && <Add onClick={() => set({ notes: [...form.notes, { id: newId(), title: "", text: "" }] })}>Add a topic</Add>}
      </Group>

      <Group title="Business details">
        <div className="grid gap-3 sm:grid-cols-2">
          {(["name", "phone", "email", "address"] as const).map((key) => (
            <label key={key} className="text-sm font-semibold capitalize">
              {key}
              <input className="field mt-1 font-normal" type={key === "email" ? "email" : "text"} required maxLength={{ name: 60, phone: 30, email: 80, address: 160 }[key]} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} />
            </label>
          ))}
          <Select label="Country" value={form.locale} options={LOCALES} onChange={(v) => set({ locale: v as Business["locale"] })} />
          <Select label="Currency" value={form.currency} options={CURRENCIES} onChange={(v) => set({ currency: v as Business["currency"] })} />
          <Select label="Timezone" value={form.timezone} options={Object.fromEntries(Intl.supportedValuesOf("timeZone").map((z) => [z, z.replaceAll("_", " ")]))} onChange={(v) => set({ timezone: v })} />
          <Select label="Clock" value={String(form.hour12)} options={{ true: "12-hour (5:30 pm)", false: "24-hour (17:30)" }} onChange={(v) => set({ hour12: v === "true" })} />
        </div>
      </Group>

      <div className="sticky bottom-0 -mx-5 flex flex-wrap items-center gap-3 border-t border-ink/10 bg-paper px-5 py-3">
        <button type="submit" className="btn" disabled={status === "saving"}>
          {status === "saving" && <span aria-hidden className="spinner" />}
          {status === "saving" ? "Saving…" : "Save changes"}
        </button>
        <button type="button" className="btn-quiet" disabled={status === "saving"} onClick={() => void run(resetDemo())}>
          Reset demo
        </button>
        <p role="status" className="font-semibold text-teal">
          {status === "saved" && (
            <span className="arrive flex items-center gap-2">
              <Check aria-hidden size={20} strokeWidth={3} className="tick" />
              <span>
                Saved. <a className="underline" href="/">Ask the assistant</a>
              </span>
            </span>
          )}
        </p>
        {error && (
          <p role="alert" className="text-tomato">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}

const newId = () => Math.random().toString(36).slice(2, 10);

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

/** Typed in pounds or euros, kept in minor units. */
function Amount({ value, onChange }: { value: number; onChange: (minor: number) => void }) {
  const [text, setText] = useState(String(value / 100));
  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      max={10000}
      step="0.01"
      required
      className="field mt-1 tabular-nums"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange(Math.round(Number(e.target.value) * 100));
      }}
    />
  );
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: Record<string, string>; onChange: (v: string) => void }) {
  return (
    <label className="text-sm font-semibold">
      {label}
      <select className="field mt-1 font-normal" value={value} onChange={(e) => onChange(e.target.value)}>
        {Object.entries(options).map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} onClick={onClick} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-tomato hover:bg-sand">
    <Trash2 aria-hidden size={20} />
  </button>
);

const Add = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" className="btn-quiet" onClick={onClick}>
    <Plus aria-hidden size={18} /> {children}
  </button>
);
