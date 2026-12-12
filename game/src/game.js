// Emberfall Reliquary — run state, combat engine, rendering, input and sound.
// You are the Lantern Keeper descending a flooded chapel: choose rooms on a
// branching map, fight with a hand of cards and 3 energy a turn, read every
// enemy's intent, draft new cards, and ring the Drowned Bell on floor 8.
// Signature rules: Kindling (burn stacks that tick and feed fire cards) and
// the Bell (every third card played in a turn tolls damage to all enemies).

import { CARDS, HEROES, RELICS, POTIONS, makeCard, cardFx, cardText, draftPool } from "./cards.js";
import { ENEMIES, pickEncounter, intentIcon } from "./enemies.js";
import { makeRng, seedFromText, buildMap, nodeIndex, ROOM_META } from "./mapgen.js";

const app = document.getElementById("app");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);

let run = null;        // the whole run: hero, deck, map, gold, relics
let combat = null;     // the current fight, or null between rooms
let screen = "title";  // title | map | combat | reward | relic | shop | rest | event | upgrade | remove | end
let pickedHero = "keeper";
let modal = null;      // {title, cards} deck viewer overlay
let logLine = "";
let floaters = [];     // {text, cls, x, y} damage numbers for the next render
let lastHit = null;    // enemy index to shake
let muted = false;
let audio = null;

/* ---------------- sound (synthesised, no files) ---------------- */
function beep(freq, dur = 0.09, type = "sine", gain = 0.05) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is decoration */ }
}
const sfx = {
  play: () => beep(520, 0.07, "triangle"),
  hit: () => beep(150, 0.12, "sawtooth", 0.06),
  block: () => beep(300, 0.08, "square", 0.03),
  bell: () => { beep(880, 0.5, "sine", 0.07); beep(1320, 0.35, "sine", 0.04); },
  coin: () => beep(990, 0.08, "triangle"),
  hurt: () => beep(110, 0.16, "sawtooth", 0.07),
};

/* ---------------- run setup ---------------- */
function startRun(heroId, seedText) {
  const hero = HEROES.find((h) => h.id === heroId) || HEROES[0];
  const seed = seedText ? seedFromText(seedText) : Math.floor(Math.random() * 1e9);
  const rng = makeRng(seed);
  run = {
    hero, seed, seedText: seedText || String(seed), rng,
    hp: hero.hp, maxHp: hero.hp, gold: 60,
    deck: hero.deck.map((id) => makeCard(id)),
    relics: [hero.relic], potions: ["tonic"],
    floors: buildMap(rng), here: null, floor: 0,
    stats: { kills: 0, cards: 0, turns: 0, rooms: 0 },
    won: false,
  };
  combat = null;
  screen = "map";
  logLine = "The chapel floods below you. Choose your first room.";
}

function hasRelic(id) { return run.relics.includes(id); }
function nodes() { return nodeIndex(run.floors); }
function openNodes() {
  if (!run.here) return run.floors[0].map((n) => n.id);
  return nodes().get(run.here).next;
}

function gainRelic(id) {
  if (hasRelic(id)) { run.gold += 40; return; }
  run.relics.push(id);
  if (id === "heart") { run.maxHp += 10; run.hp = Math.min(run.maxHp, run.hp + 10); }
  if (id === "boot") run.gold += 25;
}
function randomRelicChoices(n) {
  const pool = Object.keys(RELICS).filter((id) => !hasRelic(id));
  return run.rng.shuffle(pool).slice(0, n);
}
function draftChoices(n, rareBoost = 0) {
  const pool = draftPool();
  const out = [];
  while (out.length < n) {
    const roll = run.rng.next();
    const rarity = roll < 0.10 + rareBoost ? "rare" : roll < 0.42 + rareBoost ? "uncommon" : "common";
    const ids = pool.filter((id) => CARDS[id].rarity === rarity && !out.includes(id));
    if (ids.length) out.push(run.rng.pick(ids));
  }
  return out.map((id) => makeCard(id, run.rng.chance(0.18)));
}

/* ---------------- combat engine ---------------- */
function startCombat(roomType, encounterOverride = null) {
  const ids = encounterOverride || pickEncounter(roomType, run.floor, run.rng);
  const enemies = ids.map((id) => {
    const def = ENEMIES[id];
    const hp = run.rng.int(def.hp[0], def.hp[1]) + Math.max(0, run.floor - 3) * 2;
    return {
      defId: id, name: def.name, icon: def.icon, boss: !!def.boss, elite: !!def.elite,
      hp, maxHp: hp, block: 0, strength: 0, kindling: hasRelic("flask") ? 2 : 0,
      vuln: 0, weak: 0, step: run.rng.int(0, def.pattern.length - 1),
    };
  });
  combat = {
    roomType, enemies,
    draw: run.rng.shuffle(run.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], exhaust: [],
    energy: run.hero.energy + (hasRelic("anchor") ? 1 : 0), maxEnergy: run.hero.energy,
    turn: 1, selected: -1, target: 0, playedThisTurn: 0,
    block: hasRelic("lantern") ? 6 : 0,
    strength: hasRelic("mirror") ? 1 : 0, dexterity: 0,
    weak: 0, vuln: 0, bellBonus: 0, energyPerTurn: 0, drawPerTurn: 0,
  };
  drawCards(5 + (hasRelic("thimble") ? 1 : 0));
  screen = "combat";
  logLine = roomType === "boss" ? "THE DROWNED BELL tolls your name." : "Read their intents. Spend your energy well.";
}

function drawCards(n) {
  for (let i = 0; i < n; i++) {
    if (!combat.draw.length) {
      if (!combat.discard.length) return;
      combat.draw = run.rng.shuffle(combat.discard);
      combat.discard = [];
    }
    if (combat.hand.length < 10) combat.hand.push(combat.draw.pop());
  }
}

