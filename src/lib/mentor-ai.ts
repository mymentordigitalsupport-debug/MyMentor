type ChatRole = "user" | "assistant";

export type MentorChatInput = { role: ChatRole; content: string };

export class MentorInferenceError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Mentor AI request failed (${status}).`);
    this.status = status;
  }
}

const WINDOW_MS = 10 * 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const requestWindows = new Map<string, { count: number; startedAt: number }>();
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export function checkMentorRateLimit(key: string) {
  const now = Date.now();
  const current = requestWindows.get(key);
  if (!current || now - current.startedAt >= WINDOW_MS) {
    requestWindows.set(key, { count: 1, startedAt: now });
    return true;
  }
  if (current.count >= MAX_REQUESTS_PER_WINDOW) return false;
  current.count += 1;
  return true;
}

export async function generateMentorReply(messages: MentorChatInput[], knowledgeContext: string, availableRoutes: string) {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) throw new Error("Mentor AI is not configured.");

  const latestMemberMessage = [...messages].reverse().find((message) => message.role === "user")?.content ?? "";
  const prompt = [
    latestMemberMessage,
    knowledgeContext ? `Verified MyMentor facts:\n${knowledgeContext.slice(0, 1_600)}` : "",
    availableRoutes ? `Available My Mentor pages: ${availableRoutes}` : "",
  ].filter(Boolean).join("\n\n").slice(0, 2_400);

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${groqKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
      temperature: 0.4,
      max_tokens: 700,
      messages: [
        { role: "system", content: "You are My Mentor Guide. Give concise, compassionate, practical answers. Use only the verified facts supplied by the app. Never claim to be a human or provide medical, legal, or emergency care. Format useful page links as [Page name](/path). Link only pages listed under Available My Mentor pages; do not suggest unavailable member pages to guests. Use short paragraphs, **bold** text, and bullets when helpful. Do not show raw paths in parentheses after page names." },
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) throw new MentorInferenceError(response.status);
  const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const reply = payload.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error("Groq returned an empty response.");
  return reply.slice(0, 4_000);
}
