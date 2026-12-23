// Is this name fit for everyone to see? Used by the server (worker.js), which has the last word, and by the pages, so you're told straight away.
// It sees through sh1t, fuuuck, f_u_c_k, "fu ck" and look-alike letters, and leaves names like Hancock, Dickson, Harshit and Nazir alone.
// never fine, wherever they are in a word
const ANYWHERE = 'fuck fvck phuck shit cunt nigg niga nigar faggot fagot bitch biatch porn penis vagina hitler whore slut rapist pussy dildo hentai blowjob handjob cumshot jizz molest pedophile paedo retard wetback tranny asshole asshat dumbass jackass fatass bigass smartass badass dick cock kkk masturbat orgasm ejaculat motherfuc bastard titties boobies boobs nudes onlyfans genital testicl scrotum vulva clitoris holocaust jihad killyour killmy suicide pendejo mierda hurensohn scheisse putain cocaine heroin fentanyl'.split(' ');
// only as a word of their own
const WORDS = new Set('ass arse fuk fuking cumming tit tits cum cums sex sexy sexo anal anus boob fag fags nig nga nigs nazi nazis rape raper raped raping hoe hoes thot milf dih semen sperm horny nude naked kys stfu gtfo wtf spic chink kike coon gook dyke homo pedo puta puto verga merde twat wank wanker prick piss pissed poop crap damn slave lynch isis weed meth crack 1488 orgy fetish condom viagra stripper hooker prostitute incest erection'.split(' '));
// real names and words that happen to hold one of the words above
const FINE = /han?cock|hitchcock|peacock|woodcock|babcock|shuttlecock|gamecock|adcock|alcock|leacock|pocock|wilcock|glasscock|cocker|cockatoo|cockatiel|cockpit|cocktail|cockroach|cockburn|cockney|dicks(?:on|tein)|dickens|dickinson|dickerson|dickey|dickie|benedick|rid?dick|maycock|shinn?ecock|cockaigne|trapp?ist|burdick|medick|scunthorpe|snigger|niggle|niggard|shiitake|shitake|(?:har|ri|ak|la|lo|mo|pu|ni|na|pra|dik|dak|vi|a)shit(?:a|h|ha|ij|osh)?|therapist|paedia|ricochet|nigari|bastardo|matsushita|yamashita|kinoshita|takeshita|morishita|hashitani|penistone|cockle|petcock/g;
const LOOK = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g', '@': 'a', '$': 's', '!': 'i', '|': 'i', '+': 't', а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', к: 'k', и: 'u', т: 't', м: 'm', н: 'h', в: 'b', і: 'i', ѕ: 's', α: 'a', ο: 'o', ε: 'e', ι: 'i', κ: 'k', ν: 'v', υ: 'u', ı: 'i', ß: 'ss', ø: 'o', æ: 'ae', ł: 'l' };
const read = s => [...s].map(c => LOOK[c] ?? c).join('').replace(/[^\p{L}\p{N}]/gu, '');
// the same letter many times counts as once or twice: fuuuck, shiiit, asss
const forms = w => { const a = read(w), one = a.replace(/(.)\1+/gu, '$1'), two = a.replace(/(.)\1{2,}/gu, '$1$1'); return new Set([a, one, two, a.replace(/(.)\1{2,}/gu, '$1'), read(w.replace(/1/g, 'l'))]) };
const LOOSE = ANYWHERE.map(w => [w, w.replace(/(.)\1+/g, '$1')]);
const inside = w => { for (const f of forms(w)) { const t = f.replace(FINE, '·'); if (LOOSE.some(([a]) => t.includes(a))) return true } return false };
const whole = w => { if (WORDS.has(w)) return true; const core = w.replace(/^\d+|\d+$/g, ''); if (/^\d*$/.test(w)) return false; for (const v of [w, core]) if (v) for (const f of forms(v)) if (WORDS.has(f)) return true; return false };
export function rudeName(name) {
  const s = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f\p{Cf}]/gu, ''), split = t => t.toLowerCase().split(/[^\p{L}\p{N}@$!|+]+/u).filter(Boolean);
  const w = split(s), parts = split(s.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2'));
  if ([...w, ...w.map(x => x.replace(/^[!|+]+|[!|+]+$/g, ''))].some(x => inside(x) || whole(x)) || parts.some(whole)) return true;
  // letters spaced out (f u c k), and a word cut in two (fu ck): together they have to be exactly the word
  let run = ''; for (const x of [...w, '--']) { if ([...x].length === 1) run += x; else { if (run.length > 2 && (inside(run) || whole(run))) return true; run = '' } }
  for (let i = 0; i < w.length; i++) for (let j = i + 1, t = w[i]; j < w.length && j < i + 5; j++) { t += w[j]; if ([...forms(t)].some(f => LOOSE.some(([a, b]) => f === a || f === a + 's' || f === a + 'er' || f === b && b === a))) return true }
  return false;
}
