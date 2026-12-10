/**
 * The contract's refusal codes, as `schema/sil-refusal.schema.json` lists them; the build fails
 * when the two differ (`scripts/check-refusal-codes.mjs`), so the plugin never asserts it at run time.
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

/** A code outside the contract (an older or newer API) reaches the agent as `invalid_request`. */
export function refusalCodeOf(code: string | undefined): RefusalCode {
  return code !== undefined && LISTED.has(code) ? (code as RefusalCode) : "invalid_request";
}
