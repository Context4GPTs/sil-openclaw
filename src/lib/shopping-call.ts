/**
 * ONE authenticated call to sil-api, and the §4 envelopes every caller answers with.
 * Shared because the 401 choreography must not drift between the tools that make it — a
 * second copy is what `cross-tool-401-parity` forbids. The caller owns only the `ok` body.
 */

import type { PluginAPI } from "openclaw/plugin-sdk/plugin-entry";

import type { RefusalCode } from "./refusal-codes.js";
import { getApiUrl } from "./config.js";
import { clearTokens, readTokens } from "./credentials.js";
import {
  callShopping,
  refreshAndRetryOnce,
  type ApiRefusal,
  type Caller,
  type OkBody,
  type ShoppingOutcome,
  type ShoppingRoute,
} from "./sil-client.js";

/** The guide read, as one route constant: two spellings of one path is a route nobody
 * owns. */
export const DOMAIN_GET_ROUTE = {
  method: "GET",
  path: "/catalog/domains/:path",
  query: ["query", "spec_keywords", "page"],
} as const;

/**
 * What the agent runs next on a 404. Only that: a status earns a fixed next call only when its
 * cause is unambiguous; any other refusal's message says how to send it right.
 */
export type RefusalRecovery = Partial<Record<"not_found", string>>;

/** A tip sil names by code, in this tool's own words: sil never words what the agent does next. */
export type TipWords = Readonly<Record<string, string>>;

/** A route, under the NAME of the tool the agent called: every log marker and every
 * recovery hint names that tool, never the route behind it. */
export interface ShoppingCall extends ShoppingRoute {
  readonly name: string;
  readonly recovery?: RefusalRecovery;
  readonly tips?: TipWords;
  /** sil answers a repeat of one tool call with what the first did, so a lost answer is re-asked. */
  readonly replays?: true;
}

/** The contract's refusal code, surfaced so a caller can log WHY without parsing the result it
 * hands over unread. */
export type RefusalStatus = RefusalCode;

/** Any answer a call hands back: sil's body or a refusal, read by its `status`. */
export type StatusBody = { status: string } & Record<string, unknown>;

export interface RefusalBody extends Record<string, unknown> {
  status: RefusalStatus;
  message: string;
}

/** The API's own 200 body, or the refusal to hand over as it stands. */
export type CallResult =
  | { kind: "ok"; body: OkBody }
  | { kind: "refused"; body: RefusalBody };

function refused(body: RefusalBody): CallResult {
  return { kind: "refused", body };
}

/**
 * Call one route with the stored credentials, refreshing and retrying at most once.
 * Every non-`ok` outcome comes back as its finished envelope, so no caller re-derives
 * the taxonomy.
 */
export async function callRoute(
  api: PluginAPI,
  call: ShoppingCall,
  args: Record<string, unknown>,
  caller: Caller,
): Promise<CallResult> {
  const stored = readTokens();
  if (stored === null) return refused(notRegistered(call.name));

  const first = await callShopping(getApiUrl(), stored.access_token, call, args, caller, 1);
  const recovered = await refreshAndRetryOnce(
    first,
    (o): boolean => o.kind === "unauthorized",
    (accessToken) => callShopping(getApiUrl(), accessToken, call, args, caller, 2),
  );
  switch (recovered.kind) {
    case "result":
      if (recovered.refreshed) api.logger.info(`${call.name}_refreshed`, {});
      return mapOutcome(api, call, await replayLost(api, call, args, caller, recovered));
    case "must_reregister":
      if (recovered.reason === "invalid_grant") clearTokens();
      api.logger.info(`${call.name}_must_reregister`, { cause: recovered.reason });
      return refused(mustReregister(call.name));
    case "second_unauthorized":
      clearTokens();
      api.logger.info(`${call.name}_must_reregister`, { cause: "retry_unauthorized" });
      return refused(mustReregister(call.name));
    case "retryable":
      api.logger.info(`${call.name}_refresh_retryable`, {});
      return refused(transient(call.name));
  }
}

/**
 * Asks once more, under the same tool call id, when the answer to a call sil replays was lost:
 * sil may have acted on the first, and the agent re-calling would act twice. Not after a
 * refresh, which already spent the second attempt.
 */
async function replayLost(
  api: PluginAPI,
  call: ShoppingCall,
  args: Record<string, unknown>,
  caller: Caller,
  first: { outcome: ShoppingOutcome; refreshed: boolean },
): Promise<ShoppingOutcome> {
  if (call.replays !== true || first.refreshed || first.outcome.kind !== "retryable") {
    return first.outcome;
  }
  const stored = readTokens();
  if (stored === null) return first.outcome;
  api.logger.info(`${call.name}_replayed`, {});
  const replayed = await callShopping(getApiUrl(), stored.access_token, call, args, caller, 2);
  // A token that lapsed in between proves nothing about the session: the first answer stands.
  return replayed.kind === "unauthorized" ? first.outcome : replayed;
}

