/**
 * The committed artifacts under `schema/`, as the plugin uses them: a tool's `parameters`, and
 * the refusal codes a status may carry. Never a hand-mirror — the bytes are the contract, and a second copy of a
 * shape is the first to drift from it.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { TSchema } from "typebox";

/** The repo root's `schema/`, resolved from both `src/lib/` and `dist/lib/`. It
 * ships via `package.json#files`. */
const SCHEMA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "schema");

/**
 * The tool's request artifact as the host's `parameters`, with the three FILE annotations
 * stripped: `$schema`, `$id` and `title` describe the file rather than the value, and a
 * `$id` on a tool input invites a host to resolve a URL nobody serves. A missing or
 * shapeless artifact throws at the call site — a broken build, not a runtime state to
 * model.
 */
export function requestSchema(tool: string): TSchema {
  const stem = tool.slice("shopping_".length).replaceAll("_", "-");
  const path = join(SCHEMA_DIR, `shopping-${stem}-request.schema.json`);
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${path}: request artifact is not a JSON Schema object`);
  }
  const schema: Record<string, unknown> = { ...parsed };
  for (const annotation of ["$schema", "$id", "title"]) delete schema[annotation];
  return schema as TSchema;
}

/**
 * The contract's refusal codes. The literal list types the plugin's statuses; at load it must
 * equal `sil-refusal.schema.json`'s, so a code the API adds or drops breaks the plugin loudly.
 */
export const REFUSAL_CODES = [
  "invalid_request",
  "not_registered",
  "must_reregister",
  "forbidden",
  "retryable",
  "not_found",
  "not_held",
  "not_carried",
  "not_a_leaf",
  "full",
  "unreadable",
  "persistence_failed",
  "personal_details",
] as const;

export type RefusalCode = (typeof REFUSAL_CODES)[number];

const LISTED: ReadonlySet<string> = new Set(REFUSAL_CODES);

function shippedRefusalCodes(): string[] {
  const path = join(SCHEMA_DIR, "sil-refusal.schema.json");
  const parsed = JSON.parse(readFileSync(path, "utf8")) as {
    properties?: { error?: { anyOf?: { const?: unknown }[] } };
  };
  const codes = (parsed.properties?.error?.anyOf ?? []).map((arm) => arm.const);
  if (codes.length === 0 || codes.some((code) => typeof code !== "string")) {
    throw new Error(`${path}: names no refusal codes`);
  }
  return codes as string[];
}

const shipped = shippedRefusalCodes();
if (shipped.length !== LISTED.size || shipped.some((code) => !LISTED.has(code))) {
  throw new Error(
    `schema/sil-refusal.schema.json lists ${shipped.join(", ")}; the plugin types `
      + `${REFUSAL_CODES.join(", ")} — re-copy the artifacts and align REFUSAL_CODES`,
  );
}

/** A code outside the contract (an older or newer API) reaches the agent as `invalid_request`. */
export function refusalCodeOf(code: string | undefined): RefusalCode {
  return code !== undefined && LISTED.has(code) ? (code as RefusalCode) : "invalid_request";
}
