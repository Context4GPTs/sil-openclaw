/**
 * What the plugin answers a paired screen (contract §4): `sil.answer` reads back an answer
 * the agent got; `sil.call` runs a read, a forget or a watchlist action as the signed-in
 * buyer. Not tools: they never reach the model. The host checks `operator.read` before either
 * handler runs; the plugin checks what it cannot — that the sil account signed in owns the
 * answer, and that a call which changes anything comes from a device paired with write.
 */

import { randomUUID } from "node:crypto";

import type { PluginAPI, RespondFn } from "openclaw/plugin-sdk/plugin-entry";

import { latestSession, readAnswer, signedInPrincipal } from "../lib/answers.js";
import { requestSchema } from "../lib/artifacts.js";
import { DASHBOARD_KEY } from "../lib/session-key.js";
import { readHostVersion } from "../lib/host-wiring.js";
import { logScreen } from "../lib/screen-log.js";
import { callRoute, type RefusalBody, type StatusBody } from "../lib/shopping-call.js";
import type { Caller } from "../lib/sil-client.js";
import { readInstalledVersion } from "../lib/version-advisory.js";
import { SHOPPING_TOOLS, type ShoppingToolName } from "../tools/catalog.js";
import { readWhoami } from "../tools/identity.js";
import { watchlistAct, WATCHLIST_TOOL, type OriginSource } from "../tools/watchlist.js";

export const ANSWER_METHOD = "sil.answer";
export const CALL_METHOD = "sil.call";
export const SCREEN_METHOD = "sil.screen";
const WHOAMI_TOOL = "sil_whoami";
/** What lets a device change anything the buyer keeps: the host's write scope, or admin above it. */
const WRITE_SCOPES: ReadonlySet<string> = new Set(["operator.write", "operator.admin"]);
const READ_ONLY_DEVICE = "This device can only read: pair it with write access to change anything.";

function mayWrite(scopes: readonly string[]): boolean {
  return scopes.some((scope) => WRITE_SCOPES.has(scope));
}

/** Unknown ≡ expired ≡ another account's ≡ signed out: one body, and never a method error,
 * which a screen reads as a transport fault and retries forever. */
const NOT_FOUND = {
  status: "not_found",
  message: "Nothing to show for this: ask the agent again.",
} as const;

const SCREEN_TOOLS: ReadonlySet<ShoppingToolName> = new Set([
  "shopping_product_get",
  "shopping_offers",
  "shopping_seller_get",
  "shopping_domain_get",
  "shopping_content",
  "shopping_user_read",
  "shopping_user_forget",
]);

/** Every tool `sil.call` runs: what `sil.screen` lists and the one gate `sil.call` passes. */
const RUN_HERE: readonly string[] = [...SCREEN_TOOLS, WATCHLIST_TOOL, WHOAMI_TOOL];

/** sil's own cap on a read, from its request file: the door sends a Compare in one read. */
const PRODUCT_IDS_MAX = productIdsMax();

function productIdsMax(): number {
  const ids = (requestSchema("shopping_product_get") as { properties?: { ids?: { maxItems?: unknown } } }).properties?.ids?.maxItems;
  if (typeof ids !== "number") throw new Error("schema/shopping-product-get-request.schema.json names no ids.maxItems");
  return ids;
}

/** sil answers a `studio/` model whole and files it apart from the agent's calls: what the
 * screen reads by itself, or what the buyer's tap asks (`by: "buyer"`). */
const SCREEN_MODEL = { app: "studio/app", buyer: "studio/buyer" } as const;

/** sil-api's rules for `sil-tool-call-id` and `sil-session-id`. */
const REQUEST_ID = /^[\x21-\x7E]{1,256}$/;
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Refusals whose recovery is signing in again: on a screen that is signed out. */
const SIGNED_OUT: ReadonlySet<string> = new Set([
  "not_registered",
  "must_reregister",
  "forbidden",
  "persistence_failed",
]);

type Run = Omit<Caller, "toolCallId" | "model" | "sessionId">;

export function registerScreenMethods(api: PluginAPI): void {
  const openclawVersion = readHostVersion(api);
  const run: Run = {
    pluginVersion: readInstalledVersion(),
    ...(openclawVersion !== null ? { openclawVersion } : {}),
  };
  api.registerGatewayMethod(
    ANSWER_METHOD,
    ({ params, respond }) => guarded(api, respond, () => answer(api, params, respond)),
    { scope: "operator.read" },
  );
  // What this plugin answers a screen, asked once a connection: a feature exists when its
  // tool is listed, and a gateway without this method predates the watchlist.
  api.registerGatewayMethod(
    SCREEN_METHOD,
    ({ params, respond }) =>
      guarded(api, respond, () => {
        if (Object.keys(params).length > 0) {
          rejected(api, respond, "invalid_request", "sil.screen takes no params.");
          return;
        }
        logScreen(api, "info", "screen_listed", {});
        respond(true, { tools: RUN_HERE });
      }),
    { scope: "operator.read" },
  );
  api.registerGatewayMethod(
    CALL_METHOD,
    ({ params, respond, client }) =>
      guarded(api, respond, () =>
        call(api, run, params, client?.connect?.scopes ?? [], respond),
      ),
    { scope: "operator.read" },
  );
}

