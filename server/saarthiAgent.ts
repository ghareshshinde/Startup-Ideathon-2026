import {
  FunctionTool,
  GOOGLE_SEARCH,
  Gemini,
  InMemoryRunner,
  LlmAgent,
  isFinalResponse,
  stringifyContent,
} from '@google/adk';
import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';
import { z } from 'zod';
import { STRINGS } from '../src/config/strings.ts';
import {
  createHouseholdToolExecutor,
  verifyRupeeNumbersInText,
} from '../src/engine/householdTools.ts';
import { maskSensitiveData } from '../src/engine/masker.ts';
import { guardEgress } from './security.ts';
import type {
  AskSourceLink,
  HouseholdSnapshot,
  Language,
} from '../src/types/money.ts';

export interface AskTurnInput {
  question: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  snapshot: HouseholdSnapshot;
  language: Language;
}

export interface AskTurnResult {
  answer: string;
  agentName: string;
  toolsUsed: string[];
  usedGoogleSearch: boolean;
  sources: AskSourceLink[];
  verified: boolean;
  engine: 'adk' | 'genai-fallback' | 'rules';
}

const MAX_SENTENCES = 2;

function clampToTwoShortSentences(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  // Split on sentence terminators (English . ! ? and Hindi ।) while preserving decimals/abbreviations reasonably
  const parts = clean.match(/[^.!?।]+[.!?।]*/g);
  if (!parts) return clean;
  return parts
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, MAX_SENTENCES)
    .join(' ')
    .trim();
}

function dedupeSources(sources: AskSourceLink[]): AskSourceLink[] {
  const seen = new Set<string>();
  const out: AskSourceLink[] = [];
  for (const s of sources) {
    if (!s.uri || seen.has(s.uri)) continue;
    seen.add(s.uri);
    out.push(s);
  }
  return out.slice(0, 4);
}

function extractGroundingSources(obj: unknown): AskSourceLink[] {
  const out: AskSourceLink[] = [];
  if (!obj || typeof obj !== 'object') return out;
  const meta = obj as {
    groundingChunks?: Array<{
      web?: { uri?: string; title?: string };
    }>;
  };
  for (const chunk of meta.groundingChunks ?? []) {
    const uri = chunk?.web?.uri?.trim();
    if (!uri) continue;
    const title = chunk?.web?.title?.trim() || uri;
    out.push({ title, uri });
  }
  return out;
}

