# Saarthi hotline: Make it Count on a phone call

Track 1 (voice agent) for the Twilio Voice AI Hackathon. Built on Twilio Programmable Voice Media Streams and Gemini Live, reusing Make it Count's household engine.

## How a call works

```mermaid
sequenceDiagram
  participant Caller
  participant Twilio as Twilio Voice number
  participant Server as Make it Count server
  participant Live as Gemini Live
  participant Engine as Household engine
  Caller->>Twilio: dials the number
  Twilio->>Server: POST /twilio/voice (signed)
  Server-->>Twilio: TwiML Connect Stream wss://host/ws/twilio
  Twilio->>Server: Media Streams: mu-law 8 kHz audio
  Server->>Live: PCM16 8 kHz audio, phone rules, briefing prompt
  Live->>Server: tool call get_overview / list_items / simulate_transfer
  Server->>Engine: same deterministic tools as the app
  Engine-->>Live: numbers, no account digits
  Live-->>Server: PCM16 24 kHz speech
  Server-->>Twilio: mu-law 8 kHz media (clear on barge-in)
  Twilio-->>Caller: Saarthi speaks
```

## Files

| File | What it does |
| --- | --- |
| `server/twilio/mediaStreamBridge.ts` | Webhook, Media Streams socket, one `TwilioCallSession` per call |
| `server/twilio/audio.ts` | mu-law 8 kHz to PCM16 and back, 24 kHz to 8 kHz downsampling |
| `server/twilio/twiml.ts` | TwiML and the `X-Twilio-Signature` check |
| `tests/twilio.test.ts` | 11 tests: codec, TwiML, signature, call session, webhook |

## Settings

| Variable | Needed | Meaning |
| --- | --- | --- |
| `TWILIO_VOICE_ENABLED` | Yes | `1` turns the hotline on. Off by default. |
| `TWILIO_AUTH_TOKEN` | Strongly advised | Rejects requests Twilio did not sign. |
| `PUBLIC_BASE_URL` | Behind a proxy | `https://your-host`, used for the signature and the stream URL. |
| `GEMINI_API_KEY` | Yes | Same key the app's voice mode uses. Free-tier model lock still applies. |

Twilio console: Phone Numbers, your number, Voice configuration, "A call comes in", Webhook, `https://your-host/twilio/voice`, HTTP POST.

## Limits kept on purpose

- Calls end after the app's free voice cap (2 minutes).
- Each caller number is hashed and counted against the daily free quota.
- Saarthi only explains and plans. It never pays, transfers or changes anything.
- The call uses the fictional Sharma family demo household. No real accounts.