async function guarded(
  api: PluginAPI,
  respond: RespondFn,
  handle: () => Promise<void> | void,
): Promise<void> {
  try {
    await handle();
  } catch (err) {
    logScreen(api, "error", "failed", {
      error_type: err instanceof Error ? err.name : typeof err,
      cause: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? (err.stack ?? "") : "",
    });
    respond(true, NOT_FOUND);
  }
}

function answer(api: PluginAPI, params: Record<string, unknown>, respond: RespondFn): void {
  const callId = params["callId"];
  if (typeof callId !== "string" || callId.length === 0) {
    rejected(api, respond, "invalid_request", "sil.answer takes a non-empty string `callId`.");
    return;
  }
  const principal = signedInPrincipal();
  const read = principal === undefined ? { miss: "no_principal" } : readAnswer(callId, principal);
  if ("miss" in read) {
    logScreen(api, "info", "answer_miss", { callId, reason: read.miss });
    respond(true, NOT_FOUND);
    return;
  }
  logScreen(api, "info", "answer_hit", { callId });
  respond(true, read.body);
}

async function call(
  api: PluginAPI,
  run: Run,
  params: Record<string, unknown>,
  scopes: readonly string[],
  respond: RespondFn,
): Promise<void> {
  const parsed = parseCall(params);
  if (parsed.kind === "rejected") {
    rejected(api, respond, parsed.status, parsed.message);
    return;
  }
  const { tool, body, requestId, by } = parsed;
  const principal = signedInPrincipal();
  if (principal === undefined) {
    logScreen(api, "info", "call_refused", { requestId, tool, reason: "no_principal" });
    respond(true, NOT_FOUND);
    return;
  }
  // sil-api requires a conversation UUID: the one the screen shows, else the one the agent
  // last answered in, else the screen's own.
  const caller: Caller = {
    ...run,
    toolCallId: requestId,
    model: SCREEN_MODEL[by],
    sessionId: parsed.sessionId ?? latestSession(principal) ?? randomUUID(),
  };
  const answer = await answerCall(api, parsed, scopes, caller);
  const { status } = answer;
  if (status !== "ok") {
    logScreen(api, "info", "call_refused", { requestId, tool, reason: status });
    respond(true, SIGNED_OUT.has(status) ? NOT_FOUND : answer);
    return;
  }
  logScreen(api, "info", "call_answered", { requestId, tool, by });
  respond(true, answer);
}

async function answerCall(
  api: PluginAPI,
  parsed: ParsedCall,
  scopes: readonly string[],
  caller: Caller,
): Promise<StatusBody> {
  switch (parsed.kind) {
    case "route":
      // A forget erases what sil keeps: the one route here that changes state.
      if (parsed.route.name === "shopping_user_forget" && !mayWrite(scopes)) {
        return refusedWith(READ_ONLY_DEVICE).answer;
      }
      return (await callRoute(api, parsed.route, parsed.body, caller)).body;
    case "whoami":
      return await readWhoami(api, caller);
    case "watchlist": {
      // The watchlist runs aria's own action code, so the gateway's job follows every tap.
      const gate = watchlistGate(api, parsed, scopes);
      return gate.kind === "refused"
        ? gate.answer
        : await watchlistAct(api, caller, parsed.body, gate.origin);
    }
  }
}

/** A screen's watchlist call, let through with where a new job would notify, or refused: a
 * read-only device may list; a change needs `operator.write`. */
function watchlistGate(
  api: PluginAPI,
  parsed: { body: Record<string, unknown>; sessionKey: string | undefined },
  scopes: readonly string[],
): { kind: "go"; origin: OriginSource } | { kind: "refused"; answer: RefusalBody } {
  if (parsed.body["action"] !== "list" && !mayWrite(scopes)) return refusedWith(READ_ONLY_DEVICE);
  // Studio sends the conversation it shows on every call; it is read only if a job is made.
  return { kind: "go", origin: () => screenOrigin(api, parsed.sessionKey) };
}

/**
 * The Studio conversation a new job notifies in: the key `sessions.create` makes,
 * `agent:<agent id>:dashboard:<uuid>`, held in that agent's store. Any other conversation
 * Studio shows cannot take a notification.
 */