function buildCfoInstruction(language: Language, todayISO: string, retryNote?: string): string {
  const langRule =
    language === 'hi'
      ? 'Respond in natural Hindi (Devanagari) unless the user clearly asked in English.'
      : 'Respond in plain English unless the user wrote in Hindi (Devanagari), in which case respond in natural Hindi.';

  return [
    'You are saarthi_cfo, the calm financial advisor for the Sharma family (Aarav, Priya, Rajesh/Papa, Sunita/Mummy, Rohan).',
    `Today is ${todayISO}.`,
    'CRITICAL RULES:',
    '1. Every rupee (₹) figure, date, balance, due, or transfer impact MUST come directly from calling your household tools (get_overview, get_member, get_account, list_items, simulate_transfer). NEVER invent, estimate, or mentally compute a new ₹ figure that does not appear verbatim in a tool response.',
    '2. If the user asks a general Indian banking, credit card late fee, EMI bounce charge, RBI, or LIC policy rule question (e.g. "What is the late fee on an HDFC card?"), hand off immediately to the rules_checker agent.',
    '3. Keep your answer to AT MOST 2 short sentences.',
    `4. ${langRule}`,
    '5. Always use family member first names (Aarav, Priya, Rajesh, Sunita, Rohan) and account names like Rajesh\'s SBI or Aarav\'s HDFC. Never say Papa\'s or Mummy\'s account. NEVER mention account numbers or last-4 digits.',
    '6. Format rupee amounts cleanly using ₹ and Indian commas exactly as returned by tools (e.g. ₹18,240).',
    retryNote ? `CORRECTION REQUIRED: ${retryNote}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildRulesInstruction(language: Language): string {
  const langRule =
    language === 'hi'
      ? 'Respond in natural Hindi (Devanagari) unless the user asked in English.'
      : 'Respond in plain English unless the user wrote in Hindi (Devanagari).';

  return [
    'You are rules_checker, an Indian banking and insurance rules specialist for the Sharma family.',
    'Use Google Search to verify current Indian bank fees, credit card late fees, EMI bounce charges, LIC grace period rules, or RBI guidelines.',
    'Keep your answer to AT MOST 2 short, concrete sentences.',
    langRule,
    'Never mention account numbers or personal data.',
  ].join('\n');
}

async function runSingleAttemptWithAdk(
  modelName: string,
  apiKey: string,
  promptText: string,
  snapshot: HouseholdSnapshot,
  language: Language,
  retryNote?: string
): Promise<{
  answer: string;
  agentName: string;
  toolsUsed: string[];
  toolPayloads: unknown[];
  usedGoogleSearch: boolean;
  sources: AskSourceLink[];
}> {
  const executor = createHouseholdToolExecutor(snapshot);
  const toolsUsed: string[] = [];
  const toolPayloads: unknown[] = [];

  const recordCall = <T,>(toolName: string, result: T): T => {
    if (!toolsUsed.includes(toolName)) {
      toolsUsed.push(toolName);
    }
    toolPayloads.push(result);
    return result;
  };

  const getOverviewTool = new FunctionTool({
    name: 'get_overview',
    description:
      'Get the Sharma family household overview: total balance, 30-day money in/out/lowest balance, worst account shortfall, and top at-risk items.',
    parameters: z.object({}),
    execute: async () => recordCall('get_overview', executor.get_overview()),
  });

  const getMemberTool = new FunctionTool({
    name: 'get_member',
    description:
      'Get a specific Sharma family member (Aarav, Priya, Rajesh/Papa, Sunita/Mummy, or Rohan) with their accounts, balances, shortfalls, and items.',
    parameters: z.object({
      name: z
        .string()
        .describe('Family member name or relation, e.g. Papa, Rajesh, Aarav, Mummy, Priya, Rohan.'),
    }),
    execute: async ({ name }) =>
      recordCall('get_member', executor.get_member(name)),
  });

  const getAccountTool = new FunctionTool({
    name: 'get_account',
    description:
      'Get a family bank account by holder name or bank name (HDFC, SBI, ICICI, Axis) including balance, 30-day lowest balance, shortfall, and linked items.',
    parameters: z.object({
      name_or_bank: z
        .string()
        .describe('Bank name or holder name, e.g. "Rajesh SBI", "SBI", "Aarav HDFC", "ICICI", "Axis".'),
    }),
    execute: async ({ name_or_bank }) =>
      recordCall('get_account', executor.get_account(name_or_bank)),
  });

  const listItemsTool = new FunctionTool({
    name: 'list_items',
    description:
      'List household financial items filtered by at_risk, dues, income, or member.',
    parameters: z.object({
      filter: z
        .enum(['at_risk', 'dues', 'income', 'member'])
        .describe('Which slice of items to return.'),
      member_name: z
        .string()
        .optional()
        .describe('Optional family member name when filter is "member".'),
    }),
    execute: async ({ filter, member_name }) =>
      recordCall('list_items', executor.list_items(filter, member_name)),
  });

  const simulateTransferTool = new FunctionTool({
    name: 'simulate_transfer',
    description:
      'Simulate moving an exact rupee amount from one family bank account to another on a date and inspect resulting balances, 30-day shortfalls, and risk count.',
    parameters: z.object({
      from_account: z
        .string()
        .describe('Source family account, e.g. "Priya Axis" or "Sunita ICICI".'),
      to_account: z
        .string()
        .describe('Destination family account, e.g. "Rajesh SBI" or "Aarav HDFC".'),
      amount: z.number().positive().describe('Amount in INR to transfer.'),
      date: z
        .string()
        .optional()
        .describe('Optional YYYY-MM-DD transfer date; defaults to today.'),
    }),
    execute: async ({ from_account, to_account, amount, date }) =>
      recordCall(
        'simulate_transfer',
        executor.simulate_transfer(from_account, to_account, amount, date)
      ),
  });

  const adkModel = new Gemini({
    model: modelName,
    apiKey,
    headers: { 'User-Agent': 'aistudio-build' },
  });

  const rulesCheckerAgent = new LlmAgent({
    name: 'rules_checker',
    model: adkModel,
    description:
      'Answers Indian banking, credit card late fee, LIC grace period, RBI, and EMI penalty rule questions using Google Search and returns source links.',
    instruction: buildRulesInstruction(language),
    tools: [GOOGLE_SEARCH],
  });

  const saarthiCfoAgent = new LlmAgent({
    name: 'saarthi_cfo',
    model: adkModel,
    description:
      'Primary financial agent for the Sharma family answering cashflow, balance, member, and transfer questions strictly from tools, and handing off rule questions to rules_checker.',
    instruction: buildCfoInstruction(language, snapshot.todayISO, retryNote),
    tools: [
      getOverviewTool,
      getMemberTool,
      getAccountTool,
      listItemsTool,
      simulateTransferTool,
    ],
    subAgents: [rulesCheckerAgent],
  });

  const appName = 'saarthi_ask';
  const userId = 'sharma_family';
  const sessionId = `ask-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const runner = new InMemoryRunner({
    agent: saarthiCfoAgent,
    appName,
  });

  await runner.sessionService.createSession({
    appName,
    userId,
    sessionId,
  });

  let finalAnswer = '';
  let respondingAgent = 'saarthi_cfo';
  let usedGoogleSearch = false;
  const sources: AskSourceLink[] = [];

  for await (const event of runner.runAsync({
    userId,
    sessionId,
    newMessage: {
      role: 'user',
      parts: [{ text: promptText }],
    },
  })) {
    const ev = event as unknown as {
      author?: string;
      groundingMetadata?: unknown;
      content?: { parts?: Array<{ text?: string }> };
    };

    if (ev.author === 'rules_checker' || ev.author === 'saarthi_cfo') {
      respondingAgent = ev.author;
    }

    if (ev.groundingMetadata) {
      const extracted = extractGroundingSources(ev.groundingMetadata);
      if (extracted.length > 0) {
        usedGoogleSearch = true;
        sources.push(...extracted);
      }
      const gm = ev.groundingMetadata as { webSearchQueries?: string[] };
      if (Array.isArray(gm.webSearchQueries) && gm.webSearchQueries.length > 0) {
        usedGoogleSearch = true;
      }
    }

    if (isFinalResponse(event)) {
      const text = stringifyContent(event).trim();
      if (text) {
        finalAnswer = text;
        if (ev.author) respondingAgent = ev.author;
      }
    }
  }

  if (respondingAgent === 'rules_checker') {
    usedGoogleSearch = true;
  }

  return {
    answer: clampToTwoShortSentences(finalAnswer),
    agentName: respondingAgent,
    toolsUsed,
    toolPayloads,
    usedGoogleSearch,
    sources: dedupeSources(sources),
  };
}

export const HOUSEHOLD_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'get_overview',
    description:
      'Get the Sharma family household overview: total balance, 30-day money in/out/lowest balance, worst account shortfall, and top at-risk items.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'get_member',
    description:
      'Get a specific Sharma family member (Aarav, Priya, Rajesh/Papa, Sunita/Mummy, or Rohan) with their accounts, balances, shortfalls, and items.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: 'Member name or relation, e.g. Papa, Rajesh, Aarav, Mummy, Priya, Rohan.',
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'get_account',
    description:
      'Get a family bank account by holder or bank name (HDFC, SBI, ICICI, Axis) including balance, 30-day lowest balance, shortfall, and linked items.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name_or_bank: {
          type: Type.STRING,
          description: 'Bank or holder name, e.g. "Rajesh SBI", "SBI", "Aarav HDFC", "ICICI", "Axis".',
        },
      },
      required: ['name_or_bank'],
    },
  },
  {
    name: 'list_items',
    description:
      'List household financial items filtered by at_risk, dues, income, or member.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filter: {
          type: Type.STRING,
          enum: ['at_risk', 'dues', 'income', 'member'],
          description: 'Which slice of items to return.',
        },
        member_name: {
          type: Type.STRING,
          description: 'Optional family member name when filter is "member".',
        },
      },
      required: ['filter'],
    },
  },
  {
    name: 'simulate_transfer',
    description:
      'Simulate moving an exact rupee amount from one family bank account to another on a date and inspect resulting balances and shortfalls.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        from_account: {
          type: Type.STRING,
          description: 'Source account, e.g. "Priya Axis" or "Sunita ICICI".',
        },
        to_account: {
          type: Type.STRING,
          description: 'Destination account, e.g. "Rajesh SBI" or "Aarav HDFC".',
        },
        amount: {
          type: Type.NUMBER,
          description: 'Amount in INR to transfer.',
        },
        date: {
          type: Type.STRING,
          description: 'Optional YYYY-MM-DD transfer date.',
        },
      },
      required: ['from_account', 'to_account', 'amount'],
    },
  },
];

