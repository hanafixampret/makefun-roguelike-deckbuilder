// Emberfall Reliquary — heroes, the card pool, relics and potions.
// A card is data: the combat engine in game.js reads `fx` and applies it.
// fx keys: dmg, hits, block, draw, energy, kindling (burn stacks), vuln, weak,
// strength, dexterity, heal, gold, exhaust (card leaves the fight), aoe via target.

export const HEROES = [
  {
    id: "keeper", name: "Lantern Keeper", icon: "🏮", hp: 72, energy: 3,
    blurb: "Balanced prayers and honest steel. The lantern never goes out.",
    relic: "lantern", deck: ["strike", "strike", "strike", "strike", "guard", "guard", "guard", "ember", "prayer", "sweep"],
  },
  {
    id: "bellringer", name: "Bellringer", icon: "🔔", hp: 64, energy: 3,
    blurb: "Every third card rings the bell — hers rings twice as loud.",
    relic: "clapper", deck: ["strike", "strike", "strike", "guard", "guard", "guard", "chime", "chime", "peal", "prayer"],
  },
  {
    id: "alchemist", name: "Soot Alchemist", icon: "⚗️", hp: 66, energy: 3,
    blurb: "Kindling is a promise: everything she touches eventually burns.",
    relic: "flask", deck: ["strike", "strike", "strike", "guard", "guard", "ember", "ember", "kindle", "prayer", "sootbomb"],
  },
];

