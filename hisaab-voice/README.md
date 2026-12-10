# Hisaab Voice

A voice money ledger for field teams. Field agents say what came in and what went out, in Hindi, Hinglish or English, while on the move. The manager asks questions in Gemini Enterprise. Built with Google ADK and Gemini for the Build with Google Gemini hackathon (problem statement 02, voice workflow automation).

## What it does

| Who | Says | Gets |
|---|---|---|
| Field agent | "Gupta Kirana se 12,500 UPI mein mile" | Entry logged, matching due settled, cash in hand read back |
| Field agent | "Petrol 350 cash", "branch mein 20,000 jama kiya" | Spends and cash deposits logged |
| Field agent | "Sharma ji ka paisa bank mein aaya?" | Bank and UPI check: matched, short paid, or not credited yet |
| Field agent | "Aaj kitna collect hua?" | Money in, money out, net, by category and mode |
| Manager | "How did the team do today?" | Per agent collections, spends, cash in hand, issues, overdue shops |
| Manager | "Can we pay our suppliers this week?" | Day by day cash view with the date money runs short if nobody collects |

## How it stays right

| Design choice | Why |
|---|---|
| Deterministic engine (`hisaab_voice/engine.py`) owns every rupee, in whole paise | Gemini never adds or estimates money; it reads figures from tool results |
| Gemini passes the amount as spoken ("2.5k", "1.2 lakh"); `money.parse_amount` converts it | No model arithmetic on amounts |
| `masking.py` masks PAN, Aadhaar, card, account, phone, UPI ID, IFSC and email, keeping the last 4 | Runs on every text turn sent to the model and on every stored note |
| Matching is stateless: same direction, exact amount, 48 hour window, fuzzy party name | Recomputed on every question, so edits never leave stale matches |
| Undo removes the last voice entry and reverses any dues it settled | Spoken mistakes are cheap to fix |

Limit: in live audio sessions the audio itself reaches Gemini; masking covers text turns, transcripts passed as text, and everything stored.

## Run it locally

```bash
cd hisaab-voice                                   # this folder; it sits beside the web app
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp hisaab_voice/.env.example hisaab_voice/.env   # then fill in project or API key
pytest -q                                        # 33 tests, no network needed
adk web                                          # open the UI, pick hisaab_voice, use the mic for live voice
```

Leave `HISAAB_MODEL` empty: ADK then uses its default text model for typed and Gemini Enterprise chats and its default live audio model for the mic.

## Deploy

| Target | Command | Used for |
|---|---|---|
| Agent Engine | `PROJECT=<id> ./deploy/agent_engine.sh` | Gemini Enterprise (see `docs/gemini-enterprise.md`) |
| Cloud Run | `PROJECT=<id> ./deploy/cloud_run.sh` | Hands-free voice demo link |

Both bill to your Google Cloud project. Check your credit before deploying.

## Layout

| Path | Contents |
|---|---|
| `hisaab_voice/agent.py` | ADK root agent, instructions, masking callback |
| `hisaab_voice/tools.py` | 8 tools: log_money, undo_last_entry, money_summary, check_payments, whats_due, cash_forecast, team_overview, reset_demo_data |
| `hisaab_voice/engine.py` | Ledger maths, reconciliation, dues, forecast, team view |
| `hisaab_voice/seed.py` | Synthetic distributor data with planted problems for the demo |
| `docs/demo-script.md` | 2 minute video script |

All data is synthetic. No real people, shops or accounts.
