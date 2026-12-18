/**
 * Structured answers from Gemini 4 Live. Live has no small daily cap on the free tier, so it does the
 * second reading of every paper and answers questions, and Gemini 4 Hydrogen's few daily calls are
 * kept for the first reading. The model must call one tool; its arguments are the answer.
 */
import { Modality, type FunctionDeclaration, type GoogleGenAI, type LiveServerMessage, type Schema } from '@google/genai';

export type LiveAsk = {
  model: string;
  system: string;
  text: string;
  image?: { data: string; mimeType: string };
  schema: object;
  timeoutMs?: number;
};

export async function askLive(ai: GoogleGenAI, q: LiveAsk): Promise<Record<string, unknown>> {
  const tool: FunctionDeclaration = { name: 'save_result', description: 'Save the result. Call this exactly once.', parameters: q.schema as Schema };
  let session: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let nudged = false;
  try {
    return await new Promise<Record<string, unknown>>((ok, no) => {
      timer = setTimeout(() => no(new Error('TIMEOUT')), q.timeoutMs ?? 25_000);
      let ready = false, sent = false;
      const send = () => {
        if (!session || !ready || sent) return;
        sent = true;
        // Photo and question must travel as one ordered message. Sent as a video frame followed at once
        // by text, Live answers before it has looked (checked against gemini-4-live, 17 Dec 2026).
        if (q.image) session.sendClientContent({ turns: [{ role: 'user', parts: [{ inlineData: q.image }, { text: q.text }] }], turnComplete: true });
        else session.sendRealtimeInput({ text: q.text });
      };
      ai.live.connect({
        model: q.model,
        config: {
          responseModalities: [Modality.AUDIO],
          tools: [{ functionDeclarations: [tool] }],
          systemInstruction: `${q.system}\nDo not speak. Reply only by calling save_result once, with every field filled as described.`,
        },
        callbacks: {
          onmessage: (m: LiveServerMessage) => {
            if (m.setupComplete) { ready = true; send(); }
            const call = m.toolCall?.functionCalls?.find((c) => c.name === 'save_result');
            if (call) { ok((call.args ?? {}) as Record<string, unknown>); return; }
            if (m.serverContent?.turnComplete) {
              if (nudged) { no(new Error('Live gave no result')); return; }
              nudged = true; session?.sendRealtimeInput({ text: 'Call save_result now with what you found.' });
            }
          },
          onerror: (e) => no(new Error(`Live error: ${String((e as { message?: string })?.message ?? 'unknown').slice(0, 120)}`)),
          onclose: (e) => no(new Error(`Live closed: ${String((e as { reason?: string })?.reason ?? '').slice(0, 120)}`)),
        },
      }).then((s) => { session = s; send(); }, no);
    });
  } finally {
    clearTimeout(timer);
    try { (session as { close(): void } | null)?.close(); } catch { /* already closed */ }
  }
}

/** Runs each way in order and returns the first that works, with the name of the model that did it. */
export async function firstOf<T>(ways: [string, () => Promise<T>][]): Promise<{ value: T; by: string }> {
  const why: string[] = [];
  for (const [by, run] of ways) {
    try { return { value: await run(), by }; } catch (e) { why.push(`${by}: ${(e instanceof Error ? e.message : String(e)).replace(/key=[^\s&"']+/g, 'key=hidden').replace(/\s+/g, ' ').slice(0, 90)}`); }
  }
  throw new Error(why.join(' | ') || 'No model available');
}
