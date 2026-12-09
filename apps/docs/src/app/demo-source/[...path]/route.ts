import { highlightSource } from "../../../components/docs-code-block";
import { demoLocations, readDemoSource } from "../../../lib/demo-source";
import type { DemoLocation } from "../../../lib/demo-source";

/**
 * The handler's route context, written here rather than through Next's generated `RouteContext`,
 * which exists only after `next typegen` and so is an error type where lint runs on a fresh
 * checkout. The catch-all is the demo's page route, then its file.
 */
type DemoSourceContext = {
  /** The catch-all segments, as Next passes them to a route handler. */
  readonly params: Promise<{ path: string[] }>;
};

/** The route segments of a demo: its page's route, split at each slash, then its file. */
function segmentsOf({ route, file }: DemoLocation): string[] {
  return [...route.split("/"), file];
}

/**
 * The highlighted markup of one demo's source, which the demo frame's Code view fetches the first
 * time it shows. Every demo prerenders here at build time, so the highlighter stays on the server
 * and a page ships each source once, as plain text. A demo of a page at any depth has its own
 * address, such as `/demo-source/components/button/guidelines/variants.tsx`.
 */
export function generateStaticParams(): { path: string[] }[] {
  return demoLocations().map((location) => ({ path: segmentsOf(location) }));
}

/** Every demo's location by its segments joined, scanned once per server, which guards the params. */
let known: ReadonlyMap<string, DemoLocation> | null = null;

export async function GET(_request: Request, { params }: DemoSourceContext): Promise<Response> {
  const { path } = await params;
  known ??= new Map(demoLocations().map((location) => [segmentsOf(location).join("/"), location]));
  const location = known.get(path.join("/"));
  if (location === undefined) return new Response(null, { status: 404 });
  return new Response(highlightSource(readDemoSource(location).source), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
