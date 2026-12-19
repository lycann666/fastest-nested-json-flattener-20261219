# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/lycann666/fastest-nested-json-flattener-20261219/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/lycann666/fastest-nested-json-flattener-20261219/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Flattens a JSON array of nested objects into dotted-column CSV, as fast as
possible in Node.js (standard library only, no network).

## How it runs

The entry point is `main.ts`, a one-line `import './main.mjs';` shim (the
fastest measured pattern for this runtime). Each run reads the single file in
`/input/<id>.in` and writes `/output/<id>.out`:

```sh
node main.ts
```

## Approach

- **One `JSON.parse`** over the whole input file. A hand-written scanner was
  measured slower, so the native parser does the decoding (escapes, numbers,
  surrogate pairs all come out exactly as specified).
- **Path-tree interning.** Every distinct key path gets one node in a tree
  whose children live in null-prototype objects (so `__proto__`,
  `constructor`, etc. are ordinary keys). The dotted column name is built
  once when a node is created, never concatenated per cell. A dotted key
  (`"a.b"`) and the nested path (`a` → `b`) are different nodes that share
  one column name, and therefore one column index.
- **Flat cell storage.** Non-empty cells are stored as `[node, escapedText]`
  pairs in one array with per-row start offsets. `null` and `""` only
  register their column; they need no cell. Arrays become compact
  `JSON.stringify` text, quoted only when they contain `,` or `"` (the only
  characters in stringify output that can force CSV quoting). Strings are
  quote-checked with a single regex; numbers and booleans use `'' + v`,
  which matches their JSON form.
- **Columns** are the unique leaf names sorted with JavaScript's default
  `sort()` (UTF-16 code-unit order), then each leaf node is stamped with its
  column index through a null-prototype name → index map.
- **Output** is assembled as an array of string parts and written in one
  `writeFileSync`. Wide, sparse tables (many columns, few cells per row)
  emit cached comma runs between a row's cells — insertion-sorted by column
  index — instead of filling and joining a mostly-empty row array; dense
  tables fill and join a reusable row array. Every line, header included,
  ends with LF; fields are quoted only when they contain a comma, a double
  quote, LF, or CR, with inner quotes doubled.

## Correctness

Verified byte-for-byte against all kit examples (including the ~0.8 MB
practice case) and against an independent naive implementation on seeded
random datasets (log-like records, wide-sparse, arrays, deep nesting, text
full of commas/quotes/newlines) plus hand-built edge cases: 32-level
nesting, `__proto__`/`constructor` keys, dotted keys colliding with nested
paths, emoji vs U+E000 sort order, `1e+21` / `1e-7` / `-0`, empty input,
rows with no columns, and type-changing keys.

## License

MIT — see [LICENSE](LICENSE).