export const CARDS = {
  strike:    { name: "Lantern Strike", cost: 1, type: "attack", rarity: "starter", target: "enemy", icon: "🗡️", fx: { dmg: 6 }, up: { dmg: 9 } },
  guard:     { name: "Candle Guard", cost: 1, type: "skill", rarity: "starter", target: "self", icon: "🛡️", fx: { block: 5 }, up: { block: 8 } },
  ember:     { name: "Throw Ember", cost: 1, type: "attack", rarity: "starter", target: "enemy", icon: "🔥", fx: { dmg: 4, kindling: 2 }, up: { dmg: 6, kindling: 3 } },
  prayer:    { name: "Murmured Prayer", cost: 1, type: "skill", rarity: "starter", target: "self", icon: "🙏", fx: { draw: 2 }, up: { draw: 3 } },
  sweep:     { name: "Broom Sweep", cost: 1, type: "attack", rarity: "starter", target: "all", icon: "🧹", fx: { dmg: 4 }, up: { dmg: 6 } },
  chime:     { name: "Quick Chime", cost: 0, type: "attack", rarity: "starter", target: "enemy", icon: "🎐", fx: { dmg: 3 }, up: { dmg: 5 } },
  peal:      { name: "Deep Peal", cost: 2, type: "attack", rarity: "starter", target: "all", icon: "🔔", fx: { dmg: 7, weak: 1 }, up: { dmg: 10, weak: 1 } },
  kindle:    { name: "Kindle", cost: 1, type: "skill", rarity: "starter", target: "enemy", icon: "🪵", fx: { kindling: 4 }, up: { kindling: 6 } },
  sootbomb:  { name: "Soot Bomb", cost: 1, type: "attack", rarity: "starter", target: "all", icon: "💣", fx: { dmg: 3, kindling: 2 }, up: { dmg: 4, kindling: 3 } },

  cleave:    { name: "Reliquary Cleave", cost: 2, type: "attack", rarity: "common", target: "enemy", icon: "🪓", fx: { dmg: 13 }, up: { dmg: 17 } },
  flurry:    { name: "Moth Flurry", cost: 1, type: "attack", rarity: "common", target: "enemy", icon: "🦋", fx: { dmg: 3, hits: 3 }, up: { dmg: 4, hits: 3 } },
  brace:     { name: "Iron Brace", cost: 2, type: "skill", rarity: "common", target: "self", icon: "🧱", fx: { block: 12 }, up: { block: 16 } },
  sidestep:  { name: "Pew Sidestep", cost: 0, type: "skill", rarity: "common", target: "self", icon: "💨", fx: { block: 4 }, up: { block: 6 } },
  expose:    { name: "Expose the Crack", cost: 1, type: "skill", rarity: "common", target: "enemy", icon: "🎯", fx: { vuln: 2 }, up: { vuln: 3 } },
  hush:      { name: "Hush", cost: 1, type: "skill", rarity: "common", target: "enemy", icon: "🤫", fx: { weak: 2 }, up: { weak: 3 } },
  oil:       { name: "Lamp Oil", cost: 0, type: "skill", rarity: "common", target: "self", icon: "🪔", fx: { energy: 1, exhaust: true }, up: { energy: 2, exhaust: true } },
  bandage:   { name: "Wax Bandage", cost: 1, type: "skill", rarity: "common", target: "self", icon: "🩹", fx: { heal: 4, exhaust: true }, up: { heal: 7, exhaust: true } },
  tithe:     { name: "Golden Tithe", cost: 1, type: "attack", rarity: "common", target: "enemy", icon: "🪙", fx: { dmg: 7, gold: 6 }, up: { dmg: 10, gold: 9 } },
  psalm:     { name: "Psalm of Steps", cost: 1, type: "skill", rarity: "common", target: "self", icon: "📜", fx: { block: 4, draw: 1 }, up: { block: 6, draw: 2 } },

  inferno:   { name: "Chapel Inferno", cost: 2, type: "attack", rarity: "uncommon", target: "all", icon: "🌋", fx: { dmg: 9, kindling: 3 }, up: { dmg: 12, kindling: 4 } },
  backdraft: { name: "Backdraft", cost: 1, type: "attack", rarity: "uncommon", target: "enemy", icon: "🌪️", fx: { dmg: 5, kindlingBonus: 2 }, up: { dmg: 7, kindlingBonus: 3 } },
  aegis:     { name: "Aegis of Ash", cost: 1, type: "power", rarity: "uncommon", target: "self", icon: "♟️", fx: { dexterity: 1 }, up: { dexterity: 2 } },
  sermon:    { name: "Sermon of Coals", cost: 1, type: "power", rarity: "uncommon", target: "self", icon: "📿", fx: { strength: 2 }, up: { strength: 3 } },
  echo:      { name: "Bell Echo", cost: 1, type: "skill", rarity: "uncommon", target: "self", icon: "🔁", fx: { draw: 2, energy: 1, exhaust: true }, up: { draw: 3, energy: 1, exhaust: true } },
  skewer:    { name: "Candle Skewer", cost: 2, type: "attack", rarity: "uncommon", target: "enemy", icon: "📌", fx: { dmg: 10, vuln: 2 }, up: { dmg: 14, vuln: 2 } },
  wall:      { name: "Wall of Pews", cost: 2, type: "skill", rarity: "uncommon", target: "self", icon: "🪑", fx: { block: 10, draw: 1 }, up: { block: 14, draw: 1 } },
  immolate:  { name: "Immolate", cost: 2, type: "attack", rarity: "uncommon", target: "enemy", icon: "☄️", fx: { dmg: 16, selfDmg: 3 }, up: { dmg: 22, selfDmg: 3 } },
  sanctuary: { name: "Sanctuary", cost: 2, type: "skill", rarity: "uncommon", target: "self", icon: "⛪", fx: { block: 8, heal: 5, exhaust: true }, up: { block: 11, heal: 8, exhaust: true } },
  tolling:   { name: "Tolling", cost: 1, type: "power", rarity: "uncommon", target: "self", icon: "🕰️", fx: { bellBonus: 3 }, up: { bellBonus: 5 } },

  judgment:  { name: "Final Judgment", cost: 3, type: "attack", rarity: "rare", target: "all", icon: "⚖️", fx: { dmg: 18, vuln: 1 }, up: { dmg: 24, vuln: 2 } },
  phoenix:   { name: "Phoenix Liturgy", cost: 2, type: "power", rarity: "rare", target: "self", icon: "🕊️", fx: { strength: 2, dexterity: 1, heal: 6 }, up: { strength: 3, dexterity: 2, heal: 9 } },
  avalanche: { name: "Ash Avalanche", cost: 2, type: "attack", rarity: "rare", target: "enemy", icon: "🏔️", fx: { dmg: 4, hits: 5 }, up: { dmg: 5, hits: 5 } },
  eternity:  { name: "Eternal Flame", cost: 1, type: "power", rarity: "rare", target: "self", icon: "♾️", fx: { energyPerTurn: 1 }, up: { energyPerTurn: 1, drawPerTurn: 1 } },
  reaper:    { name: "Reaper's Tithe", cost: 2, type: "attack", rarity: "rare", target: "enemy", icon: "🌑", fx: { dmg: 14, healOnKill: 8 }, up: { dmg: 19, healOnKill: 12 } },
  soot:      { name: "Soot", cost: 1, type: "curse", rarity: "curse", target: "self", icon: "🌫️", fx: { unplayable: true }, up: {} },
};

