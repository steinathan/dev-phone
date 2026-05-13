# Dockerized Softphone

Standalone TypeScript softphone app built with Next.js, shadcn-style UI, Twilio Voice/SMS, Postgres 17, Docker Compose, and `just`.

## Requirements

- Docker or OrbStack running locally.
- Node.js 22 if running outside Docker.
- `just` if you want shortcut commands.
- Twilio account credentials for real calls and SMS.
- ngrok account/authtoken for local Twilio webhooks.

## Quick Start

From the repository root:

```bash
just docker-build
just docker-up
```

`docker-build` builds the Docker images. `docker-up` starts Docker Compose in the background without rebuilding, waits for ngrok discovery inside `twilio-provision`, syncs the TwiML App to the current public tunnel URL, then attaches app/ngrok logs.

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
NGROK_AUTHTOKEN=

TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_API_KEY_SID=
TWILIO_API_KEY_SECRET=
TWILIO_TWIML_APP_SID=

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
- `TWILIO_API_KEY_SID`
- `TWILIO_API_KEY_SECRET`
- `TWILIO_TWIML_APP_SID`

If you only have `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`, provision the Voice API key and TwiML App:

```bash
just docker-up
just twilio-provision
```

`docker-up` starts the app and an ngrok sidecar. `twilio-provision` reads the ngrok HTTPS URL from `http://127.0.0.1:4040/api/tunnels`, creates or reuses a TwiML App, creates an API key only if missing, then prints:

```text
TWILIO_API_KEY_SID=SK...
TWILIO_API_KEY_SECRET=...
TWILIO_TWIML_APP_SID=AP...
APP_BASE_URL=https://...
```

Copy those values into `.env`. Twilio only shows the API key secret once. If `TWILIO_API_KEY_SID` and `TWILIO_API_KEY_SECRET` already exist, the command reuses them and only updates the TwiML App URL.

Free ngrok URLs usually change every time the tunnel restarts. `just docker-up` runs this automatically, but you can run it manually if the tunnel changes while containers are already running:

```bash
just twilio-sync-url
```

That command is an alias for `twilio-provision`; it will not create a new API key if your existing API key env values are present.

If you use another tunnel provider or a paid static ngrok domain, set `APP_BASE_URL=https://your-public-url` before running `just twilio-provision`.

The app exposes webhook routes:

```text
POST /api/twilio/messages/inbound
POST /api/twilio/voice/inbound
POST /api/twilio/voice/outbound
POST /api/twilio/voice/status
```

For local inbound calls/SMS from Twilio, expose `localhost:1337` with a public tunnel such as ngrok or Cloudflare Tunnel and set `APP_BASE_URL` to that public URL. The phone-number selection API updates Twilio webhooks to point at `APP_BASE_URL`.

## Docker Services

Compose starts three services:

- `postgres`: Postgres 17 database, exposed on host port `5432`.
- `migrate`: runs `npm run db:migrate --workspace=apps/softphone`, then exits.
- `app`: Next.js standalone server, exposed on host port `1337`.
- `ngrok`: exposes the app publicly for Twilio webhooks and publishes its local API on host port `4040`.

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

`just dev` starts Postgres, migrations, and an ngrok dev tunnel with Docker Compose, then starts the local Next.js dev server on port `1337` and syncs Twilio to the current ngrok URL.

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
