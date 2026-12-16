// Builds plot.json for Draw the Plot: how many times a month each topic's English Wikipedia article was read,
// January 2016 to the last full month, scaled so the busiest month is 100 (like a trends chart).
// Data: Wikimedia's public pageview statistics (https://wikimedia.org/api/rest_v1/), people only (no bots).
// Run: node tools/plot-data.mjs   (writes plot.json next to index.html)
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

// [what players see, Wikipedia article title]
const TOPICS = [
  ['Halloween', 'Halloween'], ['Christmas', 'Christmas'], ['Thanksgiving', 'Thanksgiving'], ["Valentine's Day", "Valentine's_Day"],
  ['Easter', 'Easter'], ["Saint Patrick's Day", "Saint_Patrick's_Day"], ["April Fools' Day", "April_Fools'_Day"], ["Mother's Day", "Mother's_Day"],
  ['Black Friday', 'Black_Friday_(shopping)'], ['Ramadan', 'Ramadan'], ['Chinese New Year', 'Chinese_New_Year'], ['Diwali', 'Diwali'],
  ['Hanukkah', 'Hanukkah'], ['Groundhog Day', 'Groundhog_Day'], ['Daylight saving time', 'Daylight_saving_time'], ['Leap year', 'Leap_year'],
  ['Super Bowl', 'Super_Bowl'], ['FIFA World Cup', 'FIFA_World_Cup'], ['Olympic Games', 'Olympic_Games'], ['Wimbledon', 'The_Championships,_Wimbledon'],
  ['Tour de France', 'Tour_de_France'], ['Eurovision Song Contest', 'Eurovision_Song_Contest'], ['Academy Awards', 'Academy_Awards'], ['Met Gala', 'Met_Gala'],
  ['Coachella', 'Coachella'], ['March Madness', 'NCAA_Division_I_men\'s_basketball_tournament'], ['Stanley Cup', 'Stanley_Cup'], ['World Series', 'World_Series'],
  ['Taylor Swift', 'Taylor_Swift'], ['The Eras Tour', 'The_Eras_Tour'], ['Travis Kelce', 'Travis_Kelce'], ['Bad Bunny', 'Bad_Bunny'],
  ['Billie Eilish', 'Billie_Eilish'], ['Queen (the band)', 'Queen_(band)'], ['Michael Jackson', 'Michael_Jackson'], ['Kobe Bryant', 'Kobe_Bryant'],
  ['Elizabeth II', 'Elizabeth_II'], ['Pope Francis', 'Pope_Francis'], ['Elon Musk', 'Elon_Musk'], ['Donald Trump', 'Donald_Trump'],
  ['Kamala Harris', 'Kamala_Harris'], ['Joe Biden', 'Joe_Biden'], ['Greta Thunberg', 'Greta_Thunberg'], ['Lionel Messi', 'Lionel_Messi'],
  ['COVID-19', 'COVID-19'], ['Zoom', 'Zoom_Video_Communications'], ['Mpox', 'Mpox'], ['Notre-Dame de Paris', 'Notre-Dame_de_Paris'],
  ['Chernobyl disaster', 'Chernobyl_disaster'], ['Titanic', 'Titanic'], ['Black hole', 'Black_hole'], ['James Webb Space Telescope', 'James_Webb_Space_Telescope'],
  ['Solar eclipse', 'Solar_eclipse'], ['SpaceX Starship', 'SpaceX_Starship'], ['Artemis program', 'Artemis_program'], ['Perseverance rover', 'Perseverance_(rover)'],
  ['ChatGPT', 'ChatGPT'], ['Bitcoin', 'Bitcoin'], ['Dogecoin', 'Dogecoin'], ['GameStop', 'GameStop'],
  ['Non-fungible token', 'Non-fungible_token'], ['Metaverse', 'Metaverse'], ['TikTok', 'TikTok'], ['Fidget spinner', 'Fidget_spinner'],
  ['Fortnite', 'Fortnite'], ['Among Us', 'Among_Us'], ['Minecraft', 'Minecraft'], ['Pokémon Go', 'Pokémon_Go'],
  ['Wordle', 'Wordle'], ['Elden Ring', 'Elden_Ring'], ['Fall Guys', 'Fall_Guys'], ["Baldur's Gate 3", "Baldur's_Gate_3"],
  ['Palworld', 'Palworld'], ['Hollow Knight: Silksong', 'Hollow_Knight:_Silksong'], ['Nintendo Switch 2', 'Nintendo_Switch_2'], ['Grand Theft Auto VI', 'Grand_Theft_Auto_VI'],
  ['Squid Game', 'Squid_Game'], ['Stranger Things', 'Stranger_Things'], ['Game of Thrones', 'Game_of_Thrones'], ['Tiger King', 'Tiger_King'],
  ['Wednesday (TV series)', 'Wednesday_(TV_series)'], ['The Last of Us (TV series)', 'The_Last_of_Us_(TV_series)'], ['Chernobyl (miniseries)', 'Chernobyl_(miniseries)'], ['The Queen\'s Gambit (miniseries)', "The_Queen's_Gambit_(miniseries)"],
  ['Avengers: Endgame', 'Avengers:_Endgame'], ['Black Panther (film)', 'Black_Panther_(film)'], ['Joker (2019 film)', 'Joker_(2019_film)'], ['Spider-Man: No Way Home', 'Spider-Man:_No_Way_Home'],
  ['Barbie (film)', 'Barbie_(film)'], ['Oppenheimer (film)', 'Oppenheimer_(film)'], ['Dune (2021 film)', 'Dune_(2021_film)'], ['Top Gun: Maverick', 'Top_Gun:_Maverick'],
  ['The Super Mario Bros. Movie', 'The_Super_Mario_Bros._Movie'], ['Inside Out 2', 'Inside_Out_2'], ['Wicked (2024 film)', 'Wicked_(2024_film)'], ['Deadpool & Wolverine', 'Deadpool_&_Wolverine'],
  ['Hamilton (musical)', 'Hamilton_(musical)'], ['Labubu', 'Labubu'], ['Skibidi Toilet', 'Skibidi_Toilet'], ['Pope Leo XIV', 'Pope_Leo_XIV'],
];

