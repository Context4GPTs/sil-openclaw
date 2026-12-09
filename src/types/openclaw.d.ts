/**
 * Ambient types for the OpenClaw plugin SDK, which the host supplies at load
 * time (not an npm dependency). Declared on the focused `plugin-entry` subpath,
 * never the legacy root barrel. Minimal subset: add a member when code uses it.
 */

declare module "openclaw/plugin-sdk/plugin-entry" {
  import type { TObject, TSchema } from "typebox";

  export interface PluginAPI {
    /** A factory is called per agent run with that run's context; `name` declares what
     * it returns, since the host cannot read a name off a function. */
    registerTool(tool: ToolDefinition | ToolFactory, opts?: { name?: string }): void;
    /** A Gateway-hosted service: `start` runs once the gateway is up, `stop` before it goes. */
    registerService(service: PluginService): void;
    /**
     * Register a plugin-owned gateway RPC method, dispatched to paired
     * clients over the already-authenticated `deviceToken` WS. `scope` is
     * the plugin's WHOLE authorization contribution at the transport
     * layer: the host authorizes it BEFORE the handler runs, so the
     * handler implements no scope logic and has no bypass.
     *
     * Declared from `vendor/openclaw` @ 2026.7.2
     * (`src/plugins/plugin-api.types.ts:217`), live-proven on
     * `openclaw/openclaw:2026.7.1`; the manifest floor is at or above it.
     * A host below the floor is refused by the host's own
     * `checkMinHostVersion`; there is deliberately no
     * `typeof api.registerGatewayMethod === "function"` soft-guard, which
     * would ship a silently search-broken plugin instead of a loud refusal.
     */
    registerGatewayMethod(
      method: string,
      handler: GatewayRequestHandler,
      opts?: { scope?: OperatorScope },
    ): void;
    logger: PluginLogger;
    /**
     * The full OpenClawConfig tree (plain object). Top-level keys like
     * `agents`, `plugins`, etc. are walked by dot-path. NOT plugin-scoped
     * — do not read plugin-specific settings from here; use
     * `pluginConfig` instead.
     *
     * `unknown` is deliberate: the SDK does not model every key, so
     * callers must narrow via `typeof` checks at the read site.
     */
    config: Record<string, unknown>;
    /**
     * Plugin-scoped config populated from the user's
     * `plugins.<id>.config.*` block, validated at load time against this
     * plugin's `configSchema` in `openclaw.plugin.json`. Absent when the
     * user never wrote a scoped block. Always the correct source for
     * plugin-specific overrides.
     */
    pluginConfig?: Record<string, unknown>;
    /**
     * The host runtime facade. Only `version` is declared — the running
     * OpenClaw's own version (e.g. `"2026.6.9"`), which is the ONLY
     * source for it: `config.gateway` does not exist, and
     * `config.meta.lastTouchedVersion` is the version that last WROTE the
     * config file, not the one now running. Probed empirically against
     * `alpine/openclaw:2026.6.9` — the host builds this member at
     * `api-builder:122`.
     *
     * Optional because a host that does not supply it must degrade to an
     * INCONCLUSIVE compat check (no finding), never a fabricated verdict.
     *
     * `agent.session.getSessionEntryAsync` reads one conversation's entry, so a screen's
     * session key is checked against the store. The rest of the facade is deliberately NOT
     * declared: add back the exact member a tool needs when it needs it.
     *
     * NOTE: `api.version` (not declared) is the PLUGIN's own version, not
     * the host's — an easy and silent mis-read.
     */
    runtime?: {
      version?: string;
      agent?: {
        session?: {
          getSessionEntryAsync(params: {
            agentId: string;
            sessionKey: string;
          }): Promise<Record<string, unknown> | undefined>;
        };
      };
    };
  }

  export interface ToolDefinition {
    name: string;
    label: string;
    description: string;
    /**
     * The tool's input JSON-Schema. Registration sites build this with
     * `Type.Object({...})` (a `TObject`, which is the expected runtime shape —
     * `{ type: "object", properties, required }`). The static type is the broader
     * `TObject | TSchema` so callers can still pass a `Type.Object(...)` while
     * tests may introspect the schema's `properties`/`items`/`required` JSON-Schema
     * fields via a cast — TypeBox's `TObject.properties` is `Record<string,
     * TSchema>` (TSchema = `{}`), which a single-step `as` to a `Record<string,
     * Record<string, unknown>>` cannot reach, so the field is typed `TSchema` (the
     * base TypeBox schema) to keep that introspection cast legal without a
     * double-`as`. The host validates real inputs against this schema at call time.
     */
    parameters: TObject | TSchema;
    execute(
      callId: string,
      params: Record<string, unknown>,
    ): Promise<ToolResult>;
  }

  /** The host's `OpenClawPluginToolContext` (2026.9.3 `src/plugins/tool-types.ts`), cut to
   * what sil reads. `sessionKey` carries chat handles: it stays on the gateway, never sent to
   * sil. */
  export interface ToolContext {
    /** The conversation's UUID, regenerated on /new and /reset. */
    sessionId?: string;
    sessionKey?: string;
    agentId?: string;
    activeModel?: { provider?: string; modelId?: string };
  }

