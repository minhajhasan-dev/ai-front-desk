import type { Business } from "../shared/business.ts";

export interface Reply {
  kind: "answer" | "unknown" | "greeting" | "off_topic" | "unavailable";
  text: string;
  sources: { id: string; label: string; text: string }[];
}

const KEY = "tidewell-session";
let memory: string | null = null;
let creating: Promise<string> | null = null;

// Storage can be blocked, for instance inside an embedded frame.
function stored() {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

function remember(token: string) {
  memory = token;
  try {
    localStorage.setItem(KEY, token);
  } catch {}
}

export class ApiError extends Error {}

async function send(path: string, init: RequestInit) {
  const response = await fetch(path, init).catch(() => {
    throw new ApiError("No connection. Check your internet and try again.");
  });
  return response;
}

function newSession() {
  creating ??= send("/api/session", { method: "POST" })
    .then(async (response) => {
      if (!response.ok) throw new ApiError((await response.json().catch(() => null))?.error ?? "The demo could not start.");
      const { token } = await response.json();
      remember(token);
      return token as string;
    })
    .finally(() => (creating = null));
  return creating;
}

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const call = (token: string) =>
    send(path, {
      method,
      headers: { "x-session": token, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });

  let response = await call(stored() ?? (await newSession()));
  // Demo sessions last a day. Start a fresh one without bothering the visitor.
  if (response.status === 401) response = await call(await newSession());
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ApiError(data?.error ?? "Something went wrong. Try again.");
  return data as T;
}

export const getBusiness = () => api<Business>("/api/business");
export const ask = (question: string) => api<Reply>("/api/ask", "POST", { question });
export interface Message {
  id: string;
  name: string;
  contact: string;
  text: string;
  done: boolean;
  createdAt: string;
}

export const saveBusiness = (business: Business) => api<Business>("/api/business", "PUT", business);
export const resetDemo = () => api<Business>("/api/reset", "POST");
export const getMessages = () => api<Message[]>("/api/messages");
export const leaveMessage = (message: { name: string; contact: string; text: string }) => api<Message>("/api/messages", "POST", message);
export const setDone = (id: string, done: boolean) => api<void>(`/api/messages/${id}`, "PATCH", { done });
export const deleteMessage = (id: string) => api<void>(`/api/messages/${id}`, "DELETE");