function intentOf(enemy) { return ENEMIES[enemy.defId].pattern[enemy.step % ENEMIES[enemy.defId].pattern.length]; }
function intentText(enemy) {
  const it = intentOf(enemy);
  if (it.kind === "attack") {
    let dmg = it.dmg + enemy.strength;
    if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
    return `${intentIcon(it)} Attack ${dmg}${it.hits > 1 ? ` × ${it.hits}` : ""}`;
  }
  return `${intentIcon(it)} ${it.label}`;
}
function intentClass(enemy) {
  const k = intentOf(enemy).kind;
  return k === "attack" ? "" : k === "buff" ? "buff" : "calm";
}

function damageEnemy(enemy, raw, ignoreBlock = false) {
  let dmg = raw;
  if (enemy.vuln > 0 && !ignoreBlock) dmg = Math.floor(dmg * 1.5);
  let dealt = dmg;
  if (!ignoreBlock && enemy.block > 0) {
    const absorbed = Math.min(enemy.block, dmg);
    enemy.block -= absorbed; dealt = dmg - absorbed;
  }
  enemy.hp -= dealt;
  return dealt;
}
function damagePlayer(raw) {
  let dmg = raw;
  if (combat.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let dealt = dmg;
  if (combat.block > 0) {
    const absorbed = Math.min(combat.block, dmg);
    combat.block -= absorbed; dealt = dmg - absorbed;
  }
  run.hp -= dealt;
  if (dealt > 0) sfx.hurt();
  return dealt;
}

function bellDamage() { return 4 + (hasRelic("clapper") ? 4 : 0) + combat.bellBonus; }
function ringBell() {
  sfx.bell();
  logLine = `🔔 The bell tolls for ${bellDamage()} to ALL enemies!`;
  for (const e of combat.enemies) if (e.hp > 0) damageEnemy(e, bellDamage());
}

function playCard(handIdx, targetIdx = combat.target) {
  const card = combat.hand[handIdx];
  if (!card) return false;
  const def = CARDS[card.id], fx = cardFx(card);
  if (fx.unplayable || def.cost > combat.energy) return false;
  if (def.target === "enemy" && (!combat.enemies[targetIdx] || combat.enemies[targetIdx].hp <= 0)) {
    targetIdx = combat.enemies.findIndex((e) => e.hp > 0);
    if (targetIdx < 0) return false;
  }
  combat.energy -= def.cost;
  combat.hand.splice(handIdx, 1);
  combat.selected = -1;
  combat.playedThisTurn++;
  run.stats.cards++;
  sfx.play();
  const target = combat.enemies[targetIdx];
  const targets = def.target === "all" ? combat.enemies.filter((e) => e.hp > 0) : target ? [target] : [];
  let killed = false;
  if (fx.dmg) {
    for (const e of targets) {
      for (let h = 0; h < (fx.hits || 1) && e.hp > 0; h++) {
        let dmg = fx.dmg + combat.strength + (fx.kindlingBonus ? fx.kindlingBonus * e.kindling : 0);
        if (combat.weak > 0) dmg = Math.floor(dmg * 0.75);
        const dealt = damageEnemy(e, dmg);
        lastHit = combat.enemies.indexOf(e);
        floaters.push({ text: `-${dealt}`, enemy: lastHit, color: "#ffb84d" });
        sfx.hit();
      }
      if (e.hp <= 0) killed = true;
    }
  }
  for (const e of targets) {
    if (fx.kindling) e.kindling += fx.kindling;
    if (fx.vuln) e.vuln += fx.vuln;
    if (fx.weak) e.weak += fx.weak;
  }
  if (fx.block) { combat.block += fx.block + combat.dexterity; sfx.block(); }
  if (fx.draw) drawCards(fx.draw);
  if (fx.energy) combat.energy += fx.energy;
  if (fx.strength) combat.strength += fx.strength;
  if (fx.dexterity) combat.dexterity += fx.dexterity;
  if (fx.bellBonus) combat.bellBonus += fx.bellBonus;
  if (fx.energyPerTurn) combat.energyPerTurn += fx.energyPerTurn;
  if (fx.drawPerTurn) combat.drawPerTurn += fx.drawPerTurn;
  if (fx.heal) run.hp = Math.min(run.maxHp, run.hp + fx.heal);
  if (fx.gold) { run.gold += fx.gold; sfx.coin(); }
  if (fx.selfDmg) run.hp -= fx.selfDmg;
  if (fx.healOnKill && killed) run.hp = Math.min(run.maxHp, run.hp + fx.healOnKill);
  logLine = `${def.icon} ${def.name}${card.up ? "+" : ""} played.`;
  if (def.type === "power" || fx.exhaust) combat.exhaust.push(card);
  else combat.discard.push(card);
  if (combat.playedThisTurn % 3 === 0) ringBell();
  afterAction();
  return true;
}

function usePotion(idx) {
  const id = run.potions[idx];
  if (!id || screen !== "combat") return;
  run.potions.splice(idx, 1);
  const bonus = hasRelic("kettle") ? 6 : 0;
  if (id === "ember") {
    const alive = combat.enemies.filter((e) => e.hp > 0);
    if (alive.length) { const e = run.rng.pick(alive); damageEnemy(e, 12); lastHit = combat.enemies.indexOf(e); floaters.push({ text: "-12", enemy: lastHit, color: "#ff7a33" }); }
  } else if (id === "tonic") run.hp = Math.min(run.maxHp, run.hp + 12 + bonus);
  else if (id === "swift") { combat.energy += 2; drawCards(2); }
  else if (id === "iron") combat.block += 14;
  logLine = `${POTIONS[id].icon} ${POTIONS[id].name} used.`;
  sfx.play();
  afterAction();
}

function endTurn() {
  if (screen !== "combat") return;
  combat.discard.push(...combat.hand);
  combat.hand = [];
  combat.selected = -1;
  run.stats.turns++;
  // Kindling ticks before the congregation moves.
  for (const e of combat.enemies) {
    if (e.hp > 0 && e.kindling > 0) {
      const dealt = damageEnemy(e, e.kindling, true);
      floaters.push({ text: `🔥-${dealt}`, enemy: combat.enemies.indexOf(e), color: "#ff7a33" });
      e.kindling = Math.max(0, e.kindling - 1);
    }
  }
  if (checkCombatEnd()) return;
  for (const e of combat.enemies) {
    if (e.hp <= 0) continue;
    const it = intentOf(e);
    e.block = 0;
    if (it.kind === "attack") {
      for (let h = 0; h < (it.hits || 1); h++) {
        let dmg = it.dmg + e.strength;
        if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
        const dealt = damagePlayer(dmg);
        floaters.push({ text: dealt > 0 ? `-${dealt}` : "Blocked", hero: true, color: dealt > 0 ? "#e5484d" : "#3ec6b8" });
      }
      logLine = `${e.icon} ${e.name} attacks!`;
    } else if (it.kind === "defend") { e.block += it.block; logLine = `${e.icon} ${e.name} braces.`; }
    else if (it.kind === "buff") { e.strength += it.strength; logLine = `${e.icon} ${e.name} grows stronger.`; }
    else if (it.kind === "debuff") {
      if (it.weak) combat.weak += it.weak;
      if (it.vuln) combat.vuln += it.vuln;
      logLine = `${e.icon} ${e.name} curses you.`;
    } else if (it.kind === "soot") {
      for (let i = 0; i < it.count; i++) combat.discard.push(makeCard("soot"));
      logLine = `${e.icon} ${e.name} fills your deck with Soot.`;
    } else if (it.kind === "heal") { e.hp = Math.min(e.maxHp, e.hp + it.amount); logLine = `${e.icon} ${e.name} heals.`; }
    e.step++;
    if (e.vuln > 0) e.vuln--;
    if (e.weak > 0) e.weak--;
    if (run.hp <= 0) break;
  }
  if (combat.weak > 0) combat.weak--;
  if (combat.vuln > 0) combat.vuln--;
  if (checkCombatEnd()) return;
  combat.turn++;
  combat.block = 0;
  combat.energy = combat.maxEnergy + combat.energyPerTurn;
  combat.playedThisTurn = 0;
  drawCards(5 + combat.drawPerTurn);
  render();
}

function afterAction() {
  if (!checkCombatEnd()) render();
}

/** Returns true when the fight (or the run) just ended. */
function checkCombatEnd() {
  if (run.hp <= 0) {
    run.hp = 0; run.won = false; screen = "end"; saveBest();
    render(); return true;
  }
  if (combat && combat.enemies.every((e) => e.hp <= 0)) {
    run.stats.kills += combat.enemies.length;
    const wasBoss = combat.roomType === "boss";
    const wasElite = combat.roomType === "elite";
    combat = null;
    if (hasRelic("rosary")) run.hp = Math.min(run.maxHp, run.hp + 4);
    if (wasBoss) {
      run.won = true; screen = "end"; saveBest(); sfx.bell();
    } else {
      run.pendingGold = run.rng.int(16, 30) + (wasElite ? 25 : 0) + run.floor * 2;
      run.gold += run.pendingGold;
      run.pendingPotion = run.potions.length < 3 && run.rng.chance(0.35) ? run.rng.pick(Object.keys(POTIONS)) : null;
      if (run.pendingPotion) run.potions.push(run.pendingPotion);
      run.pendingElite = wasElite;
      run.draft = draftChoices(3, wasElite ? 0.12 : 0);
      screen = "reward";
      sfx.coin();
    }
    render();
    return true;
  }
  return false;
}

function saveBest() {
  try {
    const prev = JSON.parse(localStorage.getItem("emberfall-best") || "null");
    const score = run.floor * 100 + run.stats.kills * 25 + (run.won ? 1000 : 0);
    if (!prev || score > prev.score) localStorage.setItem("emberfall-best", JSON.stringify({ score, won: run.won, floor: run.floor }));
  } catch { /* private mode */ }
}

/* ---------------- rooms ---------------- */
function enterRoom(node) {
  run.here = node.id;
  run.floor = node.floor + 1;
  run.stats.rooms++;
  node.done = true;
  if (node.type === "battle" || node.type === "elite" || node.type === "boss") startCombat(node.type);
  else if (node.type === "rest") screen = "rest";
  else if (node.type === "shop") { run.shop = makeShop(); screen = "shop"; }
  else if (node.type === "treasure") { run.relicChoices = randomRelicChoices(2); screen = "relic"; }
  else if (node.type === "event") { run.event = makeEvent(); screen = "event"; }
  render();
}

function makeShop() {
  const discount = hasRelic("boot") ? 0.8 : 1;
  const price = { common: 50, uncommon: 78, rare: 125 };
  return {
    cards: draftChoices(3, 0.05).map((card) => ({ card, cost: Math.round(price[CARDS[card.id].rarity] * discount), sold: false })),
    relic: randomRelicChoices(1)[0] || null, relicCost: Math.round(145 * discount), relicSold: false,
    potion: run.rng.pick(Object.keys(POTIONS)), potionCost: Math.round(45 * discount), potionSold: false,
    removeCost: Math.round(75 * discount), removed: false,
  };
}

const EVENTS = [
  {
    title: "The Confessional", icon: "🚪",
    text: "Something behind the lattice whispers your deck's secrets back to you, card by card.",
    choices: [
      { label: "Confess a card (remove a random card, heal 8)", apply() { const i = run.rng.int(0, run.deck.length - 1); const [gone] = run.deck.splice(i, 1); run.hp = Math.min(run.maxHp, run.hp + 8); return `The whisper takes ${CARDS[gone.id].name}. You feel lighter.`; } },
      { label: "Listen longer (gain a rare card, lose 6 HP)", apply() { run.deck.push(draftChoices(1, 0.9)[0]); run.hp -= 6; return "A prayer you were never meant to hear joins your deck."; } },
      { label: "Walk away", apply() { return "The whispering stops. Probably."; } },
    ],
  },
  {
    title: "A Dry Font", icon: "⛲",
    text: "The font is full of coins instead of water. They are warm, as if recently held.",
    choices: [
      { label: "Take 70 gold (gain a Soot curse)", apply() { run.gold += 70; run.deck.push(makeCard("soot")); return "The coins spend fine. The soot on your hands does not wash off."; } },
      { label: "Take 30 gold, carefully", apply() { run.gold += 30; return "You take only what the surface offers."; } },
      { label: "Leave an offering (pay 20 gold, heal 14)", apply() { if (run.gold < 20) return "Your pockets are too light for piety."; run.gold -= 20; run.hp = Math.min(run.maxHp, run.hp + 14); return "The water returns, just for a moment."; } },
    ],
  },
  {
    title: "The Organ Loft", icon: "🎹",
    text: "The organ plays itself, one slow chord. Your lantern flame bends toward the keys.",
    choices: [
      { label: "Play along (upgrade a random card)", apply() { const plain = run.deck.filter((c) => !c.up && c.id !== "soot"); if (plain.length) run.rng.pick(plain).up = true; return "The chord resolves. One of your prayers sharpens."; } },
      { label: "Smash a pipe (gain a relic, lose 8 HP)", apply() { const [r] = randomRelicChoices(1); if (r) gainRelic(r); run.hp -= 8; return "Inside the pipe: something the chapel was hiding."; } },
      { label: "Hum and rest (heal 10)", apply() { run.hp = Math.min(run.maxHp, run.hp + 10); return "You hum until the chord lets you go."; } },
    ],
  },
];
function makeEvent() { return run.rng.pick(EVENTS); }
/* ---------------- rendering ---------------- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function hudHtml() {
  if (!run) return "";
  const pct = Math.max(0, Math.round((run.hp / run.maxHp) * 100));
  return `<div id="hud">
    <span class="brand">🏮 EMBERFALL RELIQUARY</span>
    <span class="stat">${run.hero.icon} <b>${esc(run.hero.name)}</b></span>
    <span class="stat">❤️ <b>${run.hp}/${run.maxHp}</b> <span class="hpbar"><i style="width:${pct}%"></i></span></span>
    <span class="stat">🪙 <b>${run.gold}</b> gold</span>
    <span class="stat">🗺️ Floor <b>${Math.max(1, run.floor)}/8</b></span>
    <span class="stat">🃏 Deck <b>${run.deck.length}</b></span>
    <span class="relics" title="Relics">${run.relics.map((id) => `<span title="${RELICS[id].name}: ${RELICS[id].text}">${RELICS[id].icon}</span>`).join("")}</span>
    <span class="spacer"></span>
    <button class="hudbtn" data-action="deck">View deck (D)</button>
    <button class="hudbtn" data-action="sound">${muted ? "🔇 Sound off" : "🔊 Sound on"}</button>
  </div>`;
}

function cardHtml(card, attrs = "", extraClass = "", keyHint = "") {
  const def = CARDS[card.id];
  return `<div class="card ${def.type} ${def.rarity} ${extraClass}" ${attrs} title="${esc(cardText(card))}">
    <div class="cost">${def.cost}</div>${keyHint ? `<div class="key">${keyHint}</div>` : ""}
    <div class="cname">${def.name}${card.up ? " +" : ""}</div>
    <div class="cart">${def.icon}</div>
    <div class="ctext">${cardText(card)}</div>
    <div class="ctype">${def.type} · ${def.rarity}</div>
  </div>`;
}

function badgesHtml(list) {
  return `<div class="badges">${list.filter(Boolean).map(([cls, text]) => `<span class="badge ${cls}">${text}</span>`).join("")}</div>`;
}

function titleHtml() {
  let best = "";
  try {
    const b = JSON.parse(localStorage.getItem("emberfall-best") || "null");
    if (b) best = `<div class="subtitle">Best descent: floor ${b.floor}${b.won ? " — the bell was rung 🏆" : ""} · score ${b.score}</div>`;
  } catch { /* ignore */ }
  return `<div class="screen">
    <div><h1 class="title">EMBERFALL<br>RELIQUARY</h1>
    <div class="subtitle">A roguelike deckbuilder in a flooded chapel — read intents, spend energy, draft cards, ring the Drowned Bell.</div>${best}</div>
    <div class="heroes">${HEROES.map((h) => `
      <div class="hero-card ${pickedHero === h.id ? "picked" : ""}" data-action="hero" data-id="${h.id}">
        <div class="face">${h.icon}</div><h3>${h.name}</h3><p>${h.blurb}</p>
        <div class="meta">❤️ ${h.hp} HP · ⚡ ${h.energy} energy · 🃏 ${h.deck.length} cards<br>${RELICS[h.relic].icon} ${RELICS[h.relic].name}</div>
      </div>`).join("")}</div>
    <div class="seedrow"><label for="seed">Seed (optional):</label>
      <input id="seed" placeholder="e.g. chapel-7" maxlength="24">
      <button class="bigbtn" data-action="begin">Begin the Descent ⬇</button></div>
    <div class="howto">
      <span><b>Mouse</b> click a card, then an enemy.<br><b>Keys</b> 1–9 select · ←/→ aim · Enter play · Space end turn.</span>
      <span><b>🔥 Kindling</b> burns each turn and feeds fire cards.<br><b>🔔 The Bell</b> tolls on every 3rd card you play.</span>
      <span>8 floors of battles, elites, rests, shops and events.<br>Draft a card after every victory. Beat the boss to win.</span>
    </div>
  </div>`;
}

