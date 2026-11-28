import { connection } from "next/server";

/**
 * `GET /healthz` answers the commit the image was built from, in the form the MCP server's
 * `/healthz` answers it, so a deploy can check that the docs app and the server run one commit.
 * The image sets `FUSE_COMMIT` (the root `Dockerfile`); unset, the route answers `development`, as
 * the server does.
 *
 * `connection()` keeps the build from prerendering the route, so it reads the variable of the
 * running server, not the build's. `no-store` keeps a cache between the deploy and the app from
 * answering with an earlier revision's commit.
 */
export async function GET(): Promise<Response> {
  await connection();
  // oxlint-disable-next-line turbo/no-undeclared-env-vars -- read per request by the running server, never by a turbo task, so it keys no cache
  return new Response(process.env.FUSE_COMMIT ?? "development", {
    headers: { "content-type": "text/plain", "cache-control": "no-store" },
  });
}
