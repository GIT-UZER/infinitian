"""Downloads big answer lists from Wikidata (CC0, free to reuse), most famous first.
Usage: python3 -I tools/wikidata.py OUT_DIR ["only this category" ...]   then: node tools/build.mjs OUT_DIR"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request
def union(f, q): return " UNION ".join("{ %s }" % (f % i) for i in q)
def kind(*q): return union("?x wdt:P31/wdt:P279* wd:Q%d .", q)
def sub(*q): return union("?x wdt:P279+ wd:Q%d .", q) + " UNION " + kind(*q)
def job(q): return "?x wdt:P106 wd:Q%d ." % q
def genre(cls, *g): return union("?x wdt:P136 wd:Q%d .", g) + " ?x wdt:P31 wd:Q%d ." % cls
def taxon(q): return "?x wdt:P171* wd:Q%d . hint:Prior hint:gearing \"reverse\" . ?x wdt:P225 ?sci . FILTER(LCASE(STR(?l)) != LCASE(STR(?sci)))" % q   # only ones with an everyday name
def dish(country): return "?x wdt:P495 wd:Q%d . { ?x wdt:P31/wdt:P279* wd:Q746549 } UNION { ?x wdt:P279+ wd:Q2095 } UNION { ?x wdt:P31/wdt:P279* wd:Q2095 } ." % country
J = {   # category: (pattern, fewest Wikipedia languages it must appear in)
"A car brand": (kind(786820, 10429667, 3477381, 20032039), 2),   # parts and tyre makers count too
"An airline": (kind(46970), 4), "A clothing brand": ("{ ?x wdt:P31 wd:Q133459332 } UNION { ?x wdt:P31/wdt:P279* wd:Q1618899 } UNION { ?x wdt:P452 wd:Q11828862 } UNION { ?x wdt:P31 wd:Q1941779 } UNION { ?x wdt:P452 wd:Q12684 } .", 1),
"A store or supermarket chain": (kind(507619), 2), "A fast food chain": (kind(18509232, 18534542), 1),
"A soft drink or beverage brand": (kind(147538, 114392939), 1), "A tech company": (kind(18388277, 1058914, 2401749), 4),
"An island": (kind(23442), 18), "A volcano": (kind(8072), 6), "A desert": (kind(8514), 2), "A river": (kind(4022), 25),
"A famous mountain": (kind(8502), 18), "A lake": (kind(23397), 14), "An ocean or sea": (kind(165, 9430), 2), "A US city": (kind(1093829), 20),
"A famous landmark": (kind(570116, 4989906, 12518, 23413, 12280), 25), "A language": (kind(34770), 20), "A currency": (kind(8142), 3),
"A programming language": (kind(9143), 3), "A board game": (kind(131436), 2), "A card game": (kind(142714), 1), "A video game console": (kind(8076), 2),
"A video game franchise": (kind(7058673), 4), "A Broadway musical": (kind(2743), 2), "A music genre": (kind(188451), 5),
"A dance style": (sub(11639), 3), "A martial art": (sub(11417), 3), "A sport": (sub(349), 5), "A musical instrument": (sub(34379), 5),
"A dog breed": (kind(39367), 3), "A cat breed": (kind(43577), 1), "A horse breed": (kind(1160573), 2),
"A bird": (taxon(5113), 12), "A shark": (taxon(7372), 2), "An insect": (taxon(1390), 6), "A reptile": (taxon(10811), 5), "A snake": (taxon(2102), 3),
"A primate": (taxon(7380), 3), "A whale or dolphin": (taxon(160), 3), "A rodent": (taxon(10850), 5), "A fish": (taxon(127282), 8), "A tree": ("?x wdt:P171* wd:Q25314 . hint:Prior hint:gearing \"reverse\" . ?x wdt:P225 ?sci . FILTER(LCASE(STR(?l)) != LCASE(STR(?sci)))", 25),
"A dinosaur": ("?x wdt:P171* wd:Q430 . hint:Prior hint:gearing \"reverse\" . ?x wdt:P105 wd:Q34740 . FILTER NOT EXISTS { ?x wdt:P171* wd:Q5113 }", 3),
"A cheese": (sub(10943), 1), "A type of bread": (sub(7802), 2), "A soup": (sub(41415), 1), "A type of cake": (sub(13276), 1), "A sandwich": (sub(28803), 1),
"A sauce or condiment": (sub(178359, 2596997), 1), "A cocktail": (sub(134768), 1), "A dessert": (sub(182940), 2), "A pasta shape": (sub(178), 1), "A candy": (sub(185583, 1129286), 1),
"A Japanese dish": (dish(17), 1), "A Mexican dish": (dish(96), 1), "An Italian dish": (dish(38), 1), "An Indian dish": (dish(668), 1), "A Chinese dish": (dish(148), 1),
"A rock or mineral": (kind(7946, 8063), 6), "A gemstone": (sub(83437), 2), "A fabric": (sub(28823), 2),
"A famous painter": (job(1028181), 28), "A classical composer": (job(36834) + " ?x wdt:P570 ?d . FILTER(YEAR(?d) < 1990)", 22), "A philosopher": (job(4964182), 30),
"A famous scientist": ("VALUES ?j { wd:Q901 wd:Q169470 wd:Q593644 wd:Q864503 wd:Q11063 wd:Q170790 } ?x wdt:P106 ?j .", 40), "A famous explorer": (job(11900058), 8),
"A famous soccer player": (job(937857), 38), "A rapper": (job(2252262), 8), "A rock band": (genre(215380, 11399, 11366, 83440, 45981, 38848, 484641), 8),
"A soccer club": (kind(476028), 18), "A war": (kind(198), 14), "An ancient civilization": (kind(28171280, 1292520, 3502482), 3),
"A classic novel": ("{ ?x wdt:P7937 wd:Q8261 } UNION { ?x wdt:P31 wd:Q8261 } ?x wdt:P577 ?d . FILTER(YEAR(?d) < 1990)", 8),
"A fairy tale or nursery story": ("{ ?x wdt:P31/wdt:P279* wd:Q699 } UNION { ?x wdt:P136 wd:Q699 } .", 1),
"A horror movie": (genre(11424, 200092), 12), "An anime series": (kind(63952888), 6), "A TV sitcom": ("?x wdt:P136 wd:Q170238 .", 5), "A cartoon show": (kind(581714), 8),
"A Marvel superhero": ("?x wdt:P1080 wd:Q931597 .", 1), "A DC superhero": ("?x wdt:P1080 wd:Q1152150 .", 1), "A comic book villain": ("?x wdt:P31 wd:Q1114461 ; wdt:P106|wdt:P31 ?v . VALUES ?v { wd:Q6498903 wd:Q15632617 }", 1),
"A Pokemon": (kind(3966183), 1), "A mythical creature": (kind(2239243, 24334299), 4), "A Greek god or goddess": (kind(22989102), 4), "An Egyptian god or goddess": (kind(146083), 2), "A Norse god": (kind(16513881), 1),
"A type of boat or ship": (sub(2235308, 35872), 2), "An aircraft": (kind(15056993, 15056995), 12), "A vehicle": (sub(42889), 8),
"A job": (kind(28640), 14), "A tool": (sub(39546), 8), "A piece of furniture": (sub(14745), 3), "An item of clothing": (sub(11460), 6), "A type of shoe": (sub(161928), 2), "A type of hat": (sub(80151, 14952), 2),
"A building material": (sub(206615), 3), "A type of building": (sub(41176), 12), "A kitchen item": (sub(3773693, 987767), 2), "A muscle in the human body": (sub(7365), 2), "A bone in the human body": (sub(265868), 4),
"A water sport": (sub(61065), 2), "A winter sport": (sub(204686), 2), "A piece of jewelry": (sub(161439), 2),
"A religion": (sub(9174), 6), "A holiday": (kind(1445650), 6), "A type of science": (sub(336), 14), "An art form": (sub(735), 8), "A book genre": (kind(223393), 3),
"A landform or natural feature": (sub(271669), 6), "A unit of measurement": (kind(47574), 8), "A type of tea": (sub(6097), 1), "A coffee drink": (sub(8486), 1), "A breakfast cereal": (sub(768267), 1),
"A US national park": (kind(34918903), 1), "A social media app": (kind(3220391, 202833), 2), "A mushroom": (taxon(764), 3), "A fruit": (sub(3314483, 1364), 3), "A vegetable": (sub(11004), 3), "A herb or spice": (sub(42527, 207123), 2),
}
def ask(q):
    r = urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q}).encode(), headers={"Accept": "application/json", "User-Agent": "quiz-list-builder/1.0"})
    return json.load(urllib.request.urlopen(r, timeout=70))["results"]["bindings"]
def run(where, n):
    rows = {}
    for x in ask('SELECT DISTINCT ?x ?l ?s WHERE { %s ?x wikibase:sitelinks ?s ; rdfs:label ?l . FILTER(LANG(?l)="en") FILTER(?s>=%d) } ORDER BY DESC(?s) LIMIT 1600' % (where, n)):
        rows.setdefault(x["x"]["value"].rsplit("/", 1)[1], [x["l"]["value"], int(x["s"]["value"]), []])
    ids = list(rows)
    for i in range(0, len(ids), 400):
        for x in ask('SELECT ?x ?a WHERE { VALUES ?x { %s } ?x skos:altLabel ?a . FILTER(LANG(?a)="en") }' % " ".join("wd:" + k for k in ids[i:i+400])):
            rows[x["x"]["value"].rsplit("/", 1)[1]][2].append(x["a"]["value"])
        time.sleep(.5)
    return list(rows.values())
# Wikidata's answers for these were mostly wrong ("kitchen item" gave nuclear weapon), so grow.mjs does them instead
for c in ['A video game console', 'A Broadway musical', 'A Marvel superhero', 'A comic book villain', 'A kitchen item', 'A building material', 'A rock or mineral', 'An ancient civilization', 'A fabric', 'A fairy tale or nursery story', 'A piece of jewelry', 'A snake', 'A DC superhero']: J.pop(c, None)
out, only = sys.argv[1], sys.argv[2:]
for c, (w, n) in J.items():
    f = os.path.join(out, c + ".json")
    if (only and c not in only) or (not only and os.path.exists(f)): continue
    for k in range(2):
        try:
            rows = run(w, n); json.dump(rows, open(f, "w"), ensure_ascii=False)
            print(len(rows), c, "::", ", ".join(x[0] for x in rows[:6] + rows[len(rows)//2:len(rows)//2+4] + rows[-3:]), flush=True); break
        except urllib.error.HTTPError as e:
            err = e.code
            if e.code == 429: time.sleep(min(90, int(e.headers.get("Retry-After") or 30)))
            else: n = int(n * 1.7) + 3
        except Exception as e: err = type(e).__name__; n = int(n * 1.7) + 3
    else: print("FAILED", c, err, flush=True)
    time.sleep(1)
