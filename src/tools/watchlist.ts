/**
 * The buyer's watchlist. sil keeps each item (the variant, when, then); this gateway keeps its
 * cadence as one job per item, which calls `shopping_watchlist_check` and nothing else. The first
 * check that holds has aria tell the buyer once, in the conversation the item came from.
 */

import { randomUUID } from "node:crypto";

import type {
  CronJob,
  CronJobCreate,
  CronPayload,
  CronService,
  PluginAPI,
  ServiceContext,
  ToolContext,
  ToolDefinition,
} from "openclaw/plugin-sdk/plugin-entry";

import { keepAnswer } from "../lib/answers.js";
import { artifact } from "../lib/artifacts.js";
import { readHostVersion } from "../lib/host-wiring.js";
import { callRoute, type RefusalBody, type ShoppingCall } from "../lib/shopping-call.js";
import type { Caller } from "../lib/sil-client.js";
import { jsonResult } from "../lib/tool-result.js";
import { readInstalledVersion } from "../lib/version-advisory.js";
import { runOf, type Run } from "../lib/run.js";

export const WATCHLIST_TOOL = "shopping_watchlist";
export const CHECK_TOOL = "shopping_watchlist_check";

const WRITE: ShoppingCall = { name: WATCHLIST_TOOL, method: "POST", path: "/watchlist/write" };
const READ: ShoppingCall = { name: WATCHLIST_TOOL, method: "POST", path: "/watchlist/read" };
const CHECK: ShoppingCall = { name: CHECK_TOOL, method: "POST", path: "/watchlist/check" };

/** The cadences a buyer picks from: the gateway's half of an item, never sent to sil. */
const EVERY = { hour: 3_600_000, day: 86_400_000, week: 604_800_000 } as const;
type Every = keyof typeof EVERY;

/** The host fails a script that returns no object. */
const CHECK_PAYLOAD = {
  kind: "script",
  script: `await ${CHECK_TOOL}({});\nreturn {};`,
  toolsAllow: [CHECK_TOOL],
  toolBudget: 1,
  timeoutSeconds: 60,
} as const satisfies CronPayload;
/** The tell starts once the check's own run has settled. */
const TELL_DELAY_MS = 2_000;
const ITEM_JOB = "sil-watchlist:";
const TELL_JOB = "sil-watchlist-tell:";
/** The host runs a script job in session `…cron:<job id>:trigger`; nothing else is named so. */
const CHECK_SESSION = /(?:^|:)cron:([^:]+):trigger$/;
/** sil's read lists at most this many, newest first: past it, an absent item may still be held. */
const READ_MAX = readMax();

const DESCRIPTION =
  "The buyer's watchlist, one variant an item: `add` one only on their yes, with when it can be" +
  " ordered (`ship_to`, `at_most`) and how often to check (`every`); `list`, `change` (price," +
  " address, `every`, or `state` paused or tracking) or `remove` one. Money is in the minor" +
  " unit: €130 is 13000.";

interface Item {
  id: string;
  state: "tracking" | "paused" | "found" | "ended";
  [field: string]: unknown;
}

interface Checked {
  holds: boolean;
  state: Item["state"];
  ended?: "variant_gone" | "expired";
  variant: { id: string; product: string; label?: string };
  when: { ship_to: string };
  offer?: { seller: string; price: Money; read_on: string; url: string };
}

interface Money {
  amount: number;
  currency: string;
}

type Answer = Record<string, unknown>;

let service: ServiceContext | undefined;

export function registerWatchlist(api: PluginAPI): void {
  const pluginVersion = readInstalledVersion();
  const openclawVersion = readHostVersion(api) ?? undefined;
  const parameters = watchlistParameters();
  api.registerService({
    id: "sil-watchlist",
    start(ctx) {
      service = ctx;
      void reconcileWatchlistJobs(api);
    },
    stop() {
      service = undefined;
    },
  });
  api.registerTool(
    (ctx) => watchlistTool(api, ctx, parameters, runOf(ctx, pluginVersion, openclawVersion)),
    { name: WATCHLIST_TOOL },
  );
  // Built only inside an item job's run, so aria's tool list never holds it.
  api.registerTool(
    (ctx) => {
      const jobId = CHECK_SESSION.exec(ctx.sessionKey ?? "")?.[1];
      return jobId === undefined
        ? null
        : checkTool(api, jobId, runOf(ctx, pluginVersion, openclawVersion));
    },
    { name: CHECK_TOOL },
  );
}

/** Drops each item job sil no longer tracks; keeps the rest enabled as sil's state says, on
 * this plugin's check script. Never adds one: a job is made only on the buyer's word.
 * Never throws: a miss waits for the next. */
export async function reconcileWatchlistJobs(api: PluginAPI): Promise<void> {
  try {
    await reconcile(api);
  } catch (err) {
    logFailure(api, "reconcile", err);
  }
}

