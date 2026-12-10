/**
 * sil OpenClaw plugin — entry point.
 *
 * A UCP commerce plugin for sil. It registers its real tool groups — the account
 * tools (`sil_register`, `sil_whoami`, `sil_doctor`), the thirteen `shopping_*`
 * catalog tools and the watchlist — so they load in an OpenClaw host.
 * The watchlist's service starts with the gateway, never here: `register()` is
 * strictly synchronous and opens nothing.
 *
 * `register()` MUST stay synchronous and side-effect-free beyond
 * registering tools, ensuring the data dir, reading the shopping
 * artifacts, and logging. The reference adapter
 * (`klodi-plugin/adapters/openclaw`) carries a smoke gate precisely
 * because an eager connection opened in `register()` once held the host's
 * install subprocess event loop open and blocked gateway startup. Keep it
 * that way: all NETWORK I/O lives inside a tool's `execute()` — no timers,
 * no sockets, no unawaited promises here. Two synchronous filesystem reads
 * are exempt because they return immediately and hold no resource open:
 * `ensureDataDir()`'s `mkdirSync`, and the `readFileSync` each artifact-backed
 * tool makes to publish its request artifact as its `parameters`.
 *
 * To add a tool, see `src/tools/identity.ts` (the reference group — it
 * sets the `jsonResult` success shape and structured-error envelope every
 * real tool follows).
 */

import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";

import {
  applyPluginConfigOverrides,
  getWebUrl,
  getWebUrlSource,
  getApiUrl,
  getApiUrlSource,
  getStudioUrl,
  type SilPluginConfig,
} from "./lib/config.js";
import { ensureDataDir, getDataDir } from "./lib/credentials.js";
import { registerScreenMethods } from "./gateway/screen.js";
import { detectWiringDrift, readSilWiringFacts } from "./lib/host-wiring.js";
import { registerCatalogTools } from "./tools/catalog.js";
import { registerDoctorTools } from "./tools/doctor.js";
import { registerIdentityTools } from "./tools/identity.js";
import { registerWatchlist } from "./tools/watchlist.js";

export default definePluginEntry({
  id: "sil",
  name: "sil",
  description:
    "sil commerce plugin for OpenClaw — register on sil, read your identity,"
    + " and search and look up products in the sil catalog.",
  register(api) {
    try {
      applyPluginConfigOverrides(api.pluginConfig as SilPluginConfig | undefined);
    } catch (err) {
      // A knob set wrong refuses the load, never runs on a guess.
      api.logger.error("sil_plugin_config_refused", {
        cause: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }

    // Guarantee the data home exists from the instant register() returns — not
    // lazily on first write — so tokens and config have one consistent home from
    // load. One-shot synchronous mkdir (recursive, 0700): it returns immediately
    // and holds no resource open, so the register()-stays-synchronous /
    // opens-nothing invariant is preserved.
    //
    // Fail-closed: an uncreatable home (parent unwritable, path occupied by a
    // file → ENOTDIR, no space) is logged LOUDLY and DISTINCTLY (the path + OS
    // cause, no token/PII) then RETHROWN — the host rejects a plugin whose
    // register() throws, which is the correct outcome for an unusable data home.
    // A guaranteed home that silently isn't there is the exact failure this
    // guard exists to kill; we do NOT swallow it or fall back to another dir.
    let dataDir: string;
    try {
      dataDir = ensureDataDir();
    } catch (err) {
      const cause = err instanceof Error ? err.message : String(err);
      api.logger.error("sil_plugin_data_dir_failed", {
        message:
          "sil could NOT create its data directory at registration, so its tokens"
          + " and config have no home. Fix the data directory (it must be writable"
          + " — check permissions / free space / that $SIL_DATA_DIR is a"
          + " directory), then reload the plugin.",
        data_dir: getDataDir(),
        cause,
      });
      throw err;
    }

    registerIdentityTools(api);
    registerCatalogTools(api);
    registerDoctorTools(api);
    registerWatchlist(api);

    // Not tools, and not manifest-declarable: registration is the declaration. Registering
    // a closure opens nothing, so the invariant above holds.
    registerScreenMethods(api);

    // Host-wiring drift, at the ONE surface that survives it.
    //
    // `tools.alsoAllow` is GLOBAL, so the state where sil's tools are filtered
    // filters `sil_doctor` too — it is a sil tool. A detector living inside the
    // plugin can only speak where its own surface is callable, and here the
    // gateway log is all that is left; its audience (an operator wondering why
    // their sil tools do nothing) is exactly the right one.
    //
    // Invariant-safe: a config read already in memory plus a synchronous log.
    // The rule is "opens nothing" — no timer, no socket, no unawaited promise —
    // and this opens nothing. `readSilWiringFacts()` also warms its cache here,
    // so a broken build fails loud at load (as `ensureDataDir` does) instead of
    // throwing inside a tool result later.
    const drift = detectWiringDrift(api.config, readSilWiringFacts());
    if (drift.length > 0) {
      api.logger.warn("sil_plugin_wiring_drift", {
        message:
          "sil is installed but MIS-WIRED in this OpenClaw host, so part of it is"
          + " not doing anything. Each finding names the exact one-line fix. sil"
          + " only reports this — it never edits host config or reloads the"
          + " gateway.",
        findings: drift,
      });
    }

    if (getStudioUrl()?.startsWith("http:") === true) {
      api.logger.warn("sil_plugin_studio_url_unlinked", {
        studio_url: getStudioUrl(),
        message: "sil links a watchlist email only to an https Studio: these emails carry no link.",
      });
    }

    api.logger.info("sil_plugin_loaded", {
      message: "sil plugin registered.",
      data_dir: dataDir,
      api_url: getWebUrl(),
      api_url_source: getWebUrlSource(),
      sil_api_url: getApiUrl(),
      sil_api_url_source: getApiUrlSource(),
      studio_url: getStudioUrl() ?? null,
    });
  },
});
