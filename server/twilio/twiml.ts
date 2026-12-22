import crypto from 'node:crypto';

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c] as string));
}

/** TwiML that connects the call to Saarthi's Media Streams socket. */
export function buildConnectStreamTwiml(streamUrl: string, language: 'en' | 'hi' = 'en'): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Response>',
    '  <Connect>',
    `    <Stream url="${escapeXml(streamUrl)}">`,
    `      <Parameter name="language" value="${language}" />`,
    '    </Stream>',
    '  </Connect>',
    '</Response>',
  ].join('\n');
}

/** TwiML that politely ends a call Saarthi cannot take right now. */
export function buildBusyTwiml(message: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Say>${escapeXml(message)}</Say>\n  <Hangup />\n</Response>`;
}

/**
 * Twilio request signature check (X-Twilio-Signature): HMAC-SHA1 of the full URL followed
 * by each POST parameter name and value sorted by name, base64 encoded.
 */
export function computeTwilioSignature(authToken: string, url: string, params: Record<string, string>): string {
  const data = Object.keys(params).sort().reduce((acc, key) => acc + key + params[key], url);
  return crypto.createHmac('sha1', authToken).update(Buffer.from(data, 'utf8')).digest('base64');
}

export function isValidTwilioSignature(
  authToken: string,
  signature: string | undefined,
  url: string,
  params: Record<string, string>,
): boolean {
  if (!signature) return false;
  const expected = Buffer.from(computeTwilioSignature(authToken, url, params));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}
