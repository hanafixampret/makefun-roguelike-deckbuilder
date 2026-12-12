// Emberfall Reliquary — the chapel's drowned congregation.
// Each enemy cycles a pattern of intents; the intent shown above its head is
// exactly what it will do when you end your turn, so every turn is a puzzle.
// Intent kinds: attack (dmg, hits), defend (block), buff (strength), debuff
// (weak/vuln on you), soot (adds Soot curses to your discard), heal.

export const ENEMIES = {
  acolyte: {
    name: "Drowned Acolyte", icon: "🧟", hp: [24, 30], tier: 1,
    pattern: [
      { kind: "attack", dmg: 7, label: "Strikes for 7" },
      { kind: "attack", dmg: 5, hits: 2, label: "Flails 5 × 2" },
      { kind: "defend", block: 8, label: "Cowls up: +8 Block" },
    ],
  },
  moth: {
    name: "Candle Moth", icon: "🦟", hp: [16, 20], tier: 1,
    pattern: [
      { kind: "attack", dmg: 4, hits: 2, label: "Bites 4 × 2" },
      { kind: "debuff", weak: 1, label: "Wing-dust: you gain Weak" },
      { kind: "attack", dmg: 9, label: "Dives for 9" },
    ],
  },
  gargoyle: {
    name: "Pew Gargoyle", icon: "🗿", hp: [36, 44], tier: 1,
    pattern: [
      { kind: "defend", block: 10, label: "Turns to stone: +10 Block" },
      { kind: "attack", dmg: 12, label: "Slams for 12" },
      { kind: "attack", dmg: 8, label: "Claws for 8" },
    ],
  },
  chorister: {
    name: "Sunken Chorister", icon: "🎤", hp: [28, 34], tier: 2,
    pattern: [
      { kind: "buff", strength: 2, label: "Sings: +2 Strength" },
      { kind: "attack", dmg: 8, label: "Shrieks for 8" },
      { kind: "soot", count: 1, label: "Breathes Soot into your deck" },
      { kind: "attack", dmg: 6, hits: 2, label: "Harmonizes 6 × 2" },
    ],
  },
  knight: {
    name: "Rustbound Knight", icon: "♞", hp: [48, 56], tier: 2,
    pattern: [
      { kind: "attack", dmg: 11, label: "Rusty blade for 11" },
      { kind: "defend", block: 12, label: "Raises shield: +12 Block" },
      { kind: "attack", dmg: 7, hits: 2, label: "Double cut 7 × 2" },
      { kind: "debuff", vuln: 1, label: "Marks you: Vulnerable" },
    ],
  },
  widow: {
    name: "Ash Widow", icon: "🕷️", hp: [34, 40], tier: 2,
    pattern: [
      { kind: "soot", count: 1, label: "Weaves Soot into your deck" },
      { kind: "attack", dmg: 10, label: "Fangs for 10" },
      { kind: "heal", amount: 8, label: "Drinks ash: heals 8" },
      { kind: "attack", dmg: 5, hits: 3, label: "Skitters 5 × 3" },
    ],
  },
  abbot: {
    name: "The Hollow Abbot", icon: "👑", hp: [78, 86], tier: 3, elite: true,
    pattern: [
      { kind: "buff", strength: 2, label: "Blesses himself: +2 Strength" },
      { kind: "attack", dmg: 14, label: "Censer swing for 14" },
      { kind: "soot", count: 2, label: "Fills your deck with Soot ×2" },
      { kind: "attack", dmg: 8, hits: 2, label: "Two tolls 8 × 2" },
      { kind: "defend", block: 16, label: "Vestments: +16 Block" },
    ],
  },
  bell: {
    name: "THE DROWNED BELL", icon: "🛎️", hp: [128, 138], tier: 3, boss: true,
    pattern: [
      { kind: "attack", dmg: 13, label: "TOLLS for 13" },
      { kind: "debuff", weak: 1, vuln: 1, label: "Deafening: Weak + Vulnerable" },
      { kind: "attack", dmg: 7, hits: 3, label: "Three tolls 7 × 3" },
      { kind: "buff", strength: 3, label: "Resonates: +3 Strength" },
      { kind: "attack", dmg: 20, label: "FINAL TOLL for 20" },
      { kind: "defend", block: 20, label: "Sinks: +20 Block" },
    ],
  },
};

/** Encounter tables by floor band; each entry is a list of enemy ids. */
export const ENCOUNTERS = {
  early: [["acolyte"], ["moth", "moth"], ["acolyte", "moth"], ["gargoyle"]],
  mid: [["acolyte", "acolyte"], ["chorister", "moth"], ["knight"], ["widow"], ["gargoyle", "moth"], ["chorister", "acolyte"]],
  late: [["knight", "chorister"], ["widow", "acolyte"], ["knight", "moth", "moth"], ["chorister", "chorister"], ["widow", "gargoyle"]],
  elite: [["abbot"], ["knight", "widow"], ["abbot", "moth"]],
  boss: [["bell"]],
};

/** Pick an encounter for a room type and floor (1-based) with the run RNG. */
export function pickEncounter(roomType, floor, rng) {
  if (roomType === "boss") return ENCOUNTERS.boss[0];
  if (roomType === "elite") return rng.pick(ENCOUNTERS.elite);
  const band = floor <= 2 ? ENCOUNTERS.early : floor <= 5 ? ENCOUNTERS.mid : ENCOUNTERS.late;
  return rng.pick(band);
}

/** Intent icon shown above an enemy's head. */
export function intentIcon(intent) {
  return { attack: "⚔️", defend: "🛡️", buff: "⬆️", debuff: "⬇️", soot: "🌫️", heal: "💚" }[intent.kind] || "❓";
}
