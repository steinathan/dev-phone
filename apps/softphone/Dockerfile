FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* turbo.json ./
COPY apps/softphone/package.json apps/softphone/package.json
COPY packages/dev-phone-ui/package.json packages/dev-phone-ui/package.json
COPY packages/plugin-dev-phone/package.json packages/plugin-dev-phone/package.json
RUN npm install --workspaces --include-workspace-root

FROM node:22-alpine AS builder
WORKDIR /app
ENV DOCKER_BUILD=true
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build --workspace=apps/softphone

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=builder /app/apps/softphone/.next/standalone ./
COPY --from=builder /app/apps/softphone/.next/static ./apps/softphone/.next/static
COPY --from=builder /app/apps/softphone/public ./apps/softphone/public
EXPOSE 3000
CMD ["node", "apps/softphone/server.js"]
