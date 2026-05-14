# Dockerized Softphone

Standalone TypeScript softphone app built with Next.js, shadcn-style UI, Twilio Voice/SMS, Postgres 17, Docker Compose, and `just`.

## Requirements

- Docker or OrbStack running locally.
- Node.js 22 if running outside Docker.
- `just` if you want shortcut commands.
- Twilio account credentials for real calls and SMS.

## Quick Start

From the repository root:

```bash
just docker-build
just docker-up
```

`docker-build` builds the Docker images. `docker-up` provisions Twilio-hosted Functions, starts Docker Compose in the background without rebuilding, persists generated Twilio values to `.env`, restarts only the app container if `.env` changed, then attaches app logs.

The app runs at:

```text
http://localhost:1337
```

Ignore URLs printed inside Docker logs such as `http://<container-id>:1337`. Those names only exist inside Docker networking and will fail in your host browser with `ERR_NAME_NOT_RESOLVED`.

Default local login created by the migration service:

```text
Email: admin@example.com
Password: password123456
```

Stop the stack:

```bash
just docker-down
```

Reset the database volume and restart:

```bash
just docker-reset
```

Use `docker-reset` after changing Postgres major versions because old volumes are not compatible across major versions.

## Environment

Docker Compose reads these optional variables from your shell or `.env` at the repo root:

```bash
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_API_KEY_SID=
TWILIO_API_KEY_SECRET=
TWILIO_TWIML_APP_SID=
TWILIO_FUNCTION_BASE_URL=
TWILIO_VOICE_WEBHOOK_URL=
TWILIO_SMS_WEBHOOK_URL=
TWILIO_VOICE_STATUS_CALLBACK_URL=
TWILIO_CONVERSATION_SERVICE_SID=
TWILIO_CONVERSATION_SID=
TWILIO_SYNC_SERVICE_SID=
TWILIO_SOFTPHONE_IDENTITY=agent

WHITE_LABEL_NAME=SignalDesk
WHITE_LABEL_LOGO_URL=
WHITE_LABEL_PRIMARY_COLOR="222.2 47.4% 11.2%"

ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=password123456
```

The app service uses:

```text
APP_BASE_URL=http://localhost:1337
PORT=1337
DATABASE_URL=postgres://softphone:softphone@postgres:5432/softphone
```

Do not use the default `SESSION_SECRET`, admin email, or admin password outside local development.

## Twilio Setup

For real telephony, configure:

- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`

If you only have `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`, provision everything else:

```bash
just twilio-provision
```

`twilio-provision` creates or reuses:

- Voice API key.
- TwiML App for browser outbound calls.
- Twilio-hosted Serverless Functions for inbound calls, outbound-call TwiML, inbound SMS, and call status.
- Twilio Conversations resources for realtime SMS.
- Twilio Sync resources for call status history.

It prints masked secrets and persists generated values to `.env`, including:

```text
TWILIO_API_KEY_SID=SK...
TWILIO_API_KEY_SECRET=********
TWILIO_TWIML_APP_SID=AP...
TWILIO_FUNCTION_BASE_URL=https://...
TWILIO_CONVERSATION_SID=CH...
TWILIO_SYNC_SERVICE_SID=IS...
```

`just docker-up` and `just dev` run provisioning automatically. The command is idempotent: it reuses existing `.env` values and only creates missing resources. It does not need ngrok for normal calls or SMS.

After provisioning, open `http://localhost:1337`, select an operational Twilio number in Settings or on the dashboard, and the app updates that number's Voice/SMS webhooks to the deployed Twilio Functions URLs.

The selected number is required for:

- Outbound calls: browser Twilio Voice SDK dials through the TwiML App.
- Inbound calls: Twilio Functions dial the browser identity configured by `TWILIO_SOFTPHONE_IDENTITY`.
- SMS: inbound messages enter Twilio Conversations and appear in the UI while the tab is open.

## Docker Services

Compose starts three services by default:

- `postgres`: Postgres 17 database, exposed on host port `5432`.
- `migrate`: runs `npm run db:migrate --workspace=apps/softphone`, then exits.
- `app`: Next.js standalone server, exposed on host port `1337`.

An optional `ngrok` service remains under the `tunnel` Compose profile, but it is not used by the default workflow.

Check status:

```bash
docker compose ps
```

View logs:

```bash
docker compose logs -f app
docker compose logs -f postgres
```

## Local Development Without Docker

Install dependencies:

```bash
just setup
```

Create `apps/softphone/.env.local` from `apps/softphone/.env.example`, then update:

```text
DATABASE_URL=postgres://softphone:softphone@localhost:5432/softphone
APP_BASE_URL=http://localhost:1337
SESSION_SECRET=<32+ character secret>
```

Run migrations against your local Postgres:

```bash
just db-migrate
```

Start the Next.js dev server:

```bash
just dev
```

`just dev` provisions Twilio, starts Postgres and migrations with Docker Compose, then starts the local Next.js dev server on port `1337`. If provisioning changes `.env`, it restarts only the local dev server process.

## Quality Checks

```bash
just lint
just typecheck
just test
just build
just docker-build
```

## Notes

- This app is separate from the legacy Twilio CLI plugin packages.
- App source is TypeScript-only.
- Postgres is the app source of truth for users, sessions, messages, call logs, settings, and branding.
- Twilio remains the source of truth for telephony delivery and webhook events.
