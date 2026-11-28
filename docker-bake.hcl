# Builds the docs image and the MCP server image from one Dockerfile in one call. Both targets build
# on its `source` stage, which BuildKit solves once, so both images hold the same catalog. CI sets
# the platform, tags, outputs and cache (.github/actions/push-docs-image).
#
#   DOCS_ORIGIN=https://fuse.elmeragroup.no FUSE_COMMIT="$(git rev-parse HEAD)" docker buildx bake

# The public origin the docs image serves, baked into its og:image URLs (Dockerfile).
variable "DOCS_ORIGIN" {
  default = ""
}

# The commit both images answer at `GET /healthz`.
variable "FUSE_COMMIT" {
  default = "development"
}

group "default" {
  targets = ["docs", "mcp"]
}

target "_image" {
  context    = "."
  dockerfile = "Dockerfile"
  args = {
    FUSE_COMMIT = FUSE_COMMIT
  }
}

target "docs" {
  inherits = ["_image"]
  target   = "docs"
  tags     = ["fuse-docs"]
  args = {
    DOCS_ORIGIN = DOCS_ORIGIN
  }
}

target "mcp" {
  inherits = ["_image"]
  target   = "mcp"
  tags     = ["fuse-mcp"]
}
