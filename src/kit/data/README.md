# data: derived figures, validation, diff
Every figure on screen is computed from the dataset, never typed.

**Derived values** (`derive.ts`, pure, `decimals` always explicit, half away from zero): `difference(a,b,d)`, `percentChange(from,to,d)` (null if from is 0), `total(values,d)`, `share(part,whole,d)` (null if whole is 0), `rankOf(value,values,order,ties)` (ties `min` | `dense` | `max`), `roundedShares(values,d)` (adds up to exactly 100), `roundTo`, `decimalsOf`.

**In a project**, a scene `bind` value can be a derived call; arguments are `dataset.path`, numbers or nested calls:
`"change": "pct(rent.before, rent.after, 1)"`, `diff(a.x, b.y, 0)`, `total(rent.rows, 0)`, `share(rent.rows.0.value, total(rent.rows, 0), 0)`, `rank(rent.rows.2.value, rent.rows)`. A list argument is numbers or rows with a numeric `value`. Zero base or unknown value fails the project check with the scene field.

**Validation** (`figures.ts`, `npm run kit:figures-check -- --root <dir>`): for datasets with `rows: [{label, value, rank?, share?, display?}]`, checks `total` = sum of values, `rank` matches values (`rankTies`: min default), `share` adds to 100, one rounding style (`decimals`, `shareDecimals`, uniform `display` strings), `asOf` (YYYY-MM-DD) and `source` present (or the manifest's retrievedDate / sourceName). Each failure prints `dataset <id>, field <path>`.

**Diff**: `npm run kit:data-diff -- old.json new.json [--id <dataset>] [--project video.project.json] [--json]` lists every changed figure (old -> new, delta, percent), the scenes that read it (slices and derived calls included) and the scene fields whose on-screen value moved.
