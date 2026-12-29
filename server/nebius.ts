/**
 * Nebius Token Factory as Saarthi's only hosted model provider.
 *
 * When NEBIUS_API_KEY is set, every model call in the app (reading papers, reading money mail, the CFO
 * agent's tool calls, the letters) goes straight to the Token Factory chat completions API. No router,
 * no other provider, and no silent switch to another hosted model: if Token Factory fails, the caller
 * uses Saarthi's own rules, and says so.
 *
 * The rest of the server talks to one small interface, models.generateContent. This file translates it.
 */
import type { GoogleGenAI } from '@google/genai';

export const NEBIUS_DEFAULT_MODEL = 'nvidia/Nemotron-3.5-Super-VL';
export const NEBIUS_DEFAULT_BASE_URL = 'https://api.tokenfactory.nebius.com/v1';
const TIMEOUT_MS = 45_000;

export const nebiusEnabled = (): boolean => Boolean(process.env.NEBIUS_API_KEY?.trim());
export const nebiusModel = (): string => process.env.NEBIUS_MODEL?.trim() || NEBIUS_DEFAULT_MODEL;
/** Shown to the person next to every AI reading or answer. */
export const nebiusLabel = (): string => `${nebiusModel().split('/').pop()?.replace(/-/g, ' ')} on Nebius`;

type Json = Record<string, unknown>;
type Part = {
  text?: string;
  inlineData?: { data: string; mimeType: string };
  functionCall?: { id?: string; name: string; args: Json };
  functionResponse?: { id?: string; name: string; response: unknown };
};
type Message = { role?: string; parts?: Part[] };
type Request = {
  model: string;
  contents: string | Message[];
  config?: {
    systemInstruction?: string;
    responseMimeType?: string;
    responseSchema?: unknown;
    tools?: Array<{ functionDeclarations?: Array<{ name?: string; description?: string; parameters?: unknown }> }>;
  };
};
type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };

/** The app's schemas use upper-case type names and `nullable`. Token Factory takes standard JSON Schema. */
export function toJsonSchema(schema: unknown): Json {
  if (!schema || typeof schema !== 'object') return { type: 'object', properties: {} };
  const s = schema as Json;
  const out: Json = {};
  const nullable = s.nullable === true;
  if (typeof s.type === 'string') out.type = nullable ? [s.type.toLowerCase(), 'null'] : s.type.toLowerCase();
  if (typeof s.description === 'string') out.description = s.description;
  if (Array.isArray(s.enum)) out.enum = nullable ? [...s.enum, null] : s.enum;
  if (Array.isArray(s.required)) out.required = s.required;
  if (s.items) out.items = toJsonSchema(s.items);
  if (s.properties && typeof s.properties === 'object') {
    out.properties = Object.fromEntries(Object.entries(s.properties as Json).map(([k, v]) => [k, toJsonSchema(v)]));
  }
  return out;
}

export function toChatMessages(contents: string | Message[], system?: string): Json[] {
  const out: Json[] = system ? [{ role: 'system', content: system }] : [];
  if (typeof contents === 'string') return [...out, { role: 'user', content: contents }];
  for (const m of contents) {
    const parts = m.parts ?? [];
    const results = parts.filter((p) => p.functionResponse);
    if (results.length) {
      for (const p of results) {
        const r = p.functionResponse!;
        out.push({ role: 'tool', tool_call_id: r.id ?? r.name, name: r.name, content: JSON.stringify(r.response ?? null) });
      }
      continue;
    }
    const calls = parts.filter((p) => p.functionCall);
    const text = parts.map((p) => p.text ?? '').join('');
    if (m.role === 'model') {
      out.push({
        role: 'assistant',
        content: text || null,
        ...(calls.length
          ? { tool_calls: calls.map((p) => ({ id: p.functionCall!.id ?? p.functionCall!.name, type: 'function', function: { name: p.functionCall!.name, arguments: JSON.stringify(p.functionCall!.args ?? {}) } })) }
          : {}),
      });
      continue;
    }
    const images = parts.filter((p) => p.inlineData);
    out.push({
      role: 'user',
      content: images.length
        ? [
            ...images.map((p) => ({ type: 'image_url', image_url: { url: `data:${p.inlineData!.mimeType};base64,${p.inlineData!.data}` } })),
            { type: 'text', text },
          ]
        : text,
    });
  }
  return out;
}

const stripThinking = (t: string) => t.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
const stripFence = (t: string) => t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

function parseArgs(raw: string): Json {
  try {
    const v = JSON.parse(raw || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {};
  } catch {
    return {}; // the household tools validate their own inputs and return an error the model can read
  }
}

async function generateContent(req: Request): Promise<unknown> {
  const key = process.env.NEBIUS_API_KEY?.trim();
  if (!key) throw new Error('NEBIUS_API_KEY is not configured on the server.');
  const { config = {} } = req;
  const declarations = (config.tools ?? []).flatMap((t) => t.functionDeclarations ?? []);
  const wantsJson = config.responseMimeType === 'application/json';
  const body: Json = {
    model: req.model,
    messages: toChatMessages(req.contents, config.systemInstruction),
    temperature: 0,
    ...(declarations.length
      ? { tools: declarations.map((d) => ({ type: 'function', function: { name: d.name, description: d.description, parameters: toJsonSchema(d.parameters) } })), tool_choice: 'auto' }
      : {}),
    ...(wantsJson ? { response_format: { type: 'json_schema', json_schema: { name: 'saarthi_result', schema: toJsonSchema(config.responseSchema) } } } : {}),
  };
  const base = (process.env.NEBIUS_BASE_URL?.trim() || NEBIUS_DEFAULT_BASE_URL).replace(/\/+$/, '');
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new Error((e as Error).name === 'TimeoutError' ? 'TIMEOUT' : 'UNAVAILABLE: Token Factory could not be reached');
  }
  if (!res.ok) {
    // The body can repeat the prompt, so only the status goes into the error.
    const tag = res.status === 429 ? 'RESOURCE_EXHAUSTED: ' : res.status === 401 || res.status === 403 ? 'PERMISSION_DENIED: ' : res.status >= 500 ? 'UNAVAILABLE: ' : '';
    throw new Error(`${tag}Token Factory returned ${res.status}`);
  }
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string | null; tool_calls?: ToolCall[] } }> };
  const message = data.choices?.[0]?.message;
  if (!message) throw new Error('Token Factory returned no answer');
  const plain = stripThinking(message.content ?? '');
  const text = wantsJson ? stripFence(plain) : plain;
  const functionCalls = (message.tool_calls ?? []).map((c) => ({ id: c.id, name: c.function.name, args: parseArgs(c.function.arguments) }));
  return {
    text,
    functionCalls: functionCalls.length ? functionCalls : undefined,
    candidates: [{ content: { role: 'model', parts: [...(text ? [{ text }] : []), ...functionCalls.map((functionCall) => ({ functionCall }))] } }],
  };
}

/** Same shape as the client the routes already use, limited to the one method they call. */
export function createNebiusClient(): GoogleGenAI {
  return { models: { generateContent } } as unknown as GoogleGenAI;
}