function mapHtml() {
  const open = new Set(openNodes());
  const pos = (node) => {
    const row = run.floors[node.floor];
    return { x: ((node.col + 0.5) / row.length) * 100, y: 94 - node.floor * 12.4 };
  };
  let lines = "", dots = "";
  for (const row of run.floors) for (const node of row) {
    const a = pos(node);
    for (const nextId of node.next) {
      const b = pos(nodes().get(nextId));
      const hot = run.here === node.id && open.has(nextId);
      lines += `<line x1="${a.x}%" y1="${a.y}%" x2="${b.x}%" y2="${b.y}%" class="${hot ? "hot" : ""}"/>`;
    }
    const meta = ROOM_META[node.type];
    const cls = ["node", node.type === "boss" ? "boss" : "", node.done ? "done" : "", run.here === node.id ? "here" : "", open.has(node.id) ? "open" : ""].join(" ");
    dots += `<button class="${cls}" style="left:${a.x}%;top:${a.y}%" ${open.has(node.id) ? `data-action="room" data-id="${node.id}"` : "disabled"}
      title="${meta.name} — ${meta.hint}">${node.done && run.here !== node.id ? "✓" : meta.icon}<small>${meta.name}</small></button>`;
  }
  return `${hudHtml()}<div class="screen">
    <div class="maphead"><h2>🗺️ The Flooded Chapel</h2>
    <p>${esc(logLine)} Glowing rooms are reachable — ⚔️ battle · 💀 elite (relic) · 🕯️ rest · 🪙 shop · ❓ event · 🧰 treasure · 🛎️ boss on floor 8.</p></div>
    <div id="mapwrap"><svg>${lines}</svg>${dots}</div>
  </div>`;
}

