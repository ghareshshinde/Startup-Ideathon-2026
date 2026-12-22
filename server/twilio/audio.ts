// Audio helpers for Twilio Media Streams: G.711 mu-law at 8 kHz on the phone side,
// 16-bit little-endian PCM on the Gemini Live side (input 8 kHz, output 24 kHz).

const BIAS = 0x84;
const CLIP = 32635;

/** Decode one mu-law byte to a 16-bit PCM sample. */
export function mulawToLinear(byte: number): number {
  const u = ~byte & 0xff;
  const sign = u & 0x80;
  const exponent = (u >> 4) & 0x07;
  const mantissa = u & 0x0f;
  let sample = ((mantissa << 3) + BIAS) << exponent;
  sample -= BIAS;
  return sign ? -sample : sample;
}

/** Encode one 16-bit PCM sample to a mu-law byte. */
export function linearToMulaw(sample: number): number {
  let s = Math.max(-32768, Math.min(32767, Math.round(sample)));
  const sign = s < 0 ? 0x80 : 0;
  if (s < 0) s = -s;
  if (s > CLIP) s = CLIP;
  s += BIAS;
  let exponent = 7;
  for (let mask = 0x4000; (s & mask) === 0 && exponent > 0; mask >>= 1) exponent--;
  const mantissa = (s >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

/** Twilio media payload (base64 mu-law 8 kHz) to base64 PCM16 8 kHz for Gemini Live. */
export function twilioPayloadToPcm16Base64(payload: string): string {
  const mulaw = Buffer.from(payload, 'base64');
  const pcm = Buffer.alloc(mulaw.length * 2);
  for (let i = 0; i < mulaw.length; i++) pcm.writeInt16LE(mulawToLinear(mulaw[i]), i * 2);
  return pcm.toString('base64');
}

/**
 * Gemini Live audio (base64 PCM16 24 kHz) to a Twilio media payload (base64 mu-law 8 kHz).
 * Downsamples by 3, averaging each group of three samples as a simple low-pass filter.
 * `carry` keeps the samples left over between chunks so no audio is dropped.
 */
export function pcm24kBase64ToTwilioPayload(data: string, carry: number[] = []): { payload: string; carry: number[] } {
  const pcm = Buffer.from(data, 'base64');
  const samples = carry.slice();
  for (let i = 0; i + 1 < pcm.length; i += 2) samples.push(pcm.readInt16LE(i));
  const outLength = Math.floor(samples.length / 3);
  const out = Buffer.alloc(outLength);
  for (let i = 0; i < outLength; i++) {
    const avg = (samples[i * 3] + samples[i * 3 + 1] + samples[i * 3 + 2]) / 3;
    out[i] = linearToMulaw(avg);
  }
  return { payload: out.toString('base64'), carry: samples.slice(outLength * 3) };
}