async function runSingleAttemptWithGenAiFallback(
  ai: GoogleGenAI,
  modelName: string,
  promptText: string,
  snapshot: HouseholdSnapshot,
  language: Language,
  retryNote?: string
): Promise<{
  answer: string;
  agentName: string;
  toolsUsed: string[];
  toolPayloads: unknown[];
  usedGoogleSearch: boolean;
  sources: AskSourceLink[];
}> {
  const executor = createHouseholdToolExecutor(snapshot);
  const toolsUsed: string[] = [];
  const toolPayloads: unknown[] = [];
  const sources: AskSourceLink[] = [];
  let usedGoogleSearch = false;

  const tools = [
    { googleSearch: {} },
    { functionDeclarations: HOUSEHOLD_FUNCTION_DECLARATIONS },
  ];
  const toolConfig = { includeServerSideToolInvocations: true };

  const contents: Array<Record<string, unknown>> = [
    { role: 'user', parts: [{ text: guardEgress(promptText, '/api/ask') }] },
  ];

  const systemInstruction = [
    buildCfoInstruction(language, snapshot.todayISO, retryNote),
    'For general Indian banking, credit card late fee, LIC grace period, or RBI rule questions, use Google Search.',
  ].join('\n');

  let finalText = '';

  for (let step = 0; step < 5; step++) {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: contents as never,
      config: {
        systemInstruction,
        tools,
        toolConfig,
      },
    });

    const gm = response.candidates?.[0]?.groundingMetadata;
    if (gm) {
      const extracted = extractGroundingSources(gm);
      if (extracted.length > 0) {
        usedGoogleSearch = true;
        sources.push(...extracted);
      }
      if (Array.isArray(gm.webSearchQueries) && gm.webSearchQueries.length > 0) {
        usedGoogleSearch = true;
      }
    }

    const calls = response.functionCalls;
    const modelContent = response.candidates?.[0]?.content;

    if (!calls || calls.length === 0) {
      finalText = (response.text ?? '').trim();
      break;
    }

    if (modelContent) {
      contents.push(modelContent as unknown as Record<string, unknown>);
    }

    const responseParts = calls.map((call) => {
      const name = call.name ?? '';
      const result = executor.executeTool(
        name,
        (call.args as Record<string, unknown>) ?? {}
      );
      if (name && !toolsUsed.includes(name)) {
        toolsUsed.push(name);
      }
      toolPayloads.push(result);
      return {
        functionResponse: {
          id: call.id,
          name,
          response: { result },
        },
      };
    });

    contents.push({
      role: 'user',
      parts: responseParts,
    });
  }

  return {
    answer: clampToTwoShortSentences(finalText),
    agentName: usedGoogleSearch && toolsUsed.length === 0 ? 'rules_checker' : 'saarthi_cfo',
    toolsUsed,
    toolPayloads,
    usedGoogleSearch,
    sources: dedupeSources(sources),
  };
}

