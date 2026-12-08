"""Sprawdzanie wpisanej nazwy rytmu.

Akceptuje nazwy polskie i angielskie, skróty (AF, VT, SVT…), cyfry rzymskie,
brak polskich znaków i drobne literówki. Gdy odpowiedź jest „prawie dobra”,
zwraca podpowiedź zamiast samego „źle”.
"""
import re
import unicodedata
from dataclasses import dataclass

# reguły dla każdego rytmu (sprawdzane na tekście po normalize())
RULES = {
    "nsr": [r"^(prawidlowy |normalny |miarowy )?rytm zatokowy( prawidlowy| miarowy| normalny| fizjologiczny)?$", r"^(nsr|sr|rzp|rz)$", r"^(normal )?sinus rhythm$"],
    "sbrady": [r"bradykardi\w* zatokow|zatokow\w* bradykardi|rytm zatokowy wolny", r"^(sb|sinus bradycardia|sinus brady)$"],
    "stachy": [r"(tachykardi|czestoskurcz)\w* zatokow|zatokow\w* (tachykardi|czestoskurcz)", r"^(st|sinus tachycardia|sinus tachy)$"],
    "sarr": [r"(niemiarowosc|arytmi\\w*) (zatokow|oddechow)|zatokow\\w* (niemiarowosc|arytmi)|oddechow\\w* (niemiarowosc|arytmi)", r"^sinus arrhythmia$"],
    "af": [r"migotani\w* przedsionk", r"^(af|afib|a fib|mp|fa|atrial fibrillation)$"],
    "afl": [r"trzepotani\w* przedsionk", r"^(afl|aflutter|a flutter|atrial flutter|tp)$"],
    "svt": [r"(czestoskurcz|tachykardi)\w* nadkomorow|nadkomorow\w* (czestoskurcz|tachykardi)", r"^(svt|psvt|avnrt|avrt|supraventricular tachycardia)$", r"wezlowy nawrotny|nawrotny wezlowy"],
    "avb1": [r"blok.*\b1\b.*stop|blok.*stop\w* 1\b", r"^(avb ?1|1 ?avb|av ?1|1st degree( av)? block|first degree( av)? block)$"],
    "mob1": [r"wenckebach|wenkebach", r"mobitz ?1\b", r"blok.*\b2\b.*typ ?1\b|blok.*typ ?1\b.*\b2\b", r"avb ?2 ?typ ?1"],
    "mob2": [r"mobitz ?2\b", r"blok.*\b2\b.*typ ?2\b|blok.*typ ?2\b.*\b2\b", r"avb ?2 ?typ ?2"],
    "avb3": [r"blok.*\b3\b.*stop|blok.*stop\w* 3\b", r"calkowit\w* blok|blok\w* (av |przedsionkowo komorowy )?calkowit", r"^(avb ?3|3 ?avb|chb|complete heart block|third degree( av)? block)$"],
    "vt": [r"(czestoskurcz|tachykardi)\w* komorow(?!.*polimorf)", r"^(vt|vtach|v tach|mvt|ventricular tachycardia)$"],
    "vf": [r"migotani\w* komor", r"^(vf|vfib|v fib|ventricular fibrillation)$"],
    "tdp": [r"torsad|torsed|pointes|polimorf|skretn", r"^tdp$"],
    "pvc": [r"(dodatkow|przedwczesn)\w* (pobudzeni|skurcz)\w* komorow|komorow\w* (pobudzeni|skurcz)\w* (dodatkow|przedwczesn)|(pobudzeni|skurcz)\w* (dodatkow|przedwczesn)\w* komorow", r"ekstrasystol\w* komorow|komorow\w* ekstrasystol", r"^(pvc|pvcs|ves|vpb|vpc|pvb|vebs?)$"],
    "bigem": [r"bigemin"],
    "junc": [r"rytm\w* (wezlow|z lacza|lacza)|wezlow\w* rytm", r"^(junctional( rhythm)?|jr)$", r"rytm\w* zastepcz\w* wezlow"],
    "paced": [r"stymul|rozrusznik|paced|pacing|pacemaker"],
    "asys": [r"asystol|asystole|^asys$"],
    "stemi_inf": [r"(zawal|stemi|mi|uniesieni\w* st)\w*.*(sciany |scian )?doln|doln\w* (sciany |scian )?(zawal|stemi)|^(inferior|iwmi)( stemi| mi)?$"],
    "stemi_ant": [r"(zawal|stemi|mi|uniesieni\w* st)\w*.*(sciany |scian )?przedni|przedni\w* (sciany |scian )?(zawal|stemi)|^(anterior|awmi)( stemi| mi)?$"],
    "stemi_lat": [r"(zawal|stemi|mi|uniesieni\w* st)\w*.*(sciany |scian )?boczn|boczn\w* (sciany |scian )?(zawal|stemi)|^(lateral)( stemi| mi)?$"],
    "lbbb": [r"blok\w* lewej odnogi|lewej odnogi|^lbbb$|left bundle"],
    "rbbb": [r"blok\w* prawej odnogi|prawej odnogi|^rbbb$|right bundle"],
    "hyperk": [r"hiperkaliemi|hyperkal|hiperpotasemi|wysoki potas"],
    "wpw": [r"\bwpw\b|wolff|preekscytac|pre ?excitation|fala delta"],
    "nstemi": [r"nstemi|nste ?acs|zawal bez uniesieni|obnizeni\w* (odcinka )?st|niedokrwieni|ischemi|ischaemi|st depression"],
    "brugada": [r"brugad"],
    "lqt": [r"wydluzon\w* (odstep\w* )?qt|dlug\w* (odstep\w* )?qt|long ?qt|^lqts?$|qt wydluz|qtc"],
    "pe": [r"zator|s1 ?q3 ?t3|pulmonary embol|^pe$|przeciazeni\w* prawej komory|^ze$"],
    "perik": [r"zapaleni\w* osierdzi|osierdzi|perikardit|pericardit"],
    "hypoth": [r"hipoterm|hypotherm|osborn|fala j\b|j wave|wychlodz"],
    "digox": [r"digoksyn|digoxin|naparstnic|salvador|dalego|niecko"],
    "nsr_inf": [r"rytm zatokowy|^(nsr|sr|rz)$|sinus rhythm|norma (dla wieku|u niemowl)"],
    "stachy_inf": [r"(tachykardi|czestoskurcz)\w* zatokow|zatokow\w* (tachykardi|czestoskurcz)|^(st|sinus tachycardia)$"],
    "svt_inf": [r"(czestoskurcz|tachykardi)\w* nadkomorow|nadkomorow\w* (czestoskurcz|tachykardi)|^(svt|psvt|avrt)$"],
    "brady_neo": [r"bradykardi"],
}
RULES = {k: [re.compile(p) for p in v] for k, v in RULES.items()}

