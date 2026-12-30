import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { instructions, readReply, replySchema, type Assistant } from "./assistant.ts";

const said = (type: "user_input" | "model_output", text: string) => ({ type, content: [{ type: "text" as const, text }] });

export function geminiAssistant(model: string, client = new GoogleGenAI({})): Assistant {
  return async ({ businessName, facts, now, history, question }) => {
    const interaction = await client.interactions.create(
      {
        model,
        // Do not keep the conversation on Google's side.
        store: false,
        system_instruction: instructions(businessName, facts),
        input: [
          ...history.flatMap((t) => [said("user_input", t.question), said("model_output", t.answer)]),
          said("user_input", `(Current time: ${now})\n\n${question}`),
        ],
        generation_config: { thinking_level: "low" },
        response_format: { type: "text", mime_type: "application/json", schema: z.toJSONSchema(replySchema) },
      },
      { timeout: 20_000, maxRetries: 1 },
    );
    return readReply(interaction.status === "completed" ? interaction.output_text : undefined);
  };
}