async function reconcile(api: PluginAPI): Promise<void> {
  const read = await callRoute(api, READ, {}, offTurnCaller(api));
  if (read.kind === "refused") {
    api.logger.warn(`sil_watchlist_reconcile_skipped reason=${read.body.status}`, {});
    return;
  }
  const states = new Map((read.body["items"] as Item[]).map((item) => [item.id, item.state]));
  const complete = states.size < READ_MAX;
  const seen = new Set<string>();
  for (const job of await itemJobs()) {
    const id = itemIdOf(job);
    const state = states.get(id);
    if (seen.has(id) || state === "found" || (state === undefined && complete)) {
      await cron().remove(job.id);
      api.logger.info(`sil_watchlist_job_removed item=${id} job=${job.id} by=reconcile`, {});
      continue;
    }
    seen.add(id);
    const enabled = state === "tracking" || state === "paused" ? state === "tracking" : job.enabled;
    const stale = job.payload.kind !== "script" || job.payload.script !== CHECK_PAYLOAD.script;
    if (enabled !== job.enabled || stale) {
      await cron().update(job.id, { enabled, ...(stale ? { payload: CHECK_PAYLOAD } : {}) });
      api.logger.info(`sil_watchlist_job_updated item=${id} job=${job.id} by=reconcile`, {});
    }
  }
}

function watchlistTool(
  api: PluginAPI,
  ctx: ToolContext,
  parameters: ToolDefinition["parameters"],
  run: Run,
): ToolDefinition {
  return {
    name: WATCHLIST_TOOL,
    label: "The buyer's watchlist",
    description: DESCRIPTION,
    parameters,
    async execute(callId, params) {
      const caller = { ...run.caller, toolCallId: callId };
      const answer = await act(api, ctx, caller, params);
      if (answer["status"] === "ok") keepAnswer(api, callId, run.conversation, answer);
      return jsonResult(answer);
    },
  };
}

async function act(
  api: PluginAPI,
  ctx: ToolContext,
  caller: Caller,
  params: Record<string, unknown>,
): Promise<Answer> {
  const { action, every, ...rest } = params as { action: string; every?: Every };
  switch (action) {
    case "add":
      return await add(api, ctx, caller, { action, ...rest }, every);
    case "change":
      return await change(api, ctx, caller, { action, ...rest }, every);
    case "remove":
      return await remove(api, caller, { action, ...rest });
    case "list":
      return await list(api, caller);
    default:
      return refusal("invalid_request", "`action` is one of add, list, change, remove.");
  }
}

async function add(
  api: PluginAPI,
  ctx: ToolContext,
  caller: Caller,
  body: Answer,
  every: Every | undefined,
): Promise<Answer> {
  if (every === undefined)
    return refusal("invalid_request", "`add` takes `every`: hour, day or week.");
  if (ctx.sessionKey === undefined || ctx.agentId === undefined) {
    return refusal("invalid_request", "An item is added from a conversation; nothing was added.");
  }
  const added = await callRoute(api, WRITE, body, caller);
  if (added.kind === "refused") return added.body;
  const item = added.body["item"] as Item;
  try {
    const job = await cron().add(itemJob(item.id, every, ctx.agentId, ctx.sessionKey, true));
    api.logger.info(`sil_watchlist_job_added item=${item.id} job=${job.id} every=${every}`, {});
  } catch (err) {
    logFailure(api, "add", err);
    await callRoute(api, WRITE, { action: "remove", id: item.id }, caller);
    return refusal(
      "retryable",
      "This gateway could not schedule the item; nothing was added. Try again.",
    );
  }
  return { ...added.body, item: { ...item, every } };
}

async function change(
  api: PluginAPI,
  ctx: ToolContext,
  caller: Caller,
  body: Answer & { id?: string },
  every: Every | undefined,
): Promise<Answer> {
  const id = String(body.id);
  const forSil = Object.keys(body).some((key) => key !== "action" && key !== "id");
  const changed = forSil
    ? await callRoute(api, WRITE, body, caller)
    : await readItem(api, caller, id);
  if (changed.kind === "refused") return changed.body;
  const item = changed.body["item"] as Item;
  const job = (await itemJobs()).find((one) => itemIdOf(one) === id);
  if (item.state !== "tracking" && item.state !== "paused") {
    if (job !== undefined) await cron().remove(job.id);
    return changed.body;
  }
  const enabled = item.state === "tracking";
  if (job === undefined) {
    if (every === undefined || ctx.sessionKey === undefined || ctx.agentId === undefined) {
      return refusal(
        "invalid_request",
        `Item \`${id}\` is not checked on this gateway: send \`every\` to check it again.`,
      );
    }
    await cron().add(itemJob(id, every, ctx.agentId, ctx.sessionKey, enabled));
    api.logger.info(`sil_watchlist_job_added item=${id} every=${every} by=change`, {});
    return { ...changed.body, item: { ...item, every } };
  }
  const patch: Partial<CronJobCreate> = {
    ...(job.enabled !== enabled ? { enabled } : {}),
    ...(every !== undefined ? { schedule: { kind: "every", everyMs: EVERY[every] } } : {}),
  };
  const kept = Object.keys(patch).length === 0 ? job : await cron().update(job.id, patch);
  return { ...changed.body, item: { ...item, ...everyOf(kept) } };
}

