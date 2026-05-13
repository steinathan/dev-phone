set dotenv-load := true

alias up := docker-up
alias down := docker-down
alias reset := docker-reset

app := "apps/softphone"

setup:
    npm install --workspaces

dev:
    #!/usr/bin/env bash
    set -euo pipefail
    docker compose stop app ngrok >/dev/null 2>&1 || true
    docker compose --profile dev up --build -d postgres migrate ngrok-dev
    cleanup() {
      docker compose --profile dev stop ngrok-dev >/dev/null 2>&1 || true
    }
    trap cleanup EXIT INT TERM
    PORT=1337 npm run dev --workspace={{app}} &
    app_pid=$!
    npm run twilio:provision --workspace={{app}}
    wait "$app_pid"

build:
    npm run build --workspace={{app}}

docker-build:
    docker compose build

start:
    npm run start --workspace={{app}}

test:
    npm run test --workspace={{app}}

lint:
    npm run lint --workspace={{app}}

typecheck:
    npm run typecheck --workspace={{app}}

db-migrate:
    npm run db:migrate --workspace={{app}}

db-reset:
    npm run db:reset --workspace={{app}}
    npm run db:migrate --workspace={{app}}

twilio-provision:
    npm run twilio:provision --workspace={{app}}

twilio-sync-url: twilio-provision

docker-up:
    docker compose up -d
    npm run twilio:provision --workspace={{app}}
    docker compose logs -f app ngrok

docker-down:
    docker compose down

docker-reset:
    docker compose down -v
    docker compose up -d
    npm run twilio:provision --workspace={{app}}
    docker compose logs -f app ngrok
