import { useEffect } from "react";
import type { Business } from "../shared/business.ts";
import { Chat } from "./Chat.tsx";
import { MessageForm } from "./MessageForm.tsx";

/** The chat on its own, shown in a frame on another website. */
export function Widget({ business }: { business: Business }) {
  // Key presses inside a frame do not reach the host page, so pass Escape on.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && window.parent.postMessage("front-desk:close", "*");
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main aria-label="Chat" className="flex h-dvh flex-col">
      <header className="bg-teal px-4 py-3 text-paper">
        <h1 className="text-lg font-bold">Ask {business.name}</h1>
        <p className="text-sm">Concept demo. Not a real business.</p>
      </header>
      <Chat name={business.name} followUp={(q) => <MessageForm question={q} />} />
    </main>
  );
}
