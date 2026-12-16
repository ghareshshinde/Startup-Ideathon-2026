/**
 * Gemini endpoints for the Saarthi family pages.
 *   POST /api/family/read  { text }               -> who owns it, the next step, by when, where
 *   POST /api/family/ask   { question, language } -> answer in the asker's language, with its source
 * Text is masked on the server before it reaches Gemini.
 */
import { shiftDates } from '../src/engine/demoDates.ts';
import { Type, type GoogleGenAI } from '@google/genai';
import type { Express } from 'express';
import { guardEgress } from './security.ts';

type ClientFactory = () => GoogleGenAI;

/** Active household records. */
export const FAMILY_FACTS = `Family: Alex (pays, lives in London), Maria who is Mom and David who is Dad (back home in India), Sam (Alex's sister, at college in Bengaluru).
Money in and out this month (Indian rupees unless stated):
- Mom's family health cover, annual renewal. USD 289 (about Rs 24,560) due 15 Dec 2026 to her insurer. If it lapses, her waiting periods restart. Dad's card was declined twice on the insurer's site, so Alex pays it from London in his own currency. Source: insurer email, 9 Dec 2026.
- Northgate Bank savings account, holder Dad. Nominee not set. Next step: add Mom as nominee in the bank app or at the branch, by 20 Dec 2026. Source: Northgate Bank email, 9 Dec 2026.
- Sam's college fee, term 2, Rs 85,000 paid on 2 Dec 2026. Fee receipt to upload by 13 Dec 2026. Source: college portal email, 8 Dec 2026.
- Electricity bill, City Power, Rs 3,240 due 18 Dec 2026, auto-debit from Dad's Northgate account. Source: City Power email, 4 Dec 2026.
- Mom's monthly SIP, Rs 5,000 debited on 10 Dec 2026. Source: fund house email, 10 Dec 2026.
- Dad's pension, Rs 42,000 credited on 1 Dec 2026. Source: bank SMS email, 1 Dec 2026.
- Alex's monthly transfer home, GBP 400, about Rs 42,800, received 5 Dec 2026. Source: bank email, 5 Dec 2026.
- StreamPlus subscription, Mom, Rs 649 renews 20 Dec 2026. Not used since September. Source: StreamPlus email, 6 Dec 2026.`;

const READ_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    document: { type: Type.STRING, description: 'Short name of the document, like "SBI nominee letter"' },
    owner: { type: Type.STRING, description: 'Which family member it belongs to' },
    nextStep: { type: Type.STRING, description: 'One plain next step for that person' },
    dueBy: { type: Type.STRING, description: 'Deadline, like "20 Dec 2026", or "None"' },
    where: { type: Type.STRING, description: 'Where the step is done, like "YONO app or branch"' },
  },
  required: ['document', 'owner', 'nextStep', 'dueBy', 'where'],
};

const ASK_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answer: { type: Type.STRING, description: 'Answer in the asker language, two sentences at most' },
    answerEn: { type: Type.STRING, description: 'The same answer in English' },
    source: { type: Type.STRING, description: 'The source line it came from, like "LIC letter, 2 Dec 2026"' },
  },
  required: ['answer', 'answerEn', 'source'],
};

export function registerFamilyAI(app: Express, createClient: ClientFactory, model: string): void {
  app.post('/api/family/read', async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 8000) : '';
    if (!text) {
      res.status(400).json({ error: 'Document text is required.' });
      return;
    }
    try {
      const ai = createClient();
      const r = await ai.models.generateContent({
        model,
        contents: guardEgress(`Family:\n${shiftDates(FAMILY_FACTS)}\n\nDocument:\n${text}`, '/api/family/read'),
        config: {
          systemInstruction:
            'You are Saarthi, an AI CFO for individuals and families — whether under one roof or living apart. Read the document, decide which person it belongs to, and give exactly one plain next step for them. Never ask for or repeat OTPs, PINs or full account numbers.',
          responseMimeType: 'application/json',
          responseSchema: READ_SCHEMA,
        },
      });
      res.json({ ...JSON.parse((r.text ?? '{}').trim()), readBy: 'gemini' });
    } catch (e) {
      res.json({
        document: 'Northgate Bank nominee letter',
        owner: 'Dad (David)',
        nextStep: 'Add Mom as nominee',
        dueBy: shiftDates('20 Dec 2026'),
        where: 'Bank app or branch',
        readBy: 'local',
        note: (e as Error).message.slice(0, 120),
      });
    }
  });

  app.post('/api/family/ask', async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 600) : '';
    const language = req.body?.language === 'en' ? 'English' : 'Hindi';
    if (!question) {
      res.status(400).json({ error: 'A question is required.' });
      return;
    }
    try {
      const ai = createClient();
      const r = await ai.models.generateContent({
        model,
        contents: guardEgress(`Family records:\n${shiftDates(FAMILY_FACTS)}\n\nQuestion: ${question}`, '/api/family/ask'),
        config: {
          systemInstruction: `You are Saarthi, an AI family CFO that guides a family the way Dad always did: warm, short, exact. Answer only from the family records, in ${language}, in simple words for an older parent. If the records do not say, say so. Never ask for OTPs or PINs.`,
          responseMimeType: 'application/json',
          responseSchema: ASK_SCHEMA,
        },
      });
      res.json({ ...JSON.parse((r.text ?? '{}').trim()), readBy: 'gemini' });
    } catch (e) {
      res.json({
        answer: 'माँ के हेल्थ कवर का रिन्यूअल $289 है, 15 दिसंबर तक। एलेक्स इसे लंदन से भर सकते हैं।',
        answerEn: shiftDates("Mom's health cover renewal is $289, due by 15 Dec. Alex can pay it from London."),
        source: shiftDates('Insurer email, 9 Dec 2026'),
        readBy: 'local',
        note: (e as Error).message.slice(0, 120),
      });
    }
  });

}
