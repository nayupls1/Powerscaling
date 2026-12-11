#!/usr/bin/env node
/* README check. The README quotes how many classes, skills, relics, feats and so on the game has; this loads the game
   and fails if any of those numbers has drifted from the data. Usage: node tools/counts.js */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
  'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.PS && PS.Game && PS.Render);
  const n = await page.evaluate(() => {
    const D = PS.Data, R = PS.RPGData;
    return {
      classes: D.CLASS_IDS.length, skills: PS.Skills.poolIds().length, relics: Object.keys(D.RELICS).length, feats: PS.Feats.LIST.length,
      pacts: Object.keys(D.PACTS).length, sets: D.RELIC_SETS.length, sigils: Object.keys(D.SIGILS).length, affixes: D.AFFIX_IDS.length,
      mutators: Object.keys(D.MUTATORS).length, enemies: Object.keys(PS.Enemies.DEFS).length, reactions: Object.keys(D.REACTIONS).length,
      // Riftlands Saga
      rpgQuests: R.QUESTS.length, rpgNpcs: Object.keys(R.NPCS).length, rpgSets: R.SETS.length, rpgUniques: Object.keys(R.UNIQUES).length,
      rpgProfs: R.PROF_IDS.length, rpgRecipes: R.RECIPES.length, rpgDungeons: Object.keys(R.DUNGEONS).length, rpgChallenges: R.CHALLENGES.length,
      rpgAreas: Object.keys(R.AREAS).length, rpgZones: Object.keys(R.ZONES).length, rpgRares: R.RARES.length,
      rpgWorldBosses: Object.keys(R.BOSSES).filter((id) => R.BOSSES[id].world).length,
    };
  });
  await browser.close();
  const readme = fs.readFileSync(path.resolve(__dirname, '..', 'README.md'), 'utf8');
  const num = (k) => '(?:' + n[k] + '|' + (WORDS[n[k]] || n[k]) + ')';
  // each line: what the README must say, as a pattern built from the live count
  const want = [
    ['classes', new RegExp('\\*\\*' + num('classes') + ' classes\\*\\*', 'i')],
    ['skills', new RegExp('\\*\\*' + num('skills') + ' skills across six elements\\*\\*', 'i')],
    ['relics', new RegExp(num('relics') + ' relics from chests', 'i')],
    ['feats', new RegExp('\\*\\*Feats\\*\\* — ' + num('feats') + ' one-time goals', 'i')],
    ['pacts', new RegExp('three of ' + num('pacts') + ' pacts', 'i')],
    ['sets', new RegExp(num('sets') + ' named sets', 'i')],
    ['sigils', new RegExp('\\*\\*Sigils\\*\\* — ' + num('sigils') + ' perks', 'i')],
    ['affixes', new RegExp('one of ' + num('affixes') + ' affixes', 'i')],
    ['mutators', new RegExp('one of ' + num('mutators') + ' mutators', 'i')],
    ['enemies', new RegExp(num('enemies') + ' enemy types', 'i')],
    ['reactions', new RegExp(num('reactions') + ' reactions, one for every pair', 'i')],
    ['rpgQuests', new RegExp('\\*\\*' + num('rpgQuests') + ' quests\\*\\* from ' + num('rpgNpcs') + ' townsfolk', 'i')],
    ['rpgSets', new RegExp('\\*\\*' + num('rpgSets') + ' gear sets\\*\\*', 'i')],
    ['rpgUniques', new RegExp('\\*\\*' + num('rpgUniques') + ' legendaries\\*\\*', 'i')],
    ['rpgProfs', new RegExp('\\*\\*' + num('rpgProfs') + ' professions\\*\\*', 'i')],
    ['rpgRecipes', new RegExp('across ' + num('rpgRecipes') + ' recipes', 'i')],
    ['rpgDungeons', new RegExp('\\*\\*' + num('rpgDungeons') + ' dungeons\\*\\*', 'i')],
    ['rpgChallenges', new RegExp(num('rpgChallenges') + ' challenges pay Rift Marks', 'i')],
    ['rpgAreas', new RegExp('with ' + num('rpgAreas') + ' named areas', 'i')],
    ['rpgZones', new RegExp(num('rpgZones') + ' zones on one seamless map', 'i')],
    ['rpgRares', new RegExp(num('rpgRares') + ' named rare elites', 'i')],
    ['rpgWorldBosses', new RegExp(num('rpgWorldBosses') + ' world bosses wait', 'i')],
  ];
  let bad = 0;
  for (const [k, re] of want) {
    if (!re.test(readme)) { bad++; console.log(`README is out of date: the game has ${n[k]} ${k}`); }
  }
  console.log(bad ? `\n${bad} count${bad > 1 ? 's' : ''} in the README no longer match the game` : 'the README\'s counts match the game');
  process.exitCode = bad ? 1 : 0;
})();