export const RELICS = {
  lantern:  { name: "Everlit Lantern", icon: "🏮", text: "Start each fight with 6 Block." },
  clapper:  { name: "Iron Clapper", icon: "🔔", text: "The bell rings for +4 damage." },
  flask:    { name: "Soot Flask", icon: "⚗️", text: "Enemies start with 2 Kindling." },
  rosary:   { name: "Wax Rosary", icon: "📿", text: "Heal 4 HP after each fight." },
  thimble:  { name: "Thimble of Dawn", icon: "🌅", text: "Draw +1 card on turn 1." },
  anchor:   { name: "Drowned Anchor", icon: "⚓", text: "+1 Energy on turn 1." },
  mirror:   { name: "Cracked Mirror", icon: "🪞", text: "Start each fight with 1 Strength." },
  kettle:   { name: "Singing Kettle", icon: "🫖", text: "Potions heal 6 extra HP." },
  boot:     { name: "Pilgrim Boot", icon: "🥾", text: "Gain 25 gold now. Shops cost 20% less." },
  heart:    { name: "Ember Heart", icon: "❤️‍🔥", text: "Max HP +10 and heal 10." },
};

export const POTIONS = {
  ember:  { name: "Ember Draught", icon: "🧪", text: "Deal 12 damage to a random enemy.", kind: "damage" },
  tonic:  { name: "Candle Tonic", icon: "🍶", text: "Heal 12 HP.", kind: "heal" },
  swift:  { name: "Swiftwater", icon: "💧", text: "Gain 2 Energy and draw 2.", kind: "swift" },
  iron:   { name: "Ironwine", icon: "🍷", text: "Gain 14 Block.", kind: "block" },
};

/** Card instance: {id, up} — a fresh copy for a deck. */
export function makeCard(id, up = false) { return { id, up }; }

/** Effective numbers for a card instance (upgraded values merged in). */
export function cardFx(card) {
  const def = CARDS[card.id];
  return card.up ? { ...def.fx, ...def.up } : { ...def.fx };
}

/** Human-readable rules text for a card instance, numbers included. */
export function cardText(card) {
  const def = CARDS[card.id];
  const fx = cardFx(card);
  if (fx.unplayable) return "Unplayable. Clogs your hand until the fight ends.";
  const parts = [];
  if (fx.dmg) parts.push(`Deal ${fx.dmg}${fx.hits > 1 ? ` × ${fx.hits}` : ""} damage${def.target === "all" ? " to ALL enemies" : ""}.`);
  if (fx.kindlingBonus) parts.push(`+${fx.kindlingBonus} damage per Kindling on the target.`);
  if (fx.kindling) parts.push(`Apply ${fx.kindling} Kindling${def.target === "all" ? " to ALL" : ""}.`);
  if (fx.block) parts.push(`Gain ${fx.block} Block.`);
  if (fx.vuln) parts.push(`Apply ${fx.vuln} Vulnerable.`);
  if (fx.weak) parts.push(`Apply ${fx.weak} Weak.`);
  if (fx.draw) parts.push(`Draw ${fx.draw} card${fx.draw > 1 ? "s" : ""}.`);
  if (fx.energy) parts.push(`Gain ${fx.energy} Energy.`);
  if (fx.strength) parts.push(`Gain ${fx.strength} Strength.`);
  if (fx.dexterity) parts.push(`Gain ${fx.dexterity} Dexterity.`);
  if (fx.bellBonus) parts.push(`The bell rings for +${fx.bellBonus} damage.`);
  if (fx.energyPerTurn) parts.push(`Gain ${fx.energyPerTurn} Energy each turn.`);
  if (fx.drawPerTurn) parts.push(`Draw ${fx.drawPerTurn} extra card each turn.`);
  if (fx.heal) parts.push(`Heal ${fx.heal} HP.`);
  if (fx.gold) parts.push(`Gain ${fx.gold} gold.`);
  if (fx.selfDmg) parts.push(`Lose ${fx.selfDmg} HP.`);
  if (fx.healOnKill) parts.push(`If this kills, heal ${fx.healOnKill} HP.`);
  if (def.type === "power") parts.push("Power: lasts the fight.");
  if (fx.exhaust) parts.push("Exhaust.");
  return parts.join(" ");
}

/** Draft pool ids by rarity (starter and curse cards are never drafted). */
export function draftPool() {
  return Object.keys(CARDS).filter((id) => ["common", "uncommon", "rare"].includes(CARDS[id].rarity));
}
