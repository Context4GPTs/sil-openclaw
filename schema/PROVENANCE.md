# Where these twenty-nine files come from

Copied verbatim from `sil-services` `packages/schemas/schema/`, commit
`bed4de36`. One request and one response artifact per `shopping_*` tool, plus
`sil-whoami-*` and `sil-refusal`, the refusal every tool shares; each is
`JSON.stringify` of the TypeBox object the API serialises against.

**Re-copy, never hand-edit.** A local edit is drift the moment the sibling moves, and the
plugin registers these bytes as each tool's `parameters` — an edited artifact is a
contract the API never agreed to.

```sh
S=<sil-services>/packages/schemas/schema; rm schema/*.schema.json \
  && cp $S/shopping-*.schema.json $S/sil-*.schema.json schema/
```

Byte-identity against the sibling is graded by sil-stage, not here.
