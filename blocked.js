// What may not go on the shared answer list, used by the server (worker.js) and the daily copy (tools/answers.mjs).
// Kids play this and everything on the list is public, so: no sexual content, slurs, hard drugs or jokes about someone's body.
const RUDE = /\b(fuck\w*|shit(s|ty|box|head|hole)?|cunts?|nigg\w*|fag(s|got\w*)?|bitch(es)?|rapes?|rapists?|raping|hitlers?|nazis?|kkk|whores?|sluts?|retard(s|ed)?|jew shark|porn\w*|onlyfans|hentai|bang bus|penis\w*|vagina\w*|vulvas?|clit(oris|s)?|dicks?|dih|cocks?|cum|pussy|boobs?|boobies|underboob|breasts?|titties|nipples?|areolae?|genital\w*|testicles?|epididymis|scrotum|anus|butt ?holes?|dildos?|vibrators?|sex|sexy|sex (toy|work)\w*|rose toy|flesh ?light|condoms?|orgasms?|masturbat\w*|jerk(ing)? off|ejaculat\w*|semen|sperms?|smegma|horny|prostitut\w*|cocaine|heroin|fentanyl|meth|crack pipe|marijuana|cannabis|dead (baby|babies|kid|child))\b|^(tits?|slaves?|strippers?|hooters)$/i;
const FINE = /^(moby dick|dick van dyke|dick tracy|dick grayson|philip k dick|spotted dick|pussy ?(cat|willow)s?|(pygmy |dwarf )?sperm whale|sex pistols|(chicken|turkey|duck) breasts?|breast of \w+|breast ?bone)$/i;
// plain anatomy is a right answer when the question is about the body
const BODY_Q = new Set(['A human organ', 'A body part']), ANATOMY = /^(penis|vagina|vulva|breasts?|nipples?|areola|testicles?|epididymis|scrotum|anus)$/i;
// "<somebody>'s body" and the like: usually a joke about a real person
const BODY = /\p{L}['’]s (dead )?(body|corpse|remains|grave|coffin|nudes?)$/iu;
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f.]/g, '').replace(/-/g, ' ').trim();
export const blocked = (s, c) => typeof s === 'string' && !FINE.test(plain(s)) && !(BODY_Q.has(c) && ANATOMY.test(plain(s))) && (RUDE.test(plain(s)) || BODY.test(s));

// Answers the judge approved that are simply wrong. Remove a line to bring an answer back. Names are compared without case or accents.
export const WRONG = {
  'A constellation': ['Panther', 'Sigma'],
  'An NBA team (nickname)': ['Lightning', 'Diamondbacks'], 'An MLB team (nickname)': ['Bucks'], 'An NHL team (nickname)': ['grizzly', 'Archangels', 'skate', 'Thunder'],
  'A landlocked country': ['Raccoon City'], 'A planet or dwarf planet': ['Io'], 'A Pixar movie': ['Big Hero 6', 'Beauty and the Beast', 'Planes'],
  'A Roman emperor': ['Borsippus', 'Africanus', 'Felix'],
  'An insect': ['tarantula', 'pistol shrimp', 'Roly-poly', 'Scorpion', 'Norwegian trapdoor spider', 'Poisonous spider', 'Acari', 'black widow spider', 'red worm', 'pau'],
  'A snake': ['Balaeniceps'], 'A whale or dolphin': ['Dugong', 'pulpin'], 'A shark': ['Atlantic Ocean', 'Red Sea', 'Jewfish'], 'A piece of jewelry': ['Prince Albert'], 'A famous painter': ['Adolf Hitler'],
  'A Spanish dish': ['tamale', 'carne asada', 'pollo en mole', 'mole', 'mofongo', 'pastel de choclo', 'naan bread', 'Tostones', 'quesadilla', 'chicken alfredo', 'birria', 'Spanish tacos', 'Borito', 'mole chocolate', 'pico de gallo', 'huevos rancheros', 'chimichanga', 'taco', 'taco al pastor', 'La Bandera'],
  'A Thai dish': ['Bangkok', 'nasi goreng', 'Mie goreng'], 'A Greek dish': ['Caracoles', 'Porn Star Martini', 'Mykonos', 'uros', 'chi', 'pan'],
  'A French dish': ['Gumbo', 'French dip sandwich'], 'An Italian dish': ['escargot', 'Ratatouille'], 'A Japanese dish': ['Sannakji'],
  'A DC superhero': ['Falcon', 'Mr. Fantastic', 'Molecule Man', 'Iceman', 'Adam Warlock', 'Fantastic Four'],
  'A metal': ['Xenon', 'Oganesson', 'Sverker', 'dimitrievium'], 'A moon in our solar system': ['Blue Moon', 'Nemesis', 'Thor'],
  'A Winter Olympics host city': ['Montreal'], 'A country in Oceania': ['Indonesia'], 'A country in North America or the Caribbean': ['Guyana'],
  'A Premier League club': ['PFC', 'Torino FC', 'Columbus Crew', 'Real Betis'],
  'A Best Picture winner': ['The Odyssey', "It's a Wonderful Life", 'A Streetcar Named Desire', 'Dune'],
  'A Disney princess': ['Peach', 'Penelope'], 'A James Bond movie': ['Seven', 'Ballerina', 'Double-O Seven', 'Revenge'],
  'A Beatles song': ['Abbey Road', 'Song 2', 'Like That'], 'A Taylor Swift song': ['Please Please Please', 'folklore', 'Twist'],
  'A king or queen of England': ['Elizabeth IV'], 'A Tom Hanks movie': ['Red October', 'Mono'],
};
const key = s => plain(s).toLowerCase().replace(/['’]/g, '');
const wrong = Object.fromEntries(Object.entries(WRONG).map(([c, l]) => [c, new Set(l.map(key))]));
export const isWrong = (c, name) => !!wrong[c]?.has(key(name));
// one shared-list entry ("Name=other spelling=...") without its blocked spellings, or null when the answer itself has to go
export function tidyEntry(c, entry) {
  const names = entry.split('=');
  if (blocked(names[0], c) || isWrong(c, names[0])) return null;
  return names.filter(n => !blocked(n, c)).join('=');
}
