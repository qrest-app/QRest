# API image (WBS 7.1, deployment.puml). Render builds it from this file for both
# services, qrest-api-staging and qrest-api-production; the settings differ only
# in each service's environment, never in the image (US-CICD-05).
#
# Two stages: "build" installs every dependency and compiles; "runtime" copies the
# result into a clean image that runs as the unprivileged "node" user.
# The migration is not run here: the CI deploy job runs `prisma migrate deploy`
# before it starts the deploy (Render's free plan has no pre-deploy command).

# Node 22 as in CI. Exact tag, older than two weeks (CLAUDE.md section 6).
FROM node:22.23.4-bookworm-slim AS build
# Prisma's query engine needs OpenSSL; the slim image does not ship it.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# pnpm in the version of "packageManager" in package.json, through Corepack.
RUN corepack enable
# Manifests first, so the dependency layer is cached while only source code changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile
COPY packages/shared packages/shared
COPY apps/api apps/api
# Builds @qrest/shared first, then the API (prisma generate + tsc).
RUN pnpm --filter "@qrest/api..." build

FROM node:22.23.4-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app
# The whole workspace with its node_modules: pnpm links packages through the
# workspace, and the generated Prisma client lives inside node_modules.
COPY --from=build --chown=node:node /app /app
USER node
# Render sets PORT; main.ts listens on it.
EXPOSE 10000
CMD ["node", "apps/api/dist/main.js"]
