set dotenv-load := false

app := "apps/softphone"

setup:
    npm install --workspaces

dev:
    npm run dev --workspace={{app}}

build:
    npm run build --workspace={{app}}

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

docker-up:
    docker compose up --build

docker-down:
    docker compose down

docker-reset:
    docker compose down -v
    docker compose up --build