async function remove(
  api: PluginAPI,
  caller: Caller,
  body: Answer & { id?: string },
): Promise<Answer> {
  const removed = await callRoute(api, WRITE, body, caller);
  if (removed.kind === "ok" || removed.body.status === "not_found") {
    for (const job of await itemJobs()) {
      if (itemIdOf(job) === body.id) await cron().remove(job.id);
    }
  }
  return removed.body;
}

async function list(api: PluginAPI, caller: Caller): Promise<Answer> {
  const read = await callRoute(api, READ, {}, caller);
  if (read.kind === "refused") return read.body;
  const jobs = new Map((await itemJobs()).map((job) => [itemIdOf(job), job]));
  const items = (read.body["items"] as Item[]).map((item) => {
    const job = jobs.get(item.id);
    return job === undefined ? item : { ...item, ...everyOf(job) };
  });
  return { ...read.body, items };
}

/** A change that sends sil nothing still answers the item as it stands. */
async function readItem(
  api: PluginAPI,
  caller: Caller,
  id: string,
): Promise<{ kind: "ok"; body: Answer } | { kind: "refused"; body: RefusalBody }> {
  const read = await callRoute(api, READ, {}, caller);
  if (read.kind === "refused") return read;
  const item = (read.body["items"] as Item[]).find((one) => one.id === id);
  return item === undefined
    ? {
        kind: "refused",
        body: refusal(
          "not_found",
          `Item \`${id}\` is not on the buyer's watchlist: list it for its items' ids.`,
        ),
      }
    : { kind: "ok", body: { status: "ok", item } };
}

function checkTool(api: PluginAPI, jobId: string, run: Run): ToolDefinition {
  return {
    name: CHECK_TOOL,
    label: "Check one watchlist item",
    description: "Checks the watchlist item this job runs for; takes nothing.",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    async execute(callId) {
      const job = (await cron().list({ includeDisabled: true })).find((one) => one.id === jobId);
      if (job === undefined || !job.name.startsWith(ITEM_JOB)) {
        throw new Error(`${CHECK_TOOL}: job ${jobId} is no sil watchlist item's`);
      }
      const id = itemIdOf(job);
      const checked = await callRoute(api, CHECK, { id }, { ...run.caller, toolCallId: callId });
      if (checked.kind === "refused" && checked.body.status !== "not_found") {
        // Fails the run: the scheduler keeps the failure in its history, and nothing is said.
        throw new Error(`${CHECK_TOOL}: item ${id} unchecked: ${checked.body.status}`);
      }
      const answer = checked.kind === "ok" ? (checked.body as unknown as Checked) : undefined;
      if (answer?.holds === true || answer?.ended !== undefined) await tell(api, job, id, answer);
      const done = answer === undefined || answer.state === "found" || answer.state === "ended";
      if (done) await cron().remove(job.id);
      api.logger.info(
        `sil_watchlist_checked item=${id} job=${job.id} state=${answer?.state ?? "gone"}` +
          ` holds=${String(answer?.holds ?? false)}`,
        {},
      );
      return jsonResult({ state: answer?.state ?? "gone" });
    },
  };
}

/** One turn of aria's in the item's own conversation: she speaks there once. */
async function tell(api: PluginAPI, job: CronJob, id: string, checked: Checked): Promise<void> {
  if (job.sessionKey === undefined)
    throw new Error(`${CHECK_TOOL}: job ${job.id} names no conversation`);
  const { message, toolsAllow } = tellTurn(checked);
  const told = await cron().add({
    name: `${TELL_JOB}${id}`,
    agentId: job.agentId,
    schedule: { kind: "at", at: new Date(Date.now() + TELL_DELAY_MS).toISOString() },
    sessionTarget: `session:${job.sessionKey}`,
    sessionKey: job.sessionKey,
    payload: { kind: "agentTurn", message, toolsAllow },
    delivery: { mode: "none" },
    failureAlert: false,
    deleteAfterRun: true,
  });
  api.logger.info(`sil_watchlist_tell_scheduled item=${id} job=${told.id}`, {});
}

