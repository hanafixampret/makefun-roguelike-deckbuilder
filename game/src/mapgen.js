// Emberfall Reliquary — the branching room map and the seeded RNG.
// A run is 8 floors: you enter at the bottom, choose one glowing room per
// floor along the connecting paths, and the Drowned Bell waits at the top.

/** Small deterministic RNG (mulberry32) so a seed replays the same chapel. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    shuffle(arr) {
      const a2 = [...arr];
      for (let i = a2.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a2[i], a2[j]] = [a2[j], a2[i]];
      }
      return a2;
    },
  };
}

/** Hash any typed seed text into a number. */
export function seedFromText(text) {
  let h = 2166136261;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const ROOM_META = {
  battle:   { icon: "⚔️", name: "Battle",   hint: "Fight the congregation. Draft a card." },
  elite:    { icon: "💀", name: "Elite",    hint: "A harder fight. Win a relic." },
  rest:     { icon: "🕯️", name: "Rest",     hint: "Heal, or upgrade a card." },
  shop:     { icon: "🪙", name: "Shop",     hint: "Spend gold on cards and relics." },
  event:    { icon: "❓", name: "Event",    hint: "Something stirs in the dark." },
  treasure: { icon: "🧰", name: "Treasure", hint: "A reliquary, unguarded." },
  boss:     { icon: "🛎️", name: "The Drowned Bell", hint: "Ring it, or be rung." },
};

const FLOOR_TYPES = [
  ["battle", "battle", "battle"],
  ["battle", "event", "battle", "shop"],
  ["battle", "elite", "rest", "battle"],
  ["event", "battle", "treasure", "battle"],
  ["battle", "shop", "elite", "rest"],
  ["elite", "battle", "event", "battle"],
  ["rest", "rest", "shop"],
  ["boss"],
];

/**
 * Build the map: floors[f] is a row of nodes {id, floor, col, type, next[]}.
 * Every node links to 1–2 nodes on the floor above (nearby columns), and every
 * node above is reachable from at least one below, so no room is a dead end
 * and the boss is always reachable.
 */
export function buildMap(rng) {
  const floors = FLOOR_TYPES.map((types, f) =>
    rng.shuffle(types).map((type, col) => ({ id: `${f}-${col}`, floor: f, col, type, next: [], done: false })),
  );
  for (let f = 0; f < floors.length - 1; f++) {
    const row = floors[f], above = floors[f + 1];
    for (const node of row) {
      const near = above.filter((n) => Math.abs(n.col - node.col) <= 1);
      const first = rng.pick(near.length ? near : above);
      node.next.push(first.id);
      if (above.length > 1 && rng.chance(0.45)) {
        const second = rng.pick(above.filter((n) => n.id !== first.id && Math.abs(n.col - node.col) <= 1));
        if (second) node.next.push(second.id);
      }
    }
    // Guarantee reachability: any unlinked node above gets a parent below.
    for (const up of above) {
      if (!row.some((n) => n.next.includes(up.id))) {
        const parent = row.reduce((best, n) => (Math.abs(n.col - up.col) < Math.abs(best.col - up.col) ? n : best), row[0]);
        parent.next.push(up.id);
      }
    }
  }
  return floors;
}

/** Flat lookup of every node by id. */
export function nodeIndex(floors) {
  const map = new Map();
  for (const row of floors) for (const node of row) map.set(node.id, node);
  return map;
}
