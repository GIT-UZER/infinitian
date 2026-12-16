// Builds plot.json for Draw the Plot: how many times a month each topic's English Wikipedia article was read,
// January 2016 to the last full month, scaled so the busiest month is 100 (like a trends chart).
// Data: Wikimedia's public pageview statistics (https://wikimedia.org/api/rest_v1/), people only (no bots).
// Run: node tools/plot-data.mjs   (writes plot.json next to index.html)
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

// [what players see, Wikipedia article title, a hint: what kind of thing it is]
const TOPICS = [
  ['Halloween', 'Halloween', 'Holiday or yearly day'],
  ['Christmas', 'Christmas', 'Holiday or yearly day'],
  ['Thanksgiving', 'Thanksgiving', 'Holiday or yearly day'],
  ["Valentine's Day", "Valentine's_Day", 'Holiday or yearly day'],
  ['Easter', 'Easter', 'Holiday or yearly day'],
  ["Saint Patrick's Day", "Saint_Patrick's_Day", 'Holiday or yearly day'],
  ["April Fools' Day", "April_Fools'_Day", 'Holiday or yearly day'],
  ["Mother's Day", "Mother's_Day", 'Holiday or yearly day'],
  ['Black Friday', 'Black_Friday_(shopping)', 'Holiday or yearly day'],
  ['Ramadan', 'Ramadan', 'Holiday or yearly day'],
  ['Chinese New Year', 'Chinese_New_Year', 'Holiday or yearly day'],
  ['Diwali', 'Diwali', 'Holiday or yearly day'],
  ['Hanukkah', 'Hanukkah', 'Holiday or yearly day'],
  ['Groundhog Day', 'Groundhog_Day', 'Holiday or yearly day'],
  ['Daylight saving time', 'Daylight_saving_time', 'Holiday or yearly day'],
  ['Leap year', 'Leap_year', 'Holiday or yearly day'],
  ['Super Bowl', 'Super_Bowl', 'Sports or awards event'],
  ['FIFA World Cup', 'FIFA_World_Cup', 'Sports or awards event'],
  ['Olympic Games', 'Olympic_Games', 'Sports or awards event'],
  ['Wimbledon', 'The_Championships,_Wimbledon', 'Sports or awards event'],
  ['Tour de France', 'Tour_de_France', 'Sports or awards event'],
  ['Eurovision Song Contest', 'Eurovision_Song_Contest', 'Sports or awards event'],
  ['Academy Awards', 'Academy_Awards', 'Sports or awards event'],
  ['Met Gala', 'Met_Gala', 'Sports or awards event'],
  ['Coachella', 'Coachella', 'Sports or awards event'],
  ['March Madness', 'NCAA_Division_I_men\'s_basketball_tournament', 'Sports or awards event'],
  ['Stanley Cup', 'Stanley_Cup', 'Sports or awards event'],
  ['World Series', 'World_Series', 'Sports or awards event'],
  ['Taylor Swift', 'Taylor_Swift', 'Musician'],
  ['The Eras Tour', 'The_Eras_Tour', 'Concert tour'],
  ['Travis Kelce', 'Travis_Kelce', 'Athlete'],
  ['Bad Bunny', 'Bad_Bunny', 'Musician'],
  ['Billie Eilish', 'Billie_Eilish', 'Musician'],
  ['Queen (the band)', 'Queen_(band)', 'Musician'],
  ['Michael Jackson', 'Michael_Jackson', 'Musician'],
  ['Kobe Bryant', 'Kobe_Bryant', 'Athlete'],
  ['Elizabeth II', 'Elizabeth_II', 'World leader'],
  ['Pope Francis', 'Pope_Francis', 'World leader'],
  ['Elon Musk', 'Elon_Musk', 'Business person'],
  ['Donald Trump', 'Donald_Trump', 'World leader'],
  ['Kamala Harris', 'Kamala_Harris', 'World leader'],
  ['Joe Biden', 'Joe_Biden', 'World leader'],
  ['Greta Thunberg', 'Greta_Thunberg', 'Activist'],
  ['Lionel Messi', 'Lionel_Messi', 'Athlete'],
  ['COVID-19', 'COVID-19', 'Disease'],
  ['Zoom', 'Zoom_Video_Communications', 'Tech company'],
  ['Mpox', 'Mpox', 'Disease'],
  ['Notre-Dame de Paris', 'Notre-Dame_de_Paris', 'Famous building'],
  ['Chernobyl disaster', 'Chernobyl_disaster', 'Historic disaster'],
  ['Titanic', 'Titanic', 'Historic disaster'],
  ['Black hole', 'Black_hole', 'Space'],
  ['James Webb Space Telescope', 'James_Webb_Space_Telescope', 'Space'],
  ['Solar eclipse', 'Solar_eclipse', 'Space'],
  ['SpaceX Starship', 'SpaceX_Starship', 'Space'],
  ['Artemis program', 'Artemis_program', 'Space'],
  ['Perseverance rover', 'Perseverance_(rover)', 'Space'],
  ['ChatGPT', 'ChatGPT', 'Tech'],
  ['Bitcoin', 'Bitcoin', 'Money and markets'],
  ['Dogecoin', 'Dogecoin', 'Money and markets'],
  ['GameStop', 'GameStop', 'Money and markets'],
  ['Non-fungible token', 'Non-fungible_token', 'Money and markets'],
  ['Metaverse', 'Metaverse', 'Tech'],
  ['TikTok', 'TikTok', 'Tech'],
  ['Fidget spinner', 'Fidget_spinner', 'Toy or fad'],
  ['Fortnite', 'Fortnite', 'Video game'],
  ['Among Us', 'Among_Us', 'Video game'],
  ['Minecraft', 'Minecraft', 'Video game'],
  ['Pokémon Go', 'Pokémon_Go', 'Video game'],
  ['Wordle', 'Wordle', 'Video game'],
  ['Elden Ring', 'Elden_Ring', 'Video game'],
  ['Fall Guys', 'Fall_Guys', 'Video game'],
  ["Baldur's Gate 3", "Baldur's_Gate_3", 'Video game'],
  ['Palworld', 'Palworld', 'Video game'],
  ['Hollow Knight: Silksong', 'Hollow_Knight:_Silksong', 'Video game'],
  ['Nintendo Switch 2', 'Nintendo_Switch_2', 'Game console'],
  ['Grand Theft Auto VI', 'Grand_Theft_Auto_VI', 'Video game'],
  ['Squid Game', 'Squid_Game', 'TV show'],
  ['Stranger Things', 'Stranger_Things', 'TV show'],
  ['Game of Thrones', 'Game_of_Thrones', 'TV show'],
  ['Tiger King', 'Tiger_King', 'TV show'],
  ['Wednesday (TV series)', 'Wednesday_(TV_series)', 'TV show'],
  ['The Last of Us (TV series)', 'The_Last_of_Us_(TV_series)', 'TV show'],
  ['Chernobyl (miniseries)', 'Chernobyl_(miniseries)', 'TV show'],
  ['The Queen\'s Gambit (miniseries)', "The_Queen's_Gambit_(miniseries)", 'TV show'],
  ['Avengers: Endgame', 'Avengers:_Endgame', 'Movie'],
  ['Black Panther (film)', 'Black_Panther_(film)', 'Movie'],
  ['Joker (2019 film)', 'Joker_(2019_film)', 'Movie'],
  ['Spider-Man: No Way Home', 'Spider-Man:_No_Way_Home', 'Movie'],
  ['Barbie (film)', 'Barbie_(film)', 'Movie'],
  ['Oppenheimer (film)', 'Oppenheimer_(film)', 'Movie'],
  ['Dune (2021 film)', 'Dune_(2021_film)', 'Movie'],
  ['Top Gun: Maverick', 'Top_Gun:_Maverick', 'Movie'],
  ['The Super Mario Bros. Movie', 'The_Super_Mario_Bros._Movie', 'Movie'],
  ['Inside Out 2', 'Inside_Out_2', 'Movie'],
  ['Wicked (2024 film)', 'Wicked_(2024_film)', 'Movie'],
  ['Deadpool & Wolverine', 'Deadpool_&_Wolverine', 'Movie'],
  ['Hamilton (musical)', 'Hamilton_(musical)', 'Musical'],
  ['Labubu', 'Labubu', 'Toy or fad'],
  ['Skibidi Toilet', 'Skibidi_Toilet', 'Internet meme'],
  ['Pope Leo XIV', 'Pope_Leo_XIV', 'World leader'],
  // added Dec 2026
  ['Independence Day (US)', 'Independence_Day_(United_States)', 'Holiday or yearly day'], ["New Year's Eve", "New_Year's_Eve", 'Holiday or yearly day'], ['Cinco de Mayo', 'Cinco_de_Mayo', 'Holiday or yearly day'],
  ["Father's Day", "Father's_Day", 'Holiday or yearly day'], ['Memorial Day', 'Memorial_Day', 'Holiday or yearly day'],
  ['Juneteenth', 'Juneteenth', 'Holiday or yearly day'], ['Oktoberfest', 'Oktoberfest', 'Holiday or yearly day'], ['Day of the Dead', 'Day_of_the_Dead', 'Holiday or yearly day'],
  ['Winter solstice', 'Winter_solstice', 'Holiday or yearly day'], ['Cyber Monday', 'Cyber_Monday', 'Holiday or yearly day'], ['Mardi Gras', 'Mardi_Gras', 'Holiday or yearly day'],
  ['Lent', 'Lent', 'Holiday or yearly day'], ['Holi', 'Holi', 'Holiday or yearly day'], ['Eid al-Fitr', 'Eid_al-Fitr', 'Holiday or yearly day'], ['Burning Man', 'Burning_Man', 'Festival'],
  ['San Diego Comic-Con', 'San_Diego_Comic-Con', 'Festival'],
  ['Kentucky Derby', 'Kentucky_Derby', 'Sports or awards event'], ['Boston Marathon', 'Boston_Marathon', 'Sports or awards event'], ['Masters Tournament', 'Masters_Tournament', 'Sports or awards event'],
  ['UEFA Champions League', 'UEFA_Champions_League', 'Sports or awards event'], ['NBA Finals', 'NBA_Finals', 'Sports or awards event'], ['Indianapolis 500', 'Indianapolis_500', 'Sports or awards event'],
  ['Cricket World Cup', 'Cricket_World_Cup', 'Sports or awards event'], ['WrestleMania', 'WrestleMania', 'Sports or awards event'], ['Grammy Awards', 'Grammy_Awards', 'Sports or awards event'],
  ['Caitlin Clark', 'Caitlin_Clark', 'Athlete'], ['Shohei Ohtani', 'Shohei_Ohtani', 'Athlete'], ['Simone Biles', 'Simone_Biles', 'Athlete'], ['Cristiano Ronaldo', 'Cristiano_Ronaldo', 'Athlete'],
  ['LeBron James', 'LeBron_James', 'Athlete'], ['Tom Brady', 'Tom_Brady', 'Athlete'], ['Novak Djokovic', 'Novak_Djokovic', 'Athlete'], ['Tiger Woods', 'Tiger_Woods', 'Athlete'], ['Max Verstappen', 'Max_Verstappen', 'Athlete'],
  ['Beyoncé', 'Beyoncé', 'Musician'], ['Kanye West', 'Kanye_West', 'Musician'], ['Ariana Grande', 'Ariana_Grande', 'Musician'], ['Harry Styles', 'Harry_Styles', 'Musician'],
  ['Olivia Rodrigo', 'Olivia_Rodrigo', 'Musician'], ['Sabrina Carpenter', 'Sabrina_Carpenter', 'Musician'], ['Chappell Roan', 'Chappell_Roan', 'Musician'], ['Kendrick Lamar', 'Kendrick_Lamar', 'Musician'],
  ['BTS', 'BTS', 'Musician'], ['Blackpink', 'Blackpink', 'Musician'], ['Adele', 'Adele', 'Musician'], ['Ed Sheeran', 'Ed_Sheeran', 'Musician'],
  ['Kim Kardashian', 'Kim_Kardashian', 'Celebrity'], ['MrBeast', 'MrBeast', 'Celebrity'], ['Matthew Perry', 'Matthew_Perry', 'Celebrity'], ['Betty White', 'Betty_White', 'Celebrity'],
  ['Prince Harry', 'Prince_Harry,_Duke_of_Sussex', 'Royal'], ['Charles III', 'Charles_III', 'Royal'], ['Barack Obama', 'Barack_Obama', 'World leader'], ['Volodymyr Zelenskyy', 'Volodymyr_Zelenskyy', 'World leader'],
  ['Stephen Hawking', 'Stephen_Hawking', 'Scientist'], ['Mark Zuckerberg', 'Mark_Zuckerberg', 'Business person'], ['Sam Altman', 'Sam_Altman', 'Business person'],
  ['Brexit', 'Brexit', 'News event'], ['Fyre Festival', 'Fyre_Festival', 'News event'],
  ['Suez Canal blocked by a ship', '2021_Suez_Canal_obstruction', 'News event'], ['Titan submersible', 'Titan_submersible_implosion', 'News event'],
  ['Hurricane Maria', 'Hurricane_Maria', 'Natural disaster'], ['Aurora (northern lights)', 'Aurora', 'Space'], ['Pluto', 'Pluto', 'Space'], ['Mars', 'Mars', 'Space'],
  ['iPhone', 'IPhone', 'Tech'], ['Instagram', 'Instagram', 'Tech'], ['Snapchat', 'Snapchat', 'Tech'], ['Clubhouse (app)', 'Clubhouse_(app)', 'Tech'], ['BeReal', 'BeReal', 'Tech'],
  ['Threads', 'Threads_(social_network)', 'Tech'], ['Netflix', 'Netflix', 'Tech company'], ['Nvidia', 'Nvidia', 'Tech company'], ['DeepSeek', 'DeepSeek', 'Tech company'],
  ['Apple Vision Pro', 'Apple_Vision_Pro', 'Tech'], ['Tesla Cybertruck', 'Tesla_Cybertruck', 'Tech'], ['Ethereum', 'Ethereum', 'Money and markets'], ['FTX', 'FTX', 'Money and markets'],
  ['Roblox', 'Roblox', 'Video game'], ['Animal Crossing: New Horizons', 'Animal_Crossing:_New_Horizons', 'Video game'], ['Genshin Impact', 'Genshin_Impact', 'Video game'],
  ['Cyberpunk 2077', 'Cyberpunk_2077', 'Video game'], ['Zelda: Tears of the Kingdom', 'The_Legend_of_Zelda:_Tears_of_the_Kingdom', 'Video game'], ['Valorant', 'Valorant', 'Video game'],
  ['Lethal Company', 'Lethal_Company', 'Video game'], ['Balatro', 'Balatro', 'Video game'], ['Helldivers 2', 'Helldivers_2', 'Video game'], ['Black Myth: Wukong', 'Black_Myth:_Wukong', 'Video game'],
  ['Breaking Bad', 'Breaking_Bad', 'TV show'], ['The Mandalorian', 'The_Mandalorian', 'TV show'], ['House of the Dragon', 'House_of_the_Dragon', 'TV show'], ['Bridgerton', 'Bridgerton', 'TV show'],
  ['The Bear', 'The_Bear_(TV_series)', 'TV show'], ['Succession', 'Succession_(TV_series)', 'TV show'], ['Ted Lasso', 'Ted_Lasso', 'TV show'], ['Severance', 'Severance_(TV_series)', 'TV show'],
  ['The White Lotus', 'The_White_Lotus', 'TV show'], ['Arcane', 'Arcane_(TV_series)', 'TV show'], ['Baby Reindeer', 'Baby_Reindeer', 'TV show'],
  ['Frozen II', 'Frozen_II', 'Movie'], ['Avatar: The Way of Water', 'Avatar:_The_Way_of_Water', 'Movie'], ['Everything Everywhere All at Once', 'Everything_Everywhere_All_at_Once', 'Movie'],
  ['Parasite (2019 film)', 'Parasite_(2019_film)', 'Movie'], ['Get Out', 'Get_Out', 'Movie'], ['Bohemian Rhapsody (film)', 'Bohemian_Rhapsody_(film)', 'Movie'], ['A Minecraft Movie', 'A_Minecraft_Movie', 'Movie'],
  ['Moana 2', 'Moana_2', 'Movie'], ['Superman (2025 film)', 'Superman_(2025_film)', 'Movie'], ['KPop Demon Hunters', 'KPop_Demon_Hunters', 'Movie'], ['Sinners (2025 film)', 'Sinners_(2025_film)', 'Movie'],
  ["Five Nights at Freddy's (film)", "Five_Nights_at_Freddy's_(film)", 'Movie'], ['Gladiator II', 'Gladiator_II', 'Movie'],
  ['Pickleball', 'Pickleball', 'Sport or hobby'], ['Sourdough', 'Sourdough', 'Food'], ['Semaglutide (Ozempic)', 'Semaglutide', 'Medicine'], ['Measles', 'Measles', 'Disease'],
  ['Bird flu (H5N1)', 'Influenza_A_virus_subtype_H5N1', 'Disease'], ['Brat (album)', 'Brat_(album)', 'Album'], ['Crocs', 'Crocs', 'Brand'],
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
// a title that has since been renamed only counts views from before the rename, so follow redirects to the article's real name
async function realTitle(t) {
  let j;
  for (let k = 0; k < 6; k++) {   // when asked to slow down it answers in plain text: wait and try again
    const r = await fetch('https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&maxlag=5&titles=' + encodeURIComponent(t.replace(/_/g, ' ')), { headers: { 'user-agent': 'quiz-list-builder/1.0' } });
    try { j = await r.json(); if (!j.error) break } catch {}
    j = null; console.log('  slow down (titles):', t, 'waiting', 15 * (k + 1), 's'); await new Promise(ok => setTimeout(ok, 15000 * (k + 1)));
  }
  if (!j) throw new Error('title lookup kept failing');
  const q = j.query || {}, p = Object.values(q.pages || {})[0];
  if (!p || 'missing' in p) throw new Error('no such article');
  return p.title.replace(/ /g, '_');
}
for (const [name, given, kind] of TOPICS) {
  if (have.has(name)) { out.push({ ...have.get(name), kind }); continue }
  try {
    const title = await realTitle(given);
    if (title !== given) console.log('  ', given, '->', title);
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(title)}/monthly/${ymd(START)}/${ymd(months.at(-1))}`;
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
    out.push({ name, kind, v: raw.map(x => Math.round(x / top * 100)), peak: months[peak], views: top }); save();
    console.log('ok', name);
  } catch (e) { bad.push(name + ': ' + e.message); console.log('skip', name, e.message) }
  await new Promise(r => setTimeout(r, 3000));
}
save();
console.log(`${out.length} topics, ${months.length} months (${START} to ${months.at(-1)})`);
if (bad.length) console.log('skipped:\n  ' + bad.join('\n  '));
