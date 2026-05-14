set dotenv-load := false

alias up := docker-up
alias down := docker-down
alias reset := docker-reset

app := "apps/softphone"

setup:
    npm install --workspaces

dev:
    #!/usr/bin/env bash
    set -euo pipefail
    before="$(shasum .env 2>/dev/null || true)"
    npm run twilio:provision --workspace={{app}}
    docker compose stop app >/dev/null 2>&1 || true
    docker compose up -d postgres migrate
    PORT=1337 npm run dev --workspace={{app}} &
    app_pid=$!
    after="$(shasum .env 2>/dev/null || true)"
    if [[ "$before" != "$after" ]]; then
      kill "$app_pid" >/dev/null 2>&1 || true
      wait "$app_pid" >/dev/null 2>&1 || true
      PORT=1337 npm run dev --workspace={{app}} &
      app_pid=$!
    fi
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
    #!/usr/bin/env bash
    set -euo pipefail
    before="$(shasum .env 2>/dev/null || true)"
    npm run twilio:provision --workspace={{app}}
    docker compose up -d postgres migrate app
    after="$(shasum .env 2>/dev/null || true)"
    if [[ "$before" != "$after" ]]; then
      docker compose up -d --force-recreate --no-deps app
    fi
    docker compose logs -f app

docker-down:
    docker compose down

docker-reset:
    #!/usr/bin/env bash
    set -euo pipefail
    docker compose down -v
    before="$(shasum .env 2>/dev/null || true)"
    npm run twilio:provision --workspace={{app}}
    docker compose up -d postgres migrate app
    after="$(shasum .env 2>/dev/null || true)"
    if [[ "$before" != "$after" ]]; then
      docker compose up -d --force-recreate --no-deps app
    fi
    docker compose logs -f app
