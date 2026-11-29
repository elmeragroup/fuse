# syntax=docker/dockerfile:1

# The docs site image and the MCP server image. Build both from the repository root with one call,
# so they hold the catalog of one commit (docker-bake.hcl):
#
#   docker buildx bake --set '*.platform=linux/amd64'
#
# The `source` stage installs, builds Fuse and runs the docs generation once. The `docs` target
# runs `next build` on top of it, and the `mcp` target bundles the server and copies the bundle,
# the generated catalog and the skills onto a bare Node image.

# Keep in step with `devEngines.runtime.version` in package.json (test/node-runtime.test.mjs).
ARG NODE_VERSION=26.13.0

FROM node:${NODE_VERSION}-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1 \
    TURBO_TELEMETRY_DISABLED=1
WORKDIR /repo

# Both targets build from this stage, so it declares no build argument: one would give each target
# its own copy of the stage and so its own generation run.
FROM base AS source
# Install the pnpm release named by `packageManager` with npm, since Node 26 ships
# without Corepack.
COPY package.json ./
RUN npm install --global "pnpm@$(node -p "require('./package.json').packageManager.split('@')[1]")"
# Fetch the store from the lockfile and the dependency patches alone, so this layer survives
# source-only changes.
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches ./patches
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm fetch --frozen-lockfile
COPY . .
# The base image's Node is the pin, so the install skips linking pnpm's own copy. `pnpm fetch` has
# no such flag, so that archive only lands in the store cache mount.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm install --frozen-lockfile --offline --no-runtime
# `reconcile-markdown` depends on `generate`, which depends on the Fuse build (apps/docs/turbo.json).
# Turbo's strict env mode hides DOCS_ORIGIN from generation, so the catalog does not depend on it.
RUN pnpm exec turbo run reconcile-markdown --filter=docs

FROM source AS docs-build
# The public origin the image serves, which absolute og:image URLs need (src/lib/site-origin.ts).
# Pages prerender here, so the build bakes it in; the workflows read it from the Container Apps
# environment before building.
ARG DOCS_ORIGIN
ENV DOCS_ORIGIN=${DOCS_ORIGIN}
# `--only` runs `next build` without the generation the `source` stage already ran.
RUN pnpm exec turbo run build --filter=docs --only

FROM source AS mcp-build
RUN pnpm --filter mcp run build

# The server reads only its bundle, `catalog.json` and `skills/` (apps/mcp/tsdown.config.ts), so the
# image holds no `node_modules`. It writes nothing, so its files stay root's and read-only to it.
FROM node:${NODE_VERSION}-bookworm-slim AS mcp
# The commit the image is built from, which `GET /healthz` answers and the server reports as its
# version. The deploy can override it with the same variable.
ARG FUSE_COMMIT=development
ENV FUSE_COMMIT=${FUSE_COMMIT} \
    NODE_ENV=production \
    PORT=8080
WORKDIR /app
COPY --from=mcp-build /repo/apps/mcp/dist/ ./
COPY --from=source /repo/apps/docs/src/generated/catalog.json ./catalog.json
COPY --from=source /repo/apps/mcp/skills ./skills
USER node
EXPOSE 8080
CMD ["node", "main.mjs"]

# Pages prerender during `next build`, so the docs image only carries Next's standalone server, its
# static assets and the generated public files.
FROM node:${NODE_VERSION}-bookworm-slim AS docs
# Every page bakes the build's origin into its HTML; the server keeps the same value, so a
# request-time read could only agree with it.
ARG DOCS_ORIGIN
# The commit `GET /healthz` answers (src/app/healthz/route.ts). Declared here, not in a build
# stage, so a new commit keeps the cache of every stage above.
ARG FUSE_COMMIT=development
ENV DOCS_ORIGIN=${DOCS_ORIGIN} \
    FUSE_COMMIT=${FUSE_COMMIT} \
    NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
WORKDIR /app
# The standalone tree mirrors the workspace (outputFileTracingRoot), so the server sits at
# apps/docs/server.js. Next leaves static assets and public/ for the host to copy in.
COPY --from=docs-build --chown=node:node /repo/apps/docs/.next/standalone ./
COPY --from=docs-build --chown=node:node /repo/apps/docs/.next/static ./apps/docs/.next/static
COPY --from=docs-build --chown=node:node /repo/apps/docs/public ./apps/docs/public
USER node
EXPOSE 3000
WORKDIR /app/apps/docs
CMD ["node", "server.js"]