const START = '2016-01';
const now = new Date(), end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));   // last day of the last full month
const months = [];
for (let d = new Date(Date.UTC(2016, 0, 1)); d <= end; d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.toISOString().slice(0, 7));
const ymd = s => s.replace('-', '') + '0100';

// keep topics already downloaded (same months), so a run that gets rate limited can be picked up again
const FILE = new URL('../plot.json', import.meta.url);
const old = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : null;
const have = new Map(old && old.from === START && old.to === months.at(-1) ? old.topics.map(t => [t.name, t]) : []);
const out = [], bad = [];
const save = () => writeFileSync(FILE, JSON.stringify({ from: START, to: months.at(-1), source: 'English Wikipedia page views (Wikimedia pageview statistics)', topics: TOPICS.map(([n]) => out.find(t => t.name === n)).filter(Boolean) }));
for (const [name, title] of TOPICS) {
  if (have.has(name)) { out.push(have.get(name)); continue }
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(title)}/monthly/${ymd(START)}/${ymd(months.at(-1))}`;
  try {
    let r;
    for (let t = 0; t < 6; t++) {   // Wikimedia asks clients to slow down with 429: wait and try again
      r = await fetch(url, { headers: { 'user-agent': 'quiz-list-builder/1.0' } });
      if (r.status !== 429) break;
      const wait = (+r.headers.get('retry-after') || 0) * 1000 || 10000 * (t + 1);
      console.log('  slow down:', name, 'waiting', wait / 1000, 's');
      await new Promise(ok => setTimeout(ok, wait));
    }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const by = {};
    for (const it of (await r.json()).items) by[it.timestamp.slice(0, 4) + '-' + it.timestamp.slice(4, 6)] = it.views;
    const raw = months.map(m => by[m] || 0), top = Math.max(...raw);
    if (top < 1000) throw new Error('too few views');
    const peak = raw.indexOf(top);
    out.push({ name, v: raw.map(x => Math.round(x / top * 100)), peak: months[peak], views: top }); save();
    console.log('ok', name);
  } catch (e) { bad.push(name + ': ' + e.message); console.log('skip', name, e.message) }
  await new Promise(r => setTimeout(r, 3000));
}
save();
console.log(`${out.length} topics, ${months.length} months (${START} to ${months.at(-1)})`);
if (bad.length) console.log('skipped:\n  ' + bad.join('\n  '));
