import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export class PasswordNeededError extends Error {
  constructor(public wrong: boolean) {
    super(wrong ? 'WRONG_PASSWORD' : 'PASSWORD_NEEDED');
  }
}

/**
 * Extracts text from a statement on this device. The PDF and its password never leave
 * the browser; only the masked text is sent for reading.
 */
export async function extractStatementText(file: File, password?: string): Promise<string> {
  if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) {
    return (await file.text()).slice(0, 20000);
  }
  const data = new Uint8Array(await file.arrayBuffer());
  try {
    const doc = await pdfjs.getDocument({ data, password }).promise;
    const pages: string[] = [];
    const max = Math.min(doc.numPages, 6);
    for (let i = 1; i <= max; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      pages.push(
        content.items
          .map((it) => ('str' in it ? (it as { str: string }).str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
      );
    }
    return pages.join('\n').slice(0, 20000);
  } catch (err) {
    const name = (err as { name?: string })?.name ?? '';
    const code = (err as { code?: number })?.code;
    if (name === 'PasswordException') {
      throw new PasswordNeededError(code === 2);
    }
    throw err;
  }
}