function combatHtml() {
  const c = combat;
  const heroBadges = [
    c.block > 0 && ["block", `🛡️ Block ${c.block}`],
    c.strength > 0 && ["", `💪 Strength ${c.strength}`],
    c.dexterity > 0 && ["", `🧱 Dexterity ${c.dexterity}`],
    c.weak > 0 && ["bad", `⬇️ Weak ${c.weak}`],
    c.vuln > 0 && ["bad", `🎯 Vulnerable ${c.vuln}`],
  ];
  const enemies = c.enemies.map((e, i) => {
    if (e.hp <= 0) return `<div class="enemy" style="opacity:.25"><div class="face">💀</div><div class="plate"><div class="name">${e.name}</div>defeated</div></div>`;
    const pct = Math.max(0, Math.round((e.hp / e.maxHp) * 100));
    const badges = [
      e.block > 0 && ["block", `🛡️ ${e.block}`],
      e.kindling > 0 && ["fire", `🔥 Kindling ${e.kindling}`],
      e.vuln > 0 && ["bad", `🎯 Vuln ${e.vuln}`],
      e.weak > 0 && ["bad", `⬇️ Weak ${e.weak}`],
      e.strength > 0 && ["", `💪 +${e.strength}`],
    ];
    return `<div class="enemy ${e.boss ? "boss" : ""} ${c.selected >= 0 ? "targetable" : ""} ${lastHit === i ? "hit" : ""}" data-action="enemy" data-idx="${i}">
      <div class="intent ${intentClass(e)}" title="${esc(intentOf(e).label)}">${intentText(e)}</div>
      <div class="face">${e.icon}</div>
      <div class="plate"><div class="name">${e.name}</div>
        <span class="hpbar"><i style="width:${pct}%"></i></span>
        <div>❤️ ${e.hp}/${e.maxHp}</div>${badgesHtml(badges)}</div>
    </div>`;
  }).join("");
  const n = c.hand.length;
  const hand = c.hand.map((card, i) => {
    const def = CARDS[card.id];
    const angle = (i - (n - 1) / 2) * 4.5;
    const lift = Math.abs(i - (n - 1) / 2) * 7;
    const cls = `${c.selected === i ? "selected" : ""} ${def.cost > c.energy || cardFx(card).unplayable ? "unaffordable" : ""}`;
    return cardHtml(card, `data-action="card" data-idx="${i}" style="transform:rotate(${angle}deg) translateY(${lift}px)"`, cls, String(i + 1));
  }).join("");
  const orbs = "⚡".repeat(Math.min(c.energy, 6)) + "·".repeat(Math.max(0, c.maxEnergy - c.energy));
  const bellIn = 3 - (c.playedThisTurn % 3);
  return `${hudHtml()}
  <div id="stage">
    <div id="banner">⚔️ <b>Turn ${c.turn}</b> · ${esc(logLine)}</div>
    <div id="hero-side">
      <div id="hero-face">${run.hero.icon}</div>
      <div class="plate"><div class="name">${esc(run.hero.name)}</div>
        <span class="hpbar"><i style="width:${Math.max(0, Math.round(run.hp / run.maxHp * 100))}%"></i></span>
        <div>❤️ ${run.hp}/${run.maxHp}</div>${badgesHtml(heroBadges)}</div>
    </div>
    <div id="enemies">${enemies}</div>
  </div>
  <div id="handzone">
    <div id="potions">${run.potions.map((id, i) => `<button class="potion" data-action="potion" data-idx="${i}" title="${POTIONS[id].name}: ${POTIONS[id].text}">${POTIONS[id].icon} ${POTIONS[id].name}</button>`).join("")}</div>
    <div id="bellmeter">🔔 Bell tolls in <b>${bellIn}</b> card${bellIn > 1 ? "s" : ""} · <b>${bellDamage()}</b> dmg to ALL</div>
    <div class="pile" id="drawpile" data-action="pile" data-which="draw"><div class="stack">🃏</div>Draw pile<br><b>${c.draw.length}</b></div>
    <div id="energy"><div class="orbs">${orbs}</div><div class="num">${c.energy} / ${c.maxEnergy}</div><small>ENERGY</small></div>
    <div id="hand">${hand || `<div class="log" style="align-self:center">No cards in hand — end your turn.</div>`}</div>
    <div class="pile" id="discardpile" data-action="pile" data-which="discard"><div class="stack">🗑️</div>Discard<br><b>${c.discard.length}</b> · Exhaust ${c.exhaust.length}</div>
    <button class="bigbtn" id="endturn" data-action="endturn">End Turn ⏭</button>
  </div>`;
}

