import { useId, useState, type FormEvent } from "react";
import { leaveMessage } from "./api.ts";

/** Offered when the assistant does not know. Asks only for what a reply needs. */
export function MessageForm({ question }: { question: string }) {
  const [state, setState] = useState<"closed" | "open" | "sending" | "sent">("closed");
  const [error, setError] = useState<string>();
  const id = useId();

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as { name: string; contact: string; text: string };
    setState("sending");
    setError(undefined);
    try {
      await leaveMessage(data);
      setState("sent");
    } catch (e) {
      setError((e as Error).message);
      setState("open");
    }
  }

  if (state === "closed")
    return (
      <button type="button" className="btn-quiet" onClick={() => setState("open")}>
        Leave a message
      </button>
    );
  if (state === "sent")
    return (
      <p role="status" className="font-semibold text-teal">
        Message sent.
        {location.pathname !== "/widget" && (
          <>
            {" "}
            You can see it in the{" "}
            <a className="underline" href="/owner">
              owner’s inbox
            </a>
            .
          </>
        )}
      </p>
    );

  return (
    <form onSubmit={send} className="space-y-3 rounded-xl border border-ink/15 bg-white p-3">
      <label className="block text-sm font-semibold">
        Your name
        <input name="name" className="field mt-1 font-normal" required maxLength={60} autoComplete="name" autoFocus />
      </label>
      <label className="block text-sm font-semibold">
        Email or phone
        <input name="contact" className="field mt-1 font-normal" required maxLength={80} aria-describedby={id} />
      </label>
      <label className="block text-sm font-semibold">
        Message
        <textarea name="text" className="field mt-1 font-normal" rows={3} required maxLength={600} defaultValue={question} />
      </label>
      <p id={id} className="text-sm text-muted">
        Used only to reply to you. This demo deletes it within a day.
      </p>
      {error && (
        <p role="alert" className="text-sm text-tomato">
          {error}
        </p>
      )}
      <button type="submit" className="btn" disabled={state === "sending"}>
        {state === "sending" && <span aria-hidden className="spinner" />}
        {state === "sending" ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
