/**
 * Gemini endpoints for the Saarthi family pages.
 *   POST /api/family/read  { text }               -> who owns it, the next step, by when, where
 *   POST /api/family/ask   { question, language } -> answer in the asker's language, with its source
 * Text is masked on the server before it reaches Gemini. With no Gemini key, a clearly labelled
 * demo answer comes back so the pages still work.
 */
import { Type, type GoogleGenAI } from '@google/genai';
import type { Express } from 'express';
import { guardEgress } from './security.ts';

type ClientFactory = () => GoogleGenAI;

/** Demo household the pages show. Synthetic data only. */
export const FAMILY_FACTS = `Family: Aarav (pays, lives in Toronto), Priya (Aarav's wife, Toronto), Papa and Mummy (Pune), Rohan (student, Bengaluru).
Accounts and papers:
- SBI savings account, holder Papa. Nominee not set. Next step: add Mummy as nominee on YONO or at the branch, by 20 Dec 2026. Source: SBI mail, 9 Dec 2026.
- LIC Jeevan Anand policy, holder Mummy. Next instalment Rs 12,480 on 28 Dec 2026, auto-debit from Papa's SBI account. Papers to be kept in one folder. Waiting on the bank to confirm the mandate. Source: LIC letter, 2 Dec 2026.
- Rohan's college fee, term 2. Fee receipt to upload by 13 Dec 2026. Source: college portal mail, 8 Dec 2026.
- HDFC credit card statement, holder Priya. Paid in full on 5 Dec 2026. Done. Source: HDFC mail, 1 Dec 2026.`;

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
        contents: guardEgress(`Family:\n${FAMILY_FACTS}\n\nDocument:\n${text}`, '/api/family/read'),
        config: {
          systemInstruction:
            'You are Saarthi, an AI family CFO for an Indian family. Read the document, decide which family member it belongs to, and give exactly one plain next step for them. Never ask for or repeat OTPs, PINs or full account numbers.',
          responseMimeType: 'application/json',
          responseSchema: READ_SCHEMA,
        },
      });
      res.json({ ...JSON.parse((r.text ?? '{}').trim()), readBy: 'gemini' });
    } catch (e) {
      res.json({
        document: 'SBI nominee letter',
        owner: 'Papa',
        nextStep: 'Add Mummy as nominee',
        dueBy: '20 Dec 2026',
        where: 'YONO app or SBI branch',
        readBy: 'demo',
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
        contents: guardEgress(`Family records:\n${FAMILY_FACTS}\n\nQuestion: ${question}`, '/api/family/ask'),
        config: {
          systemInstruction: `You are Saarthi, an AI family CFO that guides an Indian family the way Dad always did: warm, short, exact. Answer only from the family records, in ${language}, in simple words for an older parent. If the records do not say, say so. Never ask for OTPs or PINs.`,
          responseMimeType: 'application/json',
          responseSchema: ASK_SCHEMA,
        },
      });
      res.json({ ...JSON.parse((r.text ?? '{}').trim()), readBy: 'gemini' });
    } catch (e) {
      res.json({
        answer: 'LIC की अगली किस्त ₹12,480 है, 28 दिसंबर को। यह पापा के SBI खाते से अपने आप कट जाएगी।',
        answerEn: 'The next LIC instalment is Rs 12,480 on 28 Dec. It will auto-debit from Papa\'s SBI account.',
        source: 'LIC letter, 2 Dec 2026',
        readBy: 'demo',
        note: (e as Error).message.slice(0, 120),
      });
    }
  });
}