function rewardHtml() {
  return `${hudHtml()}<div class="screen">
    <div class="maphead"><h2>🏆 Victory!</h2>
    <p>+${run.pendingGold} gold${run.pendingPotion ? ` · found ${POTIONS[run.pendingPotion].icon} ${POTIONS[run.pendingPotion].name}` : ""}${run.pendingElite ? " · an elite falls — a relic awaits after your draft" : ""}. Draft one card into your deck:</p></div>
    <div class="choices">${run.draft.map((card, i) => cardHtml(card, `data-action="draft" data-idx="${i}"`)).join("")}</div>
    <button class="ghostbtn" data-action="skipdraft">Skip — keep the deck lean</button>
  </div>`;
}

function relicHtml() {
  return `${hudHtml()}<div class="screen">
    <div class="maphead"><h2>✨ Choose a Relic</h2><p>${esc(logLine)}</p></div>
    <div class="choices">${run.relicChoices.map((id) => `
      <div class="panel relicpick" data-action="relic" data-id="${id}">
        <div class="face">${RELICS[id].icon}</div><h3>${RELICS[id].name}</h3><p>${RELICS[id].text}</p>
      </div>`).join("")}</div>
  </div>`;
}

function shopHtml() {
  const s = run.shop;
  const item = (inner, cost, sold, action, idx = "") => `<div class="shopitem">${inner}
    <div class="price">${sold ? "SOLD" : `🪙 ${cost}`}</div>
    ${sold ? "" : `<button class="hudbtn buy" data-action="${action}" data-idx="${idx}" ${run.gold < cost ? "disabled style='opacity:.45'" : ""}>Buy</button>`}</div>`;
  return `${hudHtml()}<div class="screen">
    <div class="maphead"><h2>🪙 The Candle-Merchant</h2><p>“No refunds in a flood, keeper.” You have 🪙 ${run.gold}.</p></div>
    <div class="choices">
      ${s.cards.map((it, i) => item(cardHtml(it.card), it.cost, it.sold, "buycard", i)).join("")}
      ${s.relic ? item(`<div class="panel relicpick" style="width:168px"><div class="face">${RELICS[s.relic].icon}</div><h3>${RELICS[s.relic].name}</h3><p>${RELICS[s.relic].text}</p></div>`, s.relicCost, s.relicSold, "buyrelic") : ""}
      ${item(`<div class="panel relicpick" style="width:168px"><div class="face">${POTIONS[s.potion].icon}</div><h3>${POTIONS[s.potion].name}</h3><p>${POTIONS[s.potion].text}</p></div>`, s.potionCost, s.potionSold, "buypotion")}
    </div>
    <div style="display:flex;gap:14px">
      <button class="ghostbtn" data-action="removecard" ${s.removed || run.gold < s.removeCost ? "disabled style='opacity:.45'" : ""}>✂️ Remove a card from your deck — 🪙 ${s.removeCost}</button>
      <button class="bigbtn" data-action="leave">Leave the shop ➜</button>
    </div>
  </div>`;
}

