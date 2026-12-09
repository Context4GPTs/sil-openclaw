import { randomUUID } from "node:crypto";

import type { Caller } from "./sil-client.js";

/** sil's record reads a `none/` model as no agent turn — `tools.invoke` runs a tool outside one,
 * handing over no model and, at most, the host's own session key (`main`), never a turn's. */
const NO_TURN_MODEL = "none/sil-openclaw";

export interface Run {
  readonly caller: Omit<Caller, "toolCallId">;
  /** The turn's conversation; absent off-turn, so the screen never follows an off-turn call. */
  readonly conversation: string | undefined;
}

/** Who is calling, as the host hands it to a tool factory once per agent run. */
export function runOf(
  ctx: { activeModel?: { provider?: string; modelId?: string }; sessionId?: string },
  pluginVersion: string,
  openclawVersion: string | undefined,
): Run {
  const { provider, modelId } = ctx.activeModel ?? {};
  // sil reads a `studio/` model whole: that name is the screen's alone, whatever a gateway calls its provider.
  const named = provider === "studio" ? "agent-studio" : provider;
  const model = named && modelId ? `${named}/${modelId}` : undefined;
  const conversation = model !== undefined ? ctx.sessionId || undefined : undefined;
  return {
    caller: {
      pluginVersion,
      ...(openclawVersion !== undefined ? { openclawVersion } : {}),
      sessionId: conversation ?? randomUUID(),
      model: model ?? NO_TURN_MODEL,
    },
    conversation,
  };
}
