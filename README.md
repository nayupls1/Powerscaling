# Powerscaling

A top-down roguelike horde survivor that runs in the browser. Pick a class, mow through the rift, take one of three rewards every level, and stack skills, tomes, relics and talents until the numbers get silly.

No build step, no dependencies, no assets: everything is drawn on a canvas and every sound is synthesized at runtime.

## Play

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

It also works as-is on any static host (GitHub Pages, Netlify, itch.io). Progress and the leaderboard then live in the browser's local storage.

To back saves up to a database and share one global leaderboard, run the bundled server instead (see [Server](#server)):

```sh
bun start                     # then open http://localhost:3000
```

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` / arrows | Move |
| `Space` | Dash, invulnerable while dashing |
| `Shift` / `F` / middle click | Ward: a shield pulse that reflects bullets and staggers the crowd |
| `Q` / `E` / right click | Class ability |
| `1` `2` `3` | Pick a reward card (`R` reroll, `B` banish) |
| `Esc` / `P` | Pause and inspect your build |

Attacks aim and fire on their own: you move, dodge and pick your build. Touch screens get a floating movement stick, and gamepads are supported (left stick move, A/LB dash, B/Y ward, X/RB ability).

With a mouse or gamepad, health and the three cooldowns sit bottom-centre, and a small health bar and one segment per dash charge ride under the hero, each segment filling as its charge comes back, so a fight never sends your eyes to a corner. The bars under the hero can be switched off in Settings (Hero bars).

## What is in it

- **Seven classes** — Vanguard (melee bruiser), Pyromancer (explosive caster), Ranger (piercing sharpshooter), Reaper (summoner, unlocked by killing a boss), Stormcaller (instant chain lightning, unlocked by slaying the Rift Lord), Frostwarden (a cone of freezing breath at close range, unlocked by slaying ten bosses in all) and Plaguebearer (fills the horde with Poison, then detonates it; unlocked by striking three different pacts). Each has its own attack, ability, dash and three talent paths; you advance one path every 6 levels, and only one path can reach its final tier.
- **24 skills across six elements** — Ember, Rime, Tempest, Blight, Iron and Abyss. Owning 2, 4 and 6 skills of one element unlocks set bonuses, so builds can go deep on one element or split across two.
- **Slots you grow into** — a run starts with only the class attack. Skill slots open at levels 2, 5, 9, 14 and 20, tome slots at 2, 4, 7, 11, 16 and 22, and the HUD shows each locked slot with the level that opens it.
- **Reactions** — hit one enemy with two different elements within 4 seconds and the pair reacts: fifteen reactions, one for every pair (Ember and Blight *Combust* the poison stacks, Rime and Tempest *Superconduct* into a stun, Iron and Abyss *Sunder* the crowd). A split build is a real build, not a failed mono-element one. The pause screen lists the reactions your current skills can set off, and a new-skill card says what it would react with.
- **Evolutions** — a skill at level 6 evolves when you hold its matching tome, then can be overcharged without limit.
- **Tomes, relics and shrine blessings** — slotted stat passives with rarity-scaled upgrades, 56 relics from chests, elites and bosses, and blessings from shrines on the map.
- **Resonances** — twelve named sets of two or three relics (Bloodline, Timekeeper, Juggernaut…) give a bonus of their own once you hold every piece. A relic card says which set it belongs to and when it would complete one.
- **Altars and breaches** — dark altars offer three of thirteen pacts: a strong gift with a price that lasts the run (35% more damage for a fifth of your health, a rare relic for elites that come 40% more often), or you can walk away. Breaches are a trial: step in to wake one and beat it before the timer on its rim burns down, and it leaves a relic behind. There are three kinds: slay enough of what pours out, kill the champion that climbs out, or hold your ground inside the ring.
- **Forges** — now and then a rift forge kindles on the map. Hold its circle and choose one of your own skills to gain a level (or an overcharge once it is maxed), so an evolution can be steered toward instead of waited for.
- **A merchant** — she sets up for a little over a minute at a time and sells one thing for gold: a tonic, a reroll, a banish, a level for a skill, or a relic.
- **Guarded chests** — some chests on the map ask no gold. Open one and an elite steps out of it; you keep the relic either way, and the elite drops another if you can kill it.
- **Hoarders** — every couple of minutes a Rift Hoarder scurries out with a sack of gold and a relic and runs for it, shedding coins as it is hurt. Kill it before the ring around it empties, or it slips away.
- **Bullets you can fight back against** — your class attack cuts enemy bullets out of the air (melee swings bat them back), and a timed Ward reflects everything around you. Both recharge your ability.
- **Red means danger** — every enemy bullet, blast, beam and shockwave is drawn in one reserved red, whoever cast it, and the blasts carry a dashed rim that flashes white before they land. Settings can change that colour to pink or white, and a *Calmer screen* switch turns on the quieter options together: the hero's own effects at half strength, numbers for critical hits only, no shake or flashes. The hero's own ground effects are soft-edged, and their strikes are marked with a thin reticle, so a glance tells you which circles to leave.
- **No standing still** — the rift shells the ground under you and Bombardiers lob blasts at your position; both are trivial to sidestep and fatal to ignore.
- **A horde with roles** — fifteen enemy types arrive through the run. Besides chasers, chargers and gunners there are Rift Toads, which crouch, mark the spot you stand on and leap onto it, and Warders, which shield every enemy inside their dotted ring until you cut them down.
- **Elites with affixes** — every elite carries one of ten affixes, named over its head: Shielded, Volatile, Blinking, Mending, Molten, Brooding, Frenzied, Splitting, Warding or Grasping. Deeper rifts and overtime stack more than one.
- **Rift tides** — every few minutes the rules bend for a short spell: a Hunter's Moon (a faster horde, richer gems), Gold Rain, Stillness (everything slows), a Power Surge (your attacks come faster), Echoes (skills fire twice), Harvest (gems fly to you) or Open Season (two elites with richer chests). The tide and its seconds show under the clock.
- **Six horde shapes** — the closing ring and the stampede, then a pincer from two sides, a wall that sweeps the whole screen with a single gap in it, a coil that arrives from one side after another, and a spearhead with a heavy at its point.
- **Bosses** — one every three minutes with telegraphed attack patterns. Kill the Rift Lord at 12:00 to win the run, then keep going in overtime for score. Overtime has two bosses of its own that the run has not shown you: Solenne, the Dying Star, who pulls you in before she bursts and lays blasts in a checkerboard, and Veyra, the Mirror, whose blasts follow your footsteps and close around you in a ring.
- **Boss rush** — once the Rift Lord has fallen, any class can run the gauntlet: all five bosses back to back, each as tough as it is in a real run, with a burst of level-ups to spend before every fight. Scored on speed, with a best time kept per class.
- **Relaxed mode** — a toggle on the class screen for a gentler rift: enemies hit 30% softer, the horde is a little thinner, the ground gives way less often and healing is stronger. It is worth 60% of the score and 75% of the Essence and stays off the leaderboard. A Relaxed win is not counted as slaying the Rift Lord: it opens no class, depth or boss rush, and cannot earn the feats that are about beating the rift proper.
- **Rift Depths** — beating the Rift Lord opens Depth 1, and winning at your deepest depth opens the next, up to 10. Each depth adds one named modifier on top of all the ones before it (sturdier hordes, elites in pairs, bosses that enrage early), hardens the horde by a further 9.5% health and 5.5% damage, and adds 15% to score and 10% to Essence. Depth 10 is meant for a full skill tree and clean play.
- **Daily rift** — one seed a day, the same for everyone: a set class, one of twelve mutators, and the same skill tree lent to every hero (30,000 Essence of it, bought cheapest-first, whatever they own). Play it as often as you like; your best run of the day goes on the daily board, and the first run each day pays double Essence, with 10% more for every day in a row you have played (up to 50%).
- **A run summary worth reading** — damage per second and damage taken charted over the run with boss kills and evolutions marked, every damage source, what hurt you, and the reactions you set off.
- **Codex** — a record of every relic you have held, evolution awakened, reaction set off, resonance completed, pact struck, elite affix slain and tide weathered, and a bestiary with a note and a kill count for each enemy. Undiscovered entries stay hidden.
- **Feats** — 61 one-time goals, from slaying the first boss to winning at Depth 10 or beating the Rift Lord with four skills. Each pays Essence the moment it is earned, and the results screen lists the ones a run brought in.
- **Class mastery** — every run earns the class you played a point of mastery per 1,000 score. Ten ranks, each worth 1% damage for that class.
- **Sigils** — ten perks, each unlocked by a feat. Wear one into a run: 80 gold in your purse, a spare dash, stronger reactions, or a dark altar waiting at your feet. The daily rift allows none.
- **Permanent skill tree** — 72 nodes bought with Essence, across four arms (Might, Vitality, Fortune, Mastery), eight bridge nodes in the corners between them and eight lore nodes past the outer bridges (one per element, reactions, summons). Each arm has three rings: a cheap inner ring of small ranks, a gate that opens a middle ring of stronger and dearer nodes, a capstone (a revive, a starting relic, a tome slot, an extra projectile), and past it an endless node of 25 tiny ranks. The whole tree costs about 290,000 Essence, so it is a long climb: a few thousand buys an edge, not a different game. The tree screen pans; drag it to see all of it. Saves from before the tree was rebuilt get everything they had spent on it back.
- **Your runs** — the last 30 runs are kept with how they ended, their build and their seed, and any of them can be played again on the same seed: the same hordes, elites and loot rolls, a different fight. A seed from someone else can be typed in too.
- **Leaderboard** — every run is scored and ranked, filterable by class. Served by `server.ts` it is global, shared by everyone on that server; opened as a file or from a static host it is stored in the browser's local storage, so it is per device.

## Riftlands Saga (event)

A limited-time event mode, opened from the main menu: an open-world action RPG for the three starter classes, built on the same combat, skills and horde as the rift. Each class keeps one hero, saved on the device, and plays at its own pace across sessions.

- **An open world** — six zones on one seamless map, from Sunmeadow Vale (levels 1–6) through Mirefen Marsh, the Scorchsand Expanse, the Frostspire Highlands and Emberfall Caldera to the Riftscar (32–40), with 24 named areas, roads, lakes, forests and ruins. Six towns are safe havens with townsfolk, a waypoint stone for fast travel, a bounty board and a workbench. A minimap and a world map (M) show the way, and a quest tracker points at the next objective.
- **Levelling to 40** — experience from quests, kills, discovering areas and bounties. Every level heals, opens the rift's skill and tome cards one at a time, and the hero grows in health and armour. Past the cap, experience fills Riftlands Caches of gold, items and Rift Marks.
- **82 quests** from 38 townsfolk, in chains that carry the story across every zone. Objectives are varied: slay, collect drops, gather, fish, explore, light beacons and read tablets, hunt named rares, hold a position against waves, clear a dungeon, beat a world boss, craft, and speak with someone in another town. Many end in a choice of three items made for your class. Bounty boards post repeatable jobs worth gold, experience and Rift Marks.
- **Specialisations** — at level 5 a hero picks one of their class's three talent paths as a specialisation: its passive, and its talents at levels 5, 15 and 25, with the first talent of the other two paths at 32 and 40. A trainer can switch paths or retrain skills for gold.
- **Gear in 12 slots** — weapon, off-hand, head, shoulders, chest, hands, legs, feet, neck, two rings and a trinket, in six rarities, with class-appropriate armour (plate, cloth or leather) and weapons. Items roll stats from a pool of affixes; a tooltip compares any item with what you wear.
- **27 gear sets** — eight for each class: for each of its three specialisations a four-piece set from dungeons and a six-piece set from Heroic and Keystone dungeons and the Rift Throne, plus the crafted Artisan set and an event set from the Quartermaster. Their bonuses change how a build plays rather than adding a few percent: the four-piece sets grant talents from the class's paths, and the six-piece sets add effects of their own (blades raining around a spinning Vanguard, a Phoenix that rises from a killing blow, poisoned prey that bursts and spreads its Poison). Three jewellery sets fit any class. **27 legendaries** carry a unique effect of their own.
- **Seven professions** — Mining, Herbalism and Fishing (a timing minigame) gather; Smithing, Alchemy, Cooking and Jewelcrafting make gear, potions, food that lasts, elixirs and the crafted Artisan set, across 59 recipes. Each levels to 100 by use, and higher tiers of ore, herbs and fish need more skill.
- **Six dungeons** — instanced, generated room by room: fights, a mini-boss, a hidden treasure room and a boss behind sealed doors. Each has a Normal mode at its zone's level, a Heroic mode at level 42 with epic loot, and Keystones: beat the boss against the clock to raise your key, up to +30, for better loot.
- **World bosses and rares** — four world bosses wait in their lairs, and twelve named rare elites roam the areas, each with its own affixes and loot.
- **The Proving Grounds** — three arena trials at your own level: endurance, a gauntlet of champions, and two rift lords back to back.
- **A smith, a merchant and a stable** — enhance any item up to +10, salvage what you do not need, sell junk in one click, buy potions and elixirs, and earn a mount from a level-10 quest that nearly doubles your speed out of combat.
- **The event** — 39 challenges pay Rift Marks, as do bounties, dungeons, trials and hidden treasure chests. Spend them at the Quartermaster's shop on event set pieces, legendary caches, a bigger bag and a spectral steed. Milestones (levels 10, 20, 30 and 40, each dungeon's first clear, the first Heroic) pay Essence into the main game's skill tree, once each.

The mode is self-contained: it never touches a rift run's rules, seeds or leaderboard. Its save lives under its own local storage key. `tools/rpg.js` (below) plays it headlessly.

## Progression

A run is paced in four acts of three minutes, each closed by a boss. The rift is meant to be hard, and the permanent tree is how a hero gets through it: a new hero with no upgrades usually falls in the first act, and the first boss is a real wall. The hero starts scrappy (one attack, enemies that need several hits, a horde the hero cannot clear) and grows, but the climb is not a straight line:

- **Spikes** come from discrete gains: a new slot opening, a talent every 6 levels, an evolution (usually the first one lands in act 2), a relic from an elite or a chest, and the three-relic spoils of each boss.
- **Falls** follow them: every boss slain deepens the rift, making the horde sturdier in one step, and new enemy types arrive through the run.
- **Waves**: spawn pressure breathes in a cycle anchored on the hordes, with a lull after each horde breaks and a surge that builds into the next. The swells start gentle and reach full strength once the kit has filled out.

Every level-up restores 2% of max health, a breather that matters most in the opening, when levels come fast and the kit is small.

### Reactions

Every direct hit from a skill, an ability or a minion marks the enemy with its element for 4 seconds. A hit of a different element while the mark lasts sets off that pair's reaction (`REACTIONS` in `js/data.js`, effects in `Combat.react`). Damage from relic and affinity procs neither marks nor triggers, so reactions come from the skills you picked and can never chain into each other. Two limits keep them a build payoff rather than a second damage engine: an enemy reacts at most once every 3 seconds, and all reactions share a budget that refills at 1.5 a second, so a reaction is a rare, heavy event. `tools/curve.js` prints how many reactions a run set off and their share of the damage, and `--noreact` replays the same seeds with reactions switched off. Measured that way they are worth about 5% of horde toughness to any build that mixes elements, which the horde gets back (`REACTION_OFFSET` in `js/director.js`).

### Depths and mutators

A run's rules are one flat object (`Data.rules(depth, mutator)`): horde health, damage and speed, elite and horde timing, affix count, chest cost, healing, and a few hero-side knobs. Rift Depths and daily mutators are just functions that turn those knobs, so adding one is a line in `DEPTHS` or `MUTATORS`. Measured at depth 0 with the careful bot (`tools/curve.js all 14 3 --tree=spend:N`), which plays well below a practised human: with no tree it beats the first boss in about one run in seven and never wins; with 3,000 Essence spent, about one in four; with 20,000 it nearly always beats the first boss but still never wins; with 60,000 it wins about three runs in five; with the whole tree it wins every run. Overtime ends all of them, the whole tree within about seven minutes of it. Nothing in the rules moves the boss schedule, which the server's run validation relies on.

### Seeds

Every run has a seed, shown on the pause and results screens. It feeds independent streams (`js/seed.js`): `sim` for moment-to-moment simulation and `loot` for reward cards and relic rolls, while the run's script (which horde comes next, which elite and its affixes, which tide, which breach trial) is drawn per numbered event from `RNG.side(name)`, so the third horde is the same horde however late a player meets it. Two players on the same seed meet the same hordes and elites in the same order even though their fights differ; with the bot at a fixed time step, the same seed replays the same run exactly. Particles, shake and sound use `Math.random` and cannot disturb a seeded run.

Horde toughness is a per-minute knot table in `js/director.js` (`HP_KNOTS`), interpolated geometrically, so each act can be tuned on its own. Overtime starts when the Rift Lord falls and ramps until it ends the run. Overtime is steep, and it climbs by making every enemy a threat rather than by filling the screen: over its first four minutes the horde thins to 40% of its usual count (on screen, in the trickle and in each horde), and each enemy carries the health and experience of the ones that are missing, on top of health ×3.6 a minute and damage that climbs faster still. Bosses skip the thinning bonus. Even a strong build has a few minutes there, not a second run, and the frame rate stays where it was. The permanent skill tree is the long game: a few thousand Essence barely moves the first boss, tens of thousands make the Rift Lord beatable, and the whole tree turns depth 0 into a formality and is meant for the deep Rift Depths.

## Project layout

```
server.ts         optional Bun server: static files, SQLite saves, global leaderboard
index.html        page shell, HUD and menu markup
css/style.css     interface styles
css/rpg.css       Riftlands Saga: HUD, hero select and the tabbed panel
js/seed.js        seeded random streams, the daily rift's definition (also imported by server.ts)
js/util.js        math helpers, spatial hash
js/save.js        local storage plus server sync: progress, settings, leaderboard
js/audio.js       synthesized sound effects and music
js/icons.js       vector glyph library used by the UI and canvas
js/feats.js       feats: one-time goals that pay Essence
js/data.js        elements, rarities, affinities, tomes, relics, pacts, meta tree, reactions, elite affixes, depths, mutators
js/skills.js      skill definitions and behaviour
js/classes.js     classes, abilities, talent paths
js/player.js      stats, movement, dash, damage intake, levelling
js/combat.js      damage pipeline, statuses, reactions, projectiles, zones, hazards
js/enemies.js     enemy roster, AI and elite affixes
js/bosses.js      boss fights
js/director.js    difficulty curves, spawning, drops, chests, shrines, altars, breaches
js/rewards.js     reward card generation
js/fx.js          effects: particles, explosions, bolts, scorch marks, damage numbers, screen shake
js/models.js      character art: the horde, bosses, heroes and minions
js/render.js      canvas renderer
js/input.js       keyboard, mouse, touch, gamepad
js/ui.js          menus, HUD, cards, pause and results screens
js/game.js        main loop, run lifecycle, scoring
js/bot.js         autoplayer used by the playtest tools
js/rpg-data.js    Riftlands Saga content: zones, towns, townsfolk, foes, quests, gear, sets, legendaries, professions, recipes, the event
js/rpg-items.js   item rolls, stats, names, tooltips, salvage
js/rpg-world.js   the open world (terrain, roads, lakes, camps, nodes) and generated dungeons and arenas
js/rpg.js         the mode itself: saves, spawning, foe behaviour, loot, levelling, dungeons, trials, death, mounts
js/rpg-life.js    quests, bounties, gathering, fishing, crafting, vendors, the smith, trainers, travel, the event shop
js/rpg-render.js  ground chunks, towns and townsfolk, obstacles, labels, dungeon tiles, the world map
js/rpg-ui.js      hero select, HUD, minimap, and the panel: hero, quests, map, professions, talents, event, townsfolk
tools/            headless playtest scripts, model and effect sheets, server tests
```

## Server

`server.ts` is a small [Bun](https://bun.sh) server with no dependencies (SQLite comes from `bun:sqlite`). It serves the game and stores player saves and runs. The game never needs it: without it, everything falls back to local storage.

```sh
bun start        # bun server.ts
bun run dev      # restart on file changes
bun test         # server tests (tools/server.test.ts)
```

| Variable | Default | |
| --- | --- | --- |
| `PORT` | `3000` | |
| `HOST` | all interfaces | address to bind |
| `DB_PATH` | `data/powerscaling.db` | the folder is created; WAL mode, so `-wal`/`-shm` files sit next to it |
| `WRITE_LIMIT` | `60` | writes per minute per IP |
| `TRUST_PROXY` | off | set to `1` behind a reverse proxy to rate-limit by `X-Forwarded-For` |

Only `index.html`, `css/`, `js/` and a favicon are served. Nothing else in the repo is reachable over HTTP, including the server source, `data/`, `tools/` and `.git`.

**Identity.** There are no accounts. When the game first reaches a server it creates a random player id and secret token and keeps them in local storage (`powerscaling.id.v1`, separate from the save, so *Reset progress* keeps the same player). The server stores only a SHA-256 of the token. The first write for an id claims it, and every later request must present the same token as `Authorization: Bearer <token>`. Settings shows this as a code under *Play on another device* (`PS.Save.syncCode()` returns `id.token`); pasting it on another device (`PS.Save.useSyncCode(code)`) links that device to the same profile. The server copy replaces the device's progress; its settings and local runs stay.

**Sync.** Local storage stays the source of truth while playing, and every save is synchronous. Each `save()` bumps `updatedAt` in the save, writes local storage at once and sends a debounced `PUT` (800 ms). Unsent changes are flushed with a `keepalive` request when the tab is hidden or closed. On load the client pulls the server copy:
- If the server copy is newer than what was loaded, it is adopted and a `ps:sync` event fires. Settings stay local, because volume and display preferences belong to the device.
- If the local copy is newer, or the server has none, it is pushed.

The server applies last write wins, but refuses a write older than the copy it holds (`409`). This can be a late request or a stale tab, and the client then pulls and adopts the newer copy. Progress made in that stale copy is lost, and a device whose clock runs far ahead wins conflicts. When the server is unreachable, the game carries on locally and syncs again on the next save. A finished run that cannot be posted stays on the local board only.

| Endpoint | Auth | |
| --- | --- | --- |
| `GET /api/health` | | `{ok: true, now}`. `now` is the server clock in ms; clients use it to agree on when the daily rift turns over |
| `GET /api/profile/:id` | Bearer | `{data, updatedAt}`, or `404` if none |
| `PUT /api/profile/:id` | Bearer | body `{updatedAt, data}`; `data` must be an object, at most 64 KB. The local `board` is dropped (runs have their own table). `409 {updatedAt}` if older than the stored copy |
| `POST /api/runs` | Bearer + `X-Player-Id` | body `{name, cls, score, time, level, kills, bosses, won, build, depth?, daily?}`, validated strictly, with a generous check that the score matches time, level, kills, bosses and depth (0 to 10, default 0). `daily` is a `YYYY-MM-DD` date: it must be today or yesterday by the server's clock (a run can start before midnight UTC and end after it), the class must be that day's, and the depth 0. Returns `201 {id, rank, total, classRank, classTotal}`; for a daily run the rank is the player's standing on that day's board |
| `PATCH /api/runs/:id` | Bearer + `X-Player-Id` | `{name}`. Renames your own run (the results screen allows renaming after the run is recorded) |
| `GET /api/leaderboard?cls=all\|<class>&limit=100` | optional `X-Player-Id` | `{cls, total, rows}`. Each row is `{name, cls, score, time, level, kills, bosses, won, date, build, depth}`, plus `mine` when the id header is sent. Other players' ids are never returned. Daily rift runs are never on this board |
| `GET /api/leaderboard?daily=<YYYY-MM-DD\|today>&limit=100` | optional `X-Player-Id` | `{daily, cls, mutator, total, rows}`: that day's rift, one row per player (their best run), and `total` players |

A database created before Rift Depths and the daily rift gains the `depth` and `daily` columns the first time the server starts on it; its runs count as depth 0.

Unknown `/api` routes return JSON `404`. Writes over the per-IP limit return `429` with `Retry-After`.

## Playtesting

`tools/playtest.js` runs the real simulation headlessly at full speed with the built-in bot and prints a timeline plus the final build. It needs Node and Playwright with Chromium.

```sh
node tools/playtest.js all 14 1            # every class, 14 minutes each
node tools/playtest.js ranger 20 3 --quiet # summaries only
node tools/playtest.js reaper 14 1 --sloppy --el=venom --tree=full
tools/batch.sh "--sloppy" 14               # two runs per class in parallel
tools/afk.sh "300 600"                   # idle test: play to T seconds, then let go of the controls
```

Flags: `--sloppy` (slow, careless player model), `--random` (random card picks), `--el=<element>` (prefer one element), `--branch=<0-2>` (prefer a talent path), `--tree=full` (all permanent upgrades; `tools/curve.js` also takes `--tree=spend:<Essence>`, a tree bought cheapest-first), `--want=<skill ids>` and `--tomes=<tome ids>` (force a build), `--afk=<seconds>` (stand still from that time), `--seed=<text>` (reproducible: the same seed, class and flags replay the same run), `--depth=<0-10>`, `--mutator=<id>`, `--sigil=<id>`, `--rush` (boss rush), `--relaxed` (Relaxed mode), `--daily[=YYYY-MM-DD]` (that day's rift: its seed, class and mutator, full tree), `--quiet`.

`tools/curve.js` is the balance report. It plays many runs in parallel and averages, per time bucket, the hero's level and loadout against how hard the rift is pushing back: seconds to kill a normal enemy and an elite, how full the screen is relative to the director's target, clearing headroom (raw damage against the toughness of what spawns), damage taken and lowest health. It also lists death times and the average length of each boss fight:

```sh
node tools/curve.js all 13 10 --quiet                 # 10 runs per class, summary lines only
node tools/curve.js ranger 13 8 --bucket=30           # finer timeline for one class
node tools/curve.js all 13 6 --sloppy --tree=full     # careless player with every permanent upgrade
node tools/curve.js all 13 6 --tree=arm:might         # one arm of the tree; also half, m1,m2 or -a5 (full minus a node)
node tools/curve.js all 13 6 --seed=a --depth=5       # a reproducible report at Rift Depth 5
```

With `--seed`, each run gets its own seed derived from it, so two reports with the same seed and flags are identical and a change in the numbers is a change in the game. `--depth` and `--mutator` play under those rules.

`tools/rpg.js` tests the Riftlands Saga. A smoke pass opens every panel and every townsfolk's window, checks that every walkable cell of the world joins up and that everything a quest needs can be reached from Brightwater, then gathers, fishes, crafts, enhances, travels, dies, and runs a dungeon, its boss and each trial. An autopilot then plays a fresh hero for the given minutes of game time: it takes and hands in quests, walks or takes a waypoint to each objective, fights, gathers, fishes, crafts, buys potions, wears its best gear and runs dungeons. It prints a timeline of level, zone, quests done, deaths, lowest health and item level, and logs each dungeon and boss fight with its length. The levelling pace and the world's difficulty were tuned with it:

```sh
node tools/rpg.js all 150 --quiet      # each starter class, 150 minutes of game time
node tools/rpg.js ranger --smoke       # the smoke pass only
node tools/rpg.js vanguard 60 --branch=1
```

`tools/stress.js` runs every class with all talents, every relic and every evolved skill at once, sets off every reaction, spawns every elite affix and horde shape, and plays each pass under a different mutator (every second one at depth 10), drawing frames as it goes. It fails on any page error or invalid number:

```sh
node tools/stress.js 3
```

`tools/check.sh` runs the checks worth running before a commit (the stress pass, the seed check, the README's counts against the game's data, the Riftlands smoke pass, and the server tests) and prints one line each:

```sh
tools/check.sh
```

`tools/determinism.js` plays a seed, then a different run, then the same seed again in one page, for every class, and fails unless both plays match exactly. It catches state a run leaves behind (a module variable, a Director field that `reset()` forgets), which would make a shared seed or the daily rift play differently depending on what was played before:

```sh
node tools/determinism.js 5
```

`tools/overtime.js` plays the careful bot with the full tree for up to 30 minutes on a few seeds and fails if any run is still alive: overtime is meant to end every run, and a build that outlasts it means something is feeding the hero as fast as the horde grows.

```sh
node tools/overtime.js                      # ranger, pyromancer, frostwarden and plaguebearer on two seeds
node tools/overtime.js reaper --seeds=a,b,c
```

`tools/perf.js` measures frame cost. It plays a seeded run with the bot and, at each checkpoint, renders a burst of real frames, splitting the time into simulation, HUD and each canvas layer:

```sh
node tools/perf.js pyromancer 300,540,780   # checkpoints in seconds: after the 1st, 2nd and 4th boss
node tools/perf.js reaper 780 --json --frames=120
```

The numbers come from headless Chromium's software rasterizer, so compare runs with each other rather than with a real GPU. The run is seeded (`--seed=1` by default), so two profiles of the same class and checkpoints see the same fight. The effects are split into `decals`, `corpses`, `fx:glow`, `fx:lines` and `fx:parts`.

`tools/models.js` draws every character model with the real renderer, one per labelled cell, and writes a PNG. Run it before and after an art change to compare:

```sh
node tools/models.js --out=models.png               # the sheet: heroes, minions, the horde, an elite, bosses
node tools/models.js --scene --out=fight.png        # a staged fight instead
node tools/models.js --scene --frames=36 --dt=0.033 # numbered frames, for checking animation
node tools/models.js --root=../other-checkout       # draw another checkout's models with this tool
```

The art itself is vector code in `js/models.js`, drawn facing +x in units of the model's collision radius, with a looping phase for its walk cycle. The horde and the Reaper's minions are cached as animation frames (8 per cycle, supersampled 2x, or 3x on dense screens), so a model can be as detailed as it likes at no per-frame cost. The hero and the boss are drawn live, into a scratch canvas that is then blitted: keep gradient fills off the main canvas, where a single one slows Chromium's software rasterizer for the rest of the session.

`tools/fx.js` is the same idea for effects. It sets each one off on an empty field with the real renderer and lays its life out as a strip of frames, one effect per row:

```sh
node tools/fx.js --out=fx.png                               # every effect
node tools/fx.js --only=explosion,death,bolt --cell=320     # a few rows, larger
node tools/fx.js --root=../other-checkout --out=before.png  # another checkout's effects, for a before/after pair
```

Effects live in `js/fx.js`, with the renderer's half (death flashes, trails, motes, the boss burning away) in `js/render.js`. They draw only from `Math.random`, so they cannot disturb a seeded run. Three rules keep them cheap, each one measured with `tools/perf.js`:

- **Blend mode times bounding box is the cost.** In the software rasterizer an additive (`lighter`) stroke or fill costs nearly twice a plain one, and a thin ring or a long diagonal sliver costs as much as its whole bounding square. So only soft light is added; every line (shock rings, bolts, slashes, trails) is drawn bright in the ordinary blend, where it looks the same.
- **Soft light is a cached sprite that holds its size and only fades.** A fireball, a flare or a scorch mark is one 1:1 blit from one cache entry; a glow that grew every frame would mint a new sprite for each size.
- **Particles are flat typed arrays, drawn in device pixels**: dots as squares on whole pixels (half the cost of anti-aliased ones), sparks as tapered triangles along their velocity.

Effects also thin themselves out as the screen fills: single-hit flashes and ring echoes only show while few are in flight, every list has a cap, and blasts on top of each other share one scorch mark.

The **Graphics** setting picks the render resolution. *Auto* (the default) starts at the device's pixel ratio, steps the canvas resolution down while frames run below about 45 fps, and climbs back after several seconds of headroom; *Sharp* never lowers it, and *Fast* renders at 70% with fewer particles. Once resolution has been given up, the purely decorative layers (scorch marks, drifting motes) go too.

Appending `?bot=1` to the page URL lets you watch the bot play.