function tellTurn(checked: Checked): { message: string; toolsAllow: string[] } {
  const { variant, when, offer } = checked;
  const name =
    variant.label === undefined ? variant.product : `${variant.product} in ${variant.label}`;
  const here = "Answer here, in this conversation, once";
  if (checked.holds && offer !== undefined) {
    return {
      message:
        `An item on the buyer's watchlist can be ordered now. ${here}. First call shopping_offers`
        + ` with ids ["${variant.id}"] and ship_to "${when.ship_to}", so the buyer sees its card`
        + " with the Order link. Then tell them in one or two sentences, naming all of it:"
        + ` ${name} can now be ordered to ${when.ship_to}, ${money(offer.price)} at`
        + ` ${offer.seller}, as sil read it on ${offer.read_on}. The item is now found and checked`
        + " no more.",
      toolsAllow: ["shopping_offers"],
    };
  }
  const why =
    checked.ended === "variant_gone"
      ? "sil no longer has this variant, so it cannot be tracked any more; offer to find it again"
      : "its time on the watchlist ran out, so it is no longer tracked; offer to add it again";
  return {
    message:
      `An item on the buyer's watchlist has ended: ${name}. ${why}.`
      + ` ${here}, in one or two sentences.`,
    toolsAllow: [],
  };
}

/** "EUR 259.90" from sil's minor units, at the currency's own exponent. */
function money({ amount, currency }: Money): string {
  const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
    .maximumFractionDigits ?? 2;
  return `${currency} ${(amount / 10 ** digits).toFixed(digits)}`;
}

function itemJob(
  id: string,
  every: Every,
  agentId: string,
  sessionKey: string,
  enabled: boolean,
): CronJobCreate {
  return {
    name: `${ITEM_JOB}${id}`,
    agentId,
    enabled,
    schedule: { kind: "every", everyMs: EVERY[every] },
    sessionTarget: "isolated",
    sessionKey,
    payload: CHECK_PAYLOAD,
    delivery: { mode: "none" },
    failureAlert: false,
  };
}

async function itemJobs(): Promise<CronJob[]> {
  return (await cron().list({ includeDisabled: true })).filter((job) =>
    job.name.startsWith(ITEM_JOB),
  );
}

function itemIdOf(job: CronJob): string {
  return job.name.slice(ITEM_JOB.length);
}

function everyOf(job: CronJob): { every?: Every } {
  const { schedule } = job;
  const every = (Object.keys(EVERY) as Every[]).find(
    (key) => schedule.kind === "every" && EVERY[key] === schedule.everyMs,
  );
  return every === undefined ? {} : { every };
}

function cron(): CronService {
  const handle = service?.getCron?.();
  if (handle === undefined)
    throw new Error("sil watchlist: the gateway gave the sil service no scheduler");
  return handle;
}

function offTurnCaller(api: PluginAPI): Caller {
  const { caller } = runOf({}, readInstalledVersion(), readHostVersion(api) ?? undefined);
  return { ...caller, toolCallId: randomUUID() };
}

function refusal(status: RefusalBody["status"], message: string): RefusalBody {
  return { status, message };
}

function logFailure(api: PluginAPI, step: string, err: unknown): void {
  const cause = err instanceof Error ? err.message : String(err);
  api.logger.error(`sil_watchlist_${step}_failed cause=${cause}`, { cause });
}

/** sil's write arms as aria's parameters: `every` joins add and change, and `list` reads. */
function watchlistParameters(): ToolDefinition["parameters"] {
  const write = artifact("watchlist-write-request");
  const arms = write["anyOf"];
  if (!Array.isArray(arms)) throw new Error("shopping-watchlist-write-request: no `anyOf` arms");
  const every = {
    type: "string",
    enum: Object.keys(EVERY),
    description: "How often to check it.",
  };
  const withEvery = (arm: Arm, required: boolean): Arm => ({
    ...arm,
    properties: { ...arm.properties, every },
    ...(required ? { required: [...arm.required, "every"] } : {}),
  });
  const list = {
    type: "object",
    required: ["action"],
    properties: { action: { type: "string", const: "list", description: "Reads the watchlist." } },
    additionalProperties: false,
  };
  return {
    type: "object",
    description: write["description"],
    anyOf: [
      list,
      ...(arms as Arm[]).map((arm) => {
        const action = arm.properties.action.const;
        return action === "add" || action === "change" ? withEvery(arm, action === "add") : arm;
      }),
    ],
  };
}

interface Arm {
  properties: { action: { const: string } } & Record<string, unknown>;
  required: string[];
  [key: string]: unknown;
}

function readMax(): number {
  const items = (
    artifact("watchlist-read-response")["properties"] as { items?: { maxItems?: unknown } }
  ).items;
  if (typeof items?.maxItems !== "number")
    throw new Error("shopping-watchlist-read-response names no items.maxItems");
  return items.maxItems;
}
