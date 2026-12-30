import { ArrowUp } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ask, type Reply } from "./api.ts";
import { showOnTag, tagThinking } from "./HangingTag.tsx";

interface Exchange {
  id: number;
  question: string;
  reply?: Reply;
  error?: string;
}

const SUGGESTIONS = ["How much is a full groom for a spaniel?", "Are you open now?", "My dog is nervous. Is that OK?", "Do you groom cats?"];

export function Chat({ name, followUp }: { name: string; followUp?: (question: string) => ReactNode }) {
  const [log, setLog] = useState<Exchange[]>([]);
  const [draft, setDraft] = useState("");
  const inputId = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const busy = log.some((x) => !x.reply && !x.error);

  useEffect(() => {
    // Scrolls the conversation only. scrollIntoView would move the whole page too.
    if (log.length) scroller.current!.scrollTop = scroller.current!.scrollHeight;
  }, [log]);

  async function submit(question: string) {
    if (!question.trim() || busy) return;
    const id = Date.now();
    setDraft("");
    setLog((l) => [...l, { id, question }]);
    const update = (patch: Partial<Exchange>) => setLog((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    tagThinking(true);
    try {
      const reply = await ask(question);
      update({ reply });
      showOnTag(reply.sources[0] ? { kind: "source", label: reply.sources[0].label } : { kind: reply.kind === "greeting" ? "brand" : "blank" });
    } catch (error) {
      update({ error: (error as Error).message });
    } finally {
      tagThinking(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scroller} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" role="log" aria-label="Conversation" aria-live="polite">
        {!log.length && (
          <div>
            <p className="text-muted">Ask about {name}. Answers come only from what the salon has written down.</p>
            <ul className="mt-3 flex flex-col items-start gap-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button type="button" onClick={() => submit(s)} className="min-h-11 cursor-pointer rounded-2xl border border-teal/30 px-4 py-2 text-left font-medium text-teal hover:bg-sand">
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {log.map(({ id, question, reply, error }) => (
          <div key={id} className="space-y-2">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-teal px-4 py-2 text-paper">
              <span className="sr-only">You: </span>
              {question}
            </p>
            {error && (
              <p role="alert" className="text-tomato">
                {error}
              </p>
            )}
            {!reply && !error && (
              <p className="flex items-center gap-3 py-1 text-muted">
                <svg aria-hidden viewBox="-1 -1.4 2 2.6" className="mini-tag h-8">
                  <path d="M-.35-1.11H.35L.8-.66V.99H-.8V-.66Z" fill="#0f4c4a" stroke="#c8974a" strokeWidth=".16" strokeLinejoin="round" />
                  <circle cy="-.7" r=".17" fill="var(--color-paper)" />
                </svg>
                Checking the salon’s notes…
              </p>
            )}
            {reply && (
              <div className="arrive max-w-[92%] space-y-2">
                <p className="w-fit rounded-2xl rounded-bl-sm border border-ink/15 bg-white px-4 py-2">
                  <span className="sr-only">{name}: </span>
                  {reply.text}
                </p>
                {reply.sources.map((source) => (
                  <details key={source.id} className="text-sm">
                    <summary className="tag w-fit cursor-pointer list-none py-2 pr-3 pl-7 font-semibold text-teal">
                      <span className="sr-only">Source: </span>
                      {source.label}
                    </summary>
                    <p className="mt-1 border-l-2 border-sand pl-3 text-muted">{source.text}</p>
                  </details>
                ))}
                {(reply.kind === "unknown" || reply.kind === "unavailable") && followUp?.(question)}
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="border-t border-ink/10 px-4 pt-2 text-xs text-muted">Questions go to an AI service. Leave out names and personal details.</p>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void submit(draft);
        }}
        className="flex gap-2 p-3 pt-2"
      >
        <label htmlFor={inputId} className="sr-only">
          Your question
        </label>
        <input id={inputId} className="field" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={400} placeholder="Ask a question" autoComplete="off" />
        <button type="submit" className="btn shrink-0 px-3" disabled={busy || !draft.trim()} aria-label="Send">
          <ArrowUp aria-hidden size={20} />
        </button>
      </form>
    </div>
  );
}
