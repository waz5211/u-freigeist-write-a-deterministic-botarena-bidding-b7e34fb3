// Calm Capacity Bidder — deterministic BotArena bidding strategy.
//
// Idea: bid whenever a legal bid exists (size fits capacity and some
// integer sits above cost 3*size and at or below the ceiling), because
// passing on a winnable order only hands it away. The bid is cost plus
// a margin: the margin takes a fraction of the ceiling headroom, and
// that fraction grows when remaining capacity is scarce relative to
// the orders still to come (be picky, charge more for the last slots)
// and shrinks when capacity is plentiful (bid lean, win volume).
// Seat 1 wins ties, so from seat 2 we shave one unit off when that
// stays legal — a tie is a loss there anyway, so the shaved bid is
// strictly better. Everything is clamped into [3*size + 1, ceiling].
// No randomness, no clock: same input, same output, every run.

import * as fs from "node:fs";
import * as path from "node:path";

function decide(order, size, ceiling, capacity, seat) {
  const cost = 3 * size;
  const lo = cost + 1;
  if (size > capacity) return "pass";
  if (lo > ceiling) return "pass";

  const headroom = ceiling - lo;
  const ordersLeft = Math.max(0, 30 - order);

  // Capacity per remaining order: near 0 means the last slots are
  // precious; large means we can afford to win cheaply.
  const slack = capacity / (ordersLeft + 1);
  let frac;
  if (slack <= 0.25) frac = 0.8;
  else if (slack <= 0.5) frac = 0.65;
  else if (slack <= 1) frac = 0.5;
  else if (slack <= 2) frac = 0.38;
  else if (slack <= 4) frac = 0.28;
  // Capacity far exceeds what the remaining orders can absorb, so
  // unused slots will expire worthless: shave the bid closer to cost
  // to win more cheap orders instead of holding out for margin.
  else if (slack <= 8) frac = 0.18;
  else frac = 0.12;

  // Late in the game unused capacity expires worthless, so lean
  // cheaper to convert it rather than holding out for a high margin.
  if (ordersLeft <= 2) frac *= 0.6;
  else if (ordersLeft <= 5) frac *= 0.85;

  // Bigger orders tie up more capacity, so ask a little more for them.
  frac += 0.03 * (size - 1);
  if (frac > 0.9) frac = 0.9;

  let bid = lo + Math.round(headroom * frac);
  if (seat === 2 && bid - 1 >= lo) bid -= 1;
  if (bid < lo) bid = lo;
  if (bid > ceiling) bid = ceiling;
  return String(bid);
}

function solve(text) {
  const lines = String(text).split(/\r?\n/);
  let n = parseInt((lines[0] || "").trim(), 10);
  if (!Number.isFinite(n) || n < 0) n = 0;
  const out = [];
  for (let i = 0; i < n; i++) {
    const raw = (lines[i + 1] || "").trim();
    const parts = raw.split(/\s+/).map((p) => Number(p));
    if (
      parts.length < 5 ||
      parts.some((p) => !Number.isFinite(p) || !Number.isInteger(p))
    ) {
      out.push("pass");
      continue;
    }
    const [order, size, ceiling, capacity, seat] = parts;
    if (size < 1 || ceiling < 1 || capacity < 0) {
      out.push("pass");
      continue;
    }
    out.push(decide(order, size, ceiling, capacity, seat));
  }
  return out.join("\n") + (out.length ? "\n" : "");
}

function main() {
  let inPath = null;
  let outPath = null;
  try {
    if (fs.existsSync("/input")) {
      const files = fs
        .readdirSync("/input")
        .filter((f) => f.endsWith(".in"))
        .sort();
      if (files.length > 0) {
        inPath = path.join("/input", files[0]);
        const id = files[0].slice(0, -3);
        outPath = path.join("/output", id + ".out");
      }
    }
  } catch (e) {
    inPath = null;
    outPath = null;
  }
  if (!inPath && process.argv[2]) {
    inPath = process.argv[2];
    outPath = process.argv[3] || null;
  }
  if (!inPath) return;
  const text = fs.readFileSync(inPath, "utf8");
  const result = solve(text);
  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, result);
  } else {
    process.stdout.write(result);
  }
}

main();