# wzorcowe nazwy do łapania literówek
CANON = {
    "nsr": [
        "rytm zatokowy prawidlowy",
        "rytm zatokowy",
        "normal sinus rhythm"
    ],
    "sbrady": [
        "bradykardia zatokowa",
        "sinus bradycardia"
    ],
    "stachy": [
        "tachykardia zatokowa",
        "czestoskurcz zatokowy",
        "sinus tachycardia"
    ],
    "sarr": [
        "niemiarowosc zatokowa",
        "arytmia zatokowa",
        "niemiarowosc oddechowa",
        "sinus arrhythmia"
    ],
    "af": [
        "migotanie przedsionkow",
        "atrial fibrillation"
    ],
    "afl": [
        "trzepotanie przedsionkow",
        "atrial flutter"
    ],
    "svt": [
        "czestoskurcz nadkomorowy",
        "tachykardia nadkomorowa",
        "supraventricular tachycardia"
    ],
    "avb1": [
        "blok av 1 stopnia",
        "blok przedsionkowo komorowy 1 stopnia",
        "first degree av block"
    ],
    "mob1": [
        "blok av 2 stopnia typ 1",
        "wenckebach",
        "mobitz 1"
    ],
    "mob2": [
        "blok av 2 stopnia typ 2",
        "mobitz 2"
    ],
    "avb3": [
        "blok av 3 stopnia",
        "calkowity blok przedsionkowo komorowy",
        "complete heart block"
    ],
    "vt": [
        "czestoskurcz komorowy",
        "tachykardia komorowa",
        "ventricular tachycardia"
    ],
    "vf": [
        "migotanie komor",
        "ventricular fibrillation"
    ],
    "tdp": [
        "torsades de pointes",
        "czestoskurcz komorowy polimorficzny"
    ],
    "pvc": [
        "dodatkowe pobudzenia komorowe",
        "przedwczesne pobudzenia komorowe",
        "premature ventricular contractions"
    ],
    "bigem": [
        "bigeminia komorowa",
        "ventricular bigeminy"
    ],
    "junc": [
        "rytm wezlowy",
        "rytm z lacza av",
        "junctional rhythm"
    ],
    "paced": [
        "rytm stymulatora",
        "rytm ze stymulatora",
        "paced rhythm"
    ],
    "asys": [
        "asystolia",
        "asystole"
    ],
    "stemi_inf": [
        "zawal sciany dolnej",
        "inferior stemi"
    ],
    "stemi_ant": [
        "zawal sciany przedniej",
        "anterior stemi"
    ],
    "stemi_lat": [
        "zawal sciany bocznej",
        "lateral stemi"
    ],
    "lbbb": [
        "blok lewej odnogi",
        "left bundle branch block"
    ],
    "rbbb": [
        "blok prawej odnogi",
        "right bundle branch block"
    ],
    "hyperk": [
        "hiperkaliemia",
        "hyperkalaemia"
    ],
    "wpw": [
        "zespol wpw",
        "preekscytacja"
    ],
    "nstemi": ["niedokrwienie", "obnizenie st", "nstemi", "zawal bez uniesienia st"],
    "brugada": ["zespol brugadow", "brugada"],
    "lqt": ["wydluzony odstep qt", "dlugi qt", "long qt"],
    "pe": ["zatorowosc plucna", "zator tetnicy plucnej", "s1q3t3"],
    "perik": ["zapalenie osierdzia", "pericarditis"],
    "hypoth": ["hipotermia", "fala osborna", "hypothermia"],
    "digox": ["dzialanie digoksyny", "digoksyna", "digoxin effect"],
    "nsr_inf": ["rytm zatokowy u niemowlecia", "rytm zatokowy"],
    "stachy_inf": ["tachykardia zatokowa", "sinus tachycardia"],
    "svt_inf": ["czestoskurcz nadkomorowy", "svt"],
    "brady_neo": ["bradykardia u noworodka", "bradykardia"]
}

# odpowiedzi w dobrym kierunku: (wzorzec albo rytm, który pasuje, rytmy których dotyczy, wiadomość)
NEAR = [
    (re.compile(r"(tachykardi|czestoskurcz)\w* zatokow|^tachykardia$"), None, {"nsr_inf"}, "U dorosłego to byłaby tachykardia, ale u niemowlęcia 110–160/min to norma. To rytm zatokowy prawidłowy dla wieku."),
    (re.compile(r"nadkomorow|^svt$"), None, {"stachy_inf"}, "Uważaj: są załamki P, a częstość się zmienia i nie przekracza 220/min. To raczej tachykardia zatokowa."),
    (re.compile(r"zatokow"), None, {"svt_inf"}, "Ponad 220/min, bez P i bez zmienności – to nie jest rytm zatokowy."),
    (re.compile(r"^(blok( av)?|blok przedsionkowo komorowy|av block|avb)$"), None, {'mob1', 'avb3', 'avb1', 'mob2'}, "Dobry kierunek, to blok AV. Którego stopnia?"),
    (re.compile(r"blok.*\b2\b|^mobitz$|av ?2$|avb ?2$"), None, {'mob1', 'mob2'}, "Blok II stopnia się zgadza. Typ I (Wenckebach) czy typ II (Mobitz)?"),
    (re.compile(r"^(bradykardia|bradyarytmia)$"), None, {'avb3', 'junc', 'sbrady'}, "Wolno, to prawda. Skąd pochodzi ten rytm?"),
    (re.compile(r"^(tachykardia|czestoskurcz|tachyarytmia)$"), None, {'svt', 'tdp', 'afl', 'vt', 'stachy'}, "Szybko, zgadza się. Doprecyzuj, skąd pochodzi rytm."),
    (re.compile(r"^migotanie$"), None, {'af', 'vf'}, "Migotanie, tak. Ale czego?"),
    (re.compile(r"^trzepotanie$"), None, {'afl'}, "Trzepotanie, tak. Ale czego?"),
    (re.compile(r"^(niemiarowosc|arytmia)$"), None, {'af', 'sarr'}, "Niemiarowo, zgadza się. Jaki to rytm?"),
    (None, "vt", {'tdp'}, "To częstoskurcz komorowy, ale szczególny. Jak nazywa się ta postać?"),
    (None, "pvc", {'bigem'}, "Tak, to pobudzenia komorowe. Zwróć uwagę, jak regularnie się pojawiają."),
    (None, "bigem", {'pvc'}, "Pobudzenia komorowe się zgadzają, ale nie występują co drugie."),
    (None, "nsr", {'sarr'}, "Rytm jest zatokowy, ale przyjrzyj się odstępom RR."),
    (None, "nsr", {'avb1'}, "Rytm jest zatokowy, ale zmierz odstęp PR."),
    (None, "nsr", {'stachy', 'sbrady'}, "Rytm jest zatokowy. A częstość?"),
    (None, "svt", {'afl'}, "Blisko, to rytm nadkomorowy. Przyjrzyj się linii między zespołami."),
    (re.compile(r"^(zawal|stemi|ostry zawal|zawal serca|zawal z uniesieniem st|uniesienie st|oz w|ozw)$"), None, {'stemi_inf', 'stemi_lat', 'stemi_ant'}, "Zawał z uniesieniem ST, tak. Której ściany? Sprawdź, w których odprowadzeniach jest uniesienie."),
    (re.compile(r"^(blok odnogi|blok odnogi peczka hisa|bbb)$"), None, {'lbbb', 'rbbb'}, "Blok odnogi, tak. Której? Spójrz na V1."),
    (None, "nsr", {'stemi_inf', 'lbbb', 'hyperk', 'stemi_lat', 'rbbb', 'stemi_ant', 'wpw', 'nstemi', 'brugada', 'lqt', 'perik', 'digox', 'pe'}, "Rytm jest zatokowy, ale coś jeszcze jest nie tak. Otwórz 12 odprowadzeń."),
]