async function screenOrigin(
  api: PluginAPI,
  sessionKey: string | undefined,
): ReturnType<OriginSource> {
  const agentId = sessionKey === undefined ? undefined : DASHBOARD_KEY.exec(sessionKey)?.[1];
  if (sessionKey === undefined || agentId === undefined) return refusedWith(NO_LANDING);
  const store = api.runtime?.agent?.session;
  // A host that cannot show its sessions cannot vouch for one: refused, never assumed.
  if (store === undefined) {
    return refusedWith(
      "This gateway cannot show its conversations, so a notification has nowhere to land.",
    );
  }
  try {
    const held = await store.getSessionEntryAsync({ agentId, sessionKey });
    return held === undefined
      ? refusedWith(NO_LANDING)
      : { kind: "origin", origin: { agentId, sessionKey } };
  } catch (err) {
    // Only a dashboard-shaped key reaches here: it names no chat handle, so it may be logged.
    logScreen(api, "error", "session_lookup_failed", {
      agent_id: agentId,
      session_key: sessionKey,
      cause: err instanceof Error ? err.message : String(err),
    });
    return {
      kind: "refused",
      answer: {
        status: "retryable",
        message: "The gateway could not read its conversations: try again.",
      },
    };
  }
}

/** Studio sent no conversation, or one a notification cannot land in: an add, or Track again
 * on an item whose job was lost. */
const NO_LANDING = "Studio has no conversation this notification can land in: open one first.";

function refusedWith(message: string): { kind: "refused"; answer: RefusalBody } {
  return { kind: "refused", answer: { status: "invalid_request", message } };
}

type ScreenTool = (typeof SHOPPING_TOOLS)[number];

interface Called {
  tool: string;
  body: Record<string, unknown>;
  requestId: string;
  sessionId: string | undefined;
  by: keyof typeof SCREEN_MODEL;
}

type ParsedCall = Called &
  (
    | { kind: "route"; route: ScreenTool }
    | { kind: "watchlist"; sessionKey: string | undefined }
    | { kind: "whoami" }
  );

/** Why a call is not run: a tool this plugin does not run here, or a known tool's params out of
 * shape. Apart, so a screen tells an older plugin from its own bad request without the words. */
interface Rejected {
  kind: "rejected";
  status: "unsupported_tool" | "invalid_request";
  message: string;
}

function parseCall(params: Record<string, unknown>): ParsedCall | Rejected {
  const { tool: name, args, requestId, sessionId, sessionKey, by = "app" } = params;
  if (typeof name !== "string" || !RUN_HERE.includes(name)) {
    return {
      kind: "rejected",
      status: "unsupported_tool",
      message: `sil.call runs only ${RUN_HERE.join(", ")}.`,
    };
  }
  const route = SHOPPING_TOOLS.find((t) => t.name === name && SCREEN_TOOLS.has(t.name));
  if (args === null || typeof args !== "object" || Array.isArray(args)) {
    return malformed("sil.call takes `args`, the tool's arguments as an object.");
  }
  if (typeof requestId !== "string" || !REQUEST_ID.test(requestId)) {
    return malformed("sil.call takes `requestId`, 1–256 printable characters, no spaces.");
  }
  if (sessionId !== undefined && (typeof sessionId !== "string" || !SESSION_ID.test(sessionId))) {
    return malformed("sil.call takes `sessionId`, when sent, as a UUID.");
  }
  if (by !== "app" && by !== "buyer") {
    return malformed("sil.call takes `by`, when sent, as app or buyer.");
  }
  const body = args as Record<string, unknown>;
  const called = { body, requestId, sessionId, by: by as keyof typeof SCREEN_MODEL };
  // The buyer's addresses, for a screen's address choice; read-only, as the agent reads it.
  if (name === WHOAMI_TOOL) {
    return Object.keys(body).length === 0
      ? { ...called, tool: name, kind: "whoami" }
      : malformed(`${WHOAMI_TOOL} takes no arguments.`);
  }
  if (route === undefined) {
    return sessionKey === undefined || typeof sessionKey === "string"
      ? { ...called, tool: WATCHLIST_TOOL, kind: "watchlist", sessionKey }
      : malformed("sil.call takes `sessionKey`, when sent, as a string.");
  }
  // A tap erases the rows it names; everything goes only on the buyer's word to the agent.
  if (route.name === "shopping_user_forget" && !namesRowsOnly(body)) {
    return malformed("shopping_user_forget from a screen takes `ids` only.");
  }
  if (route.name === "shopping_product_get" && !productIds(body)) {
    return malformed(`shopping_product_get takes \`ids\`, 1–${PRODUCT_IDS_MAX} strings.`);
  }
  return { ...called, tool: route.name, kind: "route", route };
}

function malformed(message: string): Rejected {
  return { kind: "rejected", status: "invalid_request", message };
}

function namesRowsOnly(args: Record<string, unknown>): boolean {
  const ids = args["ids"];
  return Object.keys(args).length === 1 && Array.isArray(ids) && ids.length > 0;
}

/** The ids a product read takes: 1–10 strings, one read. */
function productIds(args: Record<string, unknown>): boolean {
  const ids = args["ids"];
  return Array.isArray(ids) && ids.length > 0 && ids.length <= PRODUCT_IDS_MAX
    && ids.every((id) => typeof id === "string" && id.length > 0);
}

function rejected(
  api: PluginAPI,
  respond: RespondFn,
  status: Rejected["status"],
  message: string,
): void {
  logScreen(api, "info", "invalid", { status, message });
  respond(true, { status, message });
}
