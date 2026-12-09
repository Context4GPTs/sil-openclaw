# Where these thirty-two files come from

Copied verbatim from `sil-services` `packages/schemas/schema/`, commit
`d5c6d5b2` (`iter/studio-tells-you-when/5`). One request and one response artifact per
sil-api route a tool calls (`shopping_watchlist` calls three), plus `sil-whoami-*`; each is
`JSON.stringify` of the TypeBox object the API serialises against.

**Re-copy, never hand-edit.** A local edit is drift the moment the sibling moves, and the
plugin registers these bytes as each tool's `parameters` — an edited artifact is a
contract the API never agreed to.

```sh
S=<sil-services>/packages/schemas/schema; rm schema/*.schema.json \
  && cp $S/shopping-*.schema.json $S/sil-whoami-*.schema.json schema/
```

Byte-identity against the sibling is graded by sil-stage, not here.
