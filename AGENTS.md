You are working on this repo:

https://github.com/twilio-labs/dev-phone

Goal:
Revamp Twilio Dev Phone into a modern, dockerized, white-label softphone app.

The final app should:
- run with docker compose
- have a modern UI
- support Twilio calls
- support SMS
- support basic call history
- support branding changes
- be deployable on a VPS
- be easy to configure with env vars

First, inspect the existing repo before changing anything.

Do not blindly rewrite the app.
Do not break the existing Twilio call or SMS logic.
Do not invent duplicate APIs if the repo already has working logic.

Your first task:
1. Read the full repo structure.
2. Identify the frontend framework.
3. Identify how Twilio Voice is handled.
4. Identify how SMS is handled.
5. Identify how config/env vars are currently loaded.
6. Identify how the app is currently started.
7. Then propose a safe implementation plan.

After the audit, implement in this order:

Phase 1: Dockerize
- Add Dockerfile.
- Add docker-compose.yml.
- Add .env.example.
- Make the app run with docker compose up.
- Ensure Twilio credentials are loaded from env vars.
- Do not hardcode secrets.

Required env vars:
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_API_KEY=
TWILIO_API_SECRET=
TWILIO_TWIML_APP_SID=
TWILIO_PHONE_NUMBER=
PUBLIC_APP_NAME=
PUBLIC_BRAND_COLOR=
PUBLIC_LOGO_URL=

Phase 2: Modern UI
Rebuild the UI to feel like a modern SaaS softphone.

Style inspiration:
- OpenPhone
- Linear
- Aircall
- Slack
- Discord

UI should include:
- sidebar
- dial pad
- active call screen
- incoming call modal
- SMS inbox
- message thread
- call history
- settings page

Use the existing stack if possible.
If the repo already uses React, keep React.
If TypeScript exists, keep TypeScript.
Do not introduce a huge framework migration unless absolutely necessary.

Phase 3: White label support
Add branding support through env vars or config.

Branding should support:
- app name
- logo
- favicon
- primary color
- company name

Example:
PUBLIC_APP_NAME=Crudloop Phone
PUBLIC_BRAND_COLOR=#0f172a
PUBLIC_LOGO_URL=/branding/logo.png

Phase 4: SMS improvement
Improve SMS into a proper chat interface.

Requirements:
- conversation list
- message bubbles
- timestamps
- unread indicator
- send message form
- inbound message webhook support
- outbound SMS through Twilio
- message status callback support if practical

Phase 5: Call UX improvement
Improve the call experience.

Requirements:
- incoming call popup
- ringtone
- mute
- keypad
- DTMF
- hang up
- call timer
- call state labels
- audio device selection if possible
- error states

Phase 6: Persistence
Add storage only after the main app works.

Preferred storage:
- SQLite
- Prisma if it fits the repo
- keep future Postgres migration possible

Store:
- contacts
- SMS conversations
- SMS messages
- call logs
- app settings

Phase 7: Production docs
Add documentation for:
- local setup
- Docker setup
- Twilio setup
- webhook setup
- VPS deployment
- reverse proxy
- HTTPS requirements

Important rules:
- Preserve existing Twilio functionality.
- Refactor gradually.
- Keep commits/changes small and explain each step.
- Prefer simple working code over overengineering.
- Do not add paid services.
- Do not require Kubernetes.
- Do not expose Twilio secrets to the browser.
- Backend must generate Twilio access tokens securely.
- Browser should only receive temporary tokens.

Success criteria:
- docker compose up starts the app
- user can place outbound calls
- user can receive inbound calls
- user can send SMS
- user can receive SMS
- app has modern UI
- app can be branded
- setup is documented clearly