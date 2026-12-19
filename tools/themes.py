"""Answer lists for the themed versions of Infinitian (Minecrafinian, Cheminian, Aerospacian, Englinian).
Usage: python3 -I tools/themes.py CACHE_DIR [theme ...]     then: node tools/theme-build.mjs
Writes themes/<theme>.json = {question: ["name=other name", ...] best known first, or {"reuse": "question in infinitian.html"}}.
Sources (all allow this; robots.txt checked Dec 2026, credits on credits.html):
  minecraft.wiki: its navbox templates (plain pages; the wiki's robots.txt blocks api.php and category paging, so neither is used)
  Wikidata: the query service, most-linked items first (CC0)
  Datamuse: the word API, most common words first
  Wikipedia: "List of ..." article pages (plain /wiki/ pages, which its robots.txt allows; not /w/ or /api/), CC BY-SA
More answers beat perfectly accurate ones here: a few odd entries are fine, missing obvious ones is not."""
import json, os, re, sys, time, urllib.parse, urllib.request
from html.parser import HTMLParser

UA = {"User-Agent": "quiz-list-builder/1.0 (small word game; one-time crawl)"}
CACHE = sys.argv[1]; ONLY = sys.argv[2:]
os.makedirs(CACHE, exist_ok=True)

def fetch(url, name, data=None, headers=None, tries=6):
    path = os.path.join(CACHE, re.sub(r"[^A-Za-z0-9_.-]", "_", name))
    if os.path.exists(path): return open(path, encoding="utf-8").read()
    for k in range(tries):
        try:
            r = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
            body = urllib.request.urlopen(r, timeout=90).read().decode("utf-8")
            open(path, "w", encoding="utf-8").write(body); time.sleep(1 if "wikidata" in url or "minecraft" in url else .12); return body
        except Exception as e:
            print("  retry", name, e, flush=True); time.sleep(5 * (k + 1))
    raise RuntimeError("gave up on " + url)

def uniq(names):
    """keep the first of each answer, comparing the way the game does (case, spaces, punctuation)"""
    seen, out = set(), []
    for n in names:
        parts = [p.strip() for p in n.split("=") if p.strip()]
        parts = [p for p in parts if 1 <= len(p) <= 40 and re.fullmatch(r"[\w '’.&/+-]+", p)]
        key = [re.sub(r"[^a-z0-9]", "", p.lower()) for p in parts]
        if not parts or not key[0] or key[0] in seen: continue
        seen.update(k for k in key if k)
        out.append("=".join(dict.fromkeys(p.lower() for p in parts)))
    return out

# ---------------- minecraft.wiki navboxes ----------------
class Nav(HTMLParser):
    """rows of a navbox: [group heading, [page titles]]"""
    def __init__(s):
        super().__init__(); s.on = 0; s.rows = []; s.cur = None; s.th = None; s.a = None
    def handle_starttag(s, tag, a):
        a = dict(a)
        if tag == "table" and "navbox" in (a.get("class") or "").split(): s.on = 1
        if not s.on: return
        if tag == "th": s.th = ""
        h = a.get("href") or ""
        if tag == "a" and h.startswith("/w/") and ":" not in h[3:].split("#")[0]: s.a = [a.get("title") or "", ""]
    def handle_endtag(s, tag):
        if not s.on: return
        if tag == "th" and s.th is not None:
            s.cur = [re.sub(r"\s+", " ", s.th).strip(), []]; s.rows.append(s.cur); s.th = None
        if tag == "a" and s.a:
            if s.cur is not None and s.a[0]: s.cur[1].append(s.a[0])
            s.a = None
    def handle_data(s, d):
        if s.th is not None: s.th += d
        if s.a: s.a[1] += d

# sections that end the useful part of a navbox, and small edition-only or technical sections to skip
STOP = re.compile(r"^(Removed|Joke|Unused|Unimplemented|Extreme|Creative or commands only|Creative only|Mentioned|April Fools|Unused/removed)", re.I)
SKIP = re.compile(r"^(BE & edu only|edu only|Edu only|China|MinecraftEdu|Minecraft 4k|Developer|Debug|Technical|Editor only|Mob types|Related|Meta|Proto-biomes|Upcoming|BE only|Other entities)", re.I)
def nav(t):
    p = Nav(); p.feed(fetch("https://minecraft.wiki/w/Template:Navbox_" + t, "mc_nav_" + t)); return p.rows
def mc(t, groups=None, stop=True):
    """titles from a navbox, from the named groups (all if None), stopping at removed/joke/unused sections.
    stop=False: for navboxes with a small "Unused" section in the middle, skip those and only stop at the jokes"""
    rows = nav(t); heads = {h for h, _ in rows}; out = []
    for h, titles in rows:
        if h.startswith("v t e"): continue   # the navbox's own title row
        if STOP.match(h) and (stop or re.match(r"Joke|April Fools", h)): break
        if STOP.match(h) or SKIP.match(h) or (groups and h not in groups): continue
        out += [re.sub(r"\s*\(.*?\)$", "", x).replace("Commands/", "") for x in titles if x not in heads]
    return out
# how often each name is linked from the wiki's big hub pages: a fair stand-in for how well known it is
HUBS = ["Block", "Item", "Mob", "Biome", "Enchanting", "Effect", "Structure", "Food", "Crafting", "Smelting", "Trading", "Brewing", "Tutorial:Beginner's_guide", "Villager", "Redstone_circuit", "Mining", "Ore", "Armor", "Weapon", "Tool"]
_fame = None
def fame(x):
    global _fame
    if _fame is None:
        txt = "".join(fetch("https://minecraft.wiki/w/" + h, "mc_page_" + h) for h in HUBS)
        _fame = {}
        for m in re.finditer(r'title="([^"]+)"', txt): _fame[m.group(1)] = _fame.get(m.group(1), 0) + 1
    return _fame.get(x, 0)
JUNK = {"block", "blocks", "boss", "mob", "mobs", "item", "items", "fungus", "stripped", "player", "entity", "bedrock edition", "java edition", "be", "je", "edu", "education edition", "legacy console edition", "lce", "minecraft"}
def mcsort(names, first=()):
    names = [n for n in dict.fromkeys(names) if n.lower() not in JUNK and not re.search(r"april fools|edition|version history", n, re.I)]
    return list(first) + sorted(names, key=lambda n: -fame(n))

def minecraft():
    Q = {}
    Q["A Minecraft block"] = mcsort(mc("blocks"), ["dirt", "stone", "cobblestone", "grass block", "oak planks=wood planks=planks", "sand", "glass", "tnt", "crafting table", "furnace", "chest", "diamond ore", "obsidian", "bedrock", "torch", "wool", "gravel", "log=wood log=oak log"])
    # every color and wood version too: "lime concrete", "spruce stairs"
    COLORS = ["white", "orange", "magenta", "light blue", "yellow", "lime", "pink", "gray", "light gray", "cyan", "purple", "blue", "brown", "green", "red", "black"]
    WOODS = ["oak", "spruce", "birch", "jungle", "acacia", "dark oak", "mangrove", "cherry", "pale oak", "bamboo", "crimson", "warped"]
    STONES = ["stone", "cobblestone", "mossy cobblestone", "stone brick", "mossy stone brick", "granite", "polished granite", "diorite", "polished diorite", "andesite", "polished andesite", "cobbled deepslate", "polished deepslate", "deepslate brick", "deepslate tile", "brick", "mud brick", "sandstone", "smooth sandstone", "red sandstone", "prismarine", "prismarine brick", "dark prismarine", "nether brick", "red nether brick", "blackstone", "polished blackstone", "polished blackstone brick", "end stone brick", "purpur", "quartz", "smooth quartz", "tuff", "polished tuff", "tuff brick", "cut copper", "resin brick"]
    Q["A Minecraft block"] += [f"{c} {b}" for b in ["wool", "carpet", "concrete", "concrete powder", "terracotta", "glazed terracotta", "stained glass", "stained glass pane", "bed", "banner", "candle", "shulker box"] for c in COLORS]
    Q["A Minecraft block"] += [f"{w} {b}" for b in ["planks", "log", "stairs", "slab", "fence", "fence gate", "door", "trapdoor", "button", "pressure plate", "sign", "hanging sign", "leaves", "sapling", "wood", "stripped log"] for w in WOODS]
    Q["A Minecraft block"] += [f"{st} {b}" for b in ["stairs", "slab", "wall"] for st in STONES]
    Q["A Minecraft item"] = mcsort(mc("items"), ["diamond", "stick", "iron ingot", "diamond sword", "pickaxe=diamond pickaxe", "bow", "arrow", "apple", "bread", "bucket", "ender pearl", "coal", "gold ingot", "emerald", "bone"])
    mobs = mc("entities", {"Passive", "Neutral", "Hostile", "Bosses"})
    Q["A Minecraft mob"] = mcsort(mobs, ["creeper", "zombie", "skeleton", "spider", "enderman", "pig", "cow", "sheep", "chicken", "villager", "ender dragon", "wither"])
    Q["A hostile Minecraft mob"] = mcsort(mc("entities", {"Hostile", "Bosses"}), ["creeper", "zombie", "skeleton", "spider", "witch"])
    Q["A passive Minecraft mob"] = mcsort(mc("entities", {"Passive"}), ["pig", "cow", "sheep", "chicken", "horse", "villager"])
    Q["A Minecraft biome"] = mcsort(mc("biomes"), ["plains", "desert", "forest", "jungle", "ocean", "taiga", "swamp", "savanna", "mushroom fields=mushroom island"])
    Q["A Minecraft enchantment"] = mcsort(mc("enchantments", stop=False), ["sharpness", "protection", "efficiency", "unbreaking", "mending", "fortune", "silk touch", "looting", "infinity", "fire aspect"])
    Q["A Minecraft status effect"] = mcsort(mc("effects", stop=False), ["speed", "strength", "regeneration", "poison", "invisibility", "night vision", "fire resistance", "slowness", "jump boost"])
    Q["A Minecraft structure"] = mcsort(structures(), ["village", "stronghold", "nether fortress", "end city", "desert pyramid=desert temple", "jungle pyramid=jungle temple", "woodland mansion=mansion", "ocean monument", "mineshaft", "shipwreck"])
    Q["A Minecraft food"] = mcsort(food(), ["apple", "bread", "steak", "cooked porkchop=porkchop", "golden apple", "carrot", "baked potato", "cake", "cookie", "pumpkin pie"])
    Q["A Minecraft tool or weapon"] = mcsort(mc("items", {"Tools", "Weapons", "Ammunition", "JE only"}), ["sword", "pickaxe", "axe", "shovel", "hoe", "bow", "crossbow", "trident", "mace", "shield", "fishing rod", "shears", "flint and steel"] + [f"{m} {t}" for m in ["wooden", "stone", "iron", "golden", "diamond", "netherite"] for t in ["sword", "pickaxe", "axe", "shovel", "hoe"]])
    Q["A Minecraft ore or mineral"] = mcsort(mc("blocks", {"Ore/Mineral"}) + mc("items", {"Raw materials", "Processed"}), ["diamond", "iron=iron ore", "gold=gold ore", "coal=coal ore", "redstone", "lapis lazuli=lapis", "emerald", "copper", "netherite", "ancient debris", "quartz=nether quartz", "amethyst"])
    Q["A Minecraft plant or flower"] = mcsort(mc("blocks", {"Plant", "Flower", "Crops & related", "Fungus & related", "Aquatic"}), ["poppy=rose", "dandelion", "sugar cane", "cactus", "wheat", "oak sapling=sapling", "vines=vine", "lily pad", "kelp", "pumpkin", "melon"])
    Q["A Minecraft redstone component"] = mcsort(mc("blocks", {"Redstone/Mechanical"}), ["redstone dust=redstone", "redstone torch", "lever", "button", "pressure plate", "piston", "sticky piston", "repeater=redstone repeater", "comparator=redstone comparator", "observer", "hopper", "dispenser", "dropper", "tnt"])
    Q["A Minecraft workstation or utility block"] = mcsort(mc("blocks", {"Interactable", "Utilizable"}), ["crafting table", "furnace", "chest", "anvil", "enchanting table", "brewing stand", "bed", "smithing table", "bookshelf", "barrel"])
    cmds = mc("commands", {"All editions", "JE & BE only", "JE only"})
    Q["A Minecraft command"] = [c + "=/" + c for c in ["give", "tp", "gamemode", "kill", "time", "weather", "summon", "effect", "enchant", "setblock", "fill", "clear", "difficulty", "locate", "teleport", "xp=experience", "say", "seed", "spawnpoint", "gamerule"] + [c.lower() for c in cmds]]
    Q["A Minecraft music disc"] = ["music disc " + d + "=" + d for d in ["cat", "13", "pigstep", "otherside", "blocks", "chirp", "far", "mall", "mellohi", "stal", "strad", "ward", "11", "wait", "relic", "5", "creator", "creator music box", "precipice", "tears", "lava chicken"] + [x.lower().replace("music disc ", "") for x in mc("items", {"Music discs"})]]
    Q["A Minecraft dye color"] = mcsort([x for x in mc("items", {"Dyes"})], ["red", "blue", "green", "yellow", "black", "white", "purple", "orange", "pink", "lime", "cyan", "magenta", "light blue", "light gray", "gray", "brown"])
    Q["A Minecraft armor trim or pottery sherd"] = mcsort(mc("items", {"Smithing templates", "Pottery sherds"}), ["netherite upgrade", "coast", "dune", "eye", "rib", "sentry", "silence", "snout", "spire", "tide", "vex", "ward", "wild", "wayfinder", "raiser", "shaper", "host", "flow", "bolt"])
    Q["A Minecraft villager profession"] = ["librarian", "farmer", "blacksmith=armorer", "toolsmith", "weaponsmith", "butcher", "cartographer", "cleric=priest", "fisherman", "fletcher", "leatherworker", "mason=stone mason", "shepherd", "nitwit", "unemployed", "wandering trader"]
    Q["A Minecraft player skin"] = mcsort(mc("entities", {"Player"}), ["steve", "alex", "herobrine"])
    Q["A Minecraft dimension or place"] = ["overworld", "the nether=nether", "the end=end", "the void=void", "aether", "end city", "nether fortress", "spawn", "deep dark", "lush caves", "ancient city", "far lands"]
    Q["A Minecraft YouTuber or streamer"] = ["dream", "technoblade", "pewdiepie", "dantdm=thediamondminecart", "stampylonghead=stampy", "captainsparklez", "preston=prestonplayz", "aphmau", "grian", "mumbo jumbo=mumbo", "sapnap", "georgenotfound", "tommyinnit", "tubbo", "ranboo", "philza", "wilbur soot", "quackity", "skeppy", "badboyhalo", "jschlatt", "ldshadowlady", "iballisticsquid=squid", "thinknoodles", "popularmmos", "skydoesminecraft=sky", "antvenom", "jeromeasf", "bajancanadian", "ssundee", "unspeakable", "ethoslab=etho", "xisumavoid=xisuma", "iskall85", "impulsesv", "scar=goodtimeswithscar", "bdoubleo100", "keralis", "falsesymmetry", "cubfan135", "docm77", "zedaph", "tango=tangotek", "rendog", "pearlescentmoon", "geminitay", "smallishbeans", "shubble", "lizzie", "fundy", "karl jacobs", "punz", "ponk", "awesamdude=sam", "callmecarson", "jacksucksatlife", "paulsoaresjr", "sethbling", "cavemanfilms", "jeb=jeb_", "notch", "dinnerbone", "fwhip", "wemmbu", "parrot", "doni bobes", "ibxtoycat", "smajor", "eystreem", "fruitberries", "hypixel", "lazarbeam", "mrbeast", "zombiecleo", "kreekcraft", "sb737", "flamingo=albert", "bashurverse", "sigils", "skip the tutorial", "phoenix sc"]
    mc_extras(Q)
    return Q

# what players actually type that the wiki's navboxes leave out: mob variants ("baby zombie", "chicken jockey"),
# mobs listed elsewhere, everyday items, and junk lines the navboxes drag in
MC_BABY = ["zombie", "husk", "drowned", "zombie villager", "piglin", "zombified piglin", "hoglin", "zoglin", "villager", "pig", "cow", "sheep", "chicken", "horse", "donkey", "mule", "llama", "trader llama", "wolf", "cat", "ocelot", "fox", "panda", "polar bear", "rabbit", "turtle", "bee", "goat", "axolotl", "frog", "camel", "sniffer", "armadillo", "mooshroom", "strider", "dolphin", "glow squid", "squid", "skeleton horse", "zombie horse", "happy ghast"]
MC_MOB_EXTRA = ["baby " + m for m in MC_BABY] + [
    "chicken jockey", "spider jockey", "skeleton jockey", "skeleton horseman", "skeleton trap", "zombie jockey", "baby zombie jockey", "piglin jockey", "strider jockey", "hoglin jockey", "ravager jockey", "illager captain=raid captain", "pillager captain",
    "charged creeper", "killer bunny", "jeb sheep=jeb_ sheep=rainbow sheep", "toast rabbit", "dinnerbone", "grumm", "brown mooshroom", "red mooshroom", "brown panda", "aggressive panda", "lazy panda", "playful panda", "weak panda", "worried panda",
    "snow fox", "red fox", "tabby cat", "black cat", "tuxedo cat", "siamese cat", "british shorthair", "calico cat", "persian cat", "ragdoll cat", "jellie", "white cat", "all black cat",
    "pale wolf", "woods wolf", "ashen wolf", "black wolf", "chestnut wolf", "rusty wolf", "spotted wolf", "striped wolf", "snowy wolf", "tamed wolf=dog", "lucy axolotl=pink axolotl", "wild axolotl=brown axolotl", "gold axolotl", "cyan axolotl", "blue axolotl",
    "temperate frog=orange frog", "warm frog=white frog", "cold frog=green frog", "warm cow", "cold cow", "warm pig", "cold pig", "warm chicken", "cold chicken", "pink sheep", "black sheep", "brown sheep", "gray sheep", "white sheep", "sheared sheep",
    "zombie pigman=pigman", "piglin brute", "elder guardian", "wither skeleton", "stray", "bogged", "husk", "drowned", "phantom", "vex", "vindicator", "evoker", "pillager", "ravager", "illusioner", "giant=giant zombie", "endermite", "silverfish", "shulker", "magma cube", "slime", "blaze", "ghast", "breeze", "creaking", "warden", "cave spider", "witch", "guardian", "hoglin", "zoglin",
    "snow golem=snowman", "iron golem", "copper golem", "polar bear", "trader llama", "wandering trader", "bat", "glow squid", "tadpole", "tropical fish", "pufferfish", "salmon", "cod", "skeleton horse", "zombie horse", "happy ghast", "ghastling", "snifflet", "allay", "armadillo", "camel", "sniffer", "parrot", "goat", "screaming goat", "mule", "donkey", "strider", "bee", "angry bee", "nitwit", "zombie villager", "villager", "ender dragon", "wither", "agent", "npc", "mob vote mobs", "herobrine"]
MC_ADD = {
    "A Minecraft mob": MC_MOB_EXTRA,
    "A hostile Minecraft mob": ["charged creeper", "chicken jockey", "spider jockey", "skeleton horseman", "baby zombie", "baby husk", "baby drowned", "baby zombie villager", "killer bunny", "zombie pigman", "giant", "illusioner", "piglin brute", "elder guardian", "warden", "creaking", "bogged", "breeze", "wither skeleton", "stray", "phantom", "vex", "evoker", "vindicator", "pillager", "ravager", "witch", "endermite", "silverfish", "magma cube", "slime", "ghast", "blaze", "guardian", "shulker", "zoglin", "hoglin", "cave spider"],
    "A passive Minecraft mob": [m for m in ("baby " + b for b in MC_BABY) if not re.search("zomb|husk|drown|piglin|hoglin|zoglin", m)] + ["snow golem", "iron golem", "copper golem", "trader llama", "wandering trader", "bat", "glow squid", "tadpole", "tropical fish", "pufferfish", "salmon", "cod", "skeleton horse", "happy ghast", "ghastling", "snifflet", "allay", "armadillo", "camel", "sniffer", "parrot", "brown mooshroom", "jeb sheep", "toast rabbit", "tamed wolf=dog", "axolotl", "frog", "strider", "mule", "donkey", "turtle", "dolphin", "fox", "ocelot", "cat", "panda", "rabbit"],
    "A Minecraft food": ["honey bottle", "milk bucket=milk", "cooked beef=steak", "raw beef", "raw porkchop", "cooked chicken", "raw chicken", "cooked mutton", "raw mutton", "cooked rabbit", "raw rabbit", "cooked cod", "raw cod", "cooked salmon", "raw salmon", "tropical fish", "pufferfish", "rotten flesh", "spider eye", "poisonous potato", "potato", "beetroot", "beetroot soup", "mushroom stew", "rabbit stew", "suspicious stew", "sweet berries", "glow berries", "chorus fruit", "dried kelp", "melon slice", "golden carrot", "enchanted golden apple=notch apple", "honey", "cake", "pumpkin pie", "cookie"],
    "A Minecraft tool or weapon": ["spyglass", "compass", "recovery compass", "clock", "lead", "bucket", "water bucket", "lava bucket", "wind charge", "snowball", "egg", "brush", "carrot on a stick", "warped fungus on a stick", "fire charge", "tnt", "end crystal", "totem of undying", "elytra", "firework rocket", "splash potion", "lingering potion", "spectral arrow", "tipped arrow", "map", "name tag", "saddle", "bundle", "goat horn", "heavy core", "netherite sword", "netherite pickaxe", "netherite axe", "turtle shell", "chainmail armor", "wooden sword", "bow and arrow"],
    "A Minecraft structure": ["village", "plains village", "desert village", "savanna village", "taiga village", "snowy village", "pillager outpost", "woodland mansion", "ocean monument", "ocean ruins", "shipwreck", "buried treasure", "ruined portal", "nether portal", "end portal", "end gateway", "igloo", "witch hut=swamp hut", "jungle temple", "desert temple", "stronghold", "mineshaft", "dungeon=monster room", "spawner", "fossil", "nether fortress", "bastion remnant=bastion", "end city", "end ship", "ancient city", "trail ruins", "trial chambers", "trail ruin", "geode=amethyst geode", "desert well", "ruined village", "zombie village", "obsidian pillar", "exit portal", "nether fossil", "lava lake", "cherry grove", "pale garden"],
    "A Minecraft dimension or place": ["deep dark", "lush caves", "dripstone caves", "ancient city", "far lands", "world border", "bedrock layer", "sky limit", "build limit", "end island", "main end island", "outer end islands", "end city", "nether fortress", "bastion", "nether wastes", "soul sand valley", "crimson forest", "warped forest", "basalt deltas", "mushroom island", "village", "stronghold", "spawn chunks", "the aether", "twilight forest", "superflat", "the overworld", "nether roof", "end void", "pale garden", "trial chambers"],
    "A Minecraft player skin": ["steve", "alex", "herobrine", "noor", "sunny", "ari", "zuri", "makena", "kai", "efe", "notch", "jeb", "dinnerbone", "technoblade", "dream", "creeper skin", "enderman skin", "zombie skin", "skeleton skin", "villager skin", "pig skin", "ninja skin", "knight skin", "pirate skin", "astronaut skin", "default skin", "classic steve", "slim alex", "minecon cape", "migrator cape"],
}
MC_DROP = re.compile(r"^(minecraft education|mob type|cooking|stew|crafting|foodstuffs?|armor|weapon|music disc|first drop.*|throwing disc|ice ball|tools?|ammunition|food|potion)$", re.I)
def mc_extras(Q):
    for q, extra in MC_ADD.items():
        Q[q] = [x for x in Q.get(q, []) if not MC_DROP.match(x.split("=")[0].strip())] + extra
    for q in Q: Q[q] = [x for x in Q[q] if not MC_DROP.match(x.split("=")[0].strip())]

def structures():
    rows = nav("world_features"); heads = {h for h, _ in rows}; out = []; on = False
    for h, titles in rows:
        if h == "Structures": on = True; continue
        if on and h in ("Utility", "Joke", "Removed", "Features"): break
        if on: out += [x for x in titles if x not in heads]
    return out
def food():
    rows = nav("food"); heads = {h for h, _ in rows}; out = []
    for h, titles in rows:
        if h in ("Natural", "Meat", "Fish", "Crafted", "Stews"): out += [x for x in titles if x not in heads]
    return out + mc("items", {"Natural plant-based", "Supernatural", "Uncooked food", "Cooked food", "Crafted", "Poisonous"})

# ---------------- Wikidata ----------------
def ask(q, name):
    """a Wikidata query; one that keeps timing out gives nothing (the hand-written answers still count)"""
    try: body = fetch("https://query.wikidata.org/sparql", "wd_" + name, urllib.parse.urlencode({"query": q}).encode(), {"Accept": "application/json"}, tries=2)
    except RuntimeError: print("  ** Wikidata gave up on", name, flush=True); return []
    return json.loads(body)["results"]["bindings"]
def union(f, q): return " UNION ".join("{ %s }" % (f % i) for i in q)
def kind(*q): return union("?x wdt:P31/wdt:P279* wd:Q%d .", q)
def direct(*q): return union("?x wdt:P31 wd:Q%d .", q)
def sub(*q): return union("?x wdt:P279+ wd:Q%d .", q) + " UNION " + kind(*q)
def job(q): return "?x wdt:P106 wd:Q%d ." % q
def wd(name, where, n=1, limit=2000):
    rows = ask('SELECT DISTINCT ?x ?l ?s WHERE { %s ?x wikibase:sitelinks ?s ; rdfs:label ?l . FILTER(LANG(?l)="en") FILTER(?s>=%d) } ORDER BY DESC(?s) LIMIT %d' % (where, n, limit), name)
    out = []
    for r in rows:
        l = re.sub(r"\s*\(.*?\)", "", r["l"]["value"]).strip()
        if l and not re.fullmatch(r"Q\d+", l): out.append(l)
    return out
# ---------------- Wikipedia list pages ----------------
def wplist(*pages, has=None, skip=0):
    """article titles linked from Wikipedia "List of ..." pages, in page order, leaving out the menus, notes and references"""
    out = []
    for pg in pages:
        try: html = fetch("https://en.wikipedia.org/wiki/" + pg, "wp_" + pg)
        except RuntimeError: print("  ** Wikipedia gave up on", pg, flush=True); continue
        html = html.split('id="mw-content-text"', 1)[-1]
        html = re.split(r'id="(See_also|References|Notes|External_links|Further_reading)"', html)[0]
        html = re.sub(r'<(div|table)[^>]*class="[^"]*(navbox|reflist|hatnote|sidebar|infobox)[\s\S]*?</\1>', "", html)
        found = []
        for m in re.finditer(r'<a [^>]*href="(?:https://en\.wikipedia\.org)?/wiki/([^"#:]+)"[^>]*title="([^"]+)"', html):
            t = re.sub(r"\s*\(.*?\)$", "", m.group(2).replace("&amp;", "&")).strip()
            if t.lower().startswith(("list of", "index of", "glossary")): continue
            if has and not re.search(has, t, re.I): continue
            found.append(t)
        out += found[skip:]   # the first few links are the page's own introduction
    return out
def person(names): return [n + ("=" + n.split()[-1] if " " in n and len(n.split()[-1]) >= 4 else "") for n in names]

def chemistry():
    Q = {}
    Q["A chemical element"] = {"reuse": "A chemical element"}
    els = ask('SELECT ?l ?sym ?n WHERE { ?x wdt:P31 wd:Q11344 ; wdt:P246 ?sym ; wdt:P1086 ?n ; rdfs:label ?l . FILTER(LANG(?l)="en") } ORDER BY ?n', "elements")
    Q["An element symbol"] = [r["sym"]["value"] + "=" + r["l"]["value"] for r in els if int(float(r["n"]["value"])) <= 118]
    Q["A chemical compound"] = ["water=h2o", "salt=sodium chloride=nacl", "carbon dioxide=co2", "sugar=sucrose", "baking soda=sodium bicarbonate", "ammonia", "methane", "glucose", "ethanol=alcohol", "hydrogen peroxide"] + wd("compound", direct(11173), 20, 2500) + wplist("List_of_inorganic_compounds", skip=3) + wplist("List_of_organic_compounds", skip=3)
    Q["An acid"] = ["hydrochloric acid", "sulfuric acid", "citric acid", "acetic acid=vinegar", "nitric acid", "lactic acid", "carbonic acid", "phosphoric acid", "ascorbic acid=vitamin c", "hydrofluoric acid", "formic acid", "amino acid", "folic acid", "boric acid", "uric acid", "malic acid", "tartaric acid", "oxalic acid", "benzoic acid", "fatty acid", "stomach acid"] + [x for x in wd("acid", sub(23118), 3) if "acid" in x.lower()] + wplist("List_of_inorganic_compounds", "List_of_organic_compounds", has=r"\bacid$")
    Q["A famous chemist"] = person(["Marie Curie", "Dmitri Mendeleev", "Antoine Lavoisier", "Robert Boyle", "John Dalton", "Linus Pauling", "Alfred Nobel", "Louis Pasteur", "Rosalind Franklin", "Ernest Rutherford", "Michael Faraday", "Amedeo Avogadro"] + wd("chemist", job(593644), 15))
    Q["A Nobel Prize in Chemistry winner"] = person(wd("nobelchem", "?x wdt:P166 wd:Q44585 .", 1))
    Q["A piece of lab equipment"] = [x for x in ["beaker", "test tube", "bunsen burner", "flask=erlenmeyer flask=conical flask", "graduated cylinder=measuring cylinder", "pipette", "burette", "microscope", "goggles=safety goggles", "lab coat", "funnel", "petri dish", "thermometer", "scale=balance=electronic balance", "tongs", "test tube rack", "dropper", "stirring rod=glass rod", "watch glass", "crucible", "evaporating dish", "ring stand=retort stand", "clamp", "wire gauze", "spatula", "mortar and pestle=mortar=pestle", "volumetric flask", "round bottom flask", "condenser", "separatory funnel", "buchner funnel", "filter paper", "desiccator", "fume hood", "centrifuge", "spectrometer=spectrophotometer", "hot plate", "magnetic stirrer=stir bar", "wash bottle", "tripod", "pipe clay triangle", "litmus paper", "ph meter", "test tube holder", "beaker tongs", "burner", "crucible tongs", "glass slide=slide", "cover slip", "graduated pipette", "syringe", "rubber stopper=stopper", "gloves", "eye wash station", "fire extinguisher", "fire blanket", "glove box", "autoclave", "incubator", "oven", "pH paper", "dropping funnel", "distillation flask", "kipp's apparatus", "chromatography paper", "thistle funnel", "boiling chips", "calorimeter", "barometer", "ruler", "stopwatch", "voltmeter", "ammeter", "electrode", "gas jar", "delivery tube", "trough", "spirit lamp", "heating mantle", "rotary evaporator", "vacuum pump", "glass tubing", "dewar flask", "lab notebook"] + wd("labequip", sub(834028), 2) if not re.search(r"wetland|lake|park|reservoir|pond|treatment|sewage|reningsverk|works$", x, re.I)]
    Q["An alloy"] = ["steel", "bronze", "brass", "stainless steel", "pewter", "solder", "sterling silver", "white gold", "rose gold", "cast iron", "wrought iron", "nichrome", "duralumin", "electrum", "amalgam", "invar", "alnico", "babbitt", "constantan", "nitinol", "tungsten carbide", "carbon steel", "damascus steel", "gunmetal", "bell metal", "nordic gold", "titanium alloy", "inconel", "monel", "galinstan", "magnox", "zamak", "manganin", "permalloy", "mumetal", "britannia metal", "type metal", "speculum metal", "tombac", "billon", "shakudo", "orichalcum", "chromoly", "maraging steel", "high speed steel", "tool steel"] + wd("alloy", sub(37756), 2)
    Q["A plastic or polymer"] = ["plastic", "nylon", "polyester", "rubber", "pvc=polyvinyl chloride", "polyethylene", "polystyrene=styrofoam", "teflon=ptfe", "kevlar", "acrylic=plexiglass", "silicone", "polypropylene", "pet=polyethylene terephthalate", "spandex=lycra", "bakelite", "latex", "cellulose", "dna", "protein", "starch", "vinyl", "epoxy", "polyurethane", "neoprene", "abs", "pla", "polycarbonate", "celluloid", "rayon", "chitin", "collagen", "keratin", "lignin", "gore tex", "mylar", "saran", "nomex", "dacron", "orlon", "lucite", "formica", "melamine"] + wd("polymer", sub(81163, 11474), 3) + wplist("List_of_synthetic_polymers", skip=1)
    Q["A functional group"] = ["alcohol=hydroxyl", "carboxylic acid=carboxyl", "amine=amino", "ketone", "aldehyde", "ester", "ether", "alkene", "alkyne", "alkane", "amide", "nitrile", "thiol", "phenyl", "benzene ring", "methyl", "ethyl", "carbonyl", "phosphate", "halide=haloalkane", "nitro", "imine", "azide", "sulfonyl", "acyl", "vinyl", "allyl", "benzyl", "epoxide", "peroxide", "anhydride", "isocyanate", "acetal", "hemiacetal", "enol", "enamine", "imide", "thioether", "sulfide", "disulfide", "nitroso", "cyanide", "aryl", "alkyl"] + wd("fgroup", sub(170409), 2)
    Q["A subatomic particle"] = ["proton", "neutron", "electron", "quark", "photon", "neutrino", "positron", "muon", "gluon", "boson", "higgs boson", "lepton", "hadron", "meson", "baryon", "pion", "kaon", "tau", "fermion", "graviton", "antiproton", "antineutron", "w boson", "z boson", "up quark", "down quark", "strange quark", "charm quark", "top quark", "bottom quark", "alpha particle", "beta particle", "nucleon", "antiquark", "tachyon", "axion", "neutralino", "lambda baryon", "sigma baryon", "xi baryon", "omega baryon", "j/psi meson", "eta meson", "rho meson"] + wd("particle", sub(177013), 4)
    Q["A medicine or drug"] = ["aspirin", "ibuprofen", "tylenol=acetaminophen=paracetamol", "penicillin", "insulin", "advil", "morphine", "amoxicillin", "caffeine", "antibiotic", "benadryl", "nyquil", "tums", "melatonin", "vaccine", "epinephrine=adrenaline", "codeine", "allegra", "claritin", "zyrtec", "motrin", "aleve=naproxen"] + wd("drug", direct(12140) + " UNION { ?x wdt:P2868 wd:Q12140 }", 25) + wplist("WHO_Model_List_of_Essential_Medicines", skip=12)
    Q["A vitamin or amino acid"] = ["vitamin a", "vitamin b", "vitamin c", "vitamin d", "vitamin e", "vitamin k", "vitamin b12", "folic acid", "niacin", "riboflavin", "thiamine", "biotin", "glycine", "alanine", "valine", "leucine", "isoleucine", "proline", "phenylalanine", "tryptophan", "methionine", "serine", "threonine", "cysteine", "tyrosine", "asparagine", "glutamine", "aspartic acid", "glutamic acid", "lysine", "arginine", "histidine", "selenocysteine", "pyrrolysine"] + wd("vitamin", sub(34956, 8066), 4)
    Q["An explosive or fuel"] = ["tnt", "dynamite", "gunpowder=black powder", "nitroglycerin", "c4", "gasoline=petrol", "diesel", "kerosene", "propane", "butane", "methane=natural gas", "hydrogen", "coal", "wood", "ethanol", "rocket fuel", "jet fuel", "uranium", "plutonium", "thermite", "napalm", "rdx", "petn", "hmx", "semtex", "ammonium nitrate", "anfo", "nitrocellulose=guncotton", "picric acid", "lead azide", "mercury fulminate", "cordite", "biodiesel", "charcoal", "methanol", "hydrazine", "liquid oxygen", "kerosene", "paraffin", "acetylene", "fireworks", "flash powder"] + wd("explosive", sub(12870), 2)
    Q["A gas"] = ["oxygen", "hydrogen", "nitrogen", "helium", "carbon dioxide", "neon", "argon", "methane", "ozone", "chlorine", "ammonia", "propane", "butane", "carbon monoxide", "steam=water vapor", "fluorine", "krypton", "xenon", "radon", "natural gas", "nitrous oxide=laughing gas", "sulfur dioxide", "hydrogen sulfide", "ethylene", "acetylene", "nitrogen dioxide", "nitric oxide", "hydrogen chloride", "phosgene", "chlorine gas", "tear gas", "mustard gas", "sarin", "freon", "air", "ethane", "silane", "arsine", "phosphine", "deuterium", "tritium", "oganesson", "sulfur hexafluoride", "nitrogen trifluoride", "cyanogen", "hydrogen cyanide", "formaldehyde", "carbonyl sulfide", "diborane", "germane", "biogas", "syngas", "lpg", "cng"]
    Q["A household chemical"] = ["bleach", "ammonia", "vinegar", "baking soda", "salt", "sugar", "rubbing alcohol=isopropyl alcohol", "hydrogen peroxide", "dish soap=soap", "laundry detergent=detergent", "borax", "lye=drain cleaner", "windex=glass cleaner", "toothpaste", "shampoo", "nail polish remover=acetone", "hand sanitizer", "lysol", "febreze", "oven cleaner", "bug spray=insecticide", "fertilizer", "antifreeze", "motor oil", "paint", "paint thinner", "glue", "baking powder", "cornstarch", "lemon juice", "citric acid", "epsom salt", "washing soda", "mothballs", "chlorine", "pool chlorine", "lighter fluid", "wd 40", "sunscreen", "deodorant", "hairspray", "mouthwash", "air freshener", "furniture polish", "stain remover", "fabric softener", "dryer sheets", "rust remover", "lime away", "clr", "comet", "ajax", "pine sol", "clorox", "mr clean", "drano", "oxiclean", "tide"]
    Q["A metal"] = {"reuse": "A metal"}
    Q["A gemstone or crystal"] = {"reuse": "A gemstone"}
    Q["A rock or mineral"] = {"reuse": "A rock or mineral"}
    Q["A chemistry word"] = ["atom", "molecule", "element", "compound", "mixture", "solution", "acid", "base", "ion", "isotope", "electron", "proton", "neutron", "nucleus", "bond", "covalent bond", "ionic bond", "catalyst", "reaction", "reactant", "product", "mole", "molarity", "ph", "oxidation", "reduction", "redox", "valence", "periodic table", "metal", "nonmetal", "metalloid", "noble gas", "halogen", "alkali metal", "solvent", "solute", "precipitate", "titration", "distillation", "filtration", "evaporation", "condensation", "sublimation", "melting", "freezing", "boiling point", "melting point", "density", "mass", "volume", "pressure", "temperature", "energy", "enthalpy", "entropy", "equilibrium", "polymer", "monomer", "organic", "inorganic", "hydrocarbon", "alkane", "alkene", "alkyne", "combustion", "electrolysis", "concentration", "dilute", "saturated", "crystal", "lattice", "orbital", "shell", "electronegativity", "ionization", "cation", "anion", "salt", "neutralization", "indicator", "buffer", "stoichiometry", "yield", "limiting reagent", "exothermic", "endothermic", "activation energy", "kinetics", "half life", "radioactivity", "decay", "fission", "fusion", "allotrope", "isomer", "chirality", "enzyme", "protein", "carbohydrate", "lipid", "atomic number", "atomic mass", "mass number", "avogadro's number", "ideal gas", "plasma", "solid", "liquid", "gas", "chemical formula", "equation", "coefficient", "subscript", "diffusion", "osmosis", "viscosity", "solubility", "corrosion", "rust", "alloy", "electrode", "anode", "cathode", "battery", "electrolyte", "conductor", "insulator", "spectroscopy", "chromatography", "emulsion", "colloid", "suspension", "aerosol", "foam", "gel", "hydration", "dehydration", "hydrolysis", "fermentation", "polymerization", "lewis structure", "dipole", "van der waals", "hydrogen bond", "electron cloud", "quantum", "photon", "wavelength", "frequency", "spectrum", "flame test", "litmus", "bunsen burner", "beaker", "flask", "lab"]
    Q["A chemical reaction"] = ["combustion=burning", "synthesis", "decomposition", "single replacement=single displacement", "double replacement=double displacement", "neutralization", "redox=oxidation reduction", "oxidation", "reduction", "precipitation", "photosynthesis", "respiration=cellular respiration", "fermentation", "rusting=corrosion", "electrolysis", "hydrolysis", "polymerization", "esterification", "saponification", "fission", "fusion", "dehydration", "hydration", "hydrogenation", "halogenation", "nitration", "sulfonation", "alkylation", "acylation", "substitution", "elimination", "addition", "condensation", "cracking", "haber process", "contact process", "maillard reaction", "diels alder", "grignard reaction", "aldol condensation", "friedel crafts", "wittig reaction", "sn1", "sn2", "e1", "e2", "chain reaction", "exothermic reaction", "endothermic reaction", "thermite reaction", "elephant toothpaste", "baking soda and vinegar", "isomerization", "catalysis", "chemiluminescence", "bioluminescence", "digestion", "calcination", "smelting", "reduction of ore"] + wd("reaction", sub(648191), 3)
    return Q

def aerospace():
    Q = {}
    Q["An aircraft"] = {"reuse": "An aircraft"}
    Q["An airline"] = {"reuse": "An airline"}
    Q["A spacecraft or space probe"] = ["apollo 11", "voyager 1", "voyager 2", "space shuttle", "sputnik=sputnik 1", "hubble=hubble space telescope", "curiosity=curiosity rover", "perseverance=perseverance rover", "new horizons", "cassini", "juno", "dragon=crew dragon=spacex dragon", "soyuz", "orion", "starship", "james webb=james webb space telescope=jwst", "pioneer 10", "galileo", "viking 1", "opportunity", "spirit", "pathfinder=sojourner", "ingenuity", "rosetta", "philae", "parker solar probe", "osiris rex", "dawn", "messenger", "magellan", "lunar module=eagle", "columbia", "challenger", "discovery", "atlantis", "endeavour", "enterprise", "vostok 1", "gemini", "mercury", "skylab", "mir", "iss=international space station", "tiangong", "chandrayaan", "mangalyaan", "hayabusa", "change=chang'e", "starliner", "cygnus", "progress", "luna 9", "lunokhod", "venera", "mariner 4", "kepler", "tess", "spitzer", "chandra", "europa clipper", "psyche", "lucy", "dart", "artemis 1", "buran"] + wd("spacecraft", sub(40218, 26529), 10)
    Q["A rocket"] = ["saturn v", "falcon 9", "falcon heavy", "starship", "space shuttle", "atlas v", "delta iv", "sls=space launch system", "soyuz", "ariane 5", "ariane 6", "vulcan", "new glenn", "electron", "titan", "redstone", "v-2=v2", "proton", "long march", "pslv", "gslv", "h-ii=h2a", "antares", "minotaur", "pegasus", "vega", "angara", "energia", "n1", "juno", "jupiter c", "vanguard", "scout", "delta ii", "titan ii", "atlas", "mercury redstone", "saturn ib", "little joe", "new shepard", "super heavy", "firefly alpha", "terran", "neutron", "kuaizhou", "zhuque 2", "epsilon", "nuri", "safir", "simorgh", "shavit", "unha"] + wd("rocket", sub(697175), 4)
    Q["An astronaut"] = person(["Neil Armstrong", "Buzz Aldrin", "Yuri Gagarin", "Sally Ride", "John Glenn", "Alan Shepard", "Michael Collins", "Chris Hadfield", "Mae Jemison", "Valentina Tereshkova", "Scott Kelly", "Peggy Whitson", "Jim Lovell", "Christa McAuliffe", "Eileen Collins", "Gene Cernan", "Kalpana Chawla", "Tim Peake", "Thomas Pesquet", "Samantha Cristoforetti", "Yang Liwei", "Alexei Leonov", "Gus Grissom", "Ed White", "Sunita Williams", "Butch Wilmore", "Jessica Meir", "Christina Koch", "Victor Glover", "Reid Wiseman", "Jeremy Hansen", "Bob Behnken", "Doug Hurley", "Mark Kelly"] + wd("astronaut", job(11631), 6))
    Q["A space agency or space company"] = ["nasa", "spacex", "esa=european space agency", "roscosmos", "isro", "jaxa", "cnsa", "blue origin", "virgin galactic", "boeing", "lockheed martin", "northrop grumman", "rocket lab", "csa=canadian space agency", "uk space agency", "dlr", "cnes", "asi", "kari", "space force=us space force", "united launch alliance=ula", "arianespace", "sierra space", "relativity space", "firefly aerospace", "axiom space", "astra", "planet labs", "maxar", "intuitive machines", "astrobotic", "ispace", "galactic energy", "landspace", "glavkosmos", "energia", "spaceflight industries", "orbital sciences", "aerojet rocketdyne", "thales alenia space", "airbus defence and space", "oneweb", "starlink"] + wd("agency", direct(17505024), 3)
    Q["An airport"] = ["jfk=john f kennedy", "lax=los angeles international", "heathrow", "o'hare=ohare", "atlanta=hartsfield jackson", "dubai international=dxb", "changi", "charles de gaulle", "dallas fort worth=dfw", "denver international", "laguardia", "newark", "sfo=san francisco international", "seatac=seattle tacoma", "haneda", "narita", "frankfurt", "schiphol", "gatwick", "incheon", "hong kong international", "orlando international=mco", "miami international", "logan=boston logan", "reagan=reagan national", "dulles", "mccarran=harry reid", "phoenix sky harbor", "pearson=toronto pearson", "beijing capital", "doha=hamad", "istanbul airport", "madrid barajas", "munich", "zurich", "sydney airport", "midway", "bwi", "jfk airport"] + wd("airport", direct(644371), 30)
    Q["An aircraft or rocket engine"] = ["jet engine", "turbofan", "turbojet", "turboprop", "ramjet", "scramjet", "piston engine", "rocket engine", "raptor", "merlin", "rs-25=space shuttle main engine", "f-1=f1 engine", "j-2", "rl10", "be-4", "rutherford", "rd-180", "rd-170", "vulcain", "nk-33", "cfm56", "leap", "ge90", "ge9x", "trent=rolls royce trent", "pw4000", "jt8d", "jt9d", "f119", "f135", "f100", "f404", "rolls royce merlin", "pratt and whitney wasp", "wright cyclone", "pulse jet", "ion thruster", "hall thruster", "solid rocket booster", "apu", "afterburner"] + wd("aeroengine", sub(743004, 335225), 3)
    Q["A galaxy or nebula"] = ["milky way", "andromeda", "triangulum", "whirlpool galaxy", "sombrero galaxy", "large magellanic cloud", "small magellanic cloud", "pinwheel galaxy", "black eye galaxy", "cartwheel galaxy", "orion nebula", "crab nebula", "eagle nebula=pillars of creation", "horsehead nebula", "ring nebula", "helix nebula", "cat's eye nebula", "lagoon nebula", "carina nebula", "tarantula nebula", "veil nebula", "butterfly nebula", "boomerang nebula", "rosette nebula", "trifid nebula", "omega nebula", "dumbbell nebula", "north america nebula", "pacman nebula", "bubble nebula", "heart nebula", "soul nebula", "messier 87=m87", "centaurus a", "cigar galaxy", "sunflower galaxy", "tadpole galaxy", "antennae galaxies", "hoag's object", "sculptor galaxy"] + wd("galaxy2", direct(318, 2488, 184348, 190438, 42372, 13632, 202265, 207436, 1054444), 8) + wplist("List_of_galaxies", "List_of_nebulae", has=r"galaxy|nebula|cloud|cluster|^(m|ngc|ic) ?\d|^[A-Z][a-z]+$")
    Q["A star"] = ["sun", "sirius", "polaris=north star", "betelgeuse", "rigel", "vega", "alpha centauri", "proxima centauri", "arcturus", "aldebaran", "antares", "canopus", "capella", "deneb", "altair", "spica", "pollux", "castor", "regulus", "procyon", "fomalhaut", "bellatrix", "mira", "algol", "achernar", "barnard's star", "tau ceti", "epsilon eridani", "vy canis majoris", "uy scuti", "eta carinae", "trappist-1", "kepler-452", "wolf 359", "sirius b", "alnilam", "alnitak", "mintaka", "saiph", "mizar", "alcor", "dubhe", "merak", "thuban", "acrux", "hadar", "shaula", "rasalhague", "alpheratz", "mirach", "schedar", "kochab", "albireo", "denebola", "alphard", "pleiades", "tabby's star", "stephenson 2-18", "r136a1"] + wd("star2", direct(523, 1153392, 5871, 6243, 101600, 1048372, 5898, 1142192, 50081), 15) + wplist("List_of_brightest_stars", "List_of_nearest_stars_and_brown_dwarfs", "List_of_largest_stars")
    Q["A space telescope or observatory"] = ["hubble", "james webb", "spitzer", "chandra", "kepler", "tess", "fermi", "gaia", "herschel", "planck", "wise=neowise", "euclid", "nancy grace roman=roman", "swift", "nustar", "xmm newton", "compton", "cobe", "wmap", "galex", "soho", "sdo", "iras", "arecibo", "very large array", "alma", "keck", "mauna kea", "palomar", "griffith observatory", "jodrell bank", "green bank", "fast", "vera rubin", "extremely large telescope", "giant magellan telescope", "thirty meter telescope", "gran telescopio canarias", "subaru", "gemini", "very large telescope", "event horizon telescope", "ligo", "ice cube", "yerkes", "lowell observatory", "mount wilson", "kitt peak", "royal observatory greenwich"] + wd("telescope", sub(148578), 3)
    Q["A space station or space mission"] = ["iss=international space station", "mir", "skylab", "tiangong", "salyut", "apollo 11", "apollo 13", "apollo 1", "artemis", "artemis 2", "gemini 4", "mercury 7", "vostok 1", "sputnik", "viking", "voyager", "pioneer", "mariner", "ranger", "surveyor", "lunar orbiter", "luna", "venera", "mars 2020", "inspiration4", "polaris dawn", "crew 1", "demo 2", "sts 1", "sts 51 l", "sts 107", "gateway=lunar gateway", "axiom 1", "shenzhou 5", "chang'e 4", "chandrayaan 3", "hope=emirates mars mission", "tianwen 1", "rosalind franklin rover", "dragonfly", "mars sample return", "almaz", "genesis", "deep impact", "stardust", "new frontiers", "discovery program", "constellation program", "space race"] + wd("mission", direct(2133344, 752783, 1378139), 8) + wd("station", sub(25956), 2)
    Q["An artificial satellite"] = ["sputnik", "explorer 1", "telstar", "landsat", "gps", "starlink", "hubble", "iss", "goes", "noaa", "iridium", "intelsat", "echo 1", "vanguard 1", "syncom", "molniya", "envisat", "terra", "aqua", "aura", "sentinel", "galileo", "glonass", "beidou", "tiros", "nimbus", "seasat", "jason", "icesat", "grace", "smap", "suomi npp", "cloudsat", "calipso", "aim", "oneweb", "kuiper", "sirius xm", "directv", "dish", "inmarsat", "globalstar", "orbcomm", "eutelsat", "ses", "astra", "viasat", "lageos", "cubesat"] + wd("satellite", direct(26540), 8) + wplist("List_of_Earth_observation_satellites", "List_of_communications_satellite_firsts")
    Q["A famous pilot or aviator"] = person(["Amelia Earhart", "Orville Wright", "Wilbur Wright", "Charles Lindbergh", "Chuck Yeager", "Red Baron=Manfred von Richthofen", "Howard Hughes", "Bessie Coleman", "Sully=Chesley Sullenberger", "Tuskegee Airmen", "Jimmy Doolittle", "Bob Hoover", "Jacqueline Cochran", "Antoine de Saint-Exupéry", "Glenn Curtiss", "Louis Blériot", "Igor Sikorsky", "Wiley Post", "Howard Hughes", "Douglas Bader", "Eddie Rickenbacker", "Pancho Barnes", "Beryl Markham", "Amy Johnson", "Jean Batten", "Harriet Quimby", "Steve Fossett", "Dick Rutan", "Jeana Yeager", "Neil Armstrong", "Tom Cruise", "Maverick", "Snoopy"] + wd("pilot", job(2095549), 15))
    Q["A part of an airplane"] = ["wing", "engine", "tail", "cockpit", "fuselage", "propeller", "landing gear=wheels", "rudder", "aileron", "flaps", "elevator", "slats", "spoiler", "jet engine", "cabin", "seat", "window", "door", "emergency exit", "nose", "nose cone", "black box=flight recorder", "yoke=control column", "throttle", "joystick", "instrument panel", "altimeter", "airspeed indicator", "artificial horizon=attitude indicator", "compass", "radar", "transponder", "autopilot", "winglet", "horizontal stabilizer", "vertical stabilizer=fin", "tail fin", "trim tab", "pitot tube", "fuel tank", "galley", "lavatory=bathroom", "overhead bin", "tray table", "seatbelt", "oxygen mask", "life vest", "slide=evacuation slide", "cargo hold", "apu", "nacelle", "pylon", "cowling", "strut", "spar", "rib", "stringer", "skin", "rivet", "fairing", "canopy", "ejection seat", "hud=heads up display", "radome", "antenna", "landing light", "strobe light", "navigation lights", "de icing boots", "thrust reverser", "speed brake", "canard", "empennage", "tailplane", "keel", "bulkhead", "flight deck", "pilot seat", "rudder pedals", "brakes", "tires", "airbrake", "fuel gauge", "propeller blade", "spinner", "exhaust", "intake", "turbine", "compressor", "fan blade", "afterburner"]
    Q["A part of a rocket or spacecraft"] = ["engine", "nozzle", "fuel tank", "oxidizer tank", "payload", "fairing=payload fairing", "nose cone", "fins", "booster", "solid rocket booster", "first stage", "second stage", "third stage", "upper stage", "capsule", "command module", "service module", "lunar module", "heat shield", "parachute", "launch escape system=escape tower", "interstage", "grid fins", "landing legs", "thrusters", "rcs=reaction control system", "gimbal", "turbopump", "combustion chamber", "injector", "igniter", "avionics", "guidance computer", "gyroscope", "solar panel=solar array", "antenna", "docking port", "airlock", "hatch", "window", "spacesuit", "life support", "batteries", "fuel cell", "radiator", "insulation", "thermal tiles", "payload bay", "robotic arm=canadarm", "rover", "lander", "orbiter", "probe", "star tracker", "attitude control", "propellant", "liquid oxygen=lox", "liquid hydrogen", "kerosene=rp-1", "methane", "hypergolic fuel", "flight termination system", "umbilical", "launch pad", "launch tower", "crawler", "mission control", "countdown", "telemetry", "abort system", "re entry vehicle", "ablative shield", "hull", "frame", "truss"]
    Q["An aviation or space word"] = ["altitude", "airspeed", "takeoff", "landing", "runway", "taxiway", "hangar", "cockpit", "pilot", "copilot", "flight attendant", "air traffic control=atc", "control tower", "mayday", "roger", "wilco", "over", "turbulence", "lift", "drag", "thrust", "weight", "pitch", "roll", "yaw", "stall", "spin", "bank", "glide", "cruise", "climb", "descent", "approach", "final approach", "go around", "touchdown", "flare", "crosswind", "headwind", "tailwind", "jet stream", "sonic boom", "mach", "supersonic", "hypersonic", "subsonic", "g force", "orbit", "trajectory", "escape velocity", "gravity", "weightlessness=zero gravity", "microgravity", "launch", "liftoff", "countdown", "blast off", "re entry", "splashdown", "docking", "spacewalk=eva", "payload", "apogee", "perigee", "low earth orbit=leo", "geostationary", "orbital velocity", "delta v", "thrust to weight", "specific impulse", "staging", "max q", "t minus", "abort", "houston", "houston we have a problem", "one small step", "astronaut", "cosmonaut", "taikonaut", "rocket", "satellite", "space", "aerospace", "aeronautics", "astronautics", "avionics", "fuselage", "airfoil", "bernoulli", "angle of attack", "flaps", "boarding pass", "jet lag", "red eye", "layover", "first class", "economy", "carry on", "gate", "terminal", "tarmac", "callsign", "squawk", "vfr", "ifr", "knots", "nautical mile", "flight level", "heading", "waypoint", "holding pattern", "black box", "autopilot", "contrail", "chemtrail", "airshow", "barrel roll", "loop", "dogfight", "ace", "wingman", "top gun"]
    Q["A planet or dwarf planet"] = {"reuse": "A planet or dwarf planet"}
    Q["A moon"] = {"reuse": "A moon in our solar system"}
    Q["A constellation"] = {"reuse": "A constellation"}
    Q["A NATO phonetic alphabet word"] = {"reuse": "A NATO phonetic alphabet word"}
    return Q

# ---------------- Datamuse ----------------
def dm(params, name):
    return json.loads(fetch("https://api.datamuse.com/words?" + urllib.parse.urlencode(params), "dm_" + name))
def freq(w):
    for t in w.get("tags", []):
        if t.startswith("f:"): return float(t[2:])
    return 0
WORD = re.compile(r"[a-z]+")
def words_by(params, name, minf=0.05):
    out = [w for w in dm({**params, "md": "f", "max": 1000}, name) if WORD.fullmatch(w["word"]) and freq(w) >= minf]
    return [w["word"] for w in sorted(out, key=lambda w: -freq(w))]

def english():
    Q = {}
    # every common word, with its parts of speech and how common it is
    lex = {}
    for c in "abcdefghijklmnopqrstuvwxyz":
        for w in dm({"sp": c + "*", "md": "pf", "max": 1000}, "lex_" + c):
            if WORD.fullmatch(w["word"]) and len(w["word"]) >= 3: lex[w["word"]] = (freq(w), [t for t in w.get("tags", []) if not t.startswith("f:")])
    common = sorted(lex, key=lambda w: -lex[w][0])
    # little grammar words Datamuse also tags as nouns or verbs ("for", "with", "and")
    small = set("""the and for with you that this have from they not but what all were when your can said there use each which she how their will other about out many then them these some her would make like him into time has look two more write see number way could people than first been call who its now find long down day did get come made may part over new also any after back just most much our own same very well even such here why does both few those every where while since until upon each either neither nor yet though although because whether unless whose whom whatever anything something nothing everything someone anyone everyone nobody himself herself itself myself yourself ourselves themselves among against along around about above below under between through during before behind beyond within without toward towards onto off per via than too only""".split())
    # words that are mainly this part of speech come first (they set the common, low-scoring end); then words that can also be one
    ok = lambda w: lex[w][0] >= 0.3 and w not in small and "prop" not in lex[w][1]
    pos = lambda tag: [w for w in common if ok(w) and lex[w][1][:1] == [tag]] + [w for w in common if ok(w) and tag in lex[w][1][1:]]
    Q["A noun"] = pos("n"); Q["A verb"] = pos("v"); Q["An adjective"] = pos("adj"); Q["An adverb"] = pos("adv")
    for word in ["happy", "big", "small", "sad", "good", "bad", "said", "fast", "smart", "angry", "funny", "scared", "beautiful", "cold", "nice"]:
        syn = [w["word"] for w in dm({"rel_syn": word, "max": 300}, "syn_" + word)]
        ml = [w["word"] for w in dm({"ml": word, "max": 300}, "ml_" + word)]
        Q["A word that means " + word] = [w for w in syn + ml if re.fullmatch(r"[a-z ]+", w) and w != word]
    for word in ["day", "light", "bee", "cake", "go", "blue", "door", "fun", "time", "king"]:
        Q["A word that rhymes with " + word] = [w for w in words_by({"rel_rhy": word}, "rhy_" + word, 0) if w != word]
    for c in "qxz": Q["A word that starts with " + c.upper()] = words_by({"sp": c + "*"}, "start_" + c, 0)
    Q["A word that ends in -ology"] = words_by({"sp": "*ology"}, "ology", 0)
    Q["A word that ends in -tion"] = words_by({"sp": "*tion"}, "tion", 0.1)
    # worked out from the word list: read the same backwards, and two words joined together
    Q["A palindrome"] = ["mom", "dad", "racecar", "level", "noon", "kayak", "civic", "radar", "wow", "madam", "refer", "rotor", "stats", "tenet", "pop", "eye", "sis", "bob", "anna", "hannah", "otto", "deed", "peep", "solos", "redder", "repaper", "reviver", "rotator", "deified", "malayalam", "tattarrattat"] + [w for w in common if w == w[::-1]]
    top = set(common[:15000]); comp = []
    for w in common[:30000]:
        for i in range(3, len(w) - 2):
            a, b = w[:i], w[i:]
            if a in top and b in top and len(b) >= 3 and lex[a][0] >= 5 and lex[b][0] >= 5: comp.append(w); break
    Q["A compound word"] = ["sunflower", "football", "basketball", "rainbow", "butterfly", "cupcake", "toothbrush", "snowman", "homework", "playground", "bedroom", "pancake", "popcorn", "skateboard", "airplane", "doghouse", "fireworks", "sandbox", "notebook", "lighthouse", "starfish", "jellyfish", "watermelon", "sunglasses", "earthquake", "grasshopper", "ladybug", "moonlight", "raincoat", "cowboy"] + comp
    homs = []
    for w in common[:700]:
        h = [x["word"] for x in dm({"rel_hom": w, "max": 20}, "hom_" + w) if WORD.fullmatch(x["word"])]
        if h: homs += [w] + h
    Q["A word that has a homophone (sounds like another word)"] = ["to", "too", "two", "there", "their", "they're", "your", "you're", "hear", "here", "see", "sea", "write", "right", "know", "no", "flower", "flour", "knight", "night", "bear", "bare", "pair", "pear", "mail", "male", "son", "sun", "weak", "week", "eight", "ate", "blue", "blew"] + homs
    Q["A famous novelist"] = person(["J.K. Rowling=jk rowling", "Stephen King", "Charles Dickens", "Jane Austen", "Mark Twain", "Ernest Hemingway", "George Orwell", "F. Scott Fitzgerald=fitzgerald", "Harper Lee", "J.R.R. Tolkien=tolkien", "Roald Dahl", "Rick Riordan", "Suzanne Collins", "Dr. Seuss=dr seuss", "C.S. Lewis=cs lewis", "Leo Tolstoy", "Agatha Christie", "John Steinbeck", "Toni Morrison", "Mary Shelley", "Edgar Allan Poe", "Victor Hugo", "Jules Verne", "Dan Brown", "John Green", "Jeff Kinney", "R.L. Stine=rl stine", "Dav Pilkey", "Judy Blume", "Beverly Cleary", "Louisa May Alcott"] + wd("novelist", job(6625963), 30))
    Q["A Shakespeare character"] = ["romeo", "juliet", "hamlet", "macbeth", "lady macbeth", "othello", "iago", "king lear", "puck", "oberon", "titania", "falstaff", "prospero", "ariel", "caliban", "shylock", "portia", "mercutio", "tybalt", "ophelia", "polonius", "horatio", "banquo", "desdemona", "bottom", "beatrice", "benedick", "viola", "malvolio", "rosalind", "brutus", "julius caesar", "mark antony", "cleopatra", "cordelia", "goneril", "regan", "edmund", "gloucester", "richard iii", "henry v", "lysander", "hermia", "helena", "demetrius", "nurse", "friar laurence", "the three witches=witches", "yorick", "gertrude", "claudius", "laertes", "rosencrantz", "guildenstern", "miranda", "ferdinand", "petruchio", "katherina=kate", "sebastian", "antonio", "orsino", "olivia", "feste", "touchstone", "jaques", "cassio", "emilia", "macduff", "duncan", "malcolm", "fleance", "cassius", "calpurnia", "kent", "fool", "hal=prince hal", "hotspur", "richard ii", "timon", "coriolanus", "titus", "aaron", "lavinia", "pericles", "imogen", "leontes", "hermione", "perdita", "autolycus"] + wd("shakechar", "?x wdt:P1441 ?w . ?w wdt:P50 wd:Q692 .", 1)
    Q["A Shakespeare play"] = {"reuse": "A Shakespeare play"}
    Q["A classic novel"] = {"reuse": "A classic novel"}
    Q["A famous poet"] = {"reuse": "A famous poet"}
    Q["A book genre"] = {"reuse": "A book genre"}
    Q["A punctuation mark"] = ["period=full stop", "comma", "question mark", "exclamation point=exclamation mark", "apostrophe", "quotation marks=quotes", "colon", "semicolon", "hyphen", "dash", "em dash", "en dash", "parentheses=brackets", "square brackets", "curly braces=braces", "ellipsis", "slash=forward slash", "backslash", "ampersand", "asterisk", "at sign", "hashtag=pound sign", "bullet point", "interrobang", "tilde", "underscore", "pipe", "caret", "single quotes", "angle brackets", "guillemets", "section sign", "pilcrow", "dagger", "prime", "virgule", "solidus", "obelus", "inverted question mark"]
    Q["A part of speech or grammar word"] = ["noun", "verb", "adjective", "adverb", "pronoun", "preposition", "conjunction", "interjection", "article", "determiner", "subject", "predicate", "object", "direct object", "indirect object", "clause", "phrase", "sentence", "paragraph", "tense", "past tense", "present tense", "future tense", "plural", "singular", "possessive", "contraction", "prefix", "suffix", "root", "syllable", "vowel", "consonant", "proper noun", "common noun", "abstract noun", "collective noun", "compound noun", "action verb", "linking verb", "helping verb", "auxiliary verb", "modal verb", "infinitive", "gerund", "participle", "past participle", "present participle", "active voice", "passive voice", "subjunctive", "imperative", "indicative", "conditional", "comparative", "superlative", "independent clause", "dependent clause", "subordinate clause", "relative clause", "run on sentence", "fragment", "comma splice", "dangling modifier", "modifier", "appositive", "antecedent", "agreement", "conjugation", "declension", "inflection", "morpheme", "phoneme", "grapheme", "digraph", "diphthong", "homonym", "homophone", "homograph", "synonym", "antonym", "acronym", "abbreviation", "capitalization", "punctuation", "syntax", "semantics", "grammar", "spelling", "vocabulary", "idiom", "slang", "jargon", "dialect", "accent", "etymology", "lexicon", "thesaurus", "dictionary", "article a", "first person", "second person", "third person"]
    Q["A literary device"] = ["simile", "metaphor", "alliteration", "onomatopoeia", "personification", "hyperbole", "irony", "foreshadowing", "flashback", "symbolism", "imagery", "rhyme", "rhythm", "repetition", "oxymoron", "pun", "allusion", "idiom", "assonance", "consonance", "euphemism", "paradox", "satire", "sarcasm", "analogy", "anaphora", "apostrophe", "cliffhanger", "dialogue", "mood", "tone", "theme", "plot", "setting", "characterization", "point of view", "narrator", "unreliable narrator", "conflict", "climax", "resolution", "exposition", "rising action", "falling action", "protagonist", "antagonist", "foil", "motif", "allegory", "anecdote", "archetype", "chiasmus", "dramatic irony", "situational irony", "verbal irony", "enjambment", "epigraph", "epiphany", "euphony", "cacophony", "juxtaposition", "litotes", "malapropism", "metonymy", "synecdoche", "understatement", "zeugma", "red herring", "chekhov's gun", "deus ex machina", "in medias res", "stream of consciousness", "frame story", "tragic flaw=hamartia", "catharsis", "soliloquy", "monologue", "aside", "parody", "pathos", "ethos", "logos", "rhetorical question", "tautology", "spoonerism", "anthropomorphism", "polysyndeton", "asyndeton", "hypophora", "kenning", "meter", "iambic pentameter", "free verse", "blank verse", "stanza", "couplet", "refrain", "trope", "cliche", "mcguffin", "plot twist", "suspense", "tension", "persona", "voice", "diction", "syntax", "bildungsroman", "epistolary"]
    Q["A poetic form"] = ["haiku", "sonnet", "limerick", "acrostic", "free verse", "ballad", "ode", "elegy", "epic", "villanelle", "cinquain", "couplet", "tanka", "sestina", "blank verse", "concrete poem=shape poem", "diamante", "lyric", "narrative poem", "prose poem", "ghazal", "rondeau", "triolet", "pantoum", "terza rima", "quatrain", "tercet", "epigram", "epitaph", "clerihew", "senryu", "renga", "rhyme royal", "ottava rima", "spenserian stanza", "petrarchan sonnet", "shakespearean sonnet", "dramatic monologue", "pastoral", "aubade", "found poem", "golden shovel", "list poem", "cento", "slam poetry", "spoken word", "nursery rhyme", "rap", "hymn", "psalm", "chant", "ballade", "dizain", "fib", "etheree", "nonet", "rondel", "kyrielle", "skeltonic", "doggerel", "light verse", "palinode", "ekphrasis", "georgic", "idyll", "lament", "dirge", "eclogue"] + wd("poeticform", sub(89522629), 1)
    Q["A collective noun for animals"] = ["pride=pride of lions", "pack=pack of wolves", "herd", "flock", "school=school of fish", "swarm", "murder=murder of crows", "gaggle=gaggle of geese", "colony", "pod=pod of whales", "litter", "troop", "parliament=parliament of owls", "crash=crash of rhinos", "tower=tower of giraffes", "army=army of ants", "hive", "nest", "brood", "clutch", "drove", "team", "kindle=kindle of kittens", "clowder", "leap=leap of leopards", "ambush=ambush of tigers", "streak=streak of tigers", "bloat=bloat of hippos", "dazzle=dazzle of zebras", "business=business of ferrets", "unkindness=unkindness of ravens", "exaltation=exaltation of larks", "charm=charm of finches", "murmuration=murmuration of starlings", "skulk=skulk of foxes", "sleuth=sleuth of bears", "sloth", "band=band of gorillas", "shrewdness=shrewdness of apes", "conspiracy=conspiracy of lemurs", "mob=mob of kangaroos", "caravan=caravan of camels", "gang", "cackle=cackle of hyenas", "smack=smack of jellyfish", "bale=bale of turtles", "knot=knot of toads", "army of frogs", "rhumba=rhumba of rattlesnakes", "den", "coalition=coalition of cheetahs", "obstinacy=obstinacy of buffalo", "memory=memory of elephants", "parade=parade of elephants", "flamboyance=flamboyance of flamingos", "waddle=waddle of penguins", "raft=raft of otters", "romp", "prickle=prickle of porcupines", "scurry=scurry of squirrels", "colony of rabbits", "warren", "kettle=kettle of hawks", "convocation=convocation of eagles", "wake=wake of vultures", "siege=siege of herons", "murder", "covey", "bevy", "rafter=rafter of turkeys", "sounder=sounder of pigs", "trip=trip of goats", "string=string of horses", "yoke=yoke of oxen", "cast=cast of falcons", "watch=watch of nightingales", "descent=descent of woodpeckers", "pandemonium=pandemonium of parrots", "chattering=chattering of chicks", "army of caterpillars", "cloud=cloud of bats", "intrusion=intrusion of cockroaches", "plague=plague of locusts", "grist=grist of bees", "business of flies", "shiver=shiver of sharks", "fever=fever of stingrays", "float=float of crocodiles", "lounge=lounge of lizards", "quiver=quiver of cobras"]
    Q["A word with a silent letter"] = ["knife", "knee", "know", "knock", "knight", "knot", "knit", "knuckle", "gnome", "gnaw", "gnat", "sign", "design", "foreign", "write", "wrong", "wrist", "wrap", "wreck", "wrench", "wrestle", "writer", "who", "whole", "answer", "sword", "two", "listen", "castle", "whistle", "fasten", "often", "christmas", "thumb", "lamb", "comb", "climb", "bomb", "tomb", "plumber", "crumb", "doubt", "debt", "subtle", "hour", "honest", "honor", "heir", "ghost", "rhyme", "rhythm", "island", "aisle", "calm", "palm", "half", "talk", "walk", "chalk", "salmon", "could", "should", "would", "psychology", "pneumonia", "receipt", "column", "autumn", "hymn", "solemn", "condemn", "scissors", "science", "muscle", "scene", "wednesday", "handsome", "sandwich", "build", "guest", "guitar", "guard", "biscuit", "colleague", "tongue", "league", "vague", "ballet", "debris", "rendezvous", "light", "night", "high", "though", "through", "daughter", "eight", "weigh", "dough", "mortgage", "gnarly", "campaign", "cupboard", "raspberry", "february", "yacht", "pterodactyl"]
    return Q

THEMES = {"minecraft": minecraft, "chemistry": chemistry, "aerospace": aerospace, "english": english}
os.makedirs("themes", exist_ok=True)
for name, f in THEMES.items():
    if ONLY and name not in ONLY: continue
    print("==", name)
    out = {q: (v if isinstance(v, dict) else uniq(v)) for q, v in f().items()}
    for q, v in out.items(): print("  %5s  %s" % (v["reuse"][:5] if isinstance(v, dict) else len(v), q))
    json.dump(out, open("themes/%s.json" % name, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
