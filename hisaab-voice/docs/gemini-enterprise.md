# Put Hisaab Voice inside Gemini Enterprise

Source: [Register and manage ADK agents hosted on Agent Runtime](https://docs.cloud.google.com/gemini/enterprise/docs/register-and-manage-an-adk-agent) (read Dec 2026). Console labels can change; follow the page if they differ.

| Step | What to do | Notes |
|---|---|---|
| 1 | Enable the Discovery Engine API and create a Gemini Enterprise app (trial if offered) | Needs the Gemini Enterprise Admin role |
| 2 | Run `PROJECT=<id> ./deploy/agent_engine.sh` | Prints a path like `projects/<id>/locations/us-central1/reasoningEngines/<n>` |
| 3 | Console: Gemini Enterprise > your app > Agents > Add agent > "Custom agent via Agent Runtime" | Skip Authorizations (no OAuth tools), then Next |
| 4 | Name: Hisaab Voice. Description: the one in `deploy/agent_engine.sh`. Paste the path from step 2 | Click Create |
| 5 | Open the app, pick Hisaab Voice, try the demo lines in `docs/demo-script.md` | Each registration uses one unit of the daily agent creation quota |

Live voice: Gemini Enterprise chat is the manager surface. For the field agent's hands-free voice, use the Cloud Run link (`deploy/cloud_run.sh`, mic button in the ADK web UI), which runs the same agent on the live audio model.
