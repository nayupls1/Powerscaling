/* POWERSCALING — Riftlands Saga (the RPG event): static data. Zones, foes, gear, sets, legendaries, professions,
   recipes, quests, dungeons, challenges and the event vendor. Behaviour lives in rpg.js; this file is only tables. */
(function () {
  'use strict';
  const PS = (window.PS = window.PS || {});
  const R = (PS.RPGData = {});

  /* ------------------------------------------------------------------ the world's scale and curves */
  R.CAP = 40;                       // level cap
  R.CELL = 2400;                    // one macro cell of the zone grid, in world units
  R.COLS = 6; R.ROWS = 5;
  R.W = R.COLS * R.CELL; R.H = R.ROWS * R.CELL;
  R.CLASSES = ['vanguard', 'pyromancer', 'ranger'];
  /** experience to go from level L to L+1: tuned (tools/rpg.js) so that a zone's quests carry a hero through its levels, about three hours to the cap */
  R.xpReq = (L) => Math.round(1.6 * (60 + 34 * L + 6.5 * L * L));
  /** enemy health and damage multipliers at monster level ML (applied to the horde's base numbers) */
  // a hero's damage climbs steeply once their skills fill out and evolve (around level 12 to 20), so the world's toughness ramps
  // in over the same levels: gentle while the kit is small, and matched to it after. Tuned with tools/rpg.js.
  const ramp = (ML, k) => { const t = Math.max(0, Math.min(1, (ML - 6) / 14)); return 1 + k * t * t * (3 - 2 * t); };
  R.hpK = (ML) => 12 * Math.pow(1.16, ML - 1) * ramp(ML, 1.2);
  R.dmK = (ML) => 2.6 * Math.pow(1.055, ML - 1) * ramp(ML, 0.6);
  R.mobXp = (ML) => 3 + 1.0 * ML;
  R.mobGold = (ML) => 2 + ML * 1.1;
  /** health and armour the hero gains per level, by class */
  R.GROWTH = { vanguard: { hp: 7, armor: 0.35, regen: 0.04 }, pyromancer: { hp: 4.6, armor: 0.16, regen: 0.035 }, ranger: { hp: 5, armor: 0.2, regen: 0.03 } };
  R.ARMOR_TYPE = { vanguard: 'plate', pyromancer: 'cloth', ranger: 'leather' };
  // a spec is one of the class's three talent paths: chosen at level 5, its nodes open at these levels.
  // At 32 and 40 the first node of each other path opens too, so a capped hero is a little of everything.
  R.SPEC_LEVELS = [5, 15, 25];
  R.OFF_LEVELS = [32, 40];
  R.SPEC_PASSIVE = {
    vanguard: [
      { text: '+10% attack speed and +5% damage.', apply: (s) => { s.atkSpd += 0.1; s.dmg += 0.05; } },
      { text: '+15% max health and +8 armor.', apply: (s) => { s.hpMult += 0.15; s.armor += 8; } },
      { text: '+12% area and +6% damage.', apply: (s) => { s.area += 0.12; s.dmg += 0.06; } },
    ],
    pyromancer: [
      { text: '+15% Ember damage and +10% status damage.', apply: (s) => { s.el.fire += 0.15; s.statusDmg += 0.1; } },
      { text: '+15% ability haste and +8% attack speed.', apply: (s) => { s.abilityHaste += 0.15; s.atkSpd += 0.08; } },
      { text: '+12% max health and +1.5 regeneration.', apply: (s) => { s.hpMult += 0.12; s.regen += 1.5; } },
    ],
    ranger: [
      { text: '+6% critical chance and +20% critical damage.', apply: (s) => { s.crit += 0.06; s.critMult += 0.2; } },
      { text: '+15% Blight damage and +10% status damage.', apply: (s) => { s.el.venom += 0.15; s.statusDmg += 0.1; } },
      { text: '+8% move speed and +6% dodge.', apply: (s) => { s.speed *= 1.08; s.dodge += 0.06; } },
    ],
  };

  const cc = (c, r, fx, fy) => [Math.round((c + fx) * R.CELL), Math.round((r + fy) * R.CELL)];
  R.cc = cc;

  /* ------------------------------------------------------------------ zones
     grid: which zone each macro cell belongs to (rows top to bottom). Boundaries are warped by noise in rpg-world.js. */
  R.GRID = [
    'FFFDDD',
    'FFRRDD',
    'CCRRMD',
    'CCVVMM',
    'CVVVMM',
  ];
  R.ZONES = {
    V: {
      id: 'vale', key: 'V', name: 'Sunmeadow Vale', lvl: [1, 6], tier: 1, music: 'world',
      ground: { base: '#3f6b34', hi: '#5a8a45', lo: '#2c4f25', accent: '#d8e28a', path: '#8a7350' },
      blurb: 'Rolling meadows around Brightwater, troubled since the rift tore open in the north.',
      trees: ['oak', 'oak', 'pine', 'boulder', 'bush'], density: 1, decor: ['flower', 'grass', 'grass', 'pebble'],
      ore: 1, herb: 1, fish: 1,
    },
    M: {
      id: 'marsh', key: 'M', name: 'Mirefen Marsh', lvl: [6, 12], tier: 2, music: 'world',
      ground: { base: '#2f4a3a', hi: '#3f6150', lo: '#1f3328', accent: '#9fe0a0', path: '#5a5040' },
      blurb: 'A drowned fen of reeds and spores. Mosswick clings to the only dry ground.',
      trees: ['willow', 'deadtree', 'mushroom', 'mossrock', 'reeds'], density: 0.9, decor: ['reed', 'puddle', 'grass', 'spore'],
      ore: 2, herb: 2, fish: 2,
    },
    D: {
      id: 'desert', key: 'D', name: 'Scorchsand Expanse', lvl: [12, 18], tier: 3, music: 'world',
      ground: { base: '#b08a52', hi: '#c9a468', lo: '#8a6a3c', accent: '#ffe1a0', path: '#8a6a44' },
      blurb: 'Glass dunes, buried tombs and the oasis city of Dunehold.',
      trees: ['cactus', 'sandrock', 'sandrock', 'deadtree', 'bones'], density: 0.55, decor: ['ripple', 'pebble', 'bonebit', 'ripple'],
      ore: 3, herb: 3, fish: 3,
    },
    F: {
      id: 'frost', key: 'F', name: 'Frostspire Highlands', lvl: [18, 25], tier: 4, music: 'world',
      ground: { base: '#c8d8e4', hi: '#e8f2f8', lo: '#9fb4c4', accent: '#6fd8ff', path: '#8a9aa8' },
      blurb: 'Snowfields and pine under the shadow of the spires. Icehearth keeps its fires burning.',
      trees: ['snowpine', 'snowpine', 'icerock', 'icespike', 'boulder'], density: 0.85, decor: ['drift', 'pebble', 'icecrack', 'drift'],
      ore: 4, herb: 4, fish: 4,
    },
    C: {
      id: 'caldera', key: 'C', name: 'Emberfall Caldera', lvl: [25, 32], tier: 5, music: 'world',
      ground: { base: '#2e2224', hi: '#45302f', lo: '#1c1416', accent: '#ff7a3d', path: '#4a3a34' },
      blurb: 'Ash plains and rivers of fire. The forge-fortress of Cinderwatch stands guard.',
      trees: ['obsidian', 'charred', 'obsidian', 'vent', 'charred'], density: 0.7, decor: ['lavacrack', 'ash', 'pebble', 'ember'],
      ore: 5, herb: 5, fish: 5,
    },
    R: {
      id: 'rift', key: 'R', name: 'The Riftscar', lvl: [32, 40], tier: 6, music: 'world',
      ground: { base: '#241638', hi: '#3a2456', lo: '#160c24', accent: '#c06bff', path: '#3a2a50' },
      blurb: 'Where the world broke. Last Light Bastion holds the line against what pours out.',
      trees: ['crystal', 'voidtree', 'floatrock', 'crystal', 'voidtree'], density: 0.75, decor: ['rune', 'shard', 'pebble', 'voidcrack'],
      ore: 6, herb: 6, fish: 6,
    },
  };
  for (const k in R.ZONES) R.ZONES[k].areas = [];

  /* ------------------------------------------------------------------ towns
     Each town is a safe ring with a plaza, a waypoint stone and its people. NPC positions are offsets from the centre. */
  R.TOWNS = {
    brightwater: { name: 'Brightwater', zone: 'V', at: cc(2, 4, 0.5, 0.45), r: 520, color: '#ffd27a' },
    mosswick:    { name: 'Mosswick',    zone: 'M', at: cc(4, 3, 0.55, 0.55), r: 480, color: '#9fe0a0' },
    dunehold:    { name: 'Dunehold',    zone: 'D', at: cc(5, 1, 0.45, 0.5), r: 500, color: '#ffe1a0' },
    icehearth:   { name: 'Icehearth',   zone: 'F', at: cc(1, 0, 0.5, 0.55), r: 480, color: '#bdf0ff' },
    cinderwatch: { name: 'Cinderwatch', zone: 'C', at: cc(0, 3, 0.5, 0.5), r: 480, color: '#ffb061' },
    lastlight:   { name: 'Last Light Bastion', zone: 'R', at: cc(3, 2, 0.0, 0.78), r: 520, color: '#e3b8ff' },
  };
  for (const id in R.TOWNS) R.TOWNS[id].id = id;

  /* NPCs. role: quest | trainer | vendor | smith | warden | quartermaster | trials | stable. look: robe colour, hat */
  R.NPCS = {
    maren:   { name: 'Elder Maren',       town: 'brightwater', d: [0, -150], role: 'quest', color: '#8a7bd1', hat: 'hood', line: 'The rift changed everything, child. But the Vale still has heroes in it.' },
    aldric:  { name: 'Captain Aldric',    town: 'brightwater', d: [170, -60], role: 'quest', color: '#c8473a', hat: 'helm', line: 'Keep your blade sharp. The bandits got bold when the guard got thin.' },
    tobin:   { name: 'Farmer Tobin',      town: 'brightwater', d: [-170, -60], role: 'quest', color: '#8a6d3a', hat: 'straw', line: 'Crows in the corn, boars in the beans. What next, I ask you?' },
    liora:   { name: 'Sage Liora',        town: 'brightwater', d: [-120, 130], role: 'trainer', color: '#5db4ff', hat: 'pointy', line: 'Every hero walks one path further than the others. Choose yours.' },
    pell:    { name: 'Merchant Pell',     town: 'brightwater', d: [120, 130], role: 'vendor', color: '#d6a84a', hat: 'cap', line: 'Potions, tonics, a fishing rod with only one previous owner!' },
    hilda:   { name: 'Hilda the Smith',   town: 'brightwater', d: [250, 90], role: 'smith', color: '#7a5a4a', hat: 'none', line: 'Bring me ore and I will bring you an edge.' },
    juno:    { name: 'Quartermaster Juno', town: 'brightwater', d: [0, 210], role: 'quartermaster', color: '#f06be0', hat: 'feather', line: 'Rift Marks spend here, hero. The event will not last forever.' },
    kael:    { name: 'Warden Kael',       town: 'brightwater', d: [-250, 90], role: 'warden', color: '#4a6a8a', hat: 'helm', line: 'Dungeons, bounties, trials. I keep the ledger of all of it.' },
    fennick: { name: 'Old Fennick',       town: 'brightwater', d: [-60, -260], role: 'quest', color: '#4a8aa8', hat: 'straw', line: 'Fish don\'t care about rifts. That\'s what I like about fish.' },
    rook:    { name: 'Stablemaster Rook', town: 'brightwater', d: [300, -150], role: 'stable', color: '#a8784a', hat: 'cap', line: 'Every hero needs a good mount. Mine bite, but only a little.' },
    oswin:   { name: 'Reeve Oswin',       town: 'mosswick', d: [0, -140], role: 'quest', color: '#5a8a5a', hat: 'cap', line: 'Mosswick stands on stilts and stubbornness.' },
    wort:    { name: 'Granny Wort',       town: 'mosswick', d: [-160, -40], role: 'quest', color: '#6a5a3a', hat: 'pointy', line: 'Spores in your lungs? I have a tea for that. Mostly.' },
    brannoc: { name: 'Ranger Brannoc',    town: 'mosswick', d: [160, -40], role: 'quest', color: '#3a6a3a', hat: 'hood', line: 'Something big hunts in the deep fen. I\'ve seen the tracks.' },
    moss_v:  { name: 'Provisioner Ilsa',  town: 'mosswick', d: [-120, 120], role: 'vendor', color: '#8aa86a', hat: 'cap', line: 'Dry goods, wet goods, we have both.' },
    moss_w:  { name: 'Warden Tamsin',     town: 'mosswick', d: [120, 120], role: 'warden', color: '#4a6a8a', hat: 'helm', line: 'The temple under the bog wakes at night.' },
    kassar:  { name: 'Emir Kassar',       town: 'dunehold', d: [0, -150], role: 'quest', color: '#d1a83a', hat: 'turban', line: 'Dunehold has stood a thousand years. It will stand a thousand more, with help.' },
    yara:    { name: 'Scout Yara',        town: 'dunehold', d: [170, -50], role: 'quest', color: '#c87a3a', hat: 'hood', line: 'The dunes move at night. So do the things beneath them.' },
    saffi:   { name: 'Alchemist Saffi',   town: 'dunehold', d: [-170, -50], role: 'quest', color: '#a85ad1', hat: 'turban', line: 'Duneflower, a pinch of scarab, and voila. Do not drink that.' },
    dune_v:  { name: 'Trader Omid',       town: 'dunehold', d: [-120, 130], role: 'vendor', color: '#c8a86a', hat: 'turban', line: 'Water, potions, maps of places that no longer exist.' },
    dune_w:  { name: 'Warden Sefa',       town: 'dunehold', d: [120, 130], role: 'warden', color: '#4a6a8a', hat: 'helm', line: 'The Sand King stirs in his tomb.' },
    bjorna:  { name: 'Jarl Bjorna',       town: 'icehearth', d: [0, -150], role: 'quest', color: '#7a9ab8', hat: 'horns', line: 'Icehearth burns bright. We mean to keep it that way.' },
    hrolf:   { name: 'Innkeeper Hrolf',   town: 'icehearth', d: [-170, -50], role: 'quest', color: '#a87a5a', hat: 'none', line: 'Warm mead, warm hearth, cold everything else.' },
    ylva:    { name: 'Seer Ylva',         town: 'icehearth', d: [170, -50], role: 'quest', color: '#bfe6ff', hat: 'hood', line: 'The spirits of Shiverpine are restless. They whisper of a mirror.' },
    ice_v:   { name: 'Provisioner Ulf',   town: 'icehearth', d: [-120, 130], role: 'vendor', color: '#8aa8c8', hat: 'cap', line: 'Furs, potions, frost salts.' },
    ice_w:   { name: 'Warden Eira',       town: 'icehearth', d: [120, 130], role: 'warden', color: '#4a6a8a', hat: 'helm', line: 'The Citadel\'s gates opened on their own last moon.' },
    brann:   { name: 'Forgemaster Brann', town: 'cinderwatch', d: [0, -150], role: 'quest', color: '#c8482a', hat: 'helm', line: 'We forge in the caldera\'s heart. It does not like it.' },
    ash:     { name: 'Ashwalker Nyx',     town: 'cinderwatch', d: [-170, -50], role: 'quest', color: '#5a4a5a', hat: 'hood', line: 'Walk softly on the ash. It remembers footsteps.' },
    vulka:   { name: 'Sergeant Vulka',    town: 'cinderwatch', d: [170, -50], role: 'quest', color: '#a83a2a', hat: 'helm', line: 'Hold the line. Then hold it some more.' },
    cin_v:   { name: 'Quartermaster Dorn', town: 'cinderwatch', d: [-120, 130], role: 'vendor', color: '#8a5a4a', hat: 'cap', line: 'Fire salve, cold steel, hot meals.' },
    cin_w:   { name: 'Warden Pyra',       town: 'cinderwatch', d: [120, 130], role: 'warden', color: '#4a6a8a', hat: 'helm', line: 'The Forge below breathes fire again.' },
    vael:    { name: 'Commander Vael',    town: 'lastlight', d: [0, -150], role: 'quest', color: '#e3b8ff', hat: 'helm', line: 'This is the last light. Beyond it, only the rift.' },
    seris:   { name: 'Riftseer Seris',    town: 'lastlight', d: [-170, -50], role: 'quest', color: '#9b6bff', hat: 'pointy', line: 'I have seen the Throne. I have seen what sits on it.' },
    corvin:  { name: 'Lieutenant Corvin', town: 'lastlight', d: [170, -50], role: 'quest', color: '#6a5a8a', hat: 'helm', line: 'Every patrol comes back smaller.' },
    ll_v:    { name: 'Provisioner Hale',  town: 'lastlight', d: [-120, 130], role: 'vendor', color: '#8a7aa8', hat: 'cap', line: 'Supplies for the last stand.' },
    ll_w:    { name: 'Warden Morrow',     town: 'lastlight', d: [120, 130], role: 'warden', color: '#4a6a8a', hat: 'helm', line: 'Keystones. Heroics. The rift\'s deepest teeth.' },
    ll_t:    { name: 'Battlemage Orin',   town: 'lastlight', d: [-250, 60], role: 'trainer', color: '#5db4ff', hat: 'pointy', line: 'Even here, there is time to train.' },
    ll_s:    { name: 'Smith Garrow',      town: 'lastlight', d: [250, 60], role: 'smith', color: '#7a5a4a', hat: 'none', line: 'Voidsteel bends for no one. Except me.' },
    trials:  { name: 'Arenamaster Vex',   town: 'brightwater', d: [330, 40], role: 'trials', color: '#ffb43d', hat: 'crown', line: 'The Proving Grounds await. Glory, Marks, and very few survivors.' },
  };
  for (const id in R.NPCS) R.NPCS[id].id = id;

  /* ------------------------------------------------------------------ foes
     Each foe borrows the behaviour and art of a horde type (art), recoloured and renamed for its zone. */
  const F = (id, name, art, color, o) => Object.assign({ id, name, art, color }, o || {});
  R.FOE_LIST = [
    // Vale
    F('boar', 'Meadow Boar', 'hound', '#8a5a3b', { beast: 1 }), F('crow', 'Field Crow', 'bat', '#3a3a48', { beast: 1 }),
    F('thornling', 'Thornling', 'imp', '#4e8f3a'), F('wolf', 'Timber Wolf', 'hound', '#7d7f8a', { beast: 1 }),
    F('kobold', 'Quarry Kobold', 'imp', '#c8783a'), F('kslinger', 'Kobold Slinger', 'spitter', '#d29a4a'), F('qbrute', 'Quarry Ogre', 'brute', '#8a7a6a'),
    F('bandit', 'Hollow Bandit', 'knight', '#8a6d4a', { taken: 1 }), F('bslinger', 'Bandit Crossbowman', 'spitter', '#9a7a5a'), F('bbruiser', 'Bandit Bruiser', 'brute', '#6a4a3a'),
    // Marsh
    F('ooze', 'Bog Ooze', 'slime', '#4f8a3a'), F('mtoad', 'Marsh Toad', 'toad', '#3a7a5a', { beast: 1 }), F('leech', 'Leechling', 'slimelet', '#7a4a5a'),
    F('sbloater', 'Spore Bloater', 'bloater', '#a8b04a'), F('mspitter', 'Mushroom Spitter', 'spitter', '#6aa83a'), F('drowned', 'Drowned One', 'wraith', '#5a8a8a'),
    F('bhexer', 'Swamp Witch', 'hexer', '#5a7a3a'), F('mwarder', 'Marsh Warder', 'warder', '#9ab08a'), F('mbrute', 'Mire Brute', 'brute', '#4a5a3a'),
    // Desert
    F('scarab', 'Sand Scarab', 'imp', '#d1a83a', { beast: 1 }), F('stalker', 'Dune Stalker', 'hound', '#c89a5a', { beast: 1 }), F('scorpid', 'Scorpid Bombardier', 'mortar', '#b8783a', { beast: 1 }),
    F('stoad', 'Sand Toad', 'toad', '#c8a86a', { beast: 1 }), F('twraith', 'Tomb Wraith', 'wraith', '#e0c070'), F('dhexer', 'Dust Hexer', 'hexer', '#b88a4a'),
    F('mummy', 'Tomb Guardian', 'knight', '#b8a888'), F('sbrute', 'Sand Golem', 'brute', '#a8784a'), F('swarder', 'Sun Warder', 'warder', '#f0d890'),
    // Frost
    F('icebat', 'Ice Bat', 'bat', '#7ad0ff', { beast: 1 }), F('fwolf', 'Frost Wolf', 'hound', '#d8e8f0', { beast: 1 }), F('yeti', 'Yeti', 'brute', '#e8f0f8', { beast: 1 }),
    F('itoad', 'Ice Toad', 'toad', '#7ab8d8', { beast: 1 }), F('rwraith', 'Rime Wraith', 'wraith', '#a8d8ff'), F('fhexer', 'Frost Hexer', 'hexer', '#6aa8e0'),
    F('gwarder', 'Glacial Warder', 'warder', '#bfe6ff'), F('fknight', 'Frostbound Knight', 'knight', '#7a9ab8'),
    // Caldera
    F('mimp', 'Magma Imp', 'imp', '#ff6a2a'), F('chound', 'Cinder Hound', 'hound', '#c8482a', { beast: 1 }), F('looze', 'Lava Ooze', 'slime', '#ff8a2a'),
    F('abomb', 'Ash Bombardier', 'mortar', '#8a5a4a'), F('fbloater', 'Flame Bloater', 'bloater', '#ff9a3a'), F('oknight', 'Obsidian Knight', 'knight', '#3a3040'),
    F('chexer', 'Cinder Hexer', 'hexer', '#ff5a3a'), F('mbrute2', 'Magma Brute', 'brute', '#a83a2a'), F('fwarder', 'Flame Warder', 'warder', '#ffb070'),
    F('fwraith', 'Fire Wraith', 'wraith', '#ff8a5a'),
    // Riftscar
    F('vimp', 'Void Imp', 'imp', '#9a4bd1'), F('gloom', 'Gloomwing', 'bat', '#7b4bd1'), F('rhound', 'Rift Hound', 'hound', '#8a3ab0'),
    F('vhexer', 'Void Hexer', 'hexer', '#c04bb0'), F('rwraith2', 'Rift Wraith', 'wraith', '#b08aff'), F('vbloater', 'Void Bloater', 'bloater', '#a05ad0'),
    F('dknight', 'Dread Knight', 'knight', '#5b6485'), F('rwarder', 'Rift Warder', 'warder', '#d8b8ff'), F('abrute', 'Abyssal Brute', 'brute', '#5a2a7a'),
    F('rtoad', 'Rift Toad', 'toad', '#8a4bc0'),
  ];

  /* each horde body's health and contact damage in the Riftlands, before the level multipliers (hpK, dmK) */
  R.ART_HP = { imp: 6, bat: 4.5, slimelet: 3.5, spitter: 7.5, slime: 11, hound: 9, wraith: 8.5, mortar: 9, hexer: 10, toad: 9.5, warder: 11, bloater: 9, knight: 16, brute: 20 };
  R.ART_DMG = { imp: 5, bat: 5, slimelet: 4, spitter: 4.5, slime: 6, hound: 7, wraith: 6.5, mortar: 4.5, hexer: 4.5, toad: 7, warder: 5, bloater: 6, knight: 9, brute: 11 };
  R.ART_XP = { imp: 0.8, bat: 0.7, slimelet: 0.25, spitter: 1, slime: 1.1, hound: 1, wraith: 1, mortar: 1.1, hexer: 1.2, toad: 1.05, warder: 1.2, bloater: 1, knight: 1.5, brute: 1.8 };

  /* ------------------------------------------------------------------ areas: named regions with their foes and levels */
  const A = (zone, id, name, at, r, lvl, foes) => { const a = { id, zone, name, at, r, lvl, foes }; R.ZONES[zone].areas.push(a); return a; };
  A('V', 'meadow', 'Miller\'s Meadow', cc(3, 4, 0.35, 0.45), 620, [1, 2], ['boar', 'crow']);
  A('V', 'thornwood', 'Thornwood', cc(2, 3, 0.5, 0.5), 700, [2, 4], ['thornling', 'wolf', 'crow']);
  A('V', 'quarry', 'Old Quarry', cc(1, 4, 0.55, 0.45), 650, [3, 5], ['kobold', 'kslinger', 'qbrute']);
  A('V', 'hollow', 'Bandit Hollow', cc(3, 3, 0.55, 0.45), 650, [4, 6], ['bandit', 'bslinger', 'bbruiser']);
  A('M', 'shallows', 'Mirelight Shallows', cc(5, 3, 0.5, 0.45), 650, [6, 8], ['ooze', 'mtoad', 'leech']);
  A('M', 'sporefields', 'The Sporefields', cc(4, 4, 0.5, 0.5), 650, [7, 9], ['sbloater', 'mspitter', 'ooze']);
  A('M', 'drowned', 'Drowned Village', cc(5, 4, 0.5, 0.5), 650, [8, 10], ['drowned', 'bhexer', 'mtoad']);
  A('M', 'witchmoss', 'Witchmoss Deep', cc(4, 2, 0.5, 0.55), 650, [10, 12], ['bhexer', 'mwarder', 'mbrute']);
  A('D', 'glassdunes', 'Glass Dunes', cc(5, 2, 0.5, 0.5), 650, [12, 14], ['scarab', 'stalker']);
  A('D', 'canyon', 'Scorpid Canyon', cc(4, 1, 0.5, 0.5), 650, [13, 15], ['scorpid', 'scarab', 'stoad']);
  A('D', 'necropolis', 'Sunken Necropolis', cc(4, 0, 0.55, 0.5), 650, [15, 17], ['twraith', 'dhexer', 'mummy']);
  A('D', 'steppe', 'The Burning Steppe', cc(3, 0, 0.5, 0.5), 650, [16, 18], ['sbrute', 'stalker', 'swarder']);
  A('F', 'frozenlake', 'Frozen Lake', cc(2, 0, 0.5, 0.5), 650, [18, 20], ['icebat', 'fwolf']);
  A('F', 'yetipass', 'Yeti Pass', cc(0, 0, 0.5, 0.5), 650, [20, 22], ['yeti', 'fwolf', 'itoad']);
  A('F', 'shiverpine', 'Shiverpine Forest', cc(1, 1, 0.5, 0.45), 650, [21, 23], ['rwraith', 'fhexer', 'icebat']);
  A('F', 'glacier', 'Glacier\'s Maw', cc(0, 1, 0.5, 0.5), 650, [23, 25], ['gwarder', 'fknight', 'yeti']);
  A('C', 'ashplains', 'Ashen Plains', cc(1, 3, 0.5, 0.5), 650, [25, 27], ['mimp', 'chound']);
  A('C', 'lavafields', 'Lava Fields', cc(0, 4, 0.5, 0.5), 650, [27, 29], ['looze', 'abomb', 'fbloater']);
  A('C', 'spire', 'Obsidian Spire', cc(1, 2, 0.5, 0.5), 650, [29, 31], ['oknight', 'chexer', 'fwraith']);
  A('C', 'moltencore', 'Molten Core', cc(0, 2, 0.5, 0.55), 650, [30, 32], ['mbrute2', 'fwarder', 'fwraith']);
  A('R', 'approach', 'Shattered Approach', cc(2, 2, 0.5, 0.5), 650, [32, 34], ['vimp', 'gloom', 'rhound']);
  A('R', 'expanse', 'Whispering Expanse', cc(3, 2, 0.5, 0.35), 620, [34, 36], ['vhexer', 'rwraith2', 'vbloater']);
  A('R', 'heights', 'Fractured Heights', cc(2, 1, 0.5, 0.5), 650, [36, 38], ['dknight', 'rwarder', 'abrute']);
  A('R', 'heart', 'The Riftscar Heart', cc(3, 1, 0.55, 0.5), 650, [38, 40], ['abrute', 'vhexer', 'dknight', 'rtoad']);
  R.AREAS = {};
  for (const k in R.ZONES) for (const a of R.ZONES[k].areas) R.AREAS[a.id] = a;

  /* ------------------------------------------------------------------ bosses: the rift's six, renamed and recoloured as the
     Riftlands' dungeon lords and world bosses. base is the index into PS.Bosses.DEFS, whose attack patterns they keep. */
  R.BOSSES = {
    grimtusk: { base: 0, name: 'Grimtusk', title: 'the Boar King', color: '#a8683b' },
    vexara:   { base: 1, name: 'Queen Vexara', title: 'of the Sunken Hive', color: '#8fe04a' },
    ankhareth:{ base: 2, name: 'Ankhareth', title: 'the Sand King', color: '#f0c040' },
    isolde:   { base: 5, name: 'Isolde', title: 'the Frost Mirror', color: '#9fe6ff' },
    ignara:   { base: 4, name: 'Ignara', title: 'Heart of the Forge', color: '#ff7a3d' },
    azhmodai: { base: 3, name: 'Azhmodai', title: 'the Rift Lord', color: '#c06bff' },
    mirefang: { base: 1, name: 'Mother Mirefang', title: 'Terror of the Fen', color: '#3f8a4a', world: true },
    colossus: { base: 0, name: 'The Frost Colossus', title: 'Who Walks the Spires', color: '#bfe6ff', world: true },
    vulkhan:  { base: 2, name: 'Pyrelord Vulkhan', title: 'the Ashen Crown', color: '#ff4a2a', world: true },
    solenne:  { base: 4, name: 'Solenne', title: 'the Dying Star', color: '#ffc46b', world: true },
    veyra:    { base: 5, name: 'Veyra', title: 'the Mirror', color: '#ffb3e6' },
  };
  for (const id in R.BOSSES) R.BOSSES[id].id = id;
  // a boss's health, attack and touch at level 1 before hpK/dmK and the fight's own multiplier (dungeon 0.5, world 2.4, ...)
  R.BOSS_HP = 650; R.BOSS_ATK = 22; R.BOSS_TOUCH = 13;
  R.WORLD_BOSSES = [
    { id: 'mirefang', at: cc(4, 2, 0.25, 0.35), lvl: 14, respawn: 900 },
    { id: 'colossus', at: cc(0, 0, 0.22, 0.25), lvl: 27, respawn: 900 },
    { id: 'vulkhan', at: cc(0, 2, 0.25, 0.3), lvl: 34, respawn: 900 },
    { id: 'solenne', at: cc(3, 1, 0.75, 0.2), lvl: 42, respawn: 1200 },
  ];

  /* rare elites: a named champion with affixes that roams its area. respawn in seconds of play */
  R.RARES = [
    { id: 'bristleback', name: 'Old Bristleback', foe: 'boar', area: 'meadow', lvl: 4, affixes: ['frenzied'] },
    { id: 'kurg', name: 'Kurg the Bandit King', foe: 'bbruiser', area: 'hollow', lvl: 7, affixes: ['shielded'] },
    { id: 'mirefangpup', name: 'Gulper', foe: 'mtoad', area: 'shallows', lvl: 9, affixes: ['volatile'] },
    { id: 'witchqueen', name: 'Hagatha the Rotten', foe: 'bhexer', area: 'witchmoss', lvl: 13, affixes: ['mending', 'blinking'] },
    { id: 'sandscourge', name: 'Sandscourge', foe: 'scorpid', area: 'canyon', lvl: 16, affixes: ['molten'] },
    { id: 'pharaoh', name: 'Nefer-Akh the Undying', foe: 'mummy', area: 'necropolis', lvl: 18, affixes: ['splitting', 'warding'] },
    { id: 'frostjaw', name: 'Old Frostjaw', foe: 'fwolf', area: 'yetipass', lvl: 23, affixes: ['frenzied', 'shielded'] },
    { id: 'wendigo', name: 'The Wendigo', foe: 'yeti', area: 'glacier', lvl: 26, affixes: ['grasping', 'brooding'] },
    { id: 'pyreclaw', name: 'Pyreclaw', foe: 'chound', area: 'ashplains', lvl: 28, affixes: ['molten', 'frenzied'] },
    { id: 'obsidianlord', name: 'Lord Obsidius', foe: 'oknight', area: 'spire', lvl: 32, affixes: ['shielded', 'warding'] },
    { id: 'voidmaw', name: 'Voidmaw', foe: 'abrute', area: 'heights', lvl: 38, affixes: ['grasping', 'volatile'] },
    { id: 'whisperer', name: 'The Whisperer', foe: 'vhexer', area: 'heart', lvl: 41, affixes: ['blinking', 'mending', 'splitting'] },
  ];

  /* ------------------------------------------------------------------ dungeons */
  R.DUNGEONS = {
    hollowroot: { name: 'Hollowroot Burrows', zone: 'V', at: cc(2, 3, 0.18, 0.2), lvl: 6, boss: 'grimtusk', foes: ['boar', 'thornling', 'wolf', 'kobold'], mini: { name: 'Rootmother Thessa', foe: 'qbrute' },
      pal: { floor: '#3a3226', floor2: '#463b2c', wall: '#22301c', top: '#4f6a36', accent: '#a8d86a' } },
    bogtemple: { name: 'Sunken Bog Temple', zone: 'M', at: cc(4, 2, 0.78, 0.25), lvl: 12, boss: 'vexara', foes: ['ooze', 'drowned', 'bhexer', 'sbloater', 'mtoad'], mini: { name: 'High Priest Murk', foe: 'bhexer' },
      pal: { floor: '#2a3a34', floor2: '#33463e', wall: '#1a2620', top: '#3f6150', accent: '#9fe0a0' } },
    sandtomb: { name: 'Tomb of the Sand King', zone: 'D', at: cc(4, 0, 0.2, 0.22), lvl: 18, boss: 'ankhareth', foes: ['twraith', 'mummy', 'scarab', 'dhexer', 'scorpid'], mini: { name: 'Vizier Sethu', foe: 'dhexer' },
      pal: { floor: '#6a5434', floor2: '#7a6440', wall: '#3a2c18', top: '#a8844a', accent: '#ffe1a0' } },
    citadel: { name: 'Frostfang Citadel', zone: 'F', at: cc(0, 1, 0.3, 0.78), lvl: 25, boss: 'isolde', foes: ['fknight', 'rwraith', 'fhexer', 'yeti', 'icebat'], mini: { name: 'Knight-Captain Hrimgar', foe: 'fknight' },
      pal: { floor: '#5a6a78', floor2: '#667888', wall: '#2a3440', top: '#8aa8c0', accent: '#bdf0ff' } },
    forge: { name: 'The Caldera Forge', zone: 'C', at: cc(0, 2, 0.75, 0.22), lvl: 32, boss: 'ignara', foes: ['oknight', 'mimp', 'looze', 'chexer', 'mbrute2'], mini: { name: 'Anvilheart', foe: 'mbrute2' },
      pal: { floor: '#3a2624', floor2: '#46302c', wall: '#1c1012', top: '#6a3a2a', accent: '#ff7a3d' } },
    throne: { name: 'The Rift Throne', zone: 'R', at: cc(3, 1, 0.05, 0.18), lvl: 40, boss: 'azhmodai', foes: ['dknight', 'vhexer', 'rwraith2', 'abrute', 'gloom', 'vbloater'], mini: { name: 'Herald of the Throne', foe: 'dknight' },
      pal: { floor: '#2a1c3a', floor2: '#342448', wall: '#120a1c', top: '#4a2a6a', accent: '#c06bff' } },
  };
  for (const id in R.DUNGEONS) R.DUNGEONS[id].id = id;
  R.HEROIC_LVL = 42;           // heroic dungeons play at this level, whatever the dungeon
  R.KEY_MAX = 30;              // keystone levels above heroic
  R.keyHp = (k) => Math.pow(1.11, k);
  R.keyDmg = (k) => Math.pow(1.07, k);
  R.KEY_TIME = 600;            // seconds to beat a keystone run for an upgrade

  /* ------------------------------------------------------------------ materials */
  R.MATS = {};
  const MAT = (id, name, icon, color, tier, kind, value) => { R.MATS[id] = { id, name, icon, color, tier, kind, value }; };
  const ORE = ['Copper Ore', 'Iron Ore', 'Sunsteel Ore', 'Mithril Ore', 'Obsidian Shard', 'Voidstone'];
  const BAR = ['Copper Bar', 'Iron Bar', 'Sunsteel Bar', 'Mithril Bar', 'Obsidian Ingot', 'Voidsteel Bar'];
  const HERB = ['Sunleaf', 'Mireweed', 'Duneflower', 'Frostbloom', 'Emberroot', 'Riftlotus'];
  const FISH = ['Brook Trout', 'Mud Carp', 'Sand Eel', 'Icefin Salmon', 'Lava Eel', 'Void Angler'];
  const GEM = ['Quartz', 'Garnet', 'Topaz', 'Sapphire', 'Ruby', 'Voidgem'];
  const ESS = ['Faint Essence', 'Murky Essence', 'Sunbaked Essence', 'Frozen Essence', 'Smoldering Essence', 'Rift Essence'];
  const ORE_COL = ['#d8884a', '#a8a8b8', '#ffd060', '#9fe6ff', '#4a3a5a', '#c06bff'];
  const HERB_COL = ['#d8e28a', '#6aa83a', '#ffb070', '#bdf0ff', '#ff6a2a', '#e3b8ff'];
  const GEM_COL = ['#f0f0f0', '#c83a4a', '#ffc040', '#4a8aff', '#ff3a3a', '#a04aff'];
  for (let t = 1; t <= 6; t++) {
    MAT('ore' + t, ORE[t - 1], 'crystal', ORE_COL[t - 1], t, 'ore', 2 + t * 3);
    MAT('bar' + t, BAR[t - 1], 'anvil', ORE_COL[t - 1], t, 'bar', 6 + t * 7);
    MAT('herb' + t, HERB[t - 1], 'leaf', HERB_COL[t - 1], t, 'herb', 2 + t * 3);
    MAT('fish' + t, FISH[t - 1], 'fish', ['#8ab8d8', '#8a7a5a', '#d8b878', '#bfe6ff', '#ff7a3d', '#9b6bff'][t - 1], t, 'fish', 3 + t * 3);
    MAT('gem' + t, GEM[t - 1], 'gem', GEM_COL[t - 1], t, 'gem', 15 + t * 12);
    MAT('ess' + t, ESS[t - 1], 'spark', ['#d8d0b8', '#6a8a5a', '#ffb060', '#9fe6ff', '#ff6a3a', '#c06bff'][t - 1], t, 'ess', 4 + t * 4);
  }
  MAT('dust', 'Arcane Dust', 'spark', '#8ad1ff', 1, 'salvage', 3);
  MAT('crystal', 'Rift Crystal', 'crystal', '#c77dff', 3, 'salvage', 15);
  MAT('ember', 'Legendary Ember', 'flame', '#ffb43d', 5, 'salvage', 60);
  // quest items: dropped only while a quest asks for them, never sold
  R.QITEMS = {
    wolfpelt: { name: 'Wolf Pelt', icon: 'paw', color: '#a8a8b8' },
    toadgland: { name: 'Toad Gland', icon: 'drop', color: '#6aa83a' },
    stinger: { name: 'Scorpid Stinger', icon: 'fang', color: '#ffb060' },
    yetihide: { name: 'Yeti Hide', icon: 'paw', color: '#e8f0f8' },
    cinderfang: { name: 'Cinder Fang', icon: 'fang', color: '#ff6a2a' },
    shard: { name: 'Whispering Shard', icon: 'crystal', color: '#c06bff' },
    tusk: { name: 'Boar Tusk', icon: 'fang', color: '#f1e9d6' },
    sporesac: { name: 'Spore Sac', icon: 'spores', color: '#c8d84a' },
  };

  /* ------------------------------------------------------------------ professions */
  R.PROFS = {
    mining:      { name: 'Mining',        icon: 'pickaxe', kind: 'gather', color: '#d8884a', text: 'Break ore veins for ore and the odd gem.' },
    herbalism:   { name: 'Herbalism',     icon: 'leaf',    kind: 'gather', color: '#8fe04a', text: 'Pick herbs for alchemy and cooking.' },
    fishing:     { name: 'Fishing',       icon: 'fish',    kind: 'gather', color: '#5db4ff', text: 'Cast at shimmering water. Strike when the needle is in the gold.' },
    smithing:    { name: 'Smithing',      icon: 'anvil',   kind: 'craft',  color: '#ffb061', text: 'Smelt bars, forge weapons and armour, temper enhancement stones.' },
    alchemy:     { name: 'Alchemy',       icon: 'flask',   kind: 'craft',  color: '#c77dff', text: 'Brew healing potions and elixirs that last ten minutes.' },
    cooking:     { name: 'Cooking',       icon: 'fire',    kind: 'craft',  color: '#ff7a3d', text: 'Cook your catch into meals: one food buff at a time.' },
    jewelcrafting: { name: 'Jewelcrafting', icon: 'gem',   kind: 'craft',  color: '#6fd8ff', text: 'Set gems into rings, amulets and charms.' },
  };
  R.PROF_IDS = Object.keys(R.PROFS);
  R.PROF_MAX = 100;
  /** skill points needed for the next profession level */
  R.profReq = (lv) => 3 + Math.floor(lv * 0.22);
  /** profession skill a node or recipe of tier t asks for */
  R.tierSkill = (t) => [0, 0, 18, 36, 54, 72, 88][t];

  /* consumables: potions (key 1), elixirs (key 3), food (key 2). dur in seconds of play */
  R.CONS = {};
  const CON = (id, o) => { R.CONS[id] = Object.assign({ id }, o); };
  const POT = ['Minor', 'Lesser', 'Greater', 'Superior', 'Major', 'Rift'];
  for (let t = 1; t <= 6; t++) CON('pot' + t, { name: POT[t - 1] + ' Healing Potion', kind: 'potion', icon: 'potion', color: '#7dffa0', tier: t, heal: 0.32 + t * 0.03, flat: 30 + t * 45, value: 6 + t * 8, text: `Restores ${30 + t * 45} health plus ${Math.round((0.32 + t * 0.03) * 100)}% of your max health.` });
  const ELIX = [
    ['might', 'Elixir of Might', 'fist', '#ff8a5a', 'damage', (s, t) => { s.dmg += 0.06 + t * 0.02; }, (t) => `+${6 + t * 2}% damage`],
    ['fort', 'Elixir of Fortitude', 'heart', '#7dffa0', 'health', (s, t) => { s.maxHp += 20 + t * 22; s.armor += 2 + t * 2; }, (t) => `+${20 + t * 22} max health, +${2 + t * 2} armor`],
    ['swift', 'Elixir of Swiftness', 'boot', '#8ad1ff', 'speed', (s, t) => { s.speed *= 1.06 + t * 0.01; s.atkSpd += 0.05 + t * 0.015; }, (t) => `+${6 + t}% move speed, +${Math.round(5 + t * 1.5)}% attack speed`],
    ['fortune', 'Elixir of Fortune', 'clover', '#ffd35c', 'fortune', (s, t) => { s.m.mf = (s.m.mf || 0) + 20 + t * 8; s.gold += 0.15 + t * 0.05; }, (t) => `+${20 + t * 8}% magic find, +${15 + t * 5}% gold`],
    ['wisdom', 'Elixir of Wisdom', 'book', '#c9a3ff', 'wisdom', (s, t) => { s.xp += 0.1 + t * 0.03; }, (t) => `+${10 + t * 3}% experience`],
  ];
  for (const [id, name, icon, color, kind, apply, text] of ELIX) {
    for (const t of [2, 4, 6]) CON(id + t, { name: (t === 2 ? 'Lesser ' : t === 6 ? 'Grand ' : '') + name, kind: 'elixir', group: kind, icon, color, tier: t, dur: 600, apply: (s) => apply(s, t), value: 10 + t * 10, text: text(t) + ' for 10 minutes.' });
  }
  CON('titan', { name: 'Flask of the Titan', kind: 'elixir', group: 'titan', icon: 'flask', color: '#ffb43d', tier: 6, dur: 1800, value: 200,
    apply: (s) => { s.dmg += 0.18; s.maxHp += 160; s.atkSpd += 0.08; }, text: '+18% damage, +160 max health and +8% attack speed for 30 minutes.' });
  CON('scroll_xp', { name: 'Scroll of Insight', kind: 'elixir', group: 'scroll', icon: 'book', color: '#c9a3ff', tier: 3, dur: 1800, value: 50, apply: (s) => { s.xp += 0.5; }, text: '+50% experience for 30 minutes.' });
  const FOOD = [
    ['Grilled Trout', (s) => { s.regen += 1.5; s.maxHp += 20; }, '+1.5 regeneration and +20 max health'],
    ['Mudfish Stew', (s) => { s.regen += 2.5; s.armor += 6; }, '+2.5 regeneration and +6 armor'],
    ['Spiced Sand Eel', (s) => { s.crit += 0.04; s.regen += 2; }, '+4% critical chance and +2 regeneration'],
    ['Icefin Chowder', (s) => { s.maxHp += 90; s.regen += 3; }, '+90 max health and +3 regeneration'],
    ['Lava-Seared Eel', (s) => { s.dmg += 0.08; s.regen += 3; }, '+8% damage and +3 regeneration'],
    ['Riftfeast Platter', (s) => { s.dmg += 0.1; s.maxHp += 140; s.regen += 4; }, '+10% damage, +140 max health and +4 regeneration'],
  ];
  FOOD.forEach(([name, apply, text], i) => CON('food' + (i + 1), { name, kind: 'food', icon: 'fire', color: '#ffb061', tier: i + 1, dur: 900, apply, value: 8 + i * 9, text: text + ' for 15 minutes.' }));

  /* ------------------------------------------------------------------ gear */
  R.SLOTS = ['weapon', 'offhand', 'head', 'shoulders', 'chest', 'hands', 'legs', 'feet', 'neck', 'ring1', 'ring2', 'trinket'];
  R.SLOT_NAME = { weapon: 'Weapon', offhand: 'Off-hand', head: 'Head', shoulders: 'Shoulders', chest: 'Chest', hands: 'Hands', legs: 'Legs', feet: 'Feet', neck: 'Neck', ring: 'Ring', ring1: 'Ring', ring2: 'Ring', trinket: 'Trinket' };
  R.SLOT_ICON = { weapon: 'sword', offhand: 'shield', head: 'helm', shoulders: 'pauldron', chest: 'armor', hands: 'glove', legs: 'greaves', feet: 'boot', neck: 'amulet', ring: 'ring', ring1: 'ring', ring2: 'ring', trinket: 'idol' };
  R.ARMOR_SLOTS = ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet'];
  R.SLOT_W = { head: 0.8, shoulders: 0.7, chest: 1, hands: 0.6, legs: 0.9, feet: 0.6 };
  R.TYPE_K = { plate: { armor: 3.2, vit: 1.25 }, leather: { armor: 2, vit: 1 }, cloth: { armor: 1.5, vit: 0.95 } };
  R.RARITY = [
    { id: 'common',    name: 'Common',    color: '#c8ccd8', mult: 0.86, affixes: 0, w: 52 },
    { id: 'uncommon',  name: 'Uncommon',  color: '#6fe08a', mult: 0.95, affixes: 1, w: 32 },
    { id: 'rare',      name: 'Rare',      color: '#5db4ff', mult: 1.05, affixes: 2, w: 12 },
    { id: 'epic',      name: 'Epic',      color: '#c77dff', mult: 1.15, affixes: 3, w: 3.4 },
    { id: 'legendary', name: 'Legendary', color: '#ffb43d', mult: 1.28, affixes: 3, w: 0.55 },
    { id: 'set',       name: 'Set',       color: '#3fe8b0', mult: 1.22, affixes: 2, w: 0 },
  ];
  /* material names by tier, for item naming */
  R.MATNAME = {
    plate: ['Copper', 'Iron', 'Sunsteel', 'Mithril', 'Obsidian', 'Voidforged'],
    leather: ['Rawhide', 'Bogleather', 'Dunehide', 'Frostpelt', 'Ashscale', 'Riftstalker'],
    cloth: ['Linen', 'Mosswoven', 'Silkweave', 'Frostweave', 'Emberweave', 'Starwoven'],
    wood: ['Ashwood', 'Willow', 'Ironbark', 'Frostpine', 'Charwood', 'Voidwood'],
    jewel: ['Copper', 'Silver', 'Golden', 'Mithril', 'Obsidian', 'Riftbound'],
  };
  R.NOUNS = {
    plate: { head: 'Helm', shoulders: 'Pauldrons', chest: 'Breastplate', hands: 'Gauntlets', legs: 'Legplates', feet: 'Sabatons' },
    leather: { head: 'Hood', shoulders: 'Mantle', chest: 'Jerkin', hands: 'Grips', legs: 'Leggings', feet: 'Boots' },
    cloth: { head: 'Cowl', shoulders: 'Shoulderpads', chest: 'Robe', hands: 'Gloves', legs: 'Trousers', feet: 'Slippers' },
  };
  /* weapons and off-hands by class: implicit is a small flavour stat on top of weapon damage */
  R.WEAPONS = {
    vanguard: [
      { id: 'greatsword', name: 'Greatsword', mat: 'plate', implicit: ['area', 0.6] },
      { id: 'waraxe', name: 'Waraxe', mat: 'plate', implicit: ['crit', 0.8] },
      { id: 'warhammer', name: 'Warhammer', mat: 'plate', implicit: ['vit', 0.6] },
    ],
    pyromancer: [
      { id: 'staff', name: 'Staff', mat: 'wood', implicit: ['area', 0.6] },
      { id: 'wand', name: 'Wand', mat: 'wood', implicit: ['haste', 0.7] },
      { id: 'scepter', name: 'Scepter', mat: 'jewel', implicit: ['cdr', 0.7] },
    ],
    ranger: [
      { id: 'longbow', name: 'Longbow', mat: 'wood', implicit: ['critDmg', 0.7] },
      { id: 'shortbow', name: 'Shortbow', mat: 'wood', implicit: ['haste', 0.7] },
      { id: 'crossbow', name: 'Crossbow', mat: 'plate', implicit: ['power', 0.5] },
    ],
  };
  R.OFFHANDS = {
    vanguard: [{ id: 'shield', name: 'Shield', mat: 'plate', base: ['armor', 'vit'] }, { id: 'banner', name: 'Warbanner', mat: 'cloth', base: ['power', 'haste'] }],
    pyromancer: [{ id: 'grimoire', name: 'Grimoire', mat: 'cloth', base: ['power', 'cdr'] }, { id: 'orb', name: 'Orb', mat: 'jewel', base: ['crit', 'el_fire'] }],
    ranger: [{ id: 'quiver', name: 'Quiver', mat: 'leather', base: ['haste', 'critDmg'] }, { id: 'buckler', name: 'Buckler', mat: 'leather', base: ['armor', 'dodge'] }],
  };
  R.JEWEL_NOUNS = { neck: ['Amulet', 'Pendant', 'Choker'], ring: ['Band', 'Ring', 'Signet'], trinket: ['Charm', 'Idol', 'Talisman'] };

  /* affixes: per-roll value at item level il is (a + b * il) * rarity mult * roll(0.7..1). slot lists where it may roll */
  const pc = (v) => '+' + (Math.round(v * 1000) / 10) + '%';
  const fl = (v) => '+' + Math.round(v);
  const f1 = (v) => '+' + (Math.round(v * 10) / 10);
  R.STATS = {
    power:   { name: 'Damage',           a: 0.03, b: 0.0042, fmt: pc, w: 10, apply: (s, v) => { s.dmg += v; } },
    vit:     { name: 'Max health',       a: 5, b: 2.4, fmt: fl, w: 10, apply: (s, v) => { s.maxHp += v; } },
    armor:   { name: 'Armor',            a: 2, b: 0.55, fmt: fl, w: 7, apply: (s, v) => { s.armor += v; } },
    crit:    { name: 'Critical chance',  a: 0.012, b: 0.0007, fmt: pc, w: 7, apply: (s, v) => { s.crit += v; } },
    critDmg: { name: 'Critical damage',  a: 0.05, b: 0.0045, fmt: pc, w: 6, apply: (s, v) => { s.critMult += v; } },
    haste:   { name: 'Attack speed',     a: 0.02, b: 0.0017, fmt: pc, w: 7, apply: (s, v) => { s.atkSpd += v; } },
    speed:   { name: 'Move speed',       a: 0.02, b: 0.0006, fmt: pc, w: 3, slots: ['feet', 'legs', 'trinket', 'neck'], apply: (s, v) => { s.speed *= 1 + v; } },
    regen:   { name: 'Regeneration',     a: 0.25, b: 0.06, fmt: f1, w: 5, apply: (s, v) => { s.regen += v; } },
    area:    { name: 'Area of effect',   a: 0.02, b: 0.0018, fmt: pc, w: 5, apply: (s, v) => { s.area += v; } },
    cdr:     { name: 'Ability haste',    a: 0.03, b: 0.0022, fmt: pc, w: 5, apply: (s, v) => { s.abilityHaste += v; } },
    leech:   { name: 'Life steal',       a: 0.003, b: 0.00012, fmt: pc, w: 2, slots: ['weapon', 'ring', 'neck', 'hands'], apply: (s, v) => { s.lifesteal += v; } },
    dodge:   { name: 'Dodge',            a: 0.01, b: 0.0004, fmt: pc, w: 3, apply: (s, v) => { s.dodge += v; } },
    status:  { name: 'Status damage',    a: 0.04, b: 0.004, fmt: pc, w: 4, apply: (s, v) => { s.statusDmg += v; } },
    bossDmg: { name: 'Damage to elites and bosses', a: 0.03, b: 0.003, fmt: pc, w: 3, apply: (s, v) => { s.bossDmg += v; } },
    dashCd:  { name: 'Dash recharge',    a: 0.03, b: 0.0012, fmt: pc, w: 2, slots: ['feet', 'legs', 'trinket'], apply: (s, v) => { s.dashCd *= 1 - Math.min(0.5, v); } },
    mf:      { name: 'Magic find',       a: 3, b: 0.45, fmt: (v) => '+' + Math.round(v) + '%', w: 3, slots: ['neck', 'ring', 'trinket', 'head', 'hands'], apply: (s, v) => { s.m.mf = (s.m.mf || 0) + v; } },
    xpb:     { name: 'Experience',       a: 0.02, b: 0.0012, fmt: pc, w: 2, slots: ['neck', 'ring', 'trinket', 'head'], apply: (s, v) => { s.xp += v; } },
    gf:      { name: 'Gold find',        a: 0.05, b: 0.006, fmt: pc, w: 2, slots: ['neck', 'ring', 'trinket', 'hands'], apply: (s, v) => { s.gold += v; } },
    pickup:  { name: 'Pickup range',     a: 8, b: 0.8, fmt: fl, w: 2, slots: ['neck', 'ring', 'trinket', 'feet'], apply: (s, v) => { s.pickup += v; } },
  };
  const EL_NAMES = { fire: 'Ember', frost: 'Rime', storm: 'Tempest', venom: 'Blight', steel: 'Iron', void: 'Abyss' };
  for (const el in EL_NAMES) R.STATS['el_' + el] = { name: EL_NAMES[el] + ' damage', a: 0.04, b: 0.0048, fmt: pc, w: 2.2, apply: (s, v) => { s.el[el] += v; } };
  for (const k in R.STATS) R.STATS[k].id = k;
  /* stats each class leans on: drops roll them more often for that class */
  R.CLASS_STATS = {
    vanguard: ['power', 'vit', 'armor', 'haste', 'area', 'el_steel', 'critDmg', 'regen'],
    pyromancer: ['power', 'el_fire', 'cdr', 'crit', 'area', 'status', 'haste', 'critDmg'],
    ranger: ['power', 'crit', 'critDmg', 'haste', 'el_venom', 'el_steel', 'dodge', 'speed'],
  };
  /* name parts from the strongest affix */
  R.SUFFIX = {
    power: 'of Might', vit: 'of the Bear', armor: 'of the Bulwark', crit: 'of Precision', critDmg: 'of Ruin', haste: 'of Fury', speed: 'of the Wind',
    regen: 'of Renewal', area: 'of the Tempest', cdr: 'of Focus', leech: 'of the Leech', dodge: 'of Shadows', status: 'of Affliction',
    bossDmg: 'of the Slayer', dashCd: 'of Haste', mf: 'of Fortune', xpb: 'of Wisdom', gf: 'of Greed', pickup: 'of the Magpie',
    el_fire: 'of Embers', el_frost: 'of Winter', el_storm: 'of Storms', el_venom: 'of Venom', el_steel: 'of Steel', el_void: 'of the Void',
  };
  R.EPIC_PREFIX = ['Wrathforged', 'Duskwoven', 'Stormbound', 'Bloodsworn', 'Starfallen', 'Grimward', 'Dawnbringer\'s', 'Oathkeeper\'s', 'Shadowmoon', 'Emberheart', 'Frostborne', 'Riftmarked', 'Kingslayer\'s', 'Soulbound', 'Thunderous', 'Venomous'];
  R.RARE_PREFIX = ['Sturdy', 'Keen', 'Gleaming', 'Fine', 'Polished', 'Runed', 'Tempered', 'Hardened', 'Swift', 'Fierce'];

  /* ------------------------------------------------------------------ set bonuses and legendary powers
     Each bonus or power may give stats (apply(s, p), run on every recalc, once a second), and hooks:
       dmg(p) -> multiplier on all damage dealt this frame      hurt(p, src) -> multiplier on damage taken
       kill(p, e)  hurt event: hit(p, d)  dash(p)  ability(p)  tick(p, dt)  cheat(p) -> true to refuse a death
     Helpers in rpg.js (PS.RPG.fx) give them the means: aoe, bolt, meteor, nova and so on. */
  const X = () => PS.RPG.fx;
  R.SETS = [
    /* ---- Vanguard */
    { id: 'bloodreaver', name: 'Bloodreaver\'s Fury', cls: 'vanguard', spec: 0, tier: 'dungeon', slots: ['head', 'chest', 'hands', 'feet'], stats: ['power', 'haste', 'leech'],
      bonus: {
        2: { text: '+12% attack speed.', apply: (s) => { s.atkSpd += 0.12; } },
        4: { text: 'Kills grant Fury: +1.5% damage per stack for 6 seconds, up to 20 stacks.', kill: (p) => X().stack(p, 'fury', 20, 6), dmg: (p) => 1 + 0.015 * X().stacks(p, 'fury') },
      } },
    { id: 'crimsontide', name: 'Crimson Tide Regalia', cls: 'vanguard', spec: 0, tier: 'rift', slots: ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet'], stats: ['power', 'haste', 'critDmg'],
      bonus: {
        2: { text: 'You gain Bloodlust, and Frenzy stacks 10 higher.', apply: (s) => { s.f.bloodlust = 1; s.m.frenzyMax = (s.m.frenzyMax || 0) + 10; } },
        4: { text: 'You gain Rampage. At full Frenzy you take 25% less damage.', apply: (s) => { s.f.rampage = 1; }, hurt: (p) => (p.frenzy >= p.frenzyMax ? 0.75 : 1) },
        6: { text: 'Kills at full Frenzy erupt in a blood nova (400% power) and heal you for 1% of your max health.', kill: (p, e) => { if (p.frenzy >= p.frenzyMax) { X().nova(e.x, e.y, 130, 4, 'steel', '#ff5a5a', 'Blood Nova'); p.heal(p.stats.maxHp * 0.01, true); } } },
      } },
    { id: 'bastion', name: 'Bastion of the Unbroken', cls: 'vanguard', spec: 1, tier: 'dungeon', slots: ['head', 'chest', 'legs', 'feet'], stats: ['vit', 'armor', 'regen'],
      bonus: {
        2: { text: '+12% max health and +10 armor.', apply: (s) => { s.hpMult += 0.12; s.armor += 10; } },
        4: { text: 'You gain Retribution and Unbreakable.', apply: (s) => { s.f.retribution = 1; s.f.barrier = 1; } },
      } },
    { id: 'aegis', name: 'Aegis of the Last Bastion', cls: 'vanguard', spec: 1, tier: 'rift', slots: ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet'], stats: ['vit', 'armor', 'cdr'],
      bonus: {
        2: { text: '+20% max health and +15 armor.', apply: (s) => { s.hpMult += 0.2; s.armor += 15; } },
        4: { text: 'Being hit releases an Aegis Shockwave scaled with your armor (once every 2 seconds) and you take 20% less damage for 3 seconds.', hit: (p) => { if (X().ready(p, 'aegis', 2)) { X().nova(p.x, p.y, 180, 3 + p.stats.armor * 0.04, 'steel', '#9fd0ff', 'Aegis Shockwave'); X().buff(p, 'aegisdr', 3); } }, hurt: (p) => (X().has(p, 'aegisdr') ? 0.8 : 1) },
        6: { text: 'While Whirlwind spins you take 60% less damage and deal 40% more.', hurt: (p) => (p.whirlT > 0 ? 0.4 : 1), dmg: (p) => (p.whirlT > 0 ? 1.4 : 1) },
      } },
    { id: 'warmaster', name: 'Warmaster\'s Panoply', cls: 'vanguard', spec: 2, tier: 'dungeon', slots: ['head', 'chest', 'hands', 'legs'], stats: ['power', 'area', 'critDmg'],
      bonus: {
        2: { text: '+15% area.', apply: (s) => { s.area += 0.15; } },
        4: { text: 'You gain Sweeping Arc and Blade Wave.', apply: (s) => { s.f.sweeping = 1; s.f.bladeWave = 1; } },
      } },
    { id: 'conqueror', name: 'Conqueror\'s Warplate', cls: 'vanguard', spec: 2, tier: 'rift', slots: ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet'], stats: ['power', 'area', 'bossDmg'],
      bonus: {
        2: { text: '+20% damage to elites and bosses.', apply: (s) => { s.bossDmg += 0.2; } },
        4: { text: 'Whirlwind gains Cyclone.', apply: (s) => { s.f.cyclone = 1; } },
        6: { text: 'Whirlwind calls down six blades from the sky around you, each striking for 500% power.', ability: (p) => X().swordRain(p, 6, 5) },
      } },
    /* ---- Pyromancer */
    { id: 'cinderheart', name: 'Cinderheart Vestments', cls: 'pyromancer', spec: 0, tier: 'dungeon', slots: ['head', 'chest', 'hands', 'feet'], stats: ['el_fire', 'status', 'power'],
      bonus: {
        2: { text: '+20% Ember damage.', apply: (s) => { s.el.fire += 0.2; } },
        4: { text: 'You gain Combustion and Wildfire.', apply: (s) => { s.f.combustion = 1; s.f.wildfire = 1; } },
      } },
    { id: 'eternalpyre', name: 'Regalia of the Eternal Pyre', cls: 'pyromancer', spec: 0, tier: 'rift', slots: ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet'], stats: ['el_fire', 'status', 'crit'],
      bonus: {
        2: { text: 'Burn deals 40% more damage.', apply: (s) => { s.statusDmg += 0.4; } },
        4: { text: 'You gain Hot Streak and +10% critical chance.', apply: (s) => { s.f.hotStreak = 1; s.crit += 0.1; } },
        6: { text: 'Burning enemies explode when they die, dealing 350% power to everything near.', kill: (p, e) => { if (e.burnT > 0 && X().ready(p, 'pyre', 0.12)) X().nova(e.x, e.y, 110, 3.5, 'fire', '#ff7a3d', 'Eternal Pyre'); } },
      } },
    { id: 'spellweaver', name: 'Spellweaver\'s Attire', cls: 'pyromancer', spec: 1, tier: 'dungeon', slots: ['head', 'chest', 'legs', 'feet'], stats: ['cdr', 'haste', 'crit'],
      bonus: {
        2: { text: '+20% ability haste.', apply: (s) => { s.abilityHaste += 0.2; } },
        4: { text: 'You gain Twin Bolt and Overload.', apply: (s) => { s.f.twinBolt = 1; s.f.overload = 1; } },
      } },
    { id: 'paradox', name: 'Archmage\'s Paradox', cls: 'pyromancer', spec: 1, tier: 'rift', slots: ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet'], stats: ['cdr', 'haste', 'power'],
      bonus: {
        2: { text: '+1 projectile.', apply: (s) => { s.proj += 1; } },
        4: { text: 'You gain Arcane Surge. Casting Cataclysm refills your dash charges.', apply: (s) => { s.f.surge = 1; s.abilityHaste += 0.25; }, ability: (p) => { p.dashCharges = p.stats.dashCharges; } },
        6: { text: 'Cataclysm calls down three more meteors around its target.', ability: (p) => X().meteors(p, 3, 60) },
      } },
    { id: 'ashborn', name: 'Ashborn Raiment', cls: 'pyromancer', spec: 2, tier: 'dungeon', slots: ['head', 'chest', 'hands', 'legs'], stats: ['vit', 'regen', 'el_fire'],
      bonus: {
        2: { text: '+25% max health.', apply: (s) => { s.hpMult += 0.25; } },
        4: { text: 'You gain Ember Shield and Flame Dash.', apply: (s) => { s.f.emberShield = 1; s.f.flameDash = 1; s.dashCd *= 0.75; } },
      } },
    { id: 'undying', name: 'Plumage of the Undying Phoenix', cls: 'pyromancer', spec: 2, tier: 'rift', slots: ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet'], stats: ['vit', 'regen', 'power'],
      bonus: {
        2: { text: '+3 regeneration and +10% damage.', apply: (s) => { s.regen += 3; s.dmg += 0.1; } },
        4: { text: 'You gain Rebirth: rise once from death, and deal 30% more damage after.', apply: (s) => { s.revives += 1; s.f.rebirth = 1; } },
        6: { text: 'Phoenix Ward: once every 45 seconds, a killing blow instead restores 40% of your health in a burst of flame.', cheat: (p) => { if (!X().ready(p, 'phoenix', 45)) return false; p.hp = p.stats.maxHp * 0.4; p.inv = 2; X().nova(p.x, p.y, 260, 8, 'fire', '#ffd06b', 'Phoenix Ward'); return true; } },
      } },
    /* ---- Ranger */
    { id: 'deadeye', name: 'Deadeye\'s Garb', cls: 'ranger', spec: 0, tier: 'dungeon', slots: ['head', 'chest', 'hands', 'feet'], stats: ['crit', 'critDmg', 'power'],
      bonus: {
        2: { text: '+8% critical chance.', apply: (s) => { s.crit += 0.08; } },
        4: { text: 'You gain Piercing Shots and Headshot.', apply: (s) => { s.f.piercing = 1; s.f.headshot = 1; } },
      } },
    { id: 'eaglelord', name: 'Eagle Lord\'s Vigil', cls: 'ranger', spec: 0, tier: 'rift', slots: ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet'], stats: ['crit', 'critDmg', 'haste'],
      bonus: {
        2: { text: '+40% critical damage.', apply: (s) => { s.critMult += 0.4; } },
        4: { text: 'Every 8th kill looses a ring of 12 piercing arrows.', kill: (p) => { if (X().count(p, 'eagle', 8)) X().arrowRing(p, 12, 1.4); } },
        6: { text: '+15% critical chance and +50% critical damage.', apply: (s) => { s.crit += 0.15; s.critMult += 0.5; } },
      } },
    { id: 'venomstalker', name: 'Venomstalker Leathers', cls: 'ranger', spec: 1, tier: 'dungeon', slots: ['head', 'chest', 'legs', 'feet'], stats: ['el_venom', 'status', 'haste'],
      bonus: {
        2: { text: '+25% Blight damage.', apply: (s) => { s.el.venom += 0.25; } },
        4: { text: 'You gain Poison Tips and Split Shot.', apply: (s) => { s.f.poisonTips = 1; s.f.splitShot = 1; s.aff.venom += 1; } },
      } },
    { id: 'apex', name: 'Apex Predator\'s Hide', cls: 'ranger', spec: 1, tier: 'rift', slots: ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet'], stats: ['el_venom', 'status', 'power'],
      bonus: {
        2: { text: '+2 Blight affinity.', apply: (s) => { s.aff.venom += 2; } },
        4: { text: 'You gain Predator\'s Mark. Arrow Storm leaves a toxic cloud behind.', apply: (s) => { s.f.mark = 1; }, ability: (p) => X().cloud(p, 3.5) },
        6: { text: 'Poisoned enemies burst when they die, dealing 250% power and spreading their Poison.', kill: (p, e) => { if (e.poisStacks > 0 && X().ready(p, 'apex', 0.1)) X().nova(e.x, e.y, 120, 2.5, 'venom', '#8fe04a', 'Apex Burst', { poison: 3 }); } },
      } },
    { id: 'galeborn', name: 'Galeborn Trappings', cls: 'ranger', spec: 2, tier: 'dungeon', slots: ['head', 'chest', 'hands', 'legs'], stats: ['speed', 'dodge', 'haste'],
      bonus: {
        2: { text: '+10% move speed.', apply: (s) => { s.speed *= 1.1; } },
        4: { text: 'You gain Momentum and Gale.', apply: (s) => { s.f.momentum2 = 1; s.f.gale = 1; s.dashCharges += 1; } },
      } },
    { id: 'stormstride', name: 'Stormstride Raiment', cls: 'ranger', spec: 2, tier: 'rift', slots: ['head', 'shoulders', 'chest', 'hands', 'legs', 'feet'], stats: ['speed', 'haste', 'critDmg'],
      bonus: {
        2: { text: '+1 dash charge and 20% faster dash recharge.', apply: (s) => { s.dashCharges += 1; s.dashCd *= 0.8; } },
        4: { text: 'Tumbling leaves a whirling storm of blades where you started.', dash: (p) => X().bladeStorm(p) },
        6: { text: 'For 4 seconds after a Tumble you deal 35% more damage.', dash: (p) => X().buff(p, 'stride', 4), dmg: (p) => (X().has(p, 'stride') ? 1.35 : 1) },
      } },
    /* ---- crafted (Smithing) */
    { id: 'artisan_plate', name: 'Artisan\'s Bulwark', cls: 'vanguard', tier: 'crafted', slots: ['head', 'chest', 'legs', 'feet'], stats: ['power', 'vit'],
      bonus: { 2: { text: '+8% damage and +40 max health.', apply: (s) => { s.dmg += 0.08; s.maxHp += 40; } }, 4: { text: '+10% attack speed and +5% move speed.', apply: (s) => { s.atkSpd += 0.1; s.speed *= 1.05; } } } },
    { id: 'artisan_cloth', name: 'Artisan\'s Mantle', cls: 'pyromancer', tier: 'crafted', slots: ['head', 'chest', 'legs', 'feet'], stats: ['power', 'cdr'],
      bonus: { 2: { text: '+8% damage and +10% ability haste.', apply: (s) => { s.dmg += 0.08; s.abilityHaste += 0.1; } }, 4: { text: '+15% area and +2 regeneration.', apply: (s) => { s.area += 0.15; s.regen += 2; } } } },
    { id: 'artisan_leather', name: 'Artisan\'s Stalker', cls: 'ranger', tier: 'crafted', slots: ['head', 'chest', 'legs', 'feet'], stats: ['power', 'crit'],
      bonus: { 2: { text: '+8% damage and +4% critical chance.', apply: (s) => { s.dmg += 0.08; s.crit += 0.04; } }, 4: { text: '+10% attack speed and +15% critical damage.', apply: (s) => { s.atkSpd += 0.1; s.critMult += 0.15; } } } },
    /* ---- jewellery: any class */
    { id: 'sevenwinds', name: 'Circle of the Seven Winds', tier: 'jewel', slots: ['neck', 'ring', 'ring'], stats: ['speed', 'haste'],
      bonus: { 2: { text: '+6% move speed and +6% attack speed.', apply: (s) => { s.speed *= 1.06; s.atkSpd += 0.06; } }, 3: { text: 'Dashing releases a gust that hurls nearby enemies away (200% power).', dash: (p) => X().nova(p.x, p.y, 170, 2, 'storm', '#bfe6ff', 'Seven Winds', { knock: 520 }) } } },
    { id: 'kaldor', name: 'Embers of Kaldor', tier: 'jewel', slots: ['ring', 'ring', 'trinket'], stats: ['el_fire', 'power'],
      bonus: { 2: { text: '+15% damage of every element.', apply: (s) => { for (const k in s.el) s.el[k] += 0.15; } }, 3: { text: 'Every 8 seconds a meteor falls on a nearby enemy for 600% power.', tick: (p) => { if (X().ready(p, 'kaldor', 8)) X().meteorAt(p, 6); } } } },
    { id: 'treasure', name: 'Treasure Hunter\'s Trinkets', tier: 'jewel', slots: ['neck', 'ring', 'trinket'], stats: ['mf', 'gf'],
      bonus: { 2: { text: '+30% magic find.', apply: (s) => { s.m.mf = (s.m.mf || 0) + 30; } }, 3: { text: '+50% gold found and +15% experience.', apply: (s) => { s.gold += 0.5; s.xp += 0.15; } } } },
    /* ---- event (Rift Marks) */
    { id: 'riftwarden', name: 'Riftwarden\'s Battlegear', cls: 'vanguard', tier: 'event', slots: ['shoulders', 'hands', 'legs', 'trinket'], stats: ['power', 'vit', 'haste'],
      bonus: { 2: { text: '+15% damage.', apply: (s) => { s.dmg += 0.15; } }, 4: { text: 'Every 10 seconds the rift ruptures in the thickest of the crowd, pulling it in and dealing 700% power.', tick: (p) => { if (X().ready(p, 'rupture', 10)) X().rupture(p, 7); } } } },
    { id: 'riftweaver', name: 'Riftweaver\'s Regalia', cls: 'pyromancer', tier: 'event', slots: ['shoulders', 'hands', 'legs', 'trinket'], stats: ['power', 'el_fire', 'cdr'],
      bonus: { 2: { text: '+15% damage.', apply: (s) => { s.dmg += 0.15; } }, 4: { text: 'Every 10 seconds the rift ruptures in the thickest of the crowd, pulling it in and dealing 700% power.', tick: (p) => { if (X().ready(p, 'rupture', 10)) X().rupture(p, 7); } } } },
    { id: 'riftstalker', name: 'Riftstalker\'s Garb', cls: 'ranger', tier: 'event', slots: ['shoulders', 'hands', 'legs', 'trinket'], stats: ['power', 'crit', 'haste'],
      bonus: { 2: { text: '+15% damage.', apply: (s) => { s.dmg += 0.15; } }, 4: { text: 'Every 10 seconds the rift ruptures in the thickest of the crowd, pulling it in and dealing 700% power.', tick: (p) => { if (X().ready(p, 'rupture', 10)) X().rupture(p, 7); } } } },
  ];
  R.SET_BY_ID = {};
  for (const st of R.SETS) R.SET_BY_ID[st.id] = st;
  R.SET_PIECE_NAMES = {
    head: { plate: 'Greathelm', leather: 'Cowl', cloth: 'Circlet', any: 'Crown' }, shoulders: { plate: 'Spaulders', leather: 'Mantle', cloth: 'Amice', any: 'Mantle' },
    chest: { plate: 'Cuirass', leather: 'Tunic', cloth: 'Vestment', any: 'Raiment' }, hands: { plate: 'Gauntlets', leather: 'Grips', cloth: 'Handwraps', any: 'Gloves' },
    legs: { plate: 'Greaves', leather: 'Breeches', cloth: 'Leggings', any: 'Legguards' }, feet: { plate: 'Warboots', leather: 'Treads', cloth: 'Sandals', any: 'Boots' },
    neck: { any: 'Amulet' }, ring: { any: 'Band' }, trinket: { any: 'Sigil' },
  };

  R.UNIQUES = {
    /* Vanguard */
    worldsplitter: { name: 'Worldsplitter', slot: 'weapon', cls: 'vanguard', base: 'greatsword', stats: ['power', 'area', 'critDmg'],
      text: 'Sweeping Arc. Every 4 seconds the ground erupts around you for 450% power.', apply: (s) => { s.f.sweeping = 1; s.area += 0.1; }, tick: (p) => { if (p.wantFire && X().ready(p, 'quake', 4)) X().nova(p.x, p.y, 200, 4.5, 'steel', '#e8eeff', 'Worldsplitter', { knock: 260 }); } },
    ragefire: { name: 'Ragefire Cleaver', slot: 'weapon', cls: 'vanguard', base: 'waraxe', stats: ['power', 'haste', 'leech'],
      text: 'You gain Bloodlust and Bloodthirst. Frenzy also grants 1% damage per stack.', apply: (s) => { s.f.bloodlust = 1; s.f.bloodthirst = 1; }, dmg: (p) => 1 + p.frenzy * 0.01 },
    thunderfist: { name: 'Thunderfist Maul', slot: 'weapon', cls: 'vanguard', base: 'warhammer', stats: ['power', 'vit', 'el_storm'],
      text: 'Every 3 seconds lightning leaps between 4 enemies near you for 300% power each.', tick: (p) => { if (X().ready(p, 'thunder', 3)) X().chain(p, 3, 4); } },
    ancients: { name: 'Wall of the Ancients', slot: 'offhand', cls: 'vanguard', base: 'shield', stats: ['armor', 'vit', 'regen'],
      text: 'You gain Retribution and Unbreakable, and take 10% less damage.', apply: (s) => { s.f.retribution = 1; s.f.barrier = 1; }, hurt: () => 0.9 },
    warcrown: { name: 'Crown of the Warlord', slot: 'head', cls: 'vanguard', stats: ['power', 'area', 'cdr'],
      text: 'Whirlwind gains Cyclone. +10% area.', apply: (s) => { s.f.cyclone = 1; s.area += 0.1; } },
    mountainheart: { name: 'Heart of the Mountain', slot: 'chest', cls: 'vanguard', stats: ['vit', 'armor', 'regen'],
      text: '+30% max health. You take 15% less damage.', apply: (s) => { s.hpMult += 0.3; }, hurt: () => 0.85 },
    /* Pyromancer */
    sunforge: { name: 'Staff of the Sunforge', slot: 'weapon', cls: 'pyromancer', base: 'staff', stats: ['power', 'el_fire', 'area'],
      text: 'Combustion. Every 2.5 seconds you hurl three fireballs at nearby enemies for 250% power each.', apply: (s) => { s.f.combustion = 1; }, tick: (p) => { if (p.wantFire && X().ready(p, 'sunforge', 2.5)) X().fireballs(p, 3, 2.5); } },
    endlessembers: { name: 'Wand of Endless Embers', slot: 'weapon', cls: 'pyromancer', base: 'wand', stats: ['power', 'haste', 'crit'],
      text: '+1 projectile and +15% attack speed.', apply: (s) => { s.proj += 1; s.atkSpd += 0.15; } },
    archmage: { name: 'Scepter of the Archmage', slot: 'weapon', cls: 'pyromancer', base: 'scepter', stats: ['power', 'cdr', 'critDmg'],
      text: '+40% ability haste. Cataclysm falls twice.', apply: (s) => { s.abilityHaste += 0.4; }, ability: (p) => X().meteors(p, 1, 0, 1) },
    forbidden: { name: 'Tome of Forbidden Flames', slot: 'offhand', cls: 'pyromancer', base: 'grimoire', stats: ['el_fire', 'status', 'power'],
      text: 'You gain Hot Streak and Wildfire.', apply: (s) => { s.f.hotStreak = 1; s.f.wildfire = 1; } },
    phoenixcrown: { name: 'Phoenix Crown', slot: 'head', cls: 'pyromancer', stats: ['vit', 'regen', 'el_fire'],
      text: 'You gain Ember Shield and Rebirth.', apply: (s) => { s.f.emberShield = 1; s.revives += 1; s.f.rebirth = 1; } },
    blinkstride: { name: 'Blinkstride Slippers', slot: 'feet', cls: 'pyromancer', stats: ['speed', 'cdr', 'dodge'],
      text: 'Flame Dash and +1 dash charge.', apply: (s) => { s.f.flameDash = 1; s.dashCharges += 1; } },
    /* Ranger */
    windwhisper: { name: 'Windwhisper Longbow', slot: 'weapon', cls: 'ranger', base: 'longbow', stats: ['power', 'crit', 'critDmg'],
      text: 'Piercing Shots, +2 pierce and +25% projectile speed.', apply: (s) => { s.f.piercing = 1; s.pierce += 2; s.projSpd += 0.25; } },
    serpentkiss: { name: 'Serpent\'s Kiss', slot: 'weapon', cls: 'ranger', base: 'shortbow', stats: ['power', 'el_venom', 'haste'],
      text: 'Poison Tips and Outbreak: Poison stacks 5 higher and spreads.', apply: (s) => { s.f.poisonTips = 1; s.f.pandemic = 1; s.aff.venom += 1; } },
    hailstorm: { name: 'Hailstorm Repeater', slot: 'weapon', cls: 'ranger', base: 'crossbow', stats: ['power', 'haste', 'critDmg'],
      text: '+1 projectile. Every 2 seconds you loose a fan of five arrows for 150% power each.', apply: (s) => { s.proj += 1; }, tick: (p) => { if (p.wantFire && X().ready(p, 'hail', 2)) X().fan(p, 5, 1.5); } },
    thousand: { name: 'Quiver of a Thousand Arrows', slot: 'offhand', cls: 'ranger', base: 'quiver', stats: ['haste', 'crit', 'power'],
      text: 'Split Shot. Skills have a 15% chance to fire twice.', apply: (s) => { s.f.splitShot = 1; s.f.echo = (s.f.echo || 0) + 0.15; } },
    hawkgrips: { name: 'Grips of the Hawk', slot: 'hands', cls: 'ranger', stats: ['crit', 'critDmg', 'haste'],
      text: 'Headshot and +20% critical damage.', apply: (s) => { s.f.headshot = 1; s.critMult += 0.2; } },
    galeleggings: { name: 'Leggings of the Gale', slot: 'legs', cls: 'ranger', stats: ['speed', 'dodge', 'haste'],
      text: 'Gale: +1 dash charge, and a Tumble gives an extra arrow and attack speed.', apply: (s) => { s.f.gale = 1; s.dashCharges += 1; } },
    /* any class */
    riftheart: { name: 'Heart of the Rift', slot: 'neck', stats: ['power', 'crit', 'vit'],
      text: '+1 affinity to every element.', apply: (s) => { for (const k in s.aff) s.aff[k] += 1; } },
    echoband: { name: 'Band of Echoes', slot: 'ring', stats: ['haste', 'power', 'cdr'],
      text: 'Skills have a 15% chance to fire twice.', apply: (s) => { s.f.echo = (s.f.echo || 0) + 0.15; } },
    ouroboros: { name: 'Ouroboros Loop', slot: 'ring', stats: ['vit', 'regen', 'leech'],
      text: '+0.8% life steal and +4 regeneration.', apply: (s) => { s.lifesteal += 0.008; s.regen += 4; } },
    hourglass: { name: 'Hourglass of Stilled Time', slot: 'trinket', stats: ['cdr', 'haste', 'power'],
      text: 'Every 25 seconds, time stops for everything near you.', apply: (s) => { s.f.timeStop = 1; } },
    hoard: { name: 'Dragon\'s Hoard Idol', slot: 'trinket', stats: ['mf', 'gf', 'xpb'],
      text: '+60% gold found and +40% magic find.', apply: (s) => { s.gold += 0.6; s.m.mf = (s.m.mf || 0) + 40; } },
    reactor: { name: 'Amulet of Reactions', slot: 'neck', stats: ['power', 'status', 'area'],
      text: 'Reactions hit 60% harder and come a second sooner.', apply: (s) => { s.f.rxBoost = 1; } },
    stormheart: { name: 'Stormheart Idol', slot: 'trinket', stats: ['el_storm', 'haste', 'crit'],
      text: 'Every 4 seconds lightning leaps between 5 enemies near you for 250% power each.', tick: (p) => { if (X().ready(p, 'storm', 4)) X().chain(p, 2.5, 5); } },
    colossus: { name: 'Signet of the Colossus', slot: 'ring', stats: ['bossDmg', 'vit', 'power'],
      text: '+25% damage to elites and bosses. You take 5% less damage.', apply: (s) => { s.bossDmg += 0.25; }, hurt: () => 0.95 },
    tomeslot: { name: 'Sage\'s Lantern', slot: 'trinket', stats: ['xpb', 'cdr', 'regen'],
      text: '+1 tome slot.', apply: (s) => { s.m.tomeSlots = (s.m.tomeSlots || 0) + 1; } },
  };
  for (const id in R.UNIQUES) R.UNIQUES[id].id = id;

  /* ------------------------------------------------------------------ recipes
     kind 'mat' makes a material, 'cons' a consumable, 'gear' an item of a chosen slot, 'set' a set piece, 'enh' enhancement stones */
  R.RECIPES = [];
  const RC = (o) => { R.RECIPES.push(o); };
  for (let t = 1; t <= 6; t++) {
    const sk = R.tierSkill(t), il = [5, 11, 17, 23, 30, 38][t - 1];
    RC({ id: 'smelt' + t, prof: 'smithing', skill: sk, name: 'Smelt ' + BAR[t - 1], kind: 'mat', out: 'bar' + t, n: 1, mats: { ['ore' + t]: 2 } });
    RC({ id: 'arms' + t, prof: 'smithing', skill: sk + 4, name: MATN(t) + ' Arms', kind: 'gear', slots: ['weapon', 'offhand'], il, mats: { ['bar' + t]: 4, ['ess' + t]: 2 } });
    RC({ id: 'armor' + t, prof: 'smithing', skill: sk + 6, name: MATN(t) + ' Armor', kind: 'gear', slots: R.ARMOR_SLOTS, il, mats: { ['bar' + t]: 3, ['ess' + t]: 1 } });
    RC({ id: 'pot' + t, prof: 'alchemy', skill: sk, name: R.CONS['pot' + t].name, kind: 'cons', out: 'pot' + t, n: 2, mats: { ['herb' + t]: 2 } });
    RC({ id: 'food' + t, prof: 'cooking', skill: sk, name: R.CONS['food' + t].name, kind: 'cons', out: 'food' + t, n: 2, mats: t > 1 ? { ['fish' + t]: 2, ['herb' + (t - 1)]: 1 } : { fish1: 2 } });
    RC({ id: 'jewel' + t, prof: 'jewelcrafting', skill: sk + 4, name: MATN(t) + ' Jewelry', kind: 'gear', slots: ['neck', 'ring', 'trinket'], il, mats: { ['bar' + t]: 2, ['gem' + t]: 1 } });
  }
  function MATN(t) { return ['Copper', 'Iron', 'Sunsteel', 'Mithril', 'Obsidian', 'Voidsteel'][t - 1]; }
  for (const [id] of ELIX) {
    RC({ id: id + 2, prof: 'alchemy', skill: 14, name: R.CONS[id + 2].name, kind: 'cons', out: id + 2, n: 1, mats: { herb1: 2, herb2: 2 } });
    RC({ id: id + 4, prof: 'alchemy', skill: 45, name: R.CONS[id + 4].name, kind: 'cons', out: id + 4, n: 1, mats: { herb3: 2, herb4: 2, ess3: 1 } });
    RC({ id: id + 6, prof: 'alchemy', skill: 80, name: R.CONS[id + 6].name, kind: 'cons', out: id + 6, n: 1, mats: { herb5: 2, herb6: 2, ess5: 1 } });
  }
  RC({ id: 'titan', prof: 'alchemy', skill: 92, name: 'Flask of the Titan', kind: 'cons', out: 'titan', n: 1, mats: { herb6: 4, ess6: 2, crystal: 1 } });
  RC({ id: 'transmute', prof: 'alchemy', skill: 60, name: 'Transmute: Rift Crystal', kind: 'mat', out: 'crystal', n: 1, mats: { dust: 12, ess4: 2 } });
  RC({ id: 'artisan', prof: 'smithing', skill: 75, name: 'Artisan\'s Set Piece', kind: 'set', set: 'artisan', il: 34, mats: { bar5: 6, gem4: 1, crystal: 2 } });
  RC({ id: 'artisan2', prof: 'smithing', skill: 95, name: 'Masterwork Artisan\'s Piece', kind: 'set', set: 'artisan', il: 42, mats: { bar6: 6, gem6: 1, crystal: 3, ember: 1 } });
  RC({ id: 'whet', prof: 'smithing', skill: 10, name: 'Enhancement Stone', kind: 'mat', out: 'stone', n: 2, mats: { dust: 4, bar1: 1 } });
  RC({ id: 'whet2', prof: 'smithing', skill: 50, name: 'Greater Enhancement Stone', kind: 'mat', out: 'stone2', n: 2, mats: { crystal: 1, bar4: 1 } });
  RC({ id: 'cutgem', prof: 'jewelcrafting', skill: 30, name: 'Prismatic Cut', kind: 'mat', out: 'crystal', n: 1, mats: { gem2: 1, gem3: 1, dust: 6 } });
  RC({ id: 'seven', prof: 'jewelcrafting', skill: 85, name: 'Seven Winds Piece', kind: 'set', set: 'sevenwinds', il: 40, mats: { bar6: 2, gem6: 2, crystal: 2, ember: 1 } });
  MAT('stone', 'Enhancement Stone', 'gem', '#9fe6ff', 1, 'enh', 8);
  MAT('stone2', 'Greater Enhancement Stone', 'gem', '#c77dff', 4, 'enh', 30);
  R.RECIPE_BY_ID = {};
  for (const rc of R.RECIPES) R.RECIPE_BY_ID[rc.id] = rc;
  /** enhancing +n to +n+1: gold, stones, and the chance it takes */
  R.enhCost = (n, il) => ({ gold: Math.round((20 + il * 6) * Math.pow(1.45, n)), stone: n < 5 ? 1 + n : 0, stone2: n >= 5 ? n - 3 : 0, chance: n < 4 ? 1 : Math.max(0.3, 1 - (n - 3) * 0.12) });
  R.ENH_MAX = 10;

  /* vendors: general goods anywhere; some stock grows with the town */
  R.VENDOR = ['pot1', 'pot2', 'pot3', 'pot4', 'pot5', 'pot6', 'food1', 'food2', 'food3', 'might2', 'fort2', 'swift2', 'wisdom2'];
  R.VENDOR_PRICE = (c) => Math.round(c.value * 2.5);

  /* ------------------------------------------------------------------ the event: Rift Marks, challenges, vendor, trials */
  R.EVENT = { name: 'Riftlands Saga', mark: 'Rift Mark', subtitle: 'A limited-time event: an open world beyond the rift.' };
  R.CHALLENGES = [
    { id: 'lv10', name: 'Blooded', text: 'Reach level 10 with any hero.', marks: 10, check: (c) => c.level >= 10 },
    { id: 'lv20', name: 'Seasoned', text: 'Reach level 20.', marks: 20, check: (c) => c.level >= 20 },
    { id: 'lv30', name: 'Veteran', text: 'Reach level 30.', marks: 30, check: (c) => c.level >= 30 },
    { id: 'lv40', name: 'Legend of the Riftlands', text: 'Reach level 40.', marks: 60, check: (c) => c.level >= 40 },
    { id: 'spec', name: 'A Path Chosen', text: 'Choose a specialisation.', marks: 5, check: (c) => c.spec >= 0 },
    { id: 'mount', name: 'Saddled Up', text: 'Earn a mount.', marks: 10, check: (c) => !!c.mount },
    { id: 'quest10', name: 'Helping Hand', text: 'Complete 10 quests.', marks: 10, check: (c) => Object.keys(c.quests.done).length >= 10 },
    { id: 'quest40', name: 'Hero of the Realm', text: 'Complete 40 quests.', marks: 30, check: (c) => Object.keys(c.quests.done).length >= 40 },
    { id: 'bounty10', name: 'Bounty Hunter', text: 'Complete 10 bounties.', marks: 15, check: (c) => (c.stats.bounties || 0) >= 10 },
    { id: 'bounty50', name: 'Wanted Dead', text: 'Complete 50 bounties.', marks: 40, check: (c) => (c.stats.bounties || 0) >= 50 },
    { id: 'dung1', name: 'Delver', text: 'Clear your first dungeon.', marks: 10, check: (c) => Object.keys(c.dung.cleared).length >= 1 },
    { id: 'dungall', name: 'Dungeon Master', text: 'Clear all six dungeons.', marks: 40, check: (c) => Object.keys(R.DUNGEONS).every((d) => c.dung.cleared[d]) },
    { id: 'heroic', name: 'Heroic', text: 'Clear a dungeon on Heroic.', marks: 25, check: (c) => (c.dung.heroic || 0) >= 1 },
    { id: 'key5', name: 'Keyholder', text: 'Beat a +5 keystone in time.', marks: 40, check: (c) => (c.dung.bestKey || 0) >= 5 },
    { id: 'key10', name: 'Keymaster', text: 'Beat a +10 keystone in time.', marks: 80, check: (c) => (c.dung.bestKey || 0) >= 10 },
    { id: 'throne', name: 'Rift Lord\'s Bane', text: 'Defeat Azhmodai in the Rift Throne.', marks: 40, check: (c) => !!c.dung.cleared.throne },
    { id: 'wb1', name: 'Giant Slayer', text: 'Slay a world boss.', marks: 20, check: (c) => Object.keys(c.stats.wb || {}).length >= 1 },
    { id: 'wball', name: 'Titanfall', text: 'Slay all four world bosses.', marks: 60, check: (c) => R.WORLD_BOSSES.every((w) => (c.stats.wb || {})[w.id]) },
    { id: 'rare5', name: 'Trophy Hunter', text: 'Slay 5 different rare elites.', marks: 20, check: (c) => Object.keys(c.stats.rares || {}).length >= 5 },
    { id: 'rareall', name: 'Nothing Escapes', text: 'Slay every rare elite.', marks: 50, check: (c) => R.RARES.every((r) => (c.stats.rares || {})[r.id]) },
    { id: 'set2', name: 'Matching Pieces', text: 'Wear two pieces of any set.', marks: 10, check: (c, P) => P && P.maxSet >= 2 },
    { id: 'set4', name: 'Full Regalia', text: 'Wear four pieces of a set.', marks: 30, check: (c, P) => P && P.maxSet >= 4 },
    { id: 'set6', name: 'Paragon', text: 'Wear a full six-piece rift set.', marks: 60, check: (c, P) => P && P.maxSet >= 6 },
    { id: 'legend', name: 'Legendary', text: 'Equip a legendary item.', marks: 20, check: (c, P) => P && P.legend >= 1 },
    { id: 'enh5', name: 'Tempered', text: 'Enhance an item to +5.', marks: 15, check: (c) => (c.stats.enh || 0) >= 5 },
    { id: 'enh10', name: 'Flawless Edge', text: 'Enhance an item to +10.', marks: 50, check: (c) => (c.stats.enh || 0) >= 10 },
    { id: 'prof50', name: 'Journeyman', text: 'Raise any profession to 50.', marks: 15, check: (c) => R.PROF_IDS.some((id) => (c.prof[id] || {}).lv >= 50) },
    { id: 'prof100', name: 'Grandmaster', text: 'Raise any profession to 100.', marks: 40, check: (c) => R.PROF_IDS.some((id) => (c.prof[id] || {}).lv >= 100) },
    { id: 'allprof', name: 'Jack of All Trades', text: 'Raise every profession to 25.', marks: 30, check: (c) => R.PROF_IDS.every((id) => (c.prof[id] || {}).lv >= 25) },
    { id: 'fish50', name: 'Master Angler', text: 'Catch 50 fish.', marks: 15, check: (c) => (c.stats.fish || 0) >= 50 },
    { id: 'craft25', name: 'Artisan', text: 'Craft 25 things.', marks: 15, check: (c) => (c.stats.crafted || 0) >= 25 },
    { id: 'explore', name: 'Cartographer', text: 'Discover every area of the Riftlands.', marks: 30, check: (c) => Object.keys(R.AREAS).every((a) => c.disc[a]) },
    { id: 'chests', name: 'Treasure Seeker', text: 'Open 10 hidden treasure chests.', marks: 20, check: (c) => Object.keys(c.chests || {}).length >= 10 },
    { id: 'kills1k', name: 'Thousand Cuts', text: 'Slay 1,000 foes.', marks: 15, check: (c) => (c.stats.kills || 0) >= 1000 },
    { id: 'kills5k', name: 'Army of One', text: 'Slay 5,000 foes.', marks: 40, check: (c) => (c.stats.kills || 0) >= 5000 },
    { id: 'trial1', name: 'Proven', text: 'Win any trial at the Proving Grounds.', marks: 15, check: (c) => Object.keys(c.trials || {}).length >= 1 },
    { id: 'trialall', name: 'Champion of the Grounds', text: 'Win all three trials.', marks: 40, check: (c) => ['endurance', 'champions', 'lords'].every((t) => (c.trials || {})[t]) },
    { id: 'flawless', name: 'Untouchable', text: 'Defeat a dungeon boss without being hit.', marks: 30, check: (c) => (c.stats.flawless || 0) >= 1 },
    { id: 'heroes3', name: 'Fellowship', text: 'Reach level 10 with all three classes.', marks: 40, check: (c, P, save) => R.CLASSES.every((k) => save.chars[k] && save.chars[k].level >= 10) },
  ];
  R.TRIALS = {
    endurance: { name: 'Trial of Endurance', icon: 'hourglass', text: 'Survive 90 seconds of ever-thicker waves at your level.', time: 90, marks: 15, repeat: 3 },
    champions: { name: 'Trial of Champions', icon: 'skull', text: 'Defeat five affixed champions, one after another.', count: 5, marks: 20, repeat: 4 },
    lords: { name: 'Trial of the Rift Lords', icon: 'crown', text: 'Defeat two rift lords back to back.', marks: 30, repeat: 6 },
  };
  /* the quartermaster's stock, bought with Rift Marks */
  R.SHOP = [
    { id: 'setpiece', name: 'Event Set Piece', icon: 'armor', cost: 35, text: 'A random piece of your class\'s event set (Riftwarden, Riftweaver or Riftstalker), at your level.' },
    { id: 'legendtoken', name: 'Legendary Cache', icon: 'star', cost: 120, text: 'A legendary item for your class, at your level.' },
    { id: 'bag', name: 'Bag Expansion', icon: 'chest', cost: 30, text: '+6 bag slots for this hero (up to 60).' },
    { id: 'scroll_xp', name: 'Scroll of Insight', icon: 'book', cost: 8, text: '+50% experience for 30 minutes.' },
    { id: 'potions', name: 'Satchel of Potions', icon: 'potion', cost: 6, text: 'Five healing potions of your level.' },
    { id: 'stones', name: 'Stonecutter\'s Pouch', icon: 'gem', cost: 12, text: '6 Enhancement Stones and 2 Greater Enhancement Stones.' },
    { id: 'essence', name: 'Rift Essence Cache', icon: 'essence', cost: 25, text: '600 Essence for the rift\'s skill tree (the main game).' },
    { id: 'mountskin', name: 'Spectral Steed', icon: 'horse', cost: 50, text: 'Your mount glows with rift light. Cosmetic.' },
    { id: 'jewelset', name: 'Jeweller\'s Cache', icon: 'gem', cost: 45, text: 'A random piece of a jewellery set (Seven Winds, Kaldor or Treasure Hunter).' },
  ];
  /* Essence (the main game's currency) paid out for RPG milestones, once per save */
  R.ESSENCE = { lv10: 500, lv20: 1200, lv30: 2500, lv40: 5000, dung: 300, throne: 2500, heroic: 800 };

  /* ------------------------------------------------------------------ quests
     obj: kill {foe, n} | collect {item, from:[foe], chance, n} | gather {mat, n} | explore {area} | use {obj, n} (world objects
     placed in data below) | rare {rare} | dungeon {d} | defend {area, dur} | fish {n} | craft {n} | spec | level {n} | talk {npc}
     | wb {boss}. rewards: xp and gold scale with lvl; choice: true offers three items for your class; plus extras. */
  R.QUESTS = [];
  const Q = (id, giver, lvl, name, text, obj, o) => R.QUESTS.push(Object.assign({ id, giver, lvl, name, text, obj, req: [] }, o || {}));
  // ---- Sunmeadow Vale
  Q('v_boars', 'maren', 1, 'Madness in the Meadow', 'Since the rift tore open, the meadow boars have gone wild. Thin their numbers in Miller\'s Meadow, east of town, before they trample the harvest.', [{ t: 'kill', foe: 'boar', n: 6 }], { choice: true, done: 'Well done. The farmers will sleep easier. There will be more to do, I fear.' });
  Q('v_crows', 'tobin', 1, 'Crows at the Crossroads', 'Field crows! Big as dogs and twice as mean. Chase them off my crops, would you?', [{ t: 'kill', foe: 'crow', n: 8 }], { done: 'Ha! That\'ll learn \'em.' });
  Q('v_tusks', 'tobin', 2, 'Tusks for the Tanner', 'The tanner pays good coin for boar tusks. Bring me five and I\'ll split it with you.', [{ t: 'collect', item: 'tusk', from: ['boar'], chance: 0.6, n: 5 }], { req: ['v_boars'], done: 'Fine tusks, these.' });
  Q('v_sunleaf', 'tobin', 2, 'Sunleaf for the Sick', 'Half the village has rift-fever. Sunleaf tea helps. It grows all over the Vale: look for the bright yellow leaves.', [{ t: 'gather', mat: 'herb1', n: 5 }], { done: 'Bless you. Keep the extra. You\'ve the knack for herbs.', extra: { cons: { pot1: 3 } } });
  Q('v_thornwood', 'aldric', 3, 'Into the Thornwood', 'Thornlings are pouring out of the Thornwood north of town. Scout it and cut them back.', [{ t: 'explore', area: 'thornwood' }, { t: 'kill', foe: 'thornling', n: 10 }], { req: ['v_boars'], choice: true, done: 'Good work. The Thornwood is worse than we thought.' });
  Q('v_pelts', 'fennick', 3, 'Wolf Pelts', 'Winter\'s coming and my old bones feel it. Six timber wolf pelts from the Thornwood would make a fine coat.', [{ t: 'collect', item: 'wolfpelt', from: ['wolf'], chance: 0.55, n: 6 }], { done: 'Warm already, just looking at them.' });
  Q('v_fish', 'fennick', 2, 'Gone Fishing', 'Every lake in the Vale is full of brook trout. Find the shimmering water, cast with the interact key, and strike when the needle sits in the gold. Bring me four.', [{ t: 'fish', n: 4 }], { done: 'Now that\'s a proper catch.', extra: { cons: { food1: 4 } } });
  Q('v_quarry', 'hilda', 4, 'The Old Quarry', 'Kobolds took over the old quarry west of town. Clear them out and bring back some copper ore while you\'re there. I\'ll show you what to do with it.', [{ t: 'kill', foe: 'kobold', n: 8 }, { t: 'gather', mat: 'ore1', n: 6 }], { req: ['v_thornwood'], done: 'Now, watch. Ore into the fire, bar out of it. You can smith anything with patience.', choice: true });
  Q('v_beacons', 'aldric', 4, 'Light the Beacons', 'Three signal beacons once warned the Vale of danger. Light them again: one in the Meadow, one in the Quarry, one by the Hollow.', [{ t: 'use', obj: 'beacon', n: 3 }], { req: ['v_thornwood'], done: 'I can see them from the walls. The Vale has eyes again.' });
  Q('v_bristle', 'tobin', 5, 'Old Bristleback', 'There\'s a boar in the Meadow the size of a cart. Old Bristleback, they call him. He\'s killed three dogs and a bull. Put him down.', [{ t: 'rare', rare: 'bristleback' }], { req: ['v_tusks'], done: 'You actually did it! The whole village owes you a drink.', choice: true });
  Q('v_spec', 'liora', 5, 'Choose Your Path', 'You have grown strong, but strength without direction is wasted. Speak with me and choose the path you will walk.', [{ t: 'spec' }], { minLevel: 5, done: 'A wise choice. Return to me if you ever wish to walk another.' });
  Q('v_bandits', 'aldric', 5, 'Bandit Trouble', 'Bandits have dug into the Hollow north-east of here. They\'ve robbed every caravan for a month. End it.', [{ t: 'kill', foe: 'bandit', n: 8 }, { t: 'kill', foe: 'bslinger', n: 4 }], { req: ['v_beacons'], choice: true, done: 'The roads are safer already.' });
  Q('v_kurg', 'aldric', 6, 'Kurg the Bandit King', 'Their leader, Kurg, still lives. He hides deep in the Hollow behind a shield of stolen magic. Bring me his head.', [{ t: 'rare', rare: 'kurg' }], { req: ['v_bandits'], done: 'Kurg is finished. You\'ve the makings of a legend.', choice: true });
  Q('v_roots', 'maren', 6, 'Roots of Corruption', 'The rot in the Thornwood has a heart: the Hollowroot Burrows, at the forest\'s western edge. The Boar King has taken them. Cleanse the burrows.', [{ t: 'dungeon', d: 'hollowroot' }], { req: ['v_thornwood'], choice: true, done: 'The Vale breathes easier. But the rift spreads beyond our borders. Mosswick needs you.' });
  Q('v_onward', 'maren', 6, 'Onward to Mosswick', 'Mosswick, in the marsh to the east, has sent no word in weeks. Find Reeve Oswin and see what has become of them.', [{ t: 'talk', npc: 'oswin' }], { req: ['v_roots'], turnIn: 'oswin', done: 'From Brightwater? Thank the stars. We need every blade we can get.' });
  // ---- Mirefen Marsh
  Q('m_ooze', 'oswin', 7, 'Welcome to Mosswick', 'Bog oozes crawl up the stilts at night. Clear the Mirelight Shallows east of town.', [{ t: 'kill', foe: 'ooze', n: 10 }], { choice: true, done: 'One night of sleep. Thank you.' });
  Q('m_glands', 'wort', 7, 'Toad Season', 'Marsh toad glands, six of them. For a remedy. Don\'t ask which remedy.', [{ t: 'collect', item: 'toadgland', from: ['mtoad'], chance: 0.6, n: 6 }], { done: 'Lovely and squishy.' });
  Q('m_mireweed', 'wort', 8, 'Spore Sickness', 'The spores are getting into everyone\'s lungs. Mireweed clears them. Gather six from around the marsh.', [{ t: 'gather', mat: 'herb2', n: 6 }], { done: 'Breathe deep, dearie.', extra: { cons: { pot2: 4 } } });
  Q('m_spore', 'oswin', 8, 'Clear the Sporefields', 'The Sporefields south of here spit poison into the air. Burst the bloaters and silence the spitters.', [{ t: 'kill', foe: 'sbloater', n: 6 }, { t: 'kill', foe: 'mspitter', n: 6 }], { req: ['m_ooze'], choice: true, done: 'The air is already clearer.' });
  Q('m_sacs', 'wort', 9, 'Spore Sacs', 'Bring me spore sacs from the bloaters. Intact, mind. They\'re for a tonic.', [{ t: 'collect', item: 'sporesac', from: ['sbloater'], chance: 0.5, n: 5 }], { req: ['m_mireweed'], done: 'Oh, these are perfect.' });
  Q('m_drowned', 'oswin', 9, 'The Drowned Village', 'Our sister village went under the bog a month ago. Now the drowned walk its streets. Go and see.', [{ t: 'explore', area: 'drowned' }, { t: 'kill', foe: 'drowned', n: 10 }], { req: ['m_spore'], choice: true, done: 'Then it\'s true. Rest their souls.' });
  Q('m_hold', 'oswin', 10, 'Hold the Causeway', 'The drowned are massing. Stand in the Drowned Village and hold it while my people evacuate the last families.', [{ t: 'defend', area: 'drowned', dur: 45 }], { req: ['m_drowned'], choice: true, done: 'Every family made it out. Because of you.' });
  Q('m_mount', 'rook', 10, 'Swift as the Wind', 'Every hero worth their salt has a mount. Bring my steeds some treats, four mireweed and three fresh fish, and one of them will carry you anywhere.', [{ t: 'gather', mat: 'herb2', n: 4 }, { t: 'fish', n: 3 }], { minLevel: 10, extra: { mount: 1 }, done: 'She likes you! Press V to mount up. You\'ll ride twice as fast when nothing is chasing you.' });
  Q('m_gulper', 'brannoc', 10, 'Gulper', 'There\'s a toad in the Shallows that swallowed a fisherman whole. Gulper, we call it. Volatile, too: it bursts when it dies. Stand back.', [{ t: 'rare', rare: 'mirefangpup' }], { req: ['m_ooze'], choice: true, done: 'One less nightmare in the fen.' });
  Q('m_witch', 'wort', 11, 'Witchmoss Deep', 'My old coven went bad in the Witchmoss to the north. Swamp witches and their warders. Put them to rest.', [{ t: 'kill', foe: 'bhexer', n: 8 }, { t: 'kill', foe: 'mwarder', n: 4 }], { req: ['m_drowned'], choice: true, done: 'I knew most of them, once.' });
  Q('m_hagatha', 'wort', 12, 'Hagatha the Rotten', 'Hagatha was the worst of us even before the rift. Now she mends her minions and blinks about like a bad thought. End her.', [{ t: 'rare', rare: 'witchqueen' }], { req: ['m_witch'], choice: true, done: 'Good riddance, sister.' });
  Q('m_iron', 'hilda', 9, 'Iron in the Bog', 'There\'s iron in the bog, under the moss. Mine eight iron ore and keep your skill sharp.', [{ t: 'gather', mat: 'ore2', n: 8 }], { req: ['v_quarry'], done: 'Good ore. Smelt it into bars for better gear.' });
  Q('m_mirefang', 'brannoc', 13, 'Mother Mirefang', 'The tracks I told you about. They belong to Mother Mirefang, a hive-queen of the deep fen, north of the Witchmoss. She is a world boss: bring your best.', [{ t: 'wb', boss: 'mirefang' }], { req: ['m_witch'], choice: true, done: 'You... you actually killed her.' });
  Q('m_temple', 'oswin', 12, 'The Sunken Temple', 'The source of it all: the Sunken Bog Temple, north-east of the Witchmoss. Queen Vexara breeds her hive there. Destroy it.', [{ t: 'dungeon', d: 'bogtemple' }], { req: ['m_witch'], choice: true, done: 'Mosswick will never forget you. Dunehold, to the north, has sent pleas for help too.' });
  Q('m_onward', 'oswin', 12, 'Sands of Dunehold', 'Emir Kassar of Dunehold writes of tombs breaking open. Go north, through the Glass Dunes.', [{ t: 'talk', npc: 'kassar' }], { req: ['m_temple'], turnIn: 'kassar', done: 'The hero of Mosswick! Dunehold welcomes you.' });
  // ---- Scorchsand Expanse
  Q('d_scarab', 'kassar', 13, 'Sand in the Gears', 'Scarabs swarm the Glass Dunes south of the city. Kill them before they reach our wells.', [{ t: 'kill', foe: 'scarab', n: 12 }], { choice: true, done: 'The wells are safe.' });
  Q('d_stalker', 'yara', 13, 'Stalkers of the Dunes', 'Dune stalkers hunt in packs and charge from the haze. Thin them out.', [{ t: 'kill', foe: 'stalker', n: 8 }], { done: 'Fast as they are, you were faster.' });
  Q('d_bloom', 'saffi', 14, 'Desert Bloom', 'Duneflower! Six of them. I have an idea for a potion that will make you very strong, or very orange.', [{ t: 'gather', mat: 'herb3', n: 6 }], { done: 'Strong AND orange. Try this.', extra: { cons: { might2: 2 } } });
  Q('d_canyon', 'yara', 15, 'Scorpid Canyon', 'Scorpid bombardiers shell the caravan road from the canyon west of here. Silence them and bring me their stingers.', [{ t: 'kill', foe: 'scorpid', n: 8 }, { t: 'collect', item: 'stinger', from: ['scorpid'], chance: 0.6, n: 5 }], { req: ['d_stalker'], choice: true, done: 'The caravans roll again.' });
  Q('d_tablets', 'saffi', 15, 'Secrets of the Necropolis', 'The Sunken Necropolis north-west holds three ancient tablets. Read them for me: they speak of the Sand King.', [{ t: 'explore', area: 'necropolis' }, { t: 'use', obj: 'tablet', n: 3 }], { req: ['d_bloom'], choice: true, done: '"He who sleeps beneath the sand shall wake when the sky breaks." Oh dear.' });
  Q('d_restless', 'kassar', 16, 'Rest for the Restless', 'The dead of the Necropolis walk. Lay them back down.', [{ t: 'kill', foe: 'twraith', n: 10 }, { t: 'kill', foe: 'mummy', n: 6 }], { req: ['d_scarab'], choice: true, done: 'May they sleep.' });
  Q('d_sandscourge', 'yara', 16, 'Sandscourge', 'The queen of the scorpids, Sandscourge, burns the ground wherever she walks. Find her in the canyon.', [{ t: 'rare', rare: 'sandscourge' }], { req: ['d_canyon'], choice: true, done: 'The canyon is ours.' });
  Q('d_nefer', 'saffi', 18, 'The Undying', 'Nefer-Akh, a high priest, refuses to stay dead. Every time you strike him down, he splits into more of himself. Fascinating! Kill him anyway.', [{ t: 'rare', rare: 'pharaoh' }], { req: ['d_tablets'], choice: true, done: 'Fascinating. Truly. And dead.' });
  Q('d_steppe', 'kassar', 17, 'The Burning Steppe', 'Golems of living sand march from the Steppe in the far west. Break them, then hold our oasis outpost there.', [{ t: 'kill', foe: 'sbrute', n: 6 }, { t: 'defend', area: 'steppe', dur: 50 }], { req: ['d_restless'], choice: true, done: 'The Steppe holds. Dunehold stands.' });
  Q('d_tomb', 'kassar', 18, 'Tomb of the Sand King', 'The tablets spoke true. Ankhareth, the Sand King, has woken in his tomb at the Necropolis\'s heart. Put him back to sleep, forever.', [{ t: 'dungeon', d: 'sandtomb' }], { req: ['d_restless'], choice: true, done: 'The sky is still broken, but the sands are quiet. The jarl of Icehearth asks for you.' });
  Q('d_onward', 'kassar', 18, 'North to Icehearth', 'Jarl Bjorna of Icehearth, in the highlands west of the Steppe, has sent a raven. Go to her.', [{ t: 'talk', npc: 'bjorna' }], { req: ['d_tomb'], turnIn: 'bjorna', done: 'So you are the one the ravens sing of.' });
  // ---- Frostspire Highlands
  Q('f_wolves', 'bjorna', 19, 'Wolves at the Gate', 'Frost wolves circle the town every night. Hunt them at the Frozen Lake.', [{ t: 'kill', foe: 'fwolf', n: 10 }], { choice: true, done: 'The howling has stopped.' });
  Q('f_bats', 'hrolf', 19, 'Bats in the Rafters', 'Ice bats! In my rafters! Kill them at the lake where they roost.', [{ t: 'kill', foe: 'icebat', n: 12 }], { done: 'My rafters thank you.' });
  Q('f_bloom', 'hrolf', 20, 'Frostbloom Tea', 'Frostbloom makes a tea that warms you to the toes. Gather six.', [{ t: 'gather', mat: 'herb4', n: 6 }], { done: 'Here, take a cup. And a stew.', extra: { cons: { food4: 3 } } });
  Q('f_yeti', 'bjorna', 21, 'The Yeti Pass', 'Yetis hold the pass to the west. Drive them off and bring me four hides for the hall.', [{ t: 'kill', foe: 'yeti', n: 6 }, { t: 'collect', item: 'yetihide', from: ['yeti'], chance: 0.6, n: 4 }], { req: ['f_wolves'], choice: true, done: 'They will look fine on the walls.' });
  Q('f_spirits', 'ylva', 22, 'Shiverpine Spirits', 'The spirits of Shiverpine have turned. Rime wraiths and frost hexers haunt the trees south of town. Free them.', [{ t: 'kill', foe: 'rwraith', n: 8 }, { t: 'kill', foe: 'fhexer', n: 6 }], { choice: true, done: 'They whisper thanks. And warnings.' });
  Q('f_icefish', 'hrolf', 21, 'The Frozen Lake', 'Icefin salmon run beneath the ice. Catch five for the feast.', [{ t: 'fish', n: 5 }], { done: 'A feast for the whole hall!' });
  Q('f_frostjaw', 'bjorna', 23, 'Old Frostjaw', 'Old Frostjaw, the wolf-father, leads the packs from the Yeti Pass. Bring me his fang.', [{ t: 'rare', rare: 'frostjaw' }], { req: ['f_yeti'], choice: true, done: 'A fang worthy of a jarl.' });
  Q('f_braziers', 'ylva', 24, 'Glacier\'s Maw', 'Three braziers ring Glacier\'s Maw in the north-west. Light them, and the warders guarding the citadel will weaken. Then cut them down.', [{ t: 'use', obj: 'brazier', n: 3 }, { t: 'kill', foe: 'gwarder', n: 6 }], { req: ['f_spirits'], choice: true, done: 'The citadel\'s guard is broken.' });
  Q('f_wendigo', 'ylva', 25, 'The Wendigo', 'Something walks the glacier that is not a yeti. The Wendigo drags its prey close and breeds horrors. End it.', [{ t: 'rare', rare: 'wendigo' }], { req: ['f_braziers'], choice: true, done: 'The spirits sing.' });
  Q('f_mithril', 'hilda', 20, 'Mithril Rush', 'Mithril! The highlands are full of it. Mine eight and you\'ll never want for good steel.', [{ t: 'gather', mat: 'ore4', n: 8 }], { req: ['m_iron'], done: 'Beautiful stuff.' });
  Q('f_colossus', 'bjorna', 27, 'The Frost Colossus', 'A giant of ice walks the spires above the Yeti Pass. Our oldest songs call it the Frost Colossus. Bring it down.', [{ t: 'wb', boss: 'colossus' }], { req: ['f_frostjaw'], choice: true, done: 'They will sing of this for a hundred winters.' });
  Q('f_citadel', 'bjorna', 25, 'Frostfang Citadel', 'Isolde, the Frost Mirror, rules from Frostfang Citadel beyond Glacier\'s Maw. She froze half my clan. Shatter her.', [{ t: 'dungeon', d: 'citadel' }], { req: ['f_braziers'], choice: true, done: 'My clan is freed. The caldera to the south burns hotter every day. Go to Cinderwatch.' });
  Q('f_onward', 'bjorna', 25, 'Into the Fire', 'Forgemaster Brann holds Cinderwatch, south of here. He needs you.', [{ t: 'talk', npc: 'brann' }], { req: ['f_citadel'], turnIn: 'brann', done: 'About time. The forge won\'t defend itself.' });
  // ---- Emberfall Caldera
  Q('c_imps', 'brann', 26, 'Imps in the Ash', 'Magma imps infest the Ashen Plains east of here. Stamp them out.', [{ t: 'kill', foe: 'mimp', n: 12 }], { choice: true, done: 'Good. Hot work.' });
  Q('c_hounds', 'vulka', 26, 'Hounds of Cinder', 'Cinder hounds harry our patrols. Kill ten and bring me six fangs as proof.', [{ t: 'kill', foe: 'chound', n: 10 }, { t: 'collect', item: 'cinderfang', from: ['chound'], chance: 0.6, n: 6 }], { choice: true, done: 'Proof enough.' });
  Q('c_root', 'ash', 27, 'Emberroot Harvest', 'Emberroot grows only where lava has cooled. Six roots, for the healers.', [{ t: 'gather', mat: 'herb5', n: 6 }], { done: 'The healers thank you.', extra: { cons: { pot5: 4 } } });
  Q('c_lava', 'brann', 28, 'The Lava Fields', 'Lava oozes and flame bloaters spill from the fields to the south. Push them back.', [{ t: 'kill', foe: 'looze', n: 8 }, { t: 'kill', foe: 'fbloater', n: 6 }], { req: ['c_imps'], choice: true, done: 'The fields cool a little.' });
  Q('c_spire', 'ash', 29, 'The Obsidian Spire', 'Knights of obsidian guard the Spire to the north-east. Climb it and break them.', [{ t: 'explore', area: 'spire' }, { t: 'kill', foe: 'oknight', n: 8 }], { req: ['c_root'], choice: true, done: 'The Spire is silent.' });
  Q('c_stand', 'vulka', 30, 'Stand at the Ashen Plains', 'They\'re coming in force across the Ashen Plains. Hold the line there for one minute.', [{ t: 'defend', area: 'ashplains', dur: 60 }], { req: ['c_hounds'], choice: true, done: 'The line held. YOU held.' });
  Q('c_pyreclaw', 'vulka', 29, 'Pyreclaw', 'Pyreclaw, alpha of the cinder hounds, leaves fire wherever it runs. Hunt it on the Ashen Plains.', [{ t: 'rare', rare: 'pyreclaw' }], { req: ['c_hounds'], choice: true, done: 'A fine hunt.' });
  Q('c_obsidius', 'ash', 32, 'Lord Obsidius', 'Lord Obsidius commands the Spire\'s knights from behind a ward of stone. Shatter him.', [{ t: 'rare', rare: 'obsidianlord' }], { req: ['c_spire'], choice: true, done: 'Obsidius is dust.' });
  Q('c_core', 'brann', 31, 'Heart of the Caldera', 'Magma brutes and flame warders guard the Molten Core in the far north-west. Break their hold.', [{ t: 'kill', foe: 'mbrute2', n: 8 }, { t: 'kill', foe: 'fwarder', n: 4 }], { req: ['c_lava'], choice: true, done: 'The Core is ours.' });
  Q('c_vulkhan', 'brann', 34, 'Pyrelord Vulkhan', 'Vulkhan, the Ashen Crown, rises from the Molten Core whenever the caldera erupts. He is a world boss. Bring friends. Or a very big sword.', [{ t: 'wb', boss: 'vulkhan' }], { req: ['c_core'], choice: true, done: 'The crown of ash is broken.' });
  Q('c_forge', 'brann', 32, 'The Caldera Forge', 'Ignara, Heart of the Forge, has turned our holy forge into a furnace of war, beneath the Molten Core. Quench her.', [{ t: 'dungeon', d: 'forge' }], { req: ['c_core'], choice: true, done: 'The forge is ours again. Now go east, to the last light.' });
  Q('c_onward', 'brann', 32, 'The Last Light', 'Commander Vael holds Last Light Bastion at the edge of the Riftscar, east of here. The final battle is coming.', [{ t: 'talk', npc: 'vael' }], { req: ['c_forge'], turnIn: 'vael', done: 'Welcome to the end of the world, hero.' });
  // ---- The Riftscar
  Q('r_approach', 'vael', 33, 'The Shattered Approach', 'Void imps and gloomwings choke the Approach west of the Bastion. Clear a path.', [{ t: 'kill', foe: 'vimp', n: 12 }, { t: 'kill', foe: 'gloom', n: 8 }], { choice: true, done: 'A path. For now.' });
  Q('r_hounds', 'corvin', 33, 'Rift Hounds', 'Rift hounds took my patrol. Ten of theirs for each of mine would be a start.', [{ t: 'kill', foe: 'rhound', n: 10 }], { done: 'It\'s a start.' });
  Q('r_lotus', 'seris', 34, 'Riftlotus', 'The Riftlotus blooms only where reality is thin. Six of them, for a draught that lets me see the Throne.', [{ t: 'gather', mat: 'herb6', n: 6 }], { done: 'I see it now. Oh, no.', extra: { cons: { pot6: 4 } } });
  Q('r_whispers', 'seris', 35, 'Whispers in the Expanse', 'Void hexers in the Expanse north of us channel the Throne\'s will through whispering shards. Kill them, take the shards.', [{ t: 'kill', foe: 'vhexer', n: 10 }, { t: 'collect', item: 'shard', from: ['vhexer'], chance: 0.6, n: 6 }], { req: ['r_lotus'], choice: true, done: 'The whispers grow quieter.' });
  Q('r_seals', 'vael', 36, 'Seal the Rifts', 'Four rift seals stand across the Riftscar. Reactivate them and the Throne\'s reach will shrink.', [{ t: 'use', obj: 'seal', n: 4 }], { req: ['r_approach'], choice: true, done: 'The seals hold. The rift trembles.' });
  Q('r_heights', 'corvin', 37, 'Fractured Heights', 'Dread knights and rift warders hold the Heights. Take them.', [{ t: 'kill', foe: 'dknight', n: 10 }, { t: 'kill', foe: 'rwarder', n: 4 }], { req: ['r_hounds'], choice: true, done: 'The Heights are ours.' });
  Q('r_hold', 'vael', 37, 'Hold the Bastion', 'They\'re throwing everything at us. Hold the Shattered Approach for seventy-five seconds while we raise the wards.', [{ t: 'defend', area: 'approach', dur: 75 }], { req: ['r_seals'], choice: true, done: 'The wards are up. You bought us that.' });
  Q('r_voidmaw', 'corvin', 39, 'Voidmaw', 'An abyssal brute the size of a keep. Voidmaw. It drags whole squads into its mouth. Kill it.', [{ t: 'rare', rare: 'voidmaw' }], { req: ['r_heights'], choice: true, done: 'Corvin salutes you.' });
  Q('r_heart', 'seris', 39, 'The Riftscar Heart', 'The Heart, north of the Expanse, is where the Throne draws its strength. Go there. Break what you find.', [{ t: 'explore', area: 'heart' }, { t: 'kill', foe: 'abrute', n: 8 }], { req: ['r_whispers'], choice: true, done: 'The Throne is exposed.' });
  Q('r_throne', 'vael', 40, 'The Rift Throne', 'This is it. Azhmodai, the Rift Lord, sits upon the Rift Throne at the Heart\'s western edge. End this.', [{ t: 'dungeon', d: 'throne' }], { req: ['r_heart', 'r_hold'], choice: true, extra: { marks: 25 }, done: 'It is done. The rift... it is closing. You saved us all. But the rift has deeper teeth: Warden Morrow keeps the keystones.' });
  Q('r_whisperer', 'seris', 41, 'The Whisperer', 'Something still whispers from the Heart. The thing that whispered to the Throne. Find it. Kill it.', [{ t: 'rare', rare: 'whisperer' }], { req: ['r_throne'], choice: true, extra: { marks: 15 } });
  Q('r_solenne', 'vael', 42, 'The Dying Star', 'Solenne, a star that fell into the rift, burns in the far reaches of the Heart. She is the greatest world boss of all.', [{ t: 'wb', boss: 'solenne' }], { req: ['r_throne'], choice: true, extra: { marks: 25 } });
  Q('r_heroic', 'll_w', 40, 'Heroic Deeds', 'You have conquered the dungeons. Now conquer them again, on Heroic.', [{ t: 'heroic' }], { req: ['r_throne'], choice: true, extra: { marks: 15 } });
  Q('r_keystone', 'll_w', 40, 'The Keystone', 'Keystones open the rift\'s deepest paths. Beat a +3 keystone in time.', [{ t: 'key', n: 3 }], { req: ['r_heroic'], choice: true, extra: { marks: 25 } });
  Q('p_craft', 'hilda', 8, 'An Artisan\'s Start', 'Craft five things, anything at all, at a town\'s workbenches (K). Practice makes perfect.', [{ t: 'craft', n: 5 }], { req: ['v_quarry'], done: 'Not bad at all!', extra: { mats: { stone: 4 } } });
  Q('p_fish', 'fennick', 15, 'Master Angler', 'Catch twenty-five fish anywhere in the Riftlands and come back to tell me about the big one that got away.', [{ t: 'fish', n: 25 }], { req: ['v_fish'], extra: { marks: 5, cons: { food3: 5 } }, done: 'Ha! A tale for the ages.' });
  for (const q of R.QUESTS) { if (!q.turnIn) q.turnIn = q.giver; }
  R.QUEST_BY_ID = {};
  for (const q of R.QUESTS) R.QUEST_BY_ID[q.id] = q;

  /* world objects quests ask you to use, placed relative to area centres */
  R.OBJECTS = [
    { id: 'beacon1', kind: 'beacon', name: 'Signal Beacon', area: 'meadow', d: [180, -220] },
    { id: 'beacon2', kind: 'beacon', name: 'Signal Beacon', area: 'quarry', d: [-150, 200] },
    { id: 'beacon3', kind: 'beacon', name: 'Signal Beacon', area: 'hollow', d: [-260, 120] },
    { id: 'tablet1', kind: 'tablet', name: 'Ancient Tablet', area: 'necropolis', d: [-240, -120] },
    { id: 'tablet2', kind: 'tablet', name: 'Ancient Tablet', area: 'necropolis', d: [220, -180] },
    { id: 'tablet3', kind: 'tablet', name: 'Ancient Tablet', area: 'necropolis', d: [40, 260] },
    { id: 'brazier1', kind: 'brazier', name: 'Frozen Brazier', area: 'glacier', d: [-260, 0] },
    { id: 'brazier2', kind: 'brazier', name: 'Frozen Brazier', area: 'glacier', d: [180, -220] },
    { id: 'brazier3', kind: 'brazier', name: 'Frozen Brazier', area: 'glacier', d: [160, 240] },
    { id: 'seal1', kind: 'seal', name: 'Rift Seal', area: 'approach', d: [-250, -150] },
    { id: 'seal2', kind: 'seal', name: 'Rift Seal', area: 'expanse', d: [200, 120] },
    { id: 'seal3', kind: 'seal', name: 'Rift Seal', area: 'heights', d: [-200, 200] },
    { id: 'seal4', kind: 'seal', name: 'Rift Seal', area: 'heart', d: [240, -100] },
  ];

  /* bounty templates: a board in every town offers three at a time from its zone */
  R.BOUNTY_KINDS = ['kill', 'kill', 'gather', 'elite'];
})();
