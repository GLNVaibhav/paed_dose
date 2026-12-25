import { createHash } from "node:crypto";
import { readFileSync, statSync, realpathSync } from "node:fs";
import { isAbsolute, join, sep } from "node:path";
import { z } from "zod";
import { ReviewError } from "./transitions";
import type { Principal } from "./commands";
import { ReviewStore } from "./store";

// No issuer, default accounts, shared passwords or role headers. An external
// engineering gateway must authenticate the subject and maintain this private,
// revocable session index. These scopes cannot approve or release.
const sessions = z.array(
  z
    .object({
      digest: z.string().regex(/^[a-f0-9]{64}$/),
      subject: z.string().trim().min(1).max(180),
      role: z.enum(["AUTHOR", "REVIEWER"]),
      expiresAt: z.string().datetime(),
    })
    .strict(),
);
export function identify(token: string | undefined, registry: unknown): Principal {
  const denied = new ReviewError(401, "A current engineering review session is required.");
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw denied;
  const result = sessions.safeParse(registry);
  if (!result.success) throw denied;
  const digest = createHash("sha256").update(token).digest("hex");
  const found = result.data.filter((entry) => entry.digest === digest);
  if (
    found.length !== 1 ||
    Date.parse(found[0].expiresAt) <= Date.now() ||
    !Number.isFinite(Date.parse(found[0].expiresAt))
  )
    throw denied;
  const { subject, role } = found[0];
  return { subject, role };
}

export function reviewDirectory() {
  const dir = process.env.PAED_REVIEW_DIR;
  if (!dir || !isAbsolute(dir)) throw new ReviewError(503, "Private review storage is not configured.");
  const path = realpathSync(dir);
  if (
    path.startsWith(realpathSync(process.cwd()) + sep) ||
    path === realpathSync(process.cwd()) ||
    !statSync(path).isDirectory() ||
    (statSync(path).mode & 0o077) !== 0
  )
    throw new ReviewError(503, "Use a private directory outside the application.");
  return path;
}

export function authenticate(token: string | undefined) {
  if (!token || !process.env.PAED_REVIEW_DIR)
    throw new ReviewError(401, "Review is read-only. Trusted sign-in is not configured or has expired.");
  const path = reviewDirectory();
  const actor = identify(token, JSON.parse(readFileSync(join(path, "sessions.json"), "utf8")));
  const database = join(path, "review.sqlite");
  if (!statSync(database).isFile()) throw new ReviewError(503, "No review registry.");
  return { actor, database };
}

export async function handleReview(request: Request, token: string | undefined) {
  const respond = (data: unknown, status = 200) =>
    Response.json(data, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
  try {
    const session = authenticate(token);
    const url = new URL(request.url);
    let payload: unknown;
    if (request.method === "POST") {
      const origin = process.env.PAED_REVIEW_ORIGIN;
      if (
        !origin?.startsWith("https://") ||
        request.headers.get("origin") !== origin ||
        request.headers.get("content-type")?.split(";")[0] !== "application/json"
      )
        throw new ReviewError(403, "Same-origin JSON required.");
      const body = await request.text();
      if (Buffer.byteLength(body) > 65536) throw new ReviewError(413, "Review command too large.");
      try {
        payload = JSON.parse(body);
      } catch {
        throw new ReviewError(400, "Invalid JSON.");
      }
    } else if (request.method !== "GET") throw new ReviewError(405, "Unsupported method.");
    // Do not keep a session alive across an arbitrarily slow request body.
    const { actor, database } = request.method === "POST" ? authenticate(token) : session;
    if (
      actor.subject !== session.actor.subject ||
      actor.role !== session.actor.role ||
      database !== session.database
    )
      throw new ReviewError(401, "Session changed. Reload review history.");
    const store = new ReviewStore(database);
    try {
      if (request.method === "POST") return respond({ event: store.execute(actor, payload) });
      const id = url.searchParams.get("id");
      if (!id) throw new ReviewError(400, "Protocol ID required.");
      const { source, extraction, events } = store.history(id);
      return respond({ actor, source, extraction, events, statuses: store.statuses() });
    } finally {
      store.close();
    }
  } catch (error) {
    if (error instanceof ReviewError) return respond({ message: error.message }, error.status);
    return respond({ message: "Review service unavailable. Reload before retrying." }, 503);
  }
}