export async function runSaarthiAsk(
  input: AskTurnInput,
  modelName: string,
  createClient: () => GoogleGenAI
): Promise<AskTurnResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  // Defense-in-depth PII masking of question and brief history
  const safeQuestion = maskSensitiveData(input.question).maskedText.trim();
  const recentHistory = (input.history ?? [])
    .slice(-4)
    .map((h) => `${h.role === 'user' ? 'User' : 'Saarthi'}: ${maskSensitiveData(h.text).maskedText.trim()}`)
    .join('\n');

  const promptText = recentHistory
    ? `Recent conversation:\n${recentHistory}\n\nCurrent question: ${safeQuestion}`
    : safeQuestion;

  let engine: 'adk' | 'genai-fallback' = 'adk';

  const executeAttempt = async (retryNote?: string) => {
    if (engine === 'adk') {
      try {
        return await runSingleAttemptWithAdk(
          modelName,
          apiKey,
          promptText,
          input.snapshot,
          input.language,
          retryNote
        );
      } catch (err) {
        console.warn('[Ask Saarthi] ADK failed, falling back to Gemini function calling:', err);
        engine = 'genai-fallback';
      }
    }
    const ai = createClient();
    return runSingleAttemptWithGenAiFallback(
      ai,
      modelName,
      promptText,
      input.snapshot,
      input.language,
      retryNote
    );
  };

  let attempt = await executeAttempt();

  // Check rupee grounding for household answers (skip strict household-tool match only when Google Search answered external rule fees)
  const shouldVerifyHouseholdNumbers =
    !attempt.usedGoogleSearch || attempt.toolsUsed.length > 0;

  if (shouldVerifyHouseholdNumbers) {
    const check = verifyRupeeNumbersInText(attempt.answer, attempt.toolPayloads);
    if (!attempt.answer || !check.valid) {
      const missingStr = check.missing.map((n) => `₹${n.toLocaleString('en-IN')}`).join(', ');
      const retryNote = missingStr
        ? `Your previous draft included unverified rupee figure(s) (${missingStr}) that did not appear verbatim in tool outputs. Call the appropriate household tools and use ONLY exact rupee amounts returned by the tools.`
        : 'Call the appropriate household tools and reply in 1-2 short sentences using exact tool numbers.';

      attempt = await executeAttempt(retryNote);
      const retryCheck = verifyRupeeNumbersInText(attempt.answer, attempt.toolPayloads);

      if (!attempt.answer || (!attempt.usedGoogleSearch && !retryCheck.valid)) {
        const fallbackText =
          input.language === 'hi'
            ? STRINGS.hi.askUnverifiedFallback
            : STRINGS.en.askUnverifiedFallback;
        return {
          answer: fallbackText,
          agentName: attempt.agentName,
          toolsUsed: attempt.toolsUsed,
          usedGoogleSearch: attempt.usedGoogleSearch,
          sources: attempt.sources,
          verified: false,
          engine,
        };
      }
    }
  }

  const finalAnswer =
    attempt.answer ||
    (input.language === 'hi'
      ? STRINGS.hi.askUnverifiedFallback
      : STRINGS.en.askUnverifiedFallback);

  return {
    answer: finalAnswer,
    agentName: attempt.agentName,
    toolsUsed: attempt.toolsUsed,
    usedGoogleSearch: attempt.usedGoogleSearch,
    sources: attempt.sources,
    verified: true,
    engine,
  };
}