function restHtml() {
  const heal = Math.round(run.maxHp * 0.3);
  return `${hudHtml()}<div class="screen">
    <div class="maphead"><h2>🕯️ A Dry Alcove</h2><p>Candles, silence, and water that only reaches your ankles. Choose one:</p></div>
    <div class="choices">
      <div class="panel relicpick" data-action="restheal"><div class="face">😴</div><h3>Rest</h3><p>Heal ${heal} HP (30% of max).</p></div>
      <div class="panel relicpick" data-action="restupgrade"><div class="face">🔨</div><h3>Sharpen a Prayer</h3><p>Upgrade one card in your deck (+).</p></div>
    </div>
  </div>`;
}

function eventHtml() {
  const ev = run.event;
  return `${hudHtml()}<div class="screen">
    <div class="panel" style="max-width:680px;text-align:center">
      <div style="font-size:64px">${ev.icon}</div>
      <h2 style="color:var(--gold);margin:8px 0">${ev.title}</h2>
      <p class="eventtext">${ev.text}</p>
      ${run.eventResult ? `<p style="margin-top:14px;font-style:italic">${esc(run.eventResult)}</p>` : ""}
    </div>
    ${run.eventResult
      ? `<button class="bigbtn" data-action="leave">Continue ➜</button>`
      : `<div style="display:flex;flex-direction:column;gap:10px">${ev.choices.map((ch, i) => `<button class="ghostbtn" data-action="event" data-idx="${i}" style="min-width:520px">${ch.label}</button>`).join("")}</div>`}
  </div>`;
}

function pickCardHtml(title, hint, action) {
  return `${hudHtml()}<div class="screen">
    <div class="maphead"><h2>${title}</h2><p>${hint}</p></div>
    <div class="deckgrid">${run.deck.map((card, i) => cardHtml(card, `data-action="${action}" data-idx="${i}"`)).join("")}</div>
    <button class="ghostbtn" data-action="cancelpick">Back</button>
  </div>`;
}

function endHtml() {
  const score = run.floor * 100 + run.stats.kills * 25 + (run.won ? 1000 : 0);
  return `${hudHtml()}<div class="screen">
    <div style="font-size:96px">${run.won ? "🛎️" : "🕯️"}</div>
    <h1 class="title" style="font-size:46px">${run.won ? "THE BELL IS RUNG" : "THE LANTERN GOES OUT"}</h1>
    <div class="subtitle">${run.won
      ? "Dawn breaks over the flooded chapel. The congregation sleeps, and your deck is legend."
      : `The water takes another keeper on floor ${run.floor}. The chapel reshuffles its prayers…`}</div>
    <div class="endstats">
      <span><b>${run.floor}/8</b>floors</span><span><b>${run.stats.kills}</b>enemies felled</span>
      <span><b>${run.stats.cards}</b>cards played</span><span><b>${run.deck.length}</b>cards in deck</span>
      <span><b>${score}</b>score</span>
    </div>
    <div class="subtitle">Seed: ${esc(run.seedText)} · ${esc(run.hero.name)} · relics: ${run.relics.map((id) => RELICS[id].icon).join(" ")}</div>
    <button class="bigbtn" data-action="again">Descend Again 🔁</button>
  </div>`;
}

