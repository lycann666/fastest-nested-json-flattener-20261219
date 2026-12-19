import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const NEEDS_QUOTE = /[",\n\r]/;
const QUOTE = /"/g;

function esc(s) {
  return NEEDS_QUOTE.test(s) ? '"' + s.replace(QUOTE, '""') + '"' : s;
}

// Path-tree node: c = children map (null-prototype, key -> node),
// n = dotted column name (built once), i = sorted column index,
// l = 1 once the node has been seen as a leaf (a column).
function makeNode(name) {
  return { c: Object.create(null), n: name, i: 0, l: 0 };
}

const root = makeNode('');
const leafNodes = [];
const cells = []; // flat [node, escapedCell, node, escapedCell, ...]
const rowStarts = []; // index into cells where each row begins

function walk(obj, node) {
  const children = node.c;
  for (const k in obj) {
    let child = children[k];
    if (child === undefined) {
      child = makeNode(node === root ? k : node.n + '.' + k);
      children[k] = child;
    }
    const v = obj[k];
    if (v !== null && typeof v === 'object') {
      if (Array.isArray(v)) {
        if (!child.l) { child.l = 1; leafNodes.push(child); }
        // JSON.stringify output can only need quoting for ',' or '"'
        // (LF/CR are escaped), so two indexOf checks suffice.
        const s = JSON.stringify(v);
        cells.push(child, (s.indexOf(',') < 0 && s.indexOf('"') < 0)
          ? s : '"' + s.replace(QUOTE, '""') + '"');
      } else {
        walk(v, child);
      }
    } else if (v === null || v === '') {
      // Empty cell: only the column must exist.
      if (!child.l) { child.l = 1; leafNodes.push(child); }
    } else {
      if (!child.l) { child.l = 1; leafNodes.push(child); }
      cells.push(child, typeof v === 'string' ? esc(v) : '' + v);
    }
  }
}

const file = readdirSync('/input')[0];
const rows = JSON.parse(readFileSync('/input/' + file, 'utf8'));
for (let r = 0; r < rows.length; r++) {
  rowStarts.push(cells.length);
  walk(rows[r], root);
}
rowStarts.push(cells.length);

// Unique column names, JavaScript default sort (UTF-16 code units).
const nameSeen = Object.create(null);
const names = [];
for (let i = 0; i < leafNodes.length; i++) {
  const n = leafNodes[i].n;
  if (nameSeen[n] === undefined) {
    nameSeen[n] = 1;
    names.push(n);
  }
}
names.sort();
const colIndex = Object.create(null);
for (let i = 0; i < names.length; i++) colIndex[names[i]] = i;
for (let i = 0; i < leafNodes.length; i++) {
  const node = leafNodes[i];
  node.i = colIndex[node.n];
}

const ncol = names.length;
const header = new Array(ncol);
for (let i = 0; i < ncol; i++) header[i] = esc(names[i]);

const parts = [header.join(','), '\n'];
const avgCells = rows.length > 0 ? cells.length / 2 / rows.length : 0;
if (ncol > 3 * avgCells) {
  // Wide and sparse: emit comma runs between the row's cells instead of
  // filling and joining an array of mostly empty strings. Cells are
  // insertion-sorted by column index in place (few per row).
  const runs = [''];
  for (let i = 1; i <= ncol; i++) runs.push(runs[i - 1] + ',');
  for (let r = 0; r < rows.length; r++) {
    const start = rowStarts[r];
    const end = rowStarts[r + 1];
    for (let j = start + 2; j < end; j += 2) {
      const node = cells[j];
      const val = cells[j + 1];
      const idx = node.i;
      let m = j - 2;
      while (m >= start && cells[m].i > idx) {
        cells[m + 2] = cells[m];
        cells[m + 3] = cells[m + 1];
        m -= 2;
      }
      cells[m + 2] = node;
      cells[m + 3] = val;
    }
    let prev = -1;
    for (let j = start; j < end; j += 2) {
      const idx = cells[j].i;
      // commas before this cell: idx for the first, idx - prev between cells
      parts.push(runs[prev < 0 ? idx : idx - prev], cells[j + 1]);
      prev = idx;
    }
    // trailing commas after the last cell (or all of them for an empty row)
    parts.push(runs[prev < 0 ? (ncol > 0 ? ncol - 1 : 0) : ncol - 1 - prev], '\n');
  }
} else {
  // Dense: fill a reusable row array and join it.
  const row = new Array(ncol);
  for (let r = 0; r < rows.length; r++) {
    row.fill('');
    const end = rowStarts[r + 1];
    for (let j = rowStarts[r]; j < end; j += 2) {
      row[cells[j].i] = cells[j + 1];
    }
    parts.push(row.join(','), '\n');
  }
}

writeFileSync('/output/' + file.slice(0, -3) + '.out', parts.join(''));
