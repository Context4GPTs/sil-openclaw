#!/usr/bin/env node
// Fails the build when the plugin's refusal codes differ from the copied sil-refusal artifact.
import { readFileSync } from "node:fs";

import { REFUSAL_CODES } from "../dist/lib/refusal-codes.js";

const ARTIFACT = new URL("../schema/sil-refusal.schema.json", import.meta.url);
const shipped = (JSON.parse(readFileSync(ARTIFACT, "utf8")).properties?.error?.anyOf ?? []).map(
  (arm) => arm.const,
);
const typed = [...REFUSAL_CODES];
const same = shipped.length === typed.length && shipped.every((code) => typed.includes(code));
if (!same) {
  console.error(
    `schema/sil-refusal.schema.json lists ${shipped.join(", ") || "no codes"}; `
      + `src/lib/refusal-codes.ts types ${typed.join(", ")}. Re-copy the artifacts and align them.`,
  );
  process.exit(1);
}