  /** `null` keeps the tool out of this run's tool list. */
  export type ToolFactory = (ctx: ToolContext) => ToolDefinition | null;

  export interface PluginService {
    id: string;
    start(ctx: ServiceContext): void | Promise<void>;
    stop?(): void | Promise<void>;
  }

  /** `getCron()` again after a scheduler replacement: a handle rejects once replaced. */
  export interface ServiceContext {
    getCron?(): CronService | undefined;
    /** Absent where the process runs no Gateway broadcaster. The host sends `name` to clients
     * holding `scope` as `plugin.<plugin id>.<name>`; one lowercase segment, bounded JSON. */
    gatewayEvents?: {
      emit(name: string, payload: unknown, opts: { scope: OperatorScope }): void;
    };
  }

  /** The service's scheduler handle (2026.11.3 `src/plugins/service-cron.ts`), cut to what sil
   * uses. */
  export interface CronService {
    list(opts?: { includeDisabled?: boolean }): Promise<CronJob[]>;
    add(input: CronJobCreate): Promise<CronJob>;
    update(id: string, patch: Partial<CronJobCreate>): Promise<CronJob>;
    remove(id: string): Promise<{ ok: boolean; removed: boolean }>;
    /** Admits a run now through the scheduler's queue; `"if-enabled"` leaves a disabled job be. */
    enqueueRun(id: string, mode: "if-enabled"): Promise<CronRunResult>;
  }

  /** 2026.11.3 `src/cron/service/state.ts` `CronRunResult`. */
  export type CronRunResult =
    | { ok: true; ran: true }
    | { ok: true; enqueued: true; runId: string }
    | {
      ok: true;
      ran: false;
      reason: "disabled" | "not-due" | "already-running" | "invalid-spec" | "stopped" | "ownerless";
    }
    | { ok: false };

  export type CronSchedule = { kind: "every"; everyMs: number } | { kind: "at"; at: string };

  export type CronPayload =
    | {
      kind: "script";
      script: string;
      toolsAllow: readonly string[];
      toolBudget: number;
      timeoutSeconds: number;
    }
    | { kind: "agentTurn"; message: string; toolsAllow: string[] };

  export interface CronJobCreate {
    name: string;
    /** Free text kept with the job; `""` in a patch clears it. */
    description?: string;
    agentId: string;
    enabled?: boolean;
    schedule: CronSchedule;
    sessionTarget: string;
    /** The creating conversation: where the host sends this job's own notices. */
    sessionKey?: string;
    payload: CronPayload;
    delivery: { mode: "none" };
    failureAlert?: false;
    deleteAfterRun?: boolean;
  }

  export interface CronJob extends CronJobCreate {
    id: string;
    enabled: boolean;
    /** `runningAtMs` while a run is in flight; `lastRunAtMs` and `lastRunStatus` once one has
     * finished, with the error's message on an `error`. */
    state?: {
      runningAtMs?: number;
      lastRunAtMs?: number;
      lastRunStatus?: "ok" | "error" | "skipped";
      lastError?: string;
    };
  }

  /** The host's closed operator-privilege set
   * (`src/gateway/operator-scopes.ts:4`). `operator.read` is also satisfied by
   * `operator.write` / `operator.admin`. */
  export type OperatorScope =
    | "operator.admin"
    | "operator.read"
    | "operator.write"
    | "operator.approvals"
    | "operator.pairing"
    | "operator.talk.secrets";

  /** Emits ONE protocol response frame. `error`/`meta` are declared but unused
   * here: every sil outcome rides `respond(true, <structured body>)`, because a
   * client reads a method-level error as a TRANSPORT fault worth retrying, and an
   * unknown/expired/foreign reference is not retryable. */
  export type RespondFn = (
    ok: boolean,
    payload?: unknown,
    error?: { code?: string; message?: string },
    meta?: Record<string, unknown>,
  ) => void;

  /** The host hands the handler `{req, params, client, isWebchatConnect, respond,
   * context}`. The host checks the method's own scope before us; `client.connect.scopes` is
   * read only where one method serves a read and a write (the watchlist on `sil.call`). */
  export type GatewayRequestHandler = (opts: {
    params: Record<string, unknown>;
    respond: RespondFn;
    client?: { connect?: { scopes?: readonly string[] } } | null;
  }) => Promise<void> | void;

  export interface ToolResult {
    content: ToolContent[];
    isError?: boolean;
  }

  export interface ToolContent {
    type: "text" | "image" | "resource";
    text?: string;
    data?: string;
    mimeType?: string;
  }

  export interface PluginLogger {
    info(message: string, data?: Record<string, unknown>): void;
    warn(message: string, data?: Record<string, unknown>): void;
    error(message: string, data?: Record<string, unknown>): void;
    debug(message: string, data?: Record<string, unknown>): void;
  }

  export type PluginRegisterFn = (api: PluginAPI) => void | Promise<void>;

  export interface PluginEntry {
    id: string;
    name: string;
    description: string;
    register: PluginRegisterFn;
  }

  export function definePluginEntry(entry: PluginEntry): PluginEntry;
}