function render() {
  const html = screen === "title" ? titleHtml()
    : screen === "map" ? mapHtml()
    : screen === "combat" ? combatHtml()
    : screen === "reward" ? rewardHtml()
    : screen === "relic" ? relicHtml()
    : screen === "shop" ? shopHtml()
    : screen === "rest" ? restHtml()
    : screen === "event" ? eventHtml()
    : screen === "upgrade" ? pickCardHtml("🔨 Upgrade a Card", "Click a card to upgrade it permanently (+).", "upgradecard")
    : screen === "remove" ? pickCardHtml("✂️ Remove a Card", "Click a card to remove it from your deck forever.", "removecardpick")
    : endHtml();
  app.innerHTML = html + (modal ? `<div class="modal"><h2>${modal.title}</h2>
    <div class="deckgrid">${modal.cards.map((card) => cardHtml(card)).join("") || "<p>Empty.</p>"}</div>
    <button class="bigbtn" data-action="closemodal">Close</button></div>` : "");
  statusEl.textContent = logLine;
  // Damage numbers float over the freshly rendered stage.
  if (floaters.length && screen === "combat") {
    const stage = document.getElementById("stage");
    for (const f of floaters) {
      const anchor = f.hero ? document.getElementById("hero-face") : document.querySelectorAll(".enemy .face")[f.enemy];
      if (!anchor || !stage) continue;
      const a = anchor.getBoundingClientRect(), s = stage.getBoundingClientRect();
      const el = document.createElement("div");
      el.className = "floater"; el.textContent = f.text; el.style.color = f.color;
      el.style.left = `${a.left - s.left + a.width / 2 - 20}px`;
      el.style.top = `${a.top - s.top + 6}px`;
      stage.appendChild(el);
    }
  }
  floaters = [];
  lastHit = null;
}

/* ---------------- input ---------------- */
function afterReward() {
  if (run.pendingElite) {
    run.pendingElite = false;
    run.relicChoices = randomRelicChoices(3);
    logLine = "The elite's reliquary cracks open.";
    screen = "relic";
  } else {
    screen = "map";
    logLine = "The water settles. Choose the next room.";
  }
  render();
}

app.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action, idx = Number(el.dataset.idx);
  if (action === "hero") { pickedHero = el.dataset.id; render(); }
  else if (action === "begin") { startRun(pickedHero, document.getElementById("seed")?.value.trim()); render(); }
  else if (action === "again") { screen = "title"; run = null; render(); }
  else if (action === "sound") { muted = !muted; render(); }
  else if (action === "deck") { if (run) { modal = { title: `🃏 Your Deck (${run.deck.length} cards)`, cards: run.deck }; render(); } }
  else if (action === "closemodal") { modal = null; render(); }
  else if (action === "pile") {
    const cards = el.dataset.which === "draw" ? combat.draw : combat.discard;
    modal = { title: el.dataset.which === "draw" ? "🃏 Draw Pile (shuffled order hidden)" : "🗑️ Discard Pile", cards: [...cards].sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name)) };
    render();
  }
  else if (action === "room") enterRoom(nodes().get(el.dataset.id));
  else if (action === "card") {
    const card = combat.hand[idx], def = CARDS[card.id];
    if (cardFx(card).unplayable) { logLine = "🌫️ Soot cannot be played. It just sits there, judging you."; render(); }
    else if (def.cost > combat.energy) { logLine = `Not enough energy for ${def.name} (needs ${def.cost}).`; render(); }
    else if (def.target === "enemy") { combat.selected = combat.selected === idx ? -1 : idx; logLine = `Aim ${def.icon} ${def.name} — click an enemy (←/→ + Enter works too).`; render(); }
    else playCard(idx);
  }
  else if (action === "enemy") {
    combat.target = idx;
    if (combat.selected >= 0) playCard(combat.selected, idx); else render();
  }
  else if (action === "endturn") endTurn();
  else if (action === "potion") usePotion(idx);
  else if (action === "draft") { run.deck.push(run.draft[idx]); logLine = `${CARDS[run.draft[idx].id].icon} ${CARDS[run.draft[idx].id].name} joins your deck (${run.deck.length} cards).`; afterReward(); }
  else if (action === "skipdraft") afterReward();
  else if (action === "relic") { gainRelic(el.dataset.id); logLine = `${RELICS[el.dataset.id].icon} ${RELICS[el.dataset.id].name} claimed.`; screen = "map"; render(); }
  else if (action === "buycard") { const it = run.shop.cards[idx]; if (run.gold >= it.cost && !it.sold) { run.gold -= it.cost; it.sold = true; run.deck.push(it.card); sfx.coin(); } render(); }
  else if (action === "buyrelic") { const s = run.shop; if (run.gold >= s.relicCost && !s.relicSold) { run.gold -= s.relicCost; s.relicSold = true; gainRelic(s.relic); sfx.coin(); } render(); }
  else if (action === "buypotion") { const s = run.shop; if (run.gold >= s.potionCost && !s.potionSold && run.potions.length < 3) { run.gold -= s.potionCost; s.potionSold = true; run.potions.push(s.potion); sfx.coin(); } render(); }
  else if (action === "removecard") screen = "remove", render();
  else if (action === "removecardpick") { run.deck.splice(idx, 1); run.gold -= run.shop.removeCost; run.shop.removed = true; screen = "shop"; render(); }
  else if (action === "restheal") { run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.3)); logLine = "You rest. The candles approve."; screen = "map"; render(); }
  else if (action === "restupgrade") { screen = "upgrade"; render(); }
  else if (action === "upgradecard") { run.deck[idx].up = true; logLine = `${CARDS[run.deck[idx].id].name} upgraded.`; screen = "map"; render(); }
  else if (action === "cancelpick") { screen = run.shop && !run.shop.removed && run.floor && screen === "remove" ? "shop" : "map"; render(); }
  else if (action === "event") { run.eventResult = run.event.choices[idx].apply(); if (run.hp <= 0) { run.hp = 0; screen = "end"; } render(); }
  else if (action === "leave") { run.eventResult = null; logLine = "Onward, down the flooded stairs."; screen = "map"; render(); }
});

