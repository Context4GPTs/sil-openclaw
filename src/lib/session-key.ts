/** A screen conversation's key, as the host's `sessions.create` makes it (OpenClaw 2026.11.3
 * `buildDashboardSessionKey`); it names no chat handle. An incognito one
 * (`dashboard:incognito-<uuid>`) is left out, as it may not outlive a notification. */
export const DASHBOARD_KEY =
  /^agent:([^:]+):dashboard:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