function mapOutcome(api: PluginAPI, call: ShoppingCall, outcome: ShoppingOutcome): CallResult {
  switch (outcome.kind) {
    case "ok":
      return { kind: "ok", body: worded(api, call, outcome.body) };
    case "invalid_request":
      api.logger.info(`${call.name}_invalid_request`, {
        code: outcome.refusal.code,
        ...(outcome.tooLarge !== undefined ? { answer_too_large: outcome.tooLarge } : {}),
      });
      return refused(refusal(outcome.refusal));
    case "not_found":
      api.logger.info(`${call.name}_not_found`, { code: outcome.refusal.code });
      return refused(refusal(outcome.refusal, call.recovery?.not_found));
    case "forbidden":
      return refused(forbiddenResult(api, call.name, outcome.reason));
    case "retryable":
      api.logger.info(`${call.name}_retryable`, outcome.source ? { source: outcome.source } : {});
      // sil's own words when it named the retry: they say what to do first.
      if (outcome.refusal !== undefined) return refused(refusal(outcome.refusal));
      return refused(transient(call.name, outcome.source, outcome.detail));
    case "unauthorized":
      // Structurally unreachable past the 401 choreography, kept exhaustive so a
      // refactor cannot silently drop a variant.
      return refused(mustReregister(call.name));
  }
}

/** The body's `tips`, each code in the tool's words. A code the tool has no words for is
 * dropped: an unknown tip teaches nothing, and sil's own string is never handed on. */
function worded(api: PluginAPI, call: ShoppingCall, body: OkBody): OkBody {
  if (!("tips" in body)) return body;
  const { tips: sent, ...rest } = body;
  const tips = (Array.isArray(sent) ? sent : [sent]).flatMap((entry: unknown) => {
    const { id, tip } = (entry ?? {}) as Record<string, unknown>;
    const words = typeof tip === "string" ? call.tips?.[tip] : undefined;
    if (words === undefined) {
      api.logger.warn(`${call.name}_tip_unknown`, { tip: typeof tip === "string" ? tip.slice(0, 64) : typeof tip });
      return [];
    }
    if (typeof id !== "string") {
      api.logger.warn(`${call.name}_tip_without_id`, { tip });
      return [];
    }
    return [{ id, tip: words }];
  });
  return tips.length === 0 ? rest : { ...rest, tips };
}

/** Not registered: a distinct, actionable outcome naming the recovery tool, with
 * no results field the agent could mistake for an empty answer. */
function notRegistered(tool: string): RefusalBody {
  return {
    status: "not_registered",
    message:
      `Not registered on sil. Run sil_register to authenticate, then call ${tool} again.`,
    recovery: "sil_register",
  };
}

/**
 * A refusal the route made before it spent: sil's code is the status and its message, verbatim,
 * names the offender — never rewritten or matched on here. Terminal but NOT retryable. The
 * `recovery` is only ever this tool's own next call.
 */
function refusal(from: ApiRefusal, recovery?: string): RefusalBody {
  return {
    status: from.code,
    message: from.message,
    ...(recovery !== undefined ? { recovery } : {}),
  };
}

/** Terminal: the session is dead — reached only after the shared refresh-and-retry
 * choreography has exhausted its one refresh + one retry. */
function mustReregister(tool: string): RefusalBody {
  return {
    status: "must_reregister",
    message:
      `Your sil session has expired. Run sil_register to sign in again, then call ${tool} again.`,
    recovery: "sil_register",
  };
}

/**
 * A 403 — the token is valid but the user is not provisioned (or a principal
 * mismatch). Refreshing cannot help; this is not a 401.
 *
 * The token CLEAR is gated on exactly `user_not_provisioned`: that token maps to no
 * account on this backend and is structurally dead, so clearing it lets the next
 * `sil_register` re-onboard instead of short-circuiting to already-registered. A
 * `principal_mismatch` can be transient and MUST NOT clear — the exact-equality gate is
 * the correctness boundary here, and a truthy or prefix check would wipe a good session.
 */
function forbiddenResult(api: PluginAPI, tool: string, reason: string): RefusalBody {
  api.logger.warn(`${tool}_forbidden`, { reason });
  if (reason === "user_not_provisioned") clearTokens();
  const message =
    reason === "user_not_provisioned"
      ? "Your sil account is not fully set up. Complete onboarding (run"
        + " sil_register) and try again."
      : "sil rejected this request (" + reason + "). Run sil_register to"
        + " re-establish your session, then try again.";
  return { status: "forbidden", reason, message, recovery: "sil_register" };
}

/**
 * Transient: retry, NOT a re-register (a false terminal on a transient sends the
 * agent down a recovery that cannot fix it). The two causally distinct failures
 * share `status: "retryable"` and split on ATTRIBUTION — `source` absent means
 * sil or the network is down and the copy names nothing it cannot identify;
 * `source` present means one named source is degraded and sil itself is fine, so
 * the copy must never say "sil is unavailable". `detail` (the upstream cause) is
 * relayed as its own field rather than folded into our sentence.
 */
function transient(tool: string, source?: string, detail?: string): RefusalBody {
  if (source === undefined) {
    return {
      status: "retryable",
      message: `sil is temporarily unavailable. Please try ${tool} again.`,
    };
  }
  return {
    status: "retryable",
    message:
      `The catalog source "${source}" is temporarily unavailable.`
      + ` sil itself is fine — retry ${tool} shortly.`,
    ...(detail !== undefined ? { detail } : {}),
  };
}