document.addEventListener("keydown", (ev) => {
  if (ev.target.tagName === "INPUT") { if (ev.key === "Enter") document.querySelector("[data-action=begin]")?.click(); return; }
  if (ev.key === "m" || ev.key === "M") { muted = !muted; render(); return; }
  if ((ev.key === "d" || ev.key === "D") && run) { modal = modal ? null : { title: `🃏 Your Deck (${run.deck.length} cards)`, cards: run.deck }; render(); return; }
  if (screen !== "combat") return;
  if (ev.key >= "1" && ev.key <= "9") {
    const idx = Number(ev.key) - 1, card = combat.hand[idx];
    if (!card) return;
    const def = CARDS[card.id];
    if (def.target === "enemy" && def.cost <= combat.energy && !cardFx(card).unplayable) { combat.selected = idx; render(); }
    else playCard(idx);
  } else if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
    const alive = combat.enemies.map((e, i) => (e.hp > 0 ? i : -1)).filter((i) => i >= 0);
    const at = alive.indexOf(combat.target);
    combat.target = alive[(at + (ev.key === "ArrowRight" ? 1 : alive.length - 1)) % alive.length];
    logLine = `Aiming at ${combat.enemies[combat.target].icon} ${combat.enemies[combat.target].name}.`;
    render();
  } else if (ev.key === "Enter" && combat.selected >= 0) playCard(combat.selected, combat.target);
  else if (ev.key === " ") { ev.preventDefault(); endTurn(); }
  else if (ev.key === "Escape") { combat.selected = -1; modal = null; render(); }
});

/* ---------------- screenshot scenes (?shot=…) ----------------
   Each scene builds a real run through the real rules, then stages a moment
   worth photographing: mid-fight with intents up, the map, a draft, the boss. */
function stageShot(name) {
  muted = true;
  startRun(name === "boss" ? "bellringer" : "keeper", "emberfall-cover");
  if (name === "map") {
    // Walk a plausible path so done/here/open rooms all show.
    let node = run.floors[0][1];
    for (let f = 0; f < 3; f++) { node.done = true; run.here = node.id; run.floor = f + 1; node = nodes().get(node.next[0]); }
    run.gold = 132; run.deck.push(makeCard("inferno"), makeCard("sermon", true), makeCard("flurry"));
    gainRelic("rosary"); gainRelic("thimble");
    logLine = "Three floors down. The glowing rooms ahead are reachable — choose your road to the Bell.";
    screen = "map";
  } else if (name === "reward") {
    run.floor = 5; run.gold = 87; run.hp = 41;
    run.deck.push(makeCard("cleave"), makeCard("inferno"), makeCard("psalm", true));
    gainRelic("mirror");
    run.pendingGold = 38; run.pendingPotion = "swift"; run.pendingElite = true;
    run.draft = [makeCard("judgment"), makeCard("backdraft", true), makeCard("sanctuary")];
    screen = "reward";
  } else {
    const boss = name === "boss";
    run.floor = boss ? 8 : 4;
    run.hp = boss ? 38 : 54; run.gold = boss ? 64 : 118;
    run.deck = ["strike", "guard", "ember", "prayer", "sweep", "cleave", "inferno", "sermon", "flurry", "psalm", "backdraft", "brace"]
      .map((id, i) => makeCard(id, i % 4 === 0));
    gainRelic("rosary"); if (boss) gainRelic("heart");
    startCombat(boss ? "boss" : "battle", boss ? ["bell"] : ["knight", "chorister"]);
    // A hand that shows the game's ideas: fire, area, power, draw, block.
    combat.hand = [makeCard("inferno"), makeCard("backdraft", true), makeCard("sermon"), makeCard("guard", true), makeCard("prayer")]
      .map((c) => ({ ...c }));
    combat.draw = run.deck.slice(0, 7).map((c) => ({ ...c }));
    combat.discard = [makeCard("strike"), makeCard("ember")];
    combat.block = 11; combat.turn = boss ? 6 : 3; combat.playedThisTurn = 2;
    combat.enemies[0].kindling = 5; combat.enemies[0].vuln = 2;
    if (combat.enemies[1]) combat.enemies[1].kindling = 3;
    combat.enemies[0].hp = Math.round(combat.enemies[0].maxHp * (boss ? 0.46 : 0.62));
    logLine = boss ? "One more toll and the chapel decides. The bell rings on your next card!"
      : "Kindling stacked, Vulnerable up — your next card rings the bell 🔔";
    screen = "combat";
  }
  render();
}

/* ---------------- autotest (?autotest=1) ----------------
   Plays a whole run greedily through the real engine and reports the result
   in the DOM, so a headless browser can prove the game completes. */
function autotest() {
  muted = true;
  startRun(params.get("hero") || "keeper", params.get("seed") || "autotest-seed");
  let steps = 0, fights = 0;
  while (screen !== "end" && steps++ < 3000) {
    if (screen === "map") {
      const open = openNodes().map((id) => nodes().get(id));
      const node = open.find((n) => n.type === "rest" && run.hp < run.maxHp * 0.45)
        || open.find((n) => n.type === "battle") || open[0];
      enterRoom(node);
      if (screen === "combat") fights++;
    } else if (screen === "combat") {
      let acted = true, guard = 0;
      while (screen === "combat" && acted && guard++ < 40) {
        acted = false;
        for (let i = 0; i < combat.hand.length; i++) {
          const def = CARDS[combat.hand[i].id];
          if (def.cost <= combat.energy && !cardFx(combat.hand[i]).unplayable) {
            const target = combat.enemies.findIndex((e) => e.hp > 0);
            if (playCard(i, target)) { acted = true; break; }
          }
        }
      }
      if (screen === "combat") endTurn();
    } else if (screen === "reward") { run.deck.push(run.draft[0]); afterReward(); }
    else if (screen === "relic") { gainRelic(run.relicChoices[0]); screen = "map"; render(); }
    else if (screen === "shop") { screen = "map"; render(); }
    else if (screen === "rest") { run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.3)); screen = "map"; render(); }
    else if (screen === "event") { run.eventResult = run.event.choices[run.event.choices.length - 1].apply(); screen = "map"; run.eventResult = null; render(); }
    else break;
  }
  const result = `AUTOTEST ${screen === "end" ? "COMPLETE" : "STUCK"} won=${run.won} floor=${run.floor} hp=${run.hp} fights=${fights} kills=${run.stats.kills} cardsPlayed=${run.stats.cards} deck=${run.deck.length} steps=${steps}`;
  document.title = result;
  const div = document.createElement("div");
  div.id = "autotest-result"; div.textContent = result;
  document.body.appendChild(div);
  console.log(result);
}

if (params.has("autotest")) autotest();
else if (params.has("shot")) stageShot(params.get("shot"));
else render();