def normalize(text: str) -> str:
    n = text.lower().replace("ł", "l")
    n = unicodedata.normalize("NFD", n)
    n = "".join(ch for ch in n if not unicodedata.combining(ch))
    n = re.sub(r"[^a-z0-9]+", " ", n)
    n = re.sub(r"\b(pierwszego|pierwszy|1go|1st|first)\b", "1", n)
    n = re.sub(r"\b(drugiego|drugi|2go|second)\b", "2", n)
    n = re.sub(r"\b(trzeciego|trzeci|3go|third)\b", "3", n)
    n = re.sub(r"\btypu\b", "typ", n)
    n = re.sub(r"\bstopien\b", "stopnia", n)
    n = re.sub(r"\biii\b", "3", n)
    n = re.sub(r"\bii\b", "2", n)
    if re.search(r"blok|mobitz|typ|stop|avb", n):
        n = re.sub(r"\bi\b", "1", n)
    return re.sub(r"\s+", " ", n).strip()


def levenshtein(a: str, b: str) -> int:
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


@dataclass
class Verdict:
    kind: str  # ok | near | bad | unknown | empty
    message: str = ""
    other: str = ""  # slug rytmu, który ktoś wpisał zamiast właściwego
    typo: bool = False


def rule_hits(n: str, aliases: dict) -> list:
    hits = [slug for slug, pats in RULES.items() if any(p.search(n) for p in pats)]
    hits += [slug for slug, names in aliases.items() if n in names and slug not in hits]
    return hits


def judge(answer: str, slug: str, aliases: dict | None = None) -> Verdict:
    """Ocena odpowiedzi `answer` dla rytmu `slug`.

    `aliases`: {slug: {znormalizowana nazwa, ...}} z pola „dodatkowe akceptowane nazwy” w panelu.
    """
    aliases = aliases or {}
    n = normalize(answer)
    if not n:
        return Verdict("empty")
    hits, typo = rule_hits(n, aliases), False
    if not hits:
        best, best_d = None, 99
        for s, names in CANON.items():
            for c in list(names) + list(aliases.get(s, ())):
                d = levenshtein(n, c)
                if d < best_d:
                    best, best_d = s, d
        limit = 3 if len(n) > 14 else 2 if len(n) > 8 else 1 if len(n) > 5 else 0
        if best and best_d <= limit:
            hits, typo = [best], best_d > 0
    if slug in hits:
        return Verdict("ok", typo=typo)
    for pattern, hit, ids, msg in NEAR:
        if slug in ids and ((pattern and pattern.search(n)) or (hit and hit in hits)):
            return Verdict("near", message=msg)
    if hits:
        return Verdict("bad", other=hits[0])
    return Verdict("unknown")
