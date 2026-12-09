/**
 * The committed request artifacts under `schema/`, as the plugin uses them: a tool's
 * `parameters`. Never a hand-mirror — the bytes are the contract, and a second copy of a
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
 * `$id` on a tool input invites a host to resolve a URL nobody serves.
 */
export function requestSchema(tool: string): TSchema {
  const schema = artifact(`${tool.slice("shopping_".length).replaceAll("_", "-")}-request`);
  for (const annotation of ["$schema", "$id", "title"]) delete schema[annotation];
  return schema as TSchema;
}

/** `schema/shopping-<stem>.schema.json`, parsed. A missing or shapeless artifact throws at the
 * call site — a broken build, not a runtime state to model. */
export function artifact(stem: string): Record<string, unknown> {
  const path = join(SCHEMA_DIR, `shopping-${stem}.schema.json`);
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${path}: artifact is not a JSON Schema object`);
  }
  return { ...parsed };
}
