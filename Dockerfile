# Multi-stage production Dockerfile for Cognify AI (Next.js 16 standalone + Node 22)
# Compatible with Railway (binds dynamically to $PORT on 0.0.0.0) and Docker hosts.

FROM node:22.22.2-bookworm-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT="0"
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate

FROM base AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED="1"
ARG NEXT_PUBLIC_COGNIFY_AI_EDITOR_ENABLED=true
ENV NEXT_PUBLIC_COGNIFY_AI_EDITOR_ENABLED=$NEXT_PUBLIC_COGNIFY_AI_EDITOR_ENABLED
ARG NEXT_PUBLIC_COGNIFY_AI_GITHUB_URL=
ENV NEXT_PUBLIC_COGNIFY_AI_GITHUB_URL=$NEXT_PUBLIC_COGNIFY_AI_GITHUB_URL

# Copy workspace manifests and source (filtered by .dockerignore)
COPY . .

# Install dependencies and build workspace + Next.js standalone server
# Avoid BuildKit --mount=type=cache without a service-scoped id (rejected by Railway validation).
RUN pnpm install --frozen-lockfile && \
    pnpm run build

FROM node:22.22.2-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV="production"
ENV NEXT_TELEMETRY_DISABLED="1"
ENV HOSTNAME="0.0.0.0"
ENV PORT="3000"

RUN groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 --gid nodejs nextjs

# Copy Next.js standalone server + static assets + runtime templates/skills
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/lib/prompts ./lib/prompts
COPY --from=builder --chown=nextjs:nodejs /app/skills ./skills
COPY --from=builder --chown=nextjs:nodejs /app/cognify-ai.example.yml ./cognify-ai.example.yml
COPY --from=builder --chown=nextjs:nodejs /app/configs/studio-hosted.yml ./configs/studio-hosted.yml

USER nextjs
EXPOSE 3000

CMD ["node", "server.js"]
