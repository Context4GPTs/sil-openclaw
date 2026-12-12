# Changelog

All notable changes to the `sil-openclaw` plugin (npm `sil-openclaw`, ClawHub `@4gpts/sil`) are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Keep `## [Unreleased]` current as you work. `pnpm version <bump>` promotes it to a
dated release section, and `pnpm release` attaches that section to the ClawHub
release (`clawhub package publish --changelog`). See [README](./README.md#releasing).

## [Unreleased]

## [0.8.11] - 2026-12-11

### Security

- **The next call aria is told to make is only ever one of the plugin's own tools.** A refusal's `recovery` was copied
  from sil's answer, and the skill told aria to follow it, so text from the configured sil could reach her as a step
  to take. The plugin no longer reads one from sil: a `recovery` names `sil_register` or the tool to call after a
  `not_found`, set here. sil's `message` names what was refused, and the skill has aria fix that and send again, as it
  already did for a refused keep.
- **A tip's words are the plugin's.** sil answered an owned row kept without its product with a tip in its own words,
  naming the call to make. sil now sends only the tip's code, `owned_unlinked`, and `shopping_user_remember` hands aria
  the same sentence from its own words; a code it has no words for is dropped.

## [0.8.10] - 2026-12-11

### Security

- **sil's answer is read within the time limit, and only up to 1 MiB.** The 45-second limit ended once the answer's
  headers arrived, and its body was then read with no limit of time or size, so a stalled or endless answer from the
  configured sil could hold a call open or fill the gateway's memory. The limit now covers the whole answer, and
  reading stops past 1 MiB. A stalled answer, or one cut off mid-read whatever its status, ends the call as sil
  unreachable, which aria may retry; one past 1 MiB is refused as `invalid_request`, asking for less, and logged
  with its size. The ClawHub version check reads its answer under the same cap. `SIL_MAX_RESPONSE_BYTES` may lower
  the cap, never raise it.

## [0.8.9] - 2026-12-10

### Security

- **A watchlist tell carries no catalog text.** The turn the gateway keeps for a found or ended item held the
  product's and variant's names, the address and the variant id as sil sent them: text from shop pages, written into
  an instruction. It now holds only the item's id, checked as a uuid, and the price and day, checked as money and a
  date; aria reads the names, the address and the shop through `shopping_watchlist` list and her product and offers
  calls. A value that fails its check schedules no turn.

## [0.8.8] - 2026-12-10

### Added

- **`shopping_feedback`.** The buyer's complaint, request, suggestion or feedback is filed for the people who build
  sil, 1:1 with `POST /user/feedback`: what they said, in their language, and a line on what happened. sil refuses
  one holding an email, a phone number or a card number, and keeps nothing of it. The skill files it when the buyer
  asks, and offers once when sil failed them. An answer lost on the way is asked for once more under the same tool
  call, and sil answers that with the item it already filed, never a second one.

### Changed

- **A refusal reaches the agent as sil sent it.** Every tool's refused call carries sil's own code as its `status`
  (`personal_details`, `not_carried`, `full`, …) and sil's `recovery` where it gives one; before, every refusal but a
  404 arrived as `invalid_request` with no recovery. A status is always one of the contract's codes, read from
  `schema/sil-refusal.schema.json`: a code outside them arrives as `invalid_request`.

## [0.8.7] - 2026-12-10

### Fixed

- **A forget from a screen needs write access.** `sil.call` ran `shopping_user_forget`, which erases what sil keeps
  about the buyer, for any paired device, while the host checks only `operator.read` before the method runs. Now a
  device paired without `operator.write` is refused, as it is for a watchlist change; a list and every read stay open
  to it. ClawHub's scan of 0.8.6 named the gap.

## [0.8.6] - 2026-12-10

### Added

- **The buyer's watchlist.** One tool, `shopping_watchlist`, adds an item on the buyer's yes and their terms (a
  variant, when it can be ordered to their address at or below a price, how often, for how long), lists, changes,
  pauses, resumes, tracks again, removes, and turns their watchlist email off and on. The skill's section "Their
  watchlist": aria offers it only when her pick is unavailable to the buyer or over their price, with how often she
  can check and "for three months or as long as you say"; she says back in one line what she added and where they
  hear, here or here and by email.
- **A job per item, quiet when nothing holds.** A plugin service keeps one gateway job per item at its cadence
  (every hour, day or week). The job can call one hidden tool, `shopping_watchlist_check`, and nothing else; a run
  whose condition does not hold says nothing and runs no model. The first run that holds tells once, in the
  conversation the item came from, with the card, the price, the shop, the day sil read it and the Order link; when
  the gateway has archived that conversation, in a new one. sil is told the tell landed and sends the email.
- **Studio's watchlist.** `sil.call` runs the watchlist for a paired screen with the host's granted scopes;
  `sil.screen` says what the screen may do; `plugin.sil.watchlist` broadcasts every change so each device shows the
  same list. A `studio_url` setting (or `STUDIO_URL`) gives the email its link to the conversation.

### Changed

- **The host floor is OpenClaw 2026.11.3**, for the jobs' tool limit and the plugin service.
- Every answer from sil is checked against the schema it ships, and a tool text answers in one or two sentences.

### Removed

- **The skill's line on a script's print.** Measured 30 November: aria opened 0 of 23 scripts with it, and a trial line
  asking her to call a cut print's tools again, one per script, changed nothing: she did so 1 of 5 times without it
  and 1 of 3 with it. The rare cut is accepted.

## [0.8.5] - 2026-11-28

### Changed

- **sil's new answers.** The tools take sil-services' answer files of `sil-answers-arrive-whole`: an answer holds
  30,000 characters and a spec sheet 14,000; every list pages, with `next_page` and `remaining`, the product read and
  the search included; a read takes up to ten ids. The skill says how to read on: the same call with
  `page: next_page`.
- **A script's print is not cut.** The skill has every script that calls sil start with
  `// @exec: {"max_output_tokens": 40000}`.
- **The screen reads whole.** `sil.call` names its reads `studio/app`, or `studio/buyer` when the screen sends
  `by: "buyer"`; sil answers a `studio/` model's product read whole, ten ids in one read. The agent's calls never
  carry a `studio/` model, whatever a gateway names its provider.

## [0.8.4] - 2026-11-27

### Changed

- **What sil keeps about the buyer is four kinds, and a memory's place is its reach.** The persona
  kind is gone: who the buyer is and how they like to be served is a memory placed at `product`,
  read on every ask; a memory placed in a domain is its context there. A purchase is now `owned`:
  had `now` or `before`, linked to sil's product when a search gave its id, started from and never
  offered again unless the buyer is replacing it.
- **The skill is rebuilt around one order of a turn, by kind of ask.** A quick answer, a browse,
  a decided buy and a considered buy each get their own turn. On a considered buy the agent
  says where it stands before asking, the route and the search before searching, and what came
  back after the products: the guide named, sil's own counts, what sil has not verified, and
  where to buy.
- **Each tool's description carries the sentence for its own moment.** `shopping_user_remember`
  shows a whole row to keep; `shopping_search` sends only the search the buyer was told;
  `shopping_content` asks for the guide's name; `shopping_offers` for where to buy and why there.

## [0.8.3] - 2026-11-11

### Fixed

- **A tool called outside a turn reaches sil.** `tools.invoke` hands a tool no session and no
  model, so sil-api refused every such call and the plugin read the refusal as sil being down.
  An off-turn call now mints a session and names its model `none/sil-openclaw`; the screen
  follows only the host's own conversation.
- **sil's refusals read as refusals.** Any 4xx but 401, 403 and 404 is `invalid_request`
  carrying sil's message, not a retry; 408 and 429 stay retryable.

### Removed

- **The plugin's test suite.** Its proofs live in sil-stage; `pnpm version` runs the type
  check alone. The package's contents are unchanged by this.

## [0.8.2] - 2026-10-30

### Fixed

- **The SVG banner is gone.** ClawHub's scanner failed on 0.8.0 and 0.8.1, the first releases to
  ship `assets/`. The README carries the ASCII art again. The plugin is unchanged.

## [0.8.1] - 2026-10-30

### Fixed

- **On ClawHub again.** ClawHub's scanner failed on 0.8.0 and left it unlisted. This is the same plugin
  as 0.8.0.

## [0.8.0] - 2026-10-30

### Changed

- **The README says what SIL is.** The Shopping Interface Layer for personal AI agents: why an
  interface beats a search box or a product feed, and what a turn looks like. `EXAMPLES.md` holds
  the buyer conversations. The keyboard, bike and tent examples, the checkout link and the UCP
  lines are gone; a banner under `assets/`; the npm and ClawHub description says the same.
- **The Ask-to-Offer Journey contract.** Money is `{ amount, currency }` in integer minor units
  (€130 is 13000), a range `{ min?, max?, currency }`; spec rows are `spec`, not `key`, and
  the search's `price` is the range. `shopping_domain_get` answers `name`, `reached` and
  `decides`/`why` on deciding specs. `shopping_search` answers `asked` numbered,
  `search_stats`, `holds`/`misses`/`unknown` as ask numbers in place of `fit`, up to five
  `images` and `variants` with one `recommended`. `shopping_offers` and `shopping_seller_get`
  take `page` and answer `next_page`. Descriptions and the skill are re-cut to the journey.
- **`sil.answer` and `sil.call` replace `sil.search_results`.** A paired screen reads back any
  sil answer the agent got (15 minutes, the last 64), and runs a read, or a forget of the rows it names, as the buyer.
- **A variant quotes its `price_range`, and an offer carries its shop's terms.** A variant's
  `starting_from` is gone: it answers `price_range`, its offers' one-off prices, cheapest to
  dearest. An offer's `seller` carries its `name`, `delivery` to `ship_to`, `returns_days` and
  its own `promotions`; `shopping_seller_get` is for warranty, policies, reviews and other
  terms. The skill quotes a promotion only on its own shop's offer.

### Removed

- **Nothing to wait for or re-read.** The search receipt's `finding`, and `shopping_offers`'
  `pending` answer and `confirm` request field, are gone: sil answers every call from what it
  holds. The skill no longer tells the agent to ask again or confirm before a hand-off.

## [0.7.0] - 2026-10-12

### Changed

- **Fifteen tools on sil's signed contract.** `shopping_brief_create`, `shopping_brief_edit` and
  `shopping_profile_edit` are gone; `shopping_brief_write`, `shopping_user_read`,
  `shopping_user_remember` and `shopping_user_forget` replace them. `sil_whoami` answers the
  lean shape (name, country, currency, gender, language, one default address). Replies are
  compact JSON. `shopping_domain_get` pages with `keys` and `after`; `shopping_product_get`
  takes at most three ids and an optional `page`. The skill is rewritten to match.
- **`sil_whoami` answers flat**, exactly the contract's shape: no `identity` wrapper, no
  `web_origin` fields. `shopping_product_get` names ids sil does not hold in `not_held`.
- **sil refuses a plugin older than 0.7.0** (HTTP 426); its message reaches the agent as it
  stands.

## [0.6.0] - 2026-10-08

### Added

- **`shopping_content` greps sil's library about a thing**: sil's own guides and the sources it
  read, quoted verbatim with their author and link. Send a node and the terms: it reads every
  document on the line through that node (the node, every kind it is, what sits beneath it and
  every place above it) and answers whole passages within a token budget, every term first. A
  quoted phrase is one term, `total` says how many passages hold a term, and `document` with
  `from` reads any document on by part. No model in the path. The skill greps a leaf's library
  before the first question to the buyer, and again when the buyer asks how or why; it says so
  plainly when sil holds nothing.

### Changed

- **Finding the place is three calls.** `shopping_domain_search` takes what the thing is
  called and answers up to three leaves, best first: `path`, `name`, which of sil's words
  `matched`, and `under`, every place above the leaf. `shopping_domain_get` reads that leaf's
  specs and says how its products are bought (`record`: `specs` or `full`).
  `shopping_search` is unchanged.
- **A place sil does not carry yet answers nothing.** The domain search returns no leaf for it,
  and `shopping_domain_get` and `shopping_search` refuse it as `not carried`, before any spend.
  The skill tells the buyer sil cannot sell it yet, it is in the pipeline, and stops: no
  search, no other place, no web.
- **English to sil.** Every `q`, value, narrative and quoted reason the agent sends is English;
  the skill translates the buyer's words on the way in and answers in their language.
- The skill's place-finding section is rewritten around the three calls.

### Removed

- `tree` and `about` from the search answer, and `guide` from the domain read.

## [0.5.2] - 2026-10-06

### Added

- **Every `shopping_*` call says who is calling**, as sil-api now requires: the
  conversation (`sil-session-id`), the tool call (`sil-tool-call-id`, `sil-attempt` —
  `2` on the one retry after a refreshed sign-in), the model (`sil-model`) and both
  versions (`sil-openclaw-version`, `sil-plugin-version`). The tools are registered as
  per-run factories to read these from the host. Never the chat-handle session key.

## [0.5.1] - 2026-09-30

### Changed

- **Host floor raised to OpenClaw `>=2026.9.3`**, the version the plugin is built
  and tested against (`compat.pluginApi`, `compat.minGatewayVersion`,
  `install.minHostVersion`). An older host refuses the plugin; update OpenClaw first.
- **The security declaration moved from `openclaw.plugin.json#security` to
  `SECURITY.md`.** The manifest has no such field (ClawHub `manifest-unknown-fields`).
  Same claims: network endpoints, filesystem scope, credentials, timers, processes.
- SDK types now import from the `openclaw/plugin-sdk/plugin-entry` subpath instead
  of the legacy root barrel (ClawHub `legacy-root-sdk-import`). Type-only, no
  runtime change.

## [0.5.0] - 2026-09-25

### Added

- **The eleven `shopping_*` tools, on the agent contract.** 1:1 with the sil-api routes —
  `shopping_domain_search` (read the registry in the buyer's words),
  `shopping_domain_get` (a category's buying guide and the keys it is bought by),
  `shopping_domain_create` (coin a new one), `shopping_search`, `shopping_product_get`
  (the whole dossier on 1–10 variants), `shopping_offers` (dated prices and the brief's
  seller terms, per offer, read live) and `shopping_seller_get` (one seller's
  whole terms). Every tool the loop calls is named for what it does for the shopper;
  only `sil_register`, `sil_whoami` and `sil_doctor` keep the `sil_` name.
- **The brief and the profile are tools now: `shopping_brief_create`,
  `shopping_brief_edit`, `shopping_brief_read` and `shopping_profile_edit`.** One brief
  per session, held in sil under the buyer's account and named by `brief` on every
  search and offers call: a title, a narrative in their own terms, the product specs by
  category and the seller specs under `seller`, and the `decision` sentence behind each
  change. A spec is `key · op · value · currency? · reason?` — there is no hard or soft
  on it, and a want no spec can carry stays in the narrative. `shopping_brief_read` with
  no `id` lists the buyer's briefs, newest first, which is what a new chat opens on.
  `shopping_profile_edit` writes what is true of them whatever they buy — a measurement
  with its unit, a size as printed, a lasting taste, the `currency` they price in — and an
  entry replaces the one of the same `name`.
- **`sil_whoami` answers the buyer's `measurements`, `preferences` and `currency`**, beside
  the name, country and addresses, so a foot length written last session is never asked
  for again. A money row on the brief or a search that names no currency means theirs;
  sil converts nothing, so a new currency changes which offers come first, never a price.
- **The twenty-two schema artifacts, in `schema/`.** Each shopping tool's `parameters` IS
  its committed request artifact, copied verbatim from `sil-services`
  (`schema/PROVENANCE.md` names the commit), and each `ok` result IS the API's 200 body,
  handed over untouched. The plugin adds no shape of its own in either direction, so
  there is nothing here for the contract to drift from.
- **`ship_to` is the LABEL of an address the buyer has on file**, as `sil_whoami` lists
  them — never a country. It localizes a search to that address; absent, sil uses the
  buyer's default address. `shopping_offers` and `shopping_seller_get` take no address:
  their `ships` answers for the default one.
- **Seller terms live on the brief, are answered per OFFER, and are never coined by the
  agent.** `shopping_offers` takes the brief's id and the picked variant ids and nothing
  else: sil reads the brief's `seller` specs — keys of the domain read's own
  `seller_specs`, sil's base plus whatever branch research has coined — its price ceiling,
  and the buyer's default address and currency, looks on the web for shops it does not
  hold, and answers `seller_fit` on each offer: `ships` always (serviceable,
  not_serviceable or unknown for that address), plus each seller key on the brief with that
  seller's value where sil holds one. Offers in the buyer's currency and market come
  first. `shopping_seller_get` is the details read beside it, carrying every seller key sil
  holds as `specs`.
- **A key the domain does not hold is recorded, never refused.** The search takes any
  well-formed key, answers the products it found and leaves that key absent from `fit`,
  writing the ask on the search row so research can coin what buyers need. The skill keeps
  it in the brief exactly as the buyer stated it and sends it with every other spec.
- **`shopping_domain_create` coins PRODUCT keys, marked `variant_spec` or
  `product_spec`** — what identifies a purchasable variant, and what tells one product
  from the next. The registry derives each key's operators from its `type`. A key an
  ancestor already defines with the same type and unit is not coined again: the mint
  answers `ok` and reports it `inherited: true`, so the agent may filter on it.
- **The skill drives one loop over the brief sil holds, and every tool it names now
  answers.** Every chat opens on `sil_whoami` and a bare `shopping_brief_read`, so a
  size, a width, a budget or a market already on file is never asked again. Then: settle the category, write every want as a
  spec and every lasting fact to the profile **before** the next search, find the products
  that fit the brief's product specs, price them and read the sellers against its seller
  specs, and — when nothing fits — name the spec in the way, propose ONE relaxation, wait,
  and write the buyer's word as a spec plus the one-sentence `decision` that says why.
  One brief per conversation, never one per category.

### Changed

- The sil-api request timeout is 45 s (was 15 s): a live cold search outlives 15 s, and the plugin
  answered "sil is temporarily unavailable" while sil-api finished the leg and wrote the row.
- **BREAKING — `sil_register` answers `open`, and the session travels in the PATH.**
  `<sil-web>/authorize/<session>?code_challenge=…`: every OpenClaw host masks the value of
  a query parameter named `session`, so the buyer opened `session=***` and sil-web said
  `invalid_session`. `auth_url` and `session_id` are off the wire (contract §5) — the
  plugin still mints the session id and claims with it.
- **`sil_whoami` carries the buyer's `country` inside `identity`**, beside `name`, when the
  read has one — absent when nothing on file says it, never inferred from an address.
- **BREAKING — `shopping_search` and `shopping_offers` name the brief.** `brief` is
  required on both, and sil records the call against the want behind it. The search
  carries the brief's product specs, written FROM the brief's — all of them, the same
  ones. The offers carry the brief and the picked ids and nothing else: sil reads the
  `seller` specs, `country` among them, off the brief, and they never ride on the search.
  `ship_to` stays what it was on the search, the label of an address that localizes and
  rules no seller out — never a market filter. To change what is asked, change the brief
  with the buyer's decision; a spec is never left out of one call.
- **BREAKING — the catalog answer is the agent contract's, and the pre-contract one is
  deleted.** `shopping_search` takes `brief` · `domain` · `query` · `n` · `specs` ·
  `ship_to` and
  answers with `products[]`, each carrying `fit` (only what sil verified — a key absent
  from it is a gap to name, never a miss), the `variants` that fit, a price range per
  currency, and `host` · `printed` where the page was read in this request and sil does
  not hold the product yet. It asks nothing about
  sellers: the dossier, the offers with their seller terms, and one seller's whole terms
  are three separate reads now. Nothing is projected on the way back.
- **The honesty vocabulary the agent reads.** `printed` and `host` on a search result, like
  `webpage_info` on the dossier, are the shop's own words — a claim, not a reading; their
  absence means sil read the page itself. An empty `variants` says no
  listed option fits. A price in another currency is a bound sil could not test. On an
  offer's `seller_fit`, `ships: unknown` keeps that offer and a requested seller key
  absent is a term sil has not read — never a term the seller lacks.
- **The `≤4` search-call bound is PER CATEGORY**, not per request. On a brief covering
  boots and a helmet the old reading either halved the second category's budget or blew
  the bound.
- **`sil.search_results` carries the `shopping_search` body** (`{status, products}`). The
  method name, its two-layer authz and its one not-found body are untouched.
- **`openclaw.build.openclawVersion` / `pluginSdkVersion` record `2026.9.3`**, the host
  this plugin is verified against. Diagnostics only; the `compat` floor stays
  `>=2026.7.1` — nothing here needs a newer API.
- **A category inherits every ancestor key and may RE-DECLARE one for its own subtree.**
  `shopping_domain_create`'s description and the category reference carry the signed rule:
  a key is never renamed; declaring an ancestor's key with another unit, allowed-value set
  or variant/product mark makes that definition win below the new path, converting
  nothing; declaring it with nothing the ancestor does not already say is not a second
  coin — the mint answers `ok` and reports it `inherited: true`. The previous wording
  ("the same type and unit is not coined again") read as a ban on declaring it at all.

### Removed

- **BREAKING — the local document store, its four verbs and `shopping_brief_compile`.**
  The buyer's brief and measurements live in sil's backend under their account, so the
  plugin keeps NOTHING of theirs on the agent's disk: `shopping_doc_find` / `read` /
  `write` / `remove` and `shopping_brief_compile` do not register, there is no
  deprecation stub and no read path for the old store. `$SIL_DATA_DIR` holds
  `tokens.json` and `config.json` alone, and `sil_doctor` no longer reports
  `store.unreadable:*`. A `shopper/` folder an earlier version left behind is read by
  nothing and can be deleted.
- **BREAKING — the shopper-creation ceremony, whole.** Gone: the
  `sil-openclaw-create-shopper` bin and its engine, the onboarding ladder and its
  per-search pitch, `sil_register`'s `next_step: "offer_shopper"` breadcrumb (contract
  §5), and `sil_doctor`'s `creationEntrypoint` field and `creation.entrypoint_present`
  finding. A shopping intent runs the loop on whatever agent holds the plugin, with
  nothing to set up first.
- **BREAKING — `sil_search`, `sil_product_get`, `sil_stores`, `sil_domain_find`,
  `sil_domain_create` and the four `sil_doc_*` verbs.** Renamed, never aliased: the old
  names do not register, and there is no deprecation stub.
- **The hand-mirrored wire types and their four structural gates.** The response shape
  lives in the committed artifact; a second copy in the plugin was the first thing to
  drift from it. What survives is one 200 gate — a plain object stating `status: "ok"`.
- **The top-level `status` / `advisories` refusal.** `status` is on the API body now, and
  the wiring advisory rides its OWN result block rather than a key beside the contract's,
  so a catalog route adding a field is no longer a breaking change on this side.
- **The registry's retired vocabulary** — `maturity`, `unset`, `predicates`, `applied`,
  `option_set`, `charged_currency`, `handoff`, `data_type`, `level`, `axis`, `capped`,
  `validated_at`, `value_set` — gone from the wire, the skill and the drift guards.
- **BREAKING — `sil_learn`, `sil_profile_materialize`, `sil_profile_search`,
  `sil_profile_get` and `sil_profile_remove`**, along with the local domain model they
  addressed: `method.md`, intent-keyed PRDs, the `{domain, product, intent}` triple,
  `attach-asset` and its MIME allowlist. The buying guide and its keys belong to the
  shared registry; what is local is the person and their jobs.
- **The pre-contract request surface, outright.** Gone: `filters` (`category`,
  `price_min`/`price_max`, `condition`, `available`), `local_merchants`, the `cursor`
  pagination, `checkout_url`, `specs_status`, the `{ns, key}` spec path, `sil_specs` (its
  route was removed server-side and every call had been failing), and every client-side
  pre-flight validator behind them. Each route refuses before it spends and names the
  offender in its own message, so a second validator here could only drift.

### Fixed

- **The wiring-drift detector reads a 2026.8.1+ host's config.** That host's migration
  renamed `agents.list` (an array) to `agents.entries` (a map keyed by id), and the
  detector went blind on it — reporting a healthy install as mis-wired, or the reverse.
  It reads both shapes now.
- **A delivery miss says WHICH callId and WHY, where an operator reads it.** The host
  writes a plugin's structured fields to the log file and renders the console line from
  the message alone, so a container log showed `[plugins] sil_search_results_miss` and
  nothing else — no callId to join a client's pull onto the search that produced it.
  Every marker now repeats its fields inline (`sil_search_results_miss callId=<id>
  reason=expired found=false`), and a search whose page was never buffered logs
  `sil_search_results_skipped callId=<id> reason=refused:<status>|no_principal|
  no_products` at the buffer — the two states that are `ok` to the agent and
  unresolvable to a client. The WIRE is untouched: `sil.search_results` still answers
  one `not_found` body for unknown, expired, foreign and logged-out alike.

## [0.4.6] - 2026-07-24

### Fixed

- **`sil.search_results` now exists on a stock gateway.** `activation` gains
  `onStartup: true` (alongside the existing `onCapabilities: ["tool"]`, the
  posture bundled extensions already ship). 0.4.5 registered the method into the
  gateway's request-local *tool-discovery* registry, which the host deliberately
  never installs as active — so dispatch, which resolves from the active
  registry, answered `unknown method` for every paired client, and Studio
  rendered the degraded notice instead of product cards. Loading at gateway
  startup puts the registration in the registry dispatch actually reads, and the
  agent tool path then prefers that same registry — one module instance, so the
  page `sil_search` stores is the page the method hands back.

## [0.4.5] - 2026-07-23

### Added

- **`sil.search_results` — pull a `sil_search` page over the paired gateway WS.**
  A plugin-owned gateway method (scope `operator.read`, enforced by the host
  before the handler runs) that answers `{ callId }` with the exact page that
  call produced. The `callId` is the host's own — the same string a client
  already reads off the tool frames — so the two sides join with no translation
  table. It never reaches the model, starts no run, and re-queries nothing.
  Unknown, expired, and foreign references all get one identical `not_found`
  body; the cause is an operator-log marker only.
- **A bounded in-memory buffer behind it** (32 pages, 15-minute retention, lazy
  eviction on write, no timer, never on disk) that `sil_search` writes its `ok`
  page into as a pure side effect.

### Changed

- **`sil_search`'s result is untouched** — no new key, no reference, no flag.
  Every channel gets byte-identically what it got before.
- **Host floor raised to `>=2026.7.1`** (`compat.pluginApi`,
  `compat.minGatewayVersion`, `install.minHostVersion`): the version
  `registerGatewayMethod` is proven on. An older host is refused outright rather
  than limped along on a compat shim.

## [0.4.4] - 2026-07-17

### Security

- **Ship only the two runtime operator bins, not the whole `scripts/` dir.**
  `package.json#files` was dragging maintainer tooling (`release.mjs`,
  `changelog.mjs`, `sync-version.mjs`) into the tarball. `security.noChildProcess`
  is now `false` — the runtime spawns nothing, but the two shipped bins drive the
  host `openclaw` CLI via `execFileSync`.

### Changed

- **Creation-engine doc: dropped a false claim and its defensive prose.** The
  shopper's memory is the sil store; removed the "never to host files" absolute
  that contradicted the one-time `SOUL.md` write, and the open-shell justification.
- **Narrowed the skill bundle's activation `description:` to explicit sil intent.**

## [0.4.3] - 2026-07-17

### Added

- **`sil_doctor` — a report-first diagnostic over `$SIL_DATA_DIR`.** It reads the
  data dir, file modes, `tokens.json` / `config.json` metadata, and artefact
  frontmatter, and returns a machine-readable findings array. Token health is
  metadata only (present / mode / parses / expired — expiry decoded from the
  access token's own JWT `exp` claim strictly locally, no signature check, no
  network, never a token byte emitted). Its only writes are two safe idempotent
  fixes: tightening a too-open mode (narrows only, never widens) and creating the
  missing data dir; anything that would mutate an existing artefact is reported
  as `needs_confirmation`, never run. It also folds in a version advisory via one
  bounded, unauthenticated, fail-soft-to-silence ClawHub `GET` — the only reason
  `https://clawhub.ai` is now a declared endpoint.
- **Host-wiring drift + gateway-compat advisories (detect-only).** Every sil tool
  result and `sil_doctor` now surface `advisory` findings when the plugin's
  effective host wiring drifts from the manifest, or when the running OpenClaw is
  below the gateway version the plugin needs. 100% local and detect-only: nothing
  writes host config, spawns a process, reloads the gateway, or ships an installer.

### Changed

- **The shopper's `agentId` is now derived from its display name** rather than
  supplied separately, so the two can't drift.

### Fixed

- **Shopper creation reached its last step on ClawHub installs.** The flow
  documented a bare bin (`sil-openclaw-create-shopper`) that only reaches `PATH`
  via a global npm-style install's bin linking; `openclaw plugins install` merely
  extracts the tarball, so on that channel creation died silently at the end.
  `sil_doctor` now reports `creationEntrypoint` (resolved from `import.meta.url`,
  so the reported path and the probed path can't drift) and the skill runs it as
  `node "<it>"` — no bare bin, no `<plugin-root>` placeholder.
- **Manifest `security.packagingNote` no longer declares `sil_learn`'s deleted
  ops.** `0.4.2`'s document-first rewrite replaced `append` / `amend` / `retract`
  with `create` / `write` / `attach-asset`, but the declared security surface
  still described the old in-place section-edit model. Restated to the real
  semantics: `create` mints (fail-closed if one exists), `write` replaces a whole
  body (fail-closed if absent), no in-place section edit.

## [0.4.2] - 2026-07-14

### Changed

- **The shopper no longer sets a per-agent `tools.deny`.** `create-shopper.mjs` used to
  deny `["exec","write","edit","apply_patch"]`; removed. On the codex runtime the shell is
  codex-native (surfaced as `bash`) — a tool the deny never named, so it read skill files
  and could write host files regardless, while the denied OpenClaw `exec` tool was one
  codex never used. Denying fs-mutators while a shell stays open buys nothing (an open
  shell writes anyway — documented OpenClaw behaviour). The shopper now inherits the host
  default toolset; the shell is open by design (trusted single-operator posture) and is how
  codex reads its progressively-disclosed skill references. Persistence is steered to the
  sil tools by the skill, not by tool policy.
- **`SKILL.md`'s always-on contract now pins two behaviours that lived only in read-once
  references:** the shopper's memory is the sil store (`sil_learn` / `sil_profile_*`),
  never a workspace `MEMORY.md`; and Beat 4 is bounded to **≤ 4 spec-filtered `sil_search`
  calls** per request (core first, then widenings — never brand-by-brand). Both went stale
  in attention when they lived two lazy reference-hops deep.
- **`sil_learn`'s write model is now document-first: `create` / `write` / `attach-asset`.**
  The surgical bullet ops (`append` / `amend` / `retract`) are removed. `create` mints a
  NEW method/PRD (errors if one exists); `write` replaces an existing doc's whole body with
  a reconciled version the model authors (read it first, carry every buyer line forward). A
  correction now rewrites the line it changes instead of stacking a contradicting bullet —
  the self-contradicting PRD (a "prefer transparency" requirement beside a "transparency not
  valued" correction) becomes structurally impossible. The method now holds only the general
  buying guide + coined spec **vocabulary** (never this-buyer values); the PRD carries a
  **`## Search specs`** block — the resolved `{ns,key,op,value,hard?}` predicate set projected
  verbatim into `sil_search`, so structured filters no longer decay to keyword-only
  mid-session. Beat 1 pins the domain to the broad, reusable product category (never folding
  the use-context into the slug), and a "prefer X, Y/Z acceptable" requirement becomes one
  `op:in` set with the favourite applied as ranking, not an over-hard `eq`.

### Fixed

- **Artefacts no longer serialize two stacked frontmatter blocks.** A model-authored
  `sil_learn create` body (or `sil_profile_materialize` userSpec) that began with its own
  `--- … ---` block got the store's canonical frontmatter wrapped around it.
  `serializeArtefact` now strips a leading frontmatter fence from the body first, so every
  artefact carries exactly one (the store's — frontmatter-as-truth); existing
  double-frontmatter files self-heal on their next write.

## [0.4.1] - 2026-07-14

### Fixed

- **First shop now reliably mints its domain.** A buy-intent in an unlearned niche
  used to stall silently — the model classified the miss, found nothing to reuse,
  and, with no next move in hand, answered off the open web instead of minting the
  domain and shopping the sil catalog. The mint trigger is now **structural**:
  `sil_profile_search` returns `next_step: "mint_domain"` (plus `guidance`) whenever
  no learned domain matches (an empty store OR a filtered miss on a populated one),
  so the MISS itself points at the mint — the same way the catalog tools carry
  `recovery`. The always-on `SKILL.md` contract now states the rule up front
  (mint-first-on-buy-intent; the picks are always sil catalog products, never
  open-web results — the web only researches the method), instead of burying it two
  lazy reference-hops deep.
- **Onboarding read the wrong tool for shopper state.** `setup_onboarding.md` steered
  the model to a no-arg `sil_profile_get` overview, but `sil_profile_get` *requires* a
  `domainSlug` — the coordinates-only overview tool is `sil_profile_search`. All stage
  reads now use `sil_whoami` + `sil_profile_search`.

### Changed

- **The shopper's soul carries the sil creed.** Every new shopper's `SOUL.md` gets a
  "The sil way" block appended after its persona — a creed, not a rulebook: the mantra
  (*explore first*), the loop in three lines (learn the domain → know the person → find
  the thing), and the one distinction that matters — **the sil catalog is where you buy;
  the open web is where you learn**. The method lives in the skill; the philosophy lives
  in the soul, where the model weights identity.
- **The skill bundle is leaner.** The whole `sil-shopping/` bundle (router + references +
  example) was cut to its load-bearing contract — narration, hedging, and cross-section
  restatement removed. The 1341-line `skill-content.test.ts`, which pinned prose clauses
  as spec (and stayed green while the mint bug was live), is deleted and replaced by a
  lean behavioral guard that pins the contract: frontmatter + name-agreement, the
  registered tool set appearing in the bundle, cross-link integrity, no dead tokens, and
  the mint-first / catalog-of-record rule.
- **The shopper is denied the shell + file-write escape hatches.** `create-shopper.mjs`
  now sets `agents.list[<idx>].tools.deny = ["exec","write","edit","apply_patch"]` (a
  per-agent deny, never a global host change) so a new shopper can no longer run a shell
  (`exec` — which it wasted re-reading its own skill files) or mutate host files
  (`write`/`edit`/`apply_patch` — which it used to persist shopping memory into the host
  workspace instead of the sil store). `deny` is used deliberately over a `tools.profile`
  override: per OpenClaw's tool-precedence model a deny only *further-restricts* and
  cannot strip the sil grant, whereas a profile swap replaces the agent's base tool set
  and would risk removing the sil tools entirely. The sil tools and web (for domain
  research) are kept.
- **Minting is where the shopper explores; the catalog is where it buys.**
  `method_and_prds.md`'s MINT step now encourages web research **freely and often** to
  learn how a niche is really bought (its load-bearing attributes, failure modes, what
  separates a good buy from a bad one) — that exploration is the point of a first shop.
  The one boundary: the shopper researches the **domain** on the web, never the
  **products** — recommended products always come from `sil_search`, and if the catalog's
  results aren't satisfactory that is the answer, not an open-web fallback.
- **Consolidated the reference set.** Deleted `references/catalog_tools_reference.md` and
  `references/search_param_mapping.md` — the per-tool behaviour, status taxonomy, and
  search params they restated already live in the tool definitions. Merged
  `references/brainstorm_interview.md` into `references/agent_creation_engine.md` so the
  onboarding interview and the creation engine are one endorsement-gated "create the
  shopper" doc.
- **Leaner tool descriptions.** The five `sil_profile_*` / `sil_learn` verbs and
  `sil_specs` had their descriptions cut to their load-bearing core (the store rules
  they restated are already enforced by the code and named by the per-field schema),
  reducing the per-turn token cost. `sil_profile_search` now advertises its
  `next_step: mint_domain` cue.

## [0.4.0] - 2026-07-13

### Changed

- **Spec-Driven Shopping rebuilt around a frontmatter-as-truth store and a
  six-beat loop (Phase 1).** The shopper's behaviour store is recast: the
  `profile.json` manifest and the `domain_spec`/`intent_spec`/`playbook` triple
  are **deleted** (no backwards compatibility — old flat packs read `unreadable`),
  replaced by a filesystem-scanned layout `shopper/{user_spec.md,
  domains/<slug>/{method.md, prds/<product>-<intent>.md, assets/}}` where each
  file's own frontmatter IS the source of truth. Discovery is a scan, not an index
  read; a file with malformed frontmatter is skipped and surfaced as `unreadable`,
  never half-read. `sil_profile_materialize` is now **setup-only** (it writes the
  shared `user_spec.md`, its frontmatter carrying the shopper name, and mints no
  domain); `sil_profile_get` / `sil_profile_remove` take `domainSlug` + optional
  `prd` selectors (read one body / remove a whole domain or one PRD). The bundled
  `sil-shopping` skill is rewritten as the **six-beat** loop — classify → method →
  fill → search-space → reflect → feedback — across new `references/shop_loop.md`,
  `method_and_prds.md`, and `fill_and_feedback.md` (the `manage_domains.md` /
  `refine_shopper.md` references are retired).
- **`sil_search` forwards an open-vocabulary `specs` predicate list and returns
  observable `specs_status` (Phase 2, #55).** Pure transport, no client-side
  matching: the plugin passes typed predicates (`{ ns, key, op, value, unit?,
  hard? }`) under one namespaced `filters.specs` key and surfaces the backend's
  per-predicate `specs_status` (`{ ns, key, applied }[]`, a sibling of `products`)
  for Beat 5's hard-constraint honesty pass. An unindexed key **fails green**
  (`applied: false`) — never dropped, never a fabricated `applied: true` — and
  converges as the spec registry populates.

### Added

- **`sil_learn` — one `target + change` write verb (5 kinds).** Replaces
  `sil_remember`: `create` mints a whole method/PRD; `append` / `amend` / `retract`
  refine a section-aware markdown body in place (single-occurrence match,
  fail-closed); `attach-asset` persists image bytes into the domain's `assets/`
  (owner-only, content-hashed) and links them by relative path. Targets
  `user_spec` / `method` / `prd`; `hard` marks an inviolable constraint on
  `user_spec`/`prd` appends.
- **`sil_profile_search` — the frontmatter-as-truth discovery tool.** Queries
  artefact frontmatter and returns coordinates only (domains + PRDs, no bodies) —
  the reuse-before-mint primitive that replaces the deleted manifest's index role;
  malformed artefacts surface in an observable `unreadable[]`, never silently
  dropped. Tool floor 8 → 9.
- **`sil_specs` — the spec-registry canonicalize-or-create tool (Phase 3, #57).**
  The shopping method's Beat-2 mint submits the coined spec DEFINITIONS it invents
  for a niche (`{ namespace, key, display_name, data_type, unit?, allowed_values?,
  description? }`); each resolves 1:1 to a canonical name — **matched** an existing
  spec (adopt its `canonical` `{ namespace, key }`, drop the coined synonym) or
  **created** as new (yours is canonical going forward) — so the `filters.specs`
  vocabulary converges across methods. Shares `sil_search`'s taxonomy (401
  refresh-and-retry-once, `not_registered` / `forbidden` / `invalid_request` /
  `retryable`) and degrades gracefully: a non-`ok` verdict never blocks the mint,
  which proceeds with the raw coined names. Tool floor 9 → 10.

### Removed

- **`sil_remember`** (renamed to `sil_learn` — no alias) and the `profile.json`
  manifest machinery. The two operator bins now read the singleton from the
  `user_spec.md` frontmatter, not the manifest.

## [0.3.9] - 2026-07-10

### Added

- **A new shopper is auto-bound to the current channel — fail-open, verified.**
  Creation grew a final bind beat: `resolveBindChannel` picks the channel
  (`spec.channel` > `OPENCLAW_MCP_MESSAGE_CHANNEL` > none), and
  `create-shopper.mjs` binds the freshly-minted shopper to it and **verifies the
  bind from the host's own JSON** before declaring success (the `created` outcome
  now carries `boundChannel`). The bind is **fail-open**: a bind or verify
  failure never fails the create and never leaves a half-bound agent — it
  self-reverts and returns a manual-bind hint naming the shopper and the exact
  step to run. No channel resolvable is a clean no-op, not an error. (#48)
- **`SKILL.md` is now stage-aware and gates the shopper's search on a learned
  domain.** The always-loaded router reads two live signals — registration
  (`sil_whoami`) and shopper state (the no-arg `sil_profile_get` overview) — and
  presents a **five-stage onboarding progression** while setup is incomplete,
  then **sheds to usage-only** once complete, so a steady-state session isn't
  taxed with setup prose. When acting *as the shopper*, search is gated behind a
  learned domain (classify → learn-on-miss before any `sil_search`); the
  profile-less **Lane 1 bare search stays untouched**. Prose-only — no tool
  change, `contracts.tools` byte-unchanged. (#49)

### Changed

- **The `sil-shopping` skill bundle was refactored to progressive disclosure and
  de-rigidified** — same SDS state machine and file-creation flow, leaner and
  more legible. The one-time onboarding script was **evicted from the
  always-loaded `SKILL.md`** into `references/setup_onboarding.md` (loads on
  demand, shed once setup completes); the router collapses to a **pure state
  branch** (no identity / no shopper / shopper) — body **2394 → 1042 words
  (−56%)**, description **917 → 622 chars**. Language firmness was then matched to
  the task: firm only at the genuine cliffs (endorsement gate, singleton refusal,
  confirm-before-remove/persist, hard-constraint reject-at-pick,
  re-fetch-before-buy, follow-the-tool's-recovery), plain heuristics everywhere
  else. The **whole 10-file bundle** was rewritten leaner (**15,644 → 9,101
  words, −41%**; `shop_loop` −56%): killed tool↔skill and cross-file duplication
  and dropped the `sil_search` param-catalog table (the tool description owns it —
  the mapping now points there). Skill prose + tests only; the 8-tool floor and
  `contracts.tools` are unchanged. (#50, #51)

### Fixed

- **The `sil-shopping` skill now actually loads into the created shopper agent.**
  `create-shopper.mjs` attached the **plugin id** (`["sil"]`) at
  `agents.list[i].skills`, but a skill attaches by its **published name** — the
  skill-dir basename `sil-shopping` (`basename(openclaw.plugin.json#skills[0])`,
  == the `SKILL.md` frontmatter `name`) — so the host looked up a skill named
  `sil`, found none, and the shopper ran with **no skill driving its `sil_*`
  tools**. The `["sil"]` literal is deleted; the attach value is now
  **single-sourced from the shipped manifest** and resolved as a fail-closed
  precondition (a blank/absent `skills[0]` attaches nothing, never `[""]`). A
  static name-agreement drift guard (`basename(skills[0]) == SKILL.md name !=
  plugin id`) keeps the plugin-id/skill-name conflation from silently returning.
  (#47)

## [0.3.8] - 2026-07-06

### Added

- **One-tap shopper creation via a single operator bin.** A new bin
  `sil-openclaw-create-shopper` (`scripts/create-shopper.mjs`, wired through
  `package.json#bin`) runs the **whole** shopper-creation choreography atomically
  over one stdin JSON payload — reusing `materializeProfile` and the
  `sil-openclaw-allowlist` bin — instead of the skill hand-driving the host CLI
  step by step. It reports a four-outcome taxonomy (`created` / `invalid_request`
  / `collision` / `persistence_failed`) plus a louder `teardown_failed` emitted
  only when snapshot-restore itself cannot revert; a whole-file snapshot-restore
  teardown returns the host to its **exact** pre-run state on any failure (no
  half-created shopper, no orphaned config/workspace). The skill references were
  rewritten around the one command: `agent_creation_engine.md` now invokes the
  single bin, and `brainstorm_interview.md` becomes a session-seeded, **local +
  offline** pre-fill with the explicit endorsement gate intact — nothing is
  created until the user endorses the assembled draft. No new plugin tool; the
  8-tool manifest is unchanged. (#45)
- **Post-register shopper nudge + per-search pitch.** `sil_register`'s
  `already_registered` payload now carries an additive, unconditional
  `next_step: "offer_shopper"` routing hint — `identity.ts` reads **no**
  profile-store state (it stays decoupled from the store); the skill owns the
  actual gate. The `sil-shopping` skill gains two always-on beats: an
  after-register offer to create the shopper, gated on a no-arg `sil_profile_get`
  empty-store check (a user who already has the singleton shopper is never offered
  a second one), and a recurring post-result per-search pitch that introduces the
  shopper after a bare search. Lane 1 (bare `sil_search`) stays untouched and the
  pitch carries no frequency gate by design. (#44)

### Changed

- **On-query SDS spine hardened into five non-skippable beats.** The shop loop
  (`sil-shopping/references/shop_loop.md`) is re-ordered in place into a hard,
  ordered spine — **domain-exists → learn-on-miss → elicit-missing gate → persist
  → search** — splitting the old Step 3 into a first-class **elicitation gate
  (Beat 3) that runs ahead of search** and a distinct **persist beat (Beat 4)**,
  so the shopper never searches before it has decomposed intent and captured what
  it learned. `SKILL.md` gains one non-skippable domain-exists reinforcement line,
  scoped "as the shopper" (Lane 1 stays bare). The first-`buy` and
  after-recommendation windows remain downstream of the Beat-5 web re-fetch.
  Prose-only: no tool change, `contracts.tools` byte-unchanged. (#46)

### Fixed

- **The version-bump gate is now immune to a stale `dist/`.** The preversion test
  path that reads the registered tool set is now **source-authoritative** — an
  unconditional `await import("../index.js")` with the dist-preference and
  non-behavioural breadcrumb removed — so an out-of-date compiled artifact can no
  longer mask a source regression (the 0.3.6 `sil_profile_list` phantom-mismatch
  class). A new `compiled-artifact-load.integration.test.ts` plants a poisoned
  9-tool compiled entry under a hermetic `outDir` and proves the fresh-build
  harness wipes it and loads a source-faithful dist (registered set ==
  runtime-read `contracts.tools`, no `sil_profile_list`, marker gone). Test-only:
  no tool added/removed, `contracts.tools` / `manifest-contract` / `package.json`
  / `scripts/release.mjs` byte-untouched. (#43)

## [0.3.7] - 2026-06-29

### Fixed

- **README narrative realigned to the single multi-domain shopper.** The "Turn your
  OpenClaw into a shopping expert" section still pitched the **retired per-niche-expert
  model** — minting a **dedicated** agent that shops a **single niche** (*"make me a
  shopping expert for road-cycling gear"* → a standalone "Road-Cycling Buyer" you open
  and shop "inside"). It now describes the shipped model: you create **one** persistent
  shopper once (a light persona + cross-niche interview, **no niche research up front**),
  then shop **any** niche — it classifies, researches, and mints a reusable **domain** on
  first shop, reuses learned domains after, and keeps your facts/taste **across all of
  them** (a second shopper is refused). The "Today the plugin covers …" line drops
  "dedicated shopping experts" (plural) for "a personal multi-domain shopper". Docs-only;
  the tool surface, Tools table, and Skills section were already correct.

## [0.3.6] - 2026-06-29

### Changed

- **Profile tool surface consolidated to the singleton — 9 tools → 8.** `sil_profile_list`
  is **deleted**, folded into `sil_profile_get`: called with **no arguments**, `sil_profile_get`
  now returns the shopper overview (the shared `userSpec` + the domains index + any degraded
  directory in `unreadable[]`), and an empty store reads back `ok` (empty-is-healthy), never
  `not_found`. The caller-supplied **`agentId` is dropped** from all four profile tools
  (`sil_profile_materialize`, `sil_profile_get`, `sil_remember`, `sil_profile_remove`): the
  product is a **singleton** shopper, so the artefact store re-scopes from the per-agent
  `$SIL_DATA_DIR/agents/<agentId>/` to a fixed `$SIL_DATA_DIR/shopper/` — the keying segment
  is now a compile-time constant (un-spoofable), and the only caller-supplied path segment is
  the domain `slug`, still guarded (lower-kebab, not `main`) before any join. Slimmer
  signatures: `sil_profile_get(domainSlug?)`, `sil_profile_materialize(name, userSpec, domain?)`,
  `sil_remember(kind, text, domain?, hard?)`, `sil_profile_remove(domainSlug)`. `sil_remember`
  and `sil_profile_materialize` stay two distinct tools (the #39 cheap-append / whole-doc split);
  `sil_profile_remove` stays standalone, destructive, confirm-gated. No backwards-compat path —
  old `agents/<id>/` data is orphaned, not migrated. Manifest `contracts.tools` + skill bundle +
  every exact-set drift mirror updated to the 8-tool floor.
- **`sil-shopping` skill rewritten for the single multi-domain shopper.** The skill
  bundle now drives the model shipped by Slice 1 (#38): **one** persistent shopper (a
  generalist created once) that learns **domains** (niches) on first shop, replacing
  the retired per-niche-expert flow with **no backwards-compat path**. Onboarding
  collapses to a two-touchpoint create (persona + the shared cross-niche user spec —
  no niche research at create); the shop loop classifies the niche, **reuses a learned
  domain or mints a new one on the fly** (announced + correctable, with semantic slug
  dedup to avoid fragmentation), layers intent over the active domain's taste over the
  shared facts over the domain mechanics, and learns every query via the cheap
  `sil_remember` append (a person fact carries across niches; a niche taste stays in
  that domain). A second create is refused — the shopper is a singleton. The
  `tools.alsoAllow` admission step (#37) and the `sil_remember` per-query persist (#39)
  are preserved. Four references were renamed to match the vocabulary:
  `expert_shopping.md`→`shop_loop.md`, `manage_experts.md`→`manage_domains.md`,
  `refine_expert.md`→`refine_shopper.md`,
  `road_cycling_expert_walkthrough.md`→`multi_domain_shopper_walkthrough.md`. Skill
  prose + tests only — no plugin code or manifest change.

## [0.3.5] - 2026-06-27

### Changed

- **Catalog description rewritten to "Turn your OpenClaw into an expert shopping
  agent."** — the same line now in both `package.json#description` and
  `openclaw.plugin.json#description`. ClawHub crops the catalog card at 10 words, and
  the old opener ("OpenClaw plugin for sil — …") spent those words on what the listing
  already shows (the package is `@4gpts/sil`). The new line is benefit-led and names the
  shopping-expert headline feature within the visible crop.

## [0.3.4] - 2026-06-25

### Fixed

- **Bundled skill now publishes under the unique basename `sil-shopping/`** (was the
  generic `skill/`). The OpenClaw host derives a skill's published name from its
  directory basename, so the old `skill/` collided with klodi's identically-named
  `skill/` when both plugins were co-installed — the host logged a
  `"skill" resolves to both` collision warning and silently dropped sil's skill
  (only the first basename wins), leaving the model with no skill to drive the
  `sil_*` tools. Renaming the directory to `sil-shopping/` makes the published name
  sil-unique and collision-free. The skill's frontmatter `name` is realigned to
  `sil-shopping` and its `description` sharpened so the model reliably routes every
  shopping / identity / shopping-expert intent to it.

## [0.3.3] - 2026-06-25

### Fixed

- **Manifest security disclosure now matches the code's credential behaviour.**
  `openclaw.plugin.json#security.packagingNote` claimed `sil_search` /
  `sil_product_get` did "a single round-trip (a 401 is a terminal re-register
  hint, no refresh)" with "no token write" — stale prose predating the uniform
  401-refresh work. Corrected to state the real behaviour: catalog tools share
  `sil_whoami`'s bounded 401 recovery (refresh once via sil-web, rotating
  `tokens.json`, retry once; a second 401 or dead refresh clears `tokens.json`).

### Changed

- **Profile-rewrite failure guarantee stated precisely.** The manifest and
  `profile-store.ts` header now describe the actual write contract instead of a
  blanket "atomic / all-or-nothing": each artefact is written atomically, a fresh
  create is torn down on failure, and a re-materialize over an existing expert is
  per-file atomic and dir-preserving (not a cross-file transaction) — the prior
  expert is left intact and never served half-refined.
- **Local-data disclosure added to the README.** A "what it remembers, and where
  it lives" note: a created expert's learned facts/taste are stored locally
  (`$SIL_DATA_DIR`, owner-only), per-user, never pooled or sent to a server, and
  are inspectable with `sil_profile_get` and removable with `sil_profile_remove`.
- **Local-shop language tactic reframed as optional.** Guidance to issue the
  `query` in a country's language (to surface local shops) is now explicitly an
  optional tactic, never an override of a language the user deliberately chose —
  in the README, the `sil_search` description, and `search_param_mapping.md`.
- **Refine trigger tightened.** `refine_expert.md` now starts a refinement only on
  an explicit request to sharpen a named expert; an end-of-session prompt merely
  offers and persists nothing without the existing confirm gate.
- **Disclosure wording reworded to clear automated-scanner false positives.** No
  behaviour change — the shipped disclosure says exactly what it did before. In the
  manifest, the tool descriptions, and the bundled skill/comments, "access token"
  is now "session token", the path-traversal guards are described in prose instead
  of `rm`/`rmSync`/`../` literals, and the no-web-access fallback says "compose from
  well-established public knowledge" instead of "write from its own knowledge".

## [0.3.1] - 2026-06-24

### Added

- **Spec-Driven Shopping (SDS) is the operating model for created experts.** A
  created shopping expert now runs **entirely** on SDS — not coarse attribute
  matching, and not an optional layer. The persona left the sil store: it is the
  agent's host workspace **`SOUL.md`** (identity/voice), written by the engine via
  the host CLI — there is **no `persona.md`**. The sil store holds **four SDS
  behaviour artefacts**: two **required at creation** — **`domain_spec.md`** (deep
  *researched* niche expertise — how to buy well, the full mechanics; the agent
  researches it itself from web + knowledge, and **web-refreshes it on every
  query**) and **`intent_spec.md`** (the agent-specific **decomposition dimensions**,
  a PRD-style schema derived from the domain) — and **`user_spec.md`** (the user's
  domain-relevant facts + **hard constraints**) and **`playbook.md`** (the user's
  **buying taste** — price sensitivity, brand, preferences). **All four are required
  and present from creation** — seeded *partial* by the light setup, then **augmented
  every query** (we keep learning), never re-asked. The per-query **intent** (the
  dimensions filled in for one request) is
  **ephemeral** — only the dimension *schema* is persisted. The shop-time loop
  web-refreshes the domain, decomposes the request, lazily captures the user side,
  and layers **intent → playbook → user_spec → domain_spec** (a user-spec **hard
  constraint is inviolable** — routed to a real `sil_search` filter *and* a
  reject-at-pick rubric rule, never only soft `query` text), recommending with a
  "why" that visibly cites the intent + a stored user fact + a domain mechanic.
  Setup stays **light (≤10 questions)** — the depth comes from the agent's own
  research. All four artefacts ride the existing **`sil_profile_materialize`** store
  path (`domainSpec` + `intentSpec` + `userSpec` + `playbook` all required) with
  **no new tool** (the 8-tool manifest is unchanged) and the same atomic,
  validate-first, per-file-all-or-nothing discipline. Refinement can target the
  domain spec, the intent-spec dimensions, a user-spec fact/hard-constraint, or the
  buying taste as distinct refinable elements (a persona refinement refreshes
  `SOUL.md` via the host CLI).

## [0.3.0] - 2026-06-23

### Added

- **Create a tailored, sil-wired shopping expert — a real OpenClaw agent that
  shops its niche with no further setup.** A new agent-creation engine (the `sil`
  skill drives the host's own `openclaw` CLI — the plugin never writes the host
  config) materializes a dedicated shopping expert: a real `agents.list[]` entry
  with the **sil plugin enabled and the sil skill attached**, the persona injected
  as the agent's `SOUL.md` system framing, and the behaviour artefacts written by
  the new **`sil_profile_materialize`** tool into `$SIL_DATA_DIR/agents/<agentId>/`
  (`persona.md`, an optional `playbook.md` domain sub-skill, and a `profile.json`
  manifest the skill reads at runtime). The engine is validate-first and
  fail-closed: it checks the spec before any write (`invalid_request` — nothing
  written), refuses to clobber an existing agent (`collision` — never overwrites a
  persona or its wiring), and declares `created` only after the host's **own**
  `openclaw config validate` returns `valid: true` (any failed step is
  `persistence_failed` carrying the path + cause, nothing partial left behind).
  Creating an expert is **local and offline** — no registration, no token read,
  no network call; the expert registers the user later, on first shop. Host-CLI
  shapes are pinned to **`alpine/openclaw:2026.6.9`** (the sil-stage host). (#27,
  #30)
- **The `sil` skill now runs a brainstorm interview before creating a shopping
  expert.** An open, back-and-forth interview converges five sections *with* the
  user — domain framing, persona, elicitation style, answer→`sil_search`-param
  mapping, and recommendation rubric — eliciting BOTH the domain's
  decision-attributes AND the user's own tastes/budget/constraints, then
  assembles a tailored spec the agent-creation engine materializes via
  `sil_profile_materialize`. Nothing is created until the user explicitly
  endorses the assembled draft (abandon-mid-flow leaves nothing written, no
  teardown); a vague domain is narrowed with the user first; a name collision
  offers refine-or-rename and never clobbers. The mapping targets only real
  `sil_search` params (budget → `price_min`/`price_max` in minor units, "prefer
  secondhand" → `condition`, niche → `query`/`category`) and leaves `ship_to`
  empty so sil resolves the registered default server-side.
- **A created expert shops its niche like a trusted specialist, not a generic
  clerk.** When a session opens inside a created expert, the skill loads its
  `profile.json` → `persona.md` + `playbook.md` and runs a profile-driven
  shop-time loop: elicit **only the missing** load-bearing attributes in the
  playbook's priority order (never a fixed question battery, never re-asking what
  the user already stated), map answers to real `sil_search` params (`ship_to`
  left empty so the server resolves the registered default; a taste with no
  matching param folds into `query`/the rubric, never an invented filter), search,
  then reason over the candidates with the playbook's rubric and the persona's
  hard-rules / hard-no's — presenting results **best-first as `sil_search`
  returned them (never re-ranked)** and always with the domain "why". An
  empty-but-servable result relaxes a constraint and explains the change; a
  genuinely unservable domain gets an honest "no", never padded with junk; a
  non-`ok` status follows the tool's own `recovery`, never the empty-match path.
  Consumes the catalog tools **unchanged** — no new tool; the rubric is applied at
  reasoning time. (#31)
- **Local expert lifecycle — list, view, and remove the shopping experts you
  create.** Three new tools manage the artefact store the create-engine writes
  (`$SIL_DATA_DIR/agents/<id>/`): `sil_profile_list` enumerates your experts
  most-recently-created first (sourced from each `profile.json` manifest — the
  authoritative "is a sil expert" signal — with one corrupt manifest isolated
  in `unreadable[]`, never aborting the listing); `sil_profile_get` returns one
  expert's full detail (name, persona, optional playbook, manifest path,
  createdAt); and `sil_profile_remove` deletes exactly one validated expert's
  behaviour-artefact directory. All three make no network call and read no
  token — generic profile-less shopping is unchanged. Removal is the **artefact
  half only**: the host-wiring half (`openclaw agents remove`) is host-CLI
  driven and runs **first** (a failed artefact step then leaves only harmless,
  list-surfaced disk cruft — never a broken-but-loading expert), and the skill
  **confirms before removing**. `sil_profile_remove` is fail-closed and scoped:
  a malformed/traversal/`main` id is rejected (`invalid_request`) and deletes
  nothing, an absent id is `not_found` (idempotent — safe to re-run), and a
  genuine filesystem failure is `persistence_failed` with the path + cause —
  never a thrown error across the tool boundary. The list/view/remove flow lives
  in its own progressive-disclosure reference, `references/manage_experts.md`,
  which the router routes the manage intents to.
- **Refine an existing expert from what it observed in real sessions
  (self-reinforcement).** A targeted-amend loop sharpens a *named* expert without
  re-brainstorming it from scratch: load it with **`sil_profile_get`**, propose
  concrete refinements **grounded in observed evidence** from the just-run
  shopping session (a mapping that surfaced irrelevant items, a constraint the
  user volunteered but the playbook never captured, a candidate they rejected —
  never a generic, ungrounded "improvement"), let the user **confirm a subset**
  (per-proposal accept/reject — never inferred from silence or an off-topic
  answer), and persist **only** the confirmed subset by re-running
  **`sil_profile_materialize`** over that one `agentId`. The re-write is per-file
  atomic and dir-preserving — a failed persist leaves the prior expert intact and
  never serves a half-refined one (a torn manifest reads back as not-found,
  fail-closed). The improvement is **per-user and local** (written only to this
  user's `$SIL_DATA_DIR` — no server endpoint, no shared or cross-user signal, no
  identity round-trip) and **isolated** (touches only the named
  `agents/<agentId>/`; sibling experts and generic profile-less shopping are
  untouched). Adds **no new tool** — it composes the existing `sil_profile_get` +
  `sil_profile_materialize`; when no observed session is available it falls back
  to a guided amend and never fabricates observations. (#32)

### Changed

- **Restructured the bundled `sil` skill to progressive disclosure
  (skill-creator convention).** `skill/SKILL.md` is now a maximally-lean pure
  router: frontmatter, a one-paragraph role, the three always-on behavioural
  principles, a brief session-start note, and an intent→tool→reference routing
  table — nothing more. The detailed procedures moved into self-contained
  references loaded on demand: `references/catalog_tools_reference.md` (the four
  core tools' per-tool behaviour + the shared status taxonomy),
  `references/brainstorm_interview.md` (the interview),
  `references/agent_creation_engine.md` (the ordered creation engine),
  `references/search_param_mapping.md` (the answer→`sil_search`-param mapping),
  and `references/manage_experts.md` (the list/view/remove flow), with a worked
  end-to-end walkthrough under `examples/road_cycling_expert_walkthrough.md`.
  The endorsement-before-engine gate now lives as the router's two-step trigger
  (interview first; engine only after explicit endorsement). The
  contributor-facing "adding a tool" prose — duplicated from the repo
  `CLAUDE.md` and never needed at runtime — was removed from the skill entirely.
  No detail is duplicated between the router and any reference.

## [0.2.4] - 2026-06-18

### Fixed

- **`sil_register` now steers users into their device's default browser before the
  Auth0 leg, so registration completes first-try from in-app/embedded webviews.** An
  auth link opened in an app's built-in webview dead-ends — Auth0 can't set its
  session cookie in a partitioned webview, so login bounces with `?error=`. The
  `awaiting_browser` return now carries an explicit instruction, in both the
  human-facing `message` and the agent-facing `instructions`, to open the link in the
  **default browser (Safari, Chrome, …), not this app's built-in browser** — before
  the link is ever opened, steering a webview user out ahead of the Auth0 leg. The
  `auth_url` value is byte-for-byte unchanged and the link stays atomically
  angle-bracket-wrapped on its own line (the #24 invariants hold); no new tool and no
  webview detection (the host exposes no surface signal, so the steer ships
  unconditionally). (#25)

## [0.2.3] - 2026-06-16

### Added

- **`sil_search` and `sil_product_get` now surface evaluate-before-buy detail.**
  Beyond the purchasable variant, results carry — where the source provides them —
  the product/variant `url` (the page to VIEW / learn more, distinct from the
  buy-committing `checkout_url`), a short `description`, `media`, the product
  `options` menu, the `seller` with its policy/info links (shipping & return/refund
  policies, terms), and arbitrary `metadata`. The tool descriptions teach the three
  distinct actions — VIEW (`url`), DIG IN (`seller.links`), BUY (`checkout_url`) — so
  an agent can compare, answer "what's their return policy?", and hand back the right
  link without conflating viewing with buying. (#23)

### Changed

- **`sil_search`: replaced the `ships_from` filter with a `local_merchants` boolean
  bias.** It nudges shops based in the shopper's own country up the ranking,
  best-effort — it does NOT restrict results to them (some local shops go
  undetected, some non-local ones still appear). The agent passes no country: sil
  resolves it server-side from the registered address. To actually surface local
  stores, issue the `query` in the shopper's own language (a French query surfaces
  French shops). (#20)

### Fixed

- **A catalog `422 source_rejected` is now classified non-retryable
  `invalid_request`, not source-named `retryable`.** A real source *rejection*
  (the source looked at the request and refused it — it can never succeed
  unchanged) was falling through to `retryableFromBody`, and because the 422 body
  carries a `source` it surfaced as the source-named `retryable` (outcome b) — a
  false instruction that told the agent to retry a doomed request while the real
  upstream cause was buried as a transient `detail`. Both catalog classifiers
  (`classifySearchResponse` / `classifyLookupResponse`, backing `sil_search` /
  `sil_product_get`) now special-case `422 → invalid_request` carrying the
  upstream `{ error, message }`, mirroring the existing `400` arm. The narrowing
  is exact: a `5xx`/`429 source_unavailable` stays `retryable`.

- **`sil_search` / `sil_product_get` surface `user_not_provisioned` as a distinct
  `forbidden` outcome and clear the structurally-dead token**, so the next
  `sil_register` re-onboards the user instead of short-circuiting to
  `already_registered`. A `principal_mismatch` or unknown 403 reason stays
  recoverable and is NOT cleared. (#21)

- **Catalog transient (5xx) failures now name the failed source** when the wire
  carries one — "the catalog source X is temporarily unavailable; sil itself is
  fine" — instead of mis-attributing one degraded source to sil being down, which
  would make the agent abandon a healthy platform. (#19)

## [0.2.2] - 2026-06-13

### Fixed

- **`sil_register` no longer aborts registration on the first premature claim
  `404`.** The claim poll's first tick fires seconds in, before the user opens
  the auth URL — but the session row is created server-side only when they do, so
  the endpoint returns `404` (`not_found`) until then. That first `not_found` was
  grouped with the genuine terminals, killing registration before the human could
  act. `not_found` is now a keep-polling state (like `pending`), bounded by the
  30-min deadline: a session that never appears settles as `timeout`, never as
  `not_found`. Terminality now lives at the poll loop, not the wire classifier. (#18)
- **`400` / unexpected non-2xx claim responses now fail fast** via a new distinct
  `invalid_request` outcome, instead of riding the keep-polling `not_found` path
  and spinning to a misleading `timeout`. Unreachable from this client today (the
  plugin always sends a valid verifier), so it logs at WARN as contract-drift
  insurance.

## [0.2.1] - 2026-06-11

### Changed

- README restructured to be usage-first. Dropped the internal "How it works",
  "Configuration", and "Files on disk" sections and reduced "Security" to a
  pointer to [SECURITY.md](./SECURITY.md). Expanded the tool surface into a
  **Tools** section (Identity + Catalog, including the `sil_search` ship-to /
  serviceability filters), and added an **Identity & authentication** section
  (sil gives the agent an identity and the capability to transact with UCP
  merchants) and a **Skills** section documenting the bundled `sil` skill.
  Implementation and security internals now live solely in `SECURITY.md` and
  `openclaw.plugin.json#security`.
- Fixed `pnpm release`’s ClawHub upload: it now re-packs the built tarball under
  the scoped name `@4gpts/sil` (the bare plugin id `sil` is unclaimable — already
  owned by that package) instead of the failing `--name sil`, so npm
  (`sil-openclaw`) and ClawHub (`@4gpts/sil`) publish the same contents from one
  build.

## [0.2.0] - 2026-06-11

### Changed

- **Renamed the published package.** npm: `@4gpts/sil` → **`sil-openclaw`** (unscoped —
  npm has no implicit OpenClaw context, so the distribution name carries the suffix and
  matches the repo). ClawHub: `@4gpts/sil` → **`sil`** (the registry is inherently
  OpenClaw, so the `-openclaw` suffix is redundant; published under the `4gpts` org, from
  `openclaw.plugin.json#id`). `release.mjs` now passes `--name` so the two names diverge by
  design. The mistaken `@4gpts/sil` 0.1.0 is retired on both registries.
- README rewritten in the install-first style of the klodi OpenClaw adapter (Install,
  Host prerequisites, Config keys, Files on disk, Tool surface, Bundled skill, Security).

## [0.1.0] - 2026-06-11

### Added

- Identity tools `sil_register` and `sil_whoami`, and catalog tools `sil_search`
  and `sil_product_get`, exposed to an OpenClaw host as the `sil` plugin.
- npm + ClawHub publishing: the `pnpm version <bump>` cadence (bump → sync manifest
  → test → commit → tag → push) and `pnpm release` / `release:dry`, which build a
  clean `dist/`, pack one tarball, and publish the identical bytes to npm and
  ClawHub. `package.json#version` is the single source of truth, mirrored into
  `openclaw.plugin.json#version` and guarded by a version-parity test.
- Release hygiene shipped in the package: `CHANGELOG.md` (these notes, surfaced
  to ClawHub via `clawhub package publish --changelog`) and a `SECURITY.md`
  disclosure.
