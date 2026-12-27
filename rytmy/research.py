"""Moduł badań: rekrutacja i zgoda, losowy przydział do grup, test wstępny i końcowy, SUS, aktywność,
panel kierownika badania ze statystyką, raport do druku i eksport danych (pseudonimizowany)."""
import json
import random
import secrets
import string
from datetime import timedelta

from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.db import IntegrityError, transaction
from django.http import Http404, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.utils.html import escape
from django.views.decorators.http import require_POST

from . import stats as S
from .access import admin_required
from .matching import judge, normalize
from .models import Activity, Assessment, Rhythm, Study, Subject, SusResponse
from .research_items import CONSENT, FORMS, SUS

ACT_KINDS = {"quiz", "exam", "train", "capno", "flash", "scn", "osce", "sbar", "triage", "challenge", "case", "tele"}
ACT_LABEL = {"quiz": "Quiz", "exam": "Egzamin", "train": "Trening", "capno": "Kapnografia", "flash": "Fiszki", "scn": "Scenariusze",
             "osce": "OSCE", "sbar": "SBAR", "triage": "Segregacja", "challenge": "Wyzwanie", "case": "Przypadek", "tele": "Teletransmisja"}
GROUP_NAME = dict(Subject.GROUPS)


def _code():
    alphabet = string.ascii_uppercase.replace("O", "").replace("I", "") + "23456789"
    while True:
        c = "".join(secrets.choice(alphabet) for _ in range(6))
        if not Study.objects.filter(code=c).exists():
            return c


def _assign(study, idx):
    """Randomizacja blokowa (bloki po 4) z ziarnem zależnym od badania – powtarzalna, nieprzewidywalna dla uczestników."""
    if study.design == Study.Design.SINGLE:
        group = "I"
    else:
        block = ["I", "I", "K", "K"]
        random.Random(f"{study.code}-{study.id}-g{idx // 4}").shuffle(block)
        group = block[idx % 4]
    forms = ["AB", "BA", "AB", "BA"]
    random.Random(f"{study.code}-{study.id}-f{idx // 4}").shuffle(forms)
    return group, forms[idx % 4]


def _subject(request, study):
    return Subject.objects.filter(study=study, user=request.user).first() if request.user.is_authenticated else None


def active_subject(request):
    """Uczestnik, którego aktywność teraz liczymy: po teście wstępnym, przed końcowym."""
    if not request.user.is_authenticated:
        return None
    return (Subject.objects.filter(user=request.user, study__demo=False, tests__phase="pre")
            .exclude(tests__phase="post").order_by("-created").first())


# ---------- analiza ----------

def _pct(a, n):
    return 100 * a / n if n else 0.0


def analyze(study):
    subs = list(study.subjects.prefetch_related("tests").select_related("sus"))
    act = {}
    for a in Activity.objects.filter(subject__study=study).values("subject_id", "kind"):
        act.setdefault(a["subject_id"], {}).setdefault(a["kind"], 0)
        act[a["subject_id"]][a["kind"]] += 1
    rows, flow = [], {g: {"n": 0, "pre": 0, "post": 0, "sus": 0} for g, _ in Subject.GROUPS}
    for s in subs:
        t = {x.phase: x for x in s.tests.all()}
        f = flow[s.group]
        f["n"] += 1
        f["pre"] += "pre" in t
        f["post"] += "pre" in t and "post" in t
        sus = getattr(s, "sus", None) if hasattr(s, "sus") else None
        f["sus"] += sus is not None
        r = {"s": s, "pid": s.pid, "group": s.group, "forms": s.forms, "year": s.year, "prior": s.prior,
             "act": sum(act.get(s.id, {}).values()), "act_by": act.get(s.id, {}), "sus": sus.score if sus else None}
        for ph in ("pre", "post"):
            x = t.get(ph)
            r[ph] = x
            r[ph + "_ecg"] = _pct(x.ecg, x.ecg_total) if x else None
            r[ph + "_als"] = _pct(x.als, x.als_total) if x else None
            r[ph + "_tot"] = _pct(x.ecg + x.als, x.ecg_total + x.als_total) if x else None
            r[ph + "_sec"] = x.seconds if x else None
        r["complete"] = bool(t.get("pre") and t.get("post"))
        for k in ("ecg", "als", "tot"):
            r["gain_" + k] = r["post_" + k] - r["pre_" + k] if r["complete"] else None
        rows.append(r)
    done = [r for r in rows if r["complete"]]
    groups = ["I", "K"] if study.design == Study.Design.RCT else ["I"]
    outcomes = []
    for k, label in (("tot", "Wynik łączny"), ("ecg", "Rozpoznawanie rytmów (EKG)"), ("als", "Wiedza o ALS")):
        o = {"key": k, "label": label, "groups": []}
        for g in groups:
            gr = [r for r in done if r["group"] == g]
            pre, post = [r["pre_" + k] for r in gr], [r["post_" + k] for r in gr]
            gains = [b - a for a, b in zip(pre, post)]
            o["groups"].append({"g": g, "name": GROUP_NAME[g], "n": len(gr), "pre": S.describe(pre), "post": S.describe(post),
                                "pre_ci": S.ci_mean(pre), "post_ci": S.ci_mean(post), "gain": S.describe(gains),
                                "paired": S.paired_t(pre, post), "wilcoxon": S.wilcoxon(pre, post), "gains": gains})
        if len(groups) == 2:
            gi = [r for r in done if r["group"] == "I"]
            gk = [r for r in done if r["group"] == "K"]
            o["welch"] = S.welch_t([r["gain_" + k] for r in gi], [r["gain_" + k] for r in gk])
            o["mw"] = S.mann_whitney([r["gain_" + k] for r in gi], [r["gain_" + k] for r in gk])
            o["ancova"] = S.ancova([r["pre_" + k] for r in done], [r["post_" + k] for r in done], [1 if r["group"] == "I" else 0 for r in done])
        outcomes.append(o)
    base = None
    if len(groups) == 2:
        pre_i = [r["pre_tot"] for r in rows if r["group"] == "I" and r["pre"]]
        pre_k = [r["pre_tot"] for r in rows if r["group"] == "K" and r["pre"]]
        base = S.welch_t(pre_i, pre_k)
    gi = [r for r in done if r["group"] == "I"]
    corr = S.spearman([r["act"] for r in gi], [r["gain_tot"] for r in gi]) if len(gi) >= 5 else None
    sus = [r["sus"] for r in rows if r["sus"] is not None and r["group"] == "I"]
    sus_d = S.describe(sus)
    kinds = {}
    for r in gi:
        for k, v in r["act_by"].items():
            kinds[k] = kinds.get(k, 0) + v
    return {"rows": rows, "done": done, "flow": flow, "groups": groups, "outcomes": outcomes, "baseline": base, "corr": corr,
            "sus": sus_d, "sus_label": S.sus_label(sus_d.get("mean")), "act": S.describe([r["act"] for r in gi]),
            "kinds": sorted(((ACT_LABEL.get(k, k), v) for k, v in kinds.items()), key=lambda x: -x[1]),
            "n_ss": S.sample_size(.5), "n_ss_paired": S.sample_size(.5, paired=True)}


# ---------- analiza pozycji testu ----------

def _flag(p, r):
    notes = []
    if p < .2:
        notes.append("bardzo trudne")
    elif p > .9:
        notes.append("bardzo łatwe")
    if r is not None and r < 0:
        notes.append("różnicuje odwrotnie – sprawdź treść i klucz odpowiedzi")
    elif r is not None and r < .2:
        notes.append("słabo różnicuje")
    lvl = "bad" if r is not None and r < 0 else "warn" if notes else ""
    return lvl, "; ".join(notes)


def kr20_label(v):
    if v is None:
        return "–"
    return "dobra" if v >= .8 else "akceptowalna" if v >= .7 else "wątpliwa" if v >= .6 else "niska"


def item_analysis(study):
    """Trudność i moc różnicująca każdej pozycji oraz rzetelność (KR-20), osobno dla wersji A i B.
    Liczone na teście wstępnym (przed nauką), żeby efekt interwencji nie zawyżał wyników."""
    names = dict(Rhythm.objects.values_list("slug", "name"))
    tests = list(Assessment.objects.filter(subject__study=study).values("phase", "form", "details"))
    out = []
    for form, (ecg, als) in FORMS.items():
        pre = [t["details"] for t in tests if t["form"] == form and t["phase"] == "pre" and len((t["details"] or {}).get("ecg_ok", [])) == len(ecg)
               and len(t["details"].get("als_ok", [])) == len(als)]
        post = [t["details"] for t in tests if t["form"] == form and t["phase"] == "post" and len((t["details"] or {}).get("ecg_ok", [])) == len(ecg)
                and len(t["details"].get("als_ok", [])) == len(als)]
        m = [[int(bool(x)) for x in d["ecg_ok"]] + [int(bool(x)) for x in d["als_ok"]] for d in pre]
        mp = [[int(bool(x)) for x in d["ecg_ok"]] + [int(bool(x)) for x in d["als_ok"]] for d in post]
        st = S.item_stats(m) if m else []
        items = []
        labels = [("EKG", names.get(s, s)) for s in ecg] + [("ALS", q) for q, _, _ in als]
        for i, (sec, lab) in enumerate(labels):
            p = st[i]["p"] if st else None
            r = st[i]["r"] if st else None
            lvl, note = _flag(p, r) if p is not None else ("", "")
            items.append({"no": i + 1 if i < len(ecg) else i + 1 - len(ecg), "sec": sec, "label": lab, "p": p, "r": r,
                          "p_post": sum(x[i] for x in mp) / len(mp) if mp else None, "lvl": lvl, "note": note})
        k_all, k_e, k_a = S.kr20(m), S.kr20([x[:len(ecg)] for x in m]), S.kr20([x[len(ecg):] for x in m])
        out.append({"form": form, "n": len(m), "n_post": len(mp), "items": items,
                    "kr20": k_all, "kr20_label": kr20_label(k_all), "kr20_ecg": k_e, "kr20_als": k_a,
                    "flagged": sum(1 for x in items if x["lvl"])})
    return out


# ---------- schemat przepływu uczestników (CONSORT) ----------

def consort_svg(study, r):
    fl, rct = r["flow"], study.design == Study.Design.RCT
    groups = ["I", "K"] if rct else ["I"]
    W = 660 if rct else 400
    bw, bh = (290 if rct else 340), 46
    xs = {"I": 20, "K": W - 20 - bw} if rct else {"I": (W - bw) / 2}
    parts = []

    def box(x, y, w, lines, head=False):
        h = 18 + 16 * len(lines)
        parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" class="cb{" hd" if head else ""}"/>')
        for i, t in enumerate(lines):
            parts.append(f'<text x="{x + w / 2}" y="{y + 22 + 16 * i}" text-anchor="middle" class="{"ct" if i == 0 else "cs"}">{escape(t)}</text>')
        return y + h

    def arrow(x1, y1, x2, y2):
        parts.append(f'<path d="M{x1} {y1} L{x2} {y2 - 6}" class="ca" marker-end="url(#ah)"/>')

    n = sum(fl[g]["n"] for g in groups)
    cx = W / 2
    y = box(cx - 170, 10, 340, ["Wyrażenie zgody na udział", f"n = {n}"])
    if rct:
        arrow(cx, y, cx, y + 26)
        y = box(cx - 170, y + 26, 340, ["Randomizacja", "bloki po 4 osoby, przydział 1:1"], head=True)
        for g in groups:
            parts.append(f'<path d="M{cx} {y} L{cx} {y + 14} L{xs[g] + bw / 2} {y + 14} L{xs[g] + bw / 2} {y + 30}" class="ca" marker-end="url(#ah)"/>')
        y += 36
    else:
        arrow(cx, y, cx, y + 26)
        y += 26
    rows = [
        (lambda f: ["Przydzieleni do grupy", f"n = {f['n']}"]),
        (lambda f: ["Test wstępny wypełniony", f"n = {f['pre']}" + (f" (nie wypełnili: {f['n'] - f['pre']})" if f['n'] - f['pre'] else "")]),
        (lambda f: ["Utraceni z obserwacji", f"brak testu końcowego: n = {f['pre'] - f['post']}"]),
        (lambda f: ["Analiza (oba testy)", f"n = {f['post']}"]),
    ]
    ystart = y
    for g in groups:
        yy = ystart
        f = fl[g]
        for i, fn in enumerate(rows):
            lines = fn(f)
            if i == 0 and rct:
                lines = [("Grupa interwencyjna (platforma)" if g == "I" else "Grupa kontrolna (nauka standardowa)")] + lines[1:]
            end = box(xs[g], yy, bw, lines, head=(i == 3))
            if i < len(rows) - 1:
                arrow(xs[g] + bw / 2, end, xs[g] + bw / 2, end + 22)
            yy = end + 22
        H = yy
    title = "Schemat przepływu uczestników (CONSORT)"
    defs = '<defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="currentColor"/></marker></defs>'
    return (f'<svg class="consort" viewBox="0 0 {W} {H}" role="img" aria-label="{title}"><title>{title}</title>{defs}' + "".join(parts) + "</svg>")


# ---------- wykresy (SVG po stronie serwera, kolory przez zmienne CSS .viz) ----------

def _f(x, d=1):
    return f"{x:.{d}f}".replace(".", ",")


def chart_means(o):
    """Średnia (95% CI) przed i po w każdej grupie – linie łączące, podpisy bezpośrednio przy końcach."""
    W, H, L, R, T, B = 560, 300, 48, 150, 16, 36
    x = {"pre": L + 60, "post": W - R - 40}
    y = lambda v: T + (100 - v) / 100 * (H - T - B)
    out = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{escape(o["label"])}: średni wynik przed i po nauce">']
    for v in range(0, 101, 25):
        out.append(f'<line class="grid" x1="{L}" x2="{W - R + 20}" y1="{y(v):.1f}" y2="{y(v):.1f}"/><text class="ax" x="{L - 8}" y="{y(v) + 4:.1f}" text-anchor="end">{v}%</text>')
    out.append(f'<text class="ax" x="{x["pre"]}" y="{H - 10}" text-anchor="middle">Test wstępny</text><text class="ax" x="{x["post"]}" y="{H - 10}" text-anchor="middle">Test końcowy</text>')
    for i, g in enumerate(o["groups"]):
        if not g["n"]:
            continue
        cls = "s1" if g["g"] == "I" else "s2"
        dx = -6 if i == 0 else 6
        pts = []
        for ph in ("pre", "post"):
            m, ci = g[ph]["mean"], g[ph + "_ci"]
            cx, cy = x[ph] + dx, y(m)
            pts.append((cx, cy))
            if ci:
                out.append(f'<line class="{cls} ci" x1="{cx}" x2="{cx}" y1="{y(min(100, ci[1])):.1f}" y2="{y(max(0, ci[0])):.1f}"/>')
        out.append(f'<line class="{cls} ln" x1="{pts[0][0]}" y1="{pts[0][1]:.1f}" x2="{pts[1][0]}" y2="{pts[1][1]:.1f}"/>')
        for (cx, cy), ph in zip(pts, ("pre", "post")):
            m, ci = g[ph]["mean"], g[ph + "_ci"]
            tip = f'{g["name"]}, {"test wstępny" if ph == "pre" else "test końcowy"}: {_f(m)}%' + (f' (95% CI {_f(ci[0])}–{_f(ci[1])})' if ci else "") + f', n = {g["n"]}'
            out.append(f'<circle class="{cls} pt" cx="{cx}" cy="{cy:.1f}" r="5"><title>{escape(tip)}</title></circle>')
        ly = pts[1][1] + (4 if len(o["groups"]) == 1 else (-6 if pts[1][1] <= (y(o["groups"][1 - i]["post"]["mean"]) if o["groups"][1 - i]["n"] else 999) else 14))
        out.append(f'<text class="lbl" x="{pts[1][0] + 12}" y="{ly:.1f}">{g["name"]} {_f(g["post"]["mean"])}%</text>')
    out.append("</svg>")
    return "".join(out)


def chart_gains(o):
    """Przyrost (punkty procentowe) – każdy uczestnik jako kropka, kreska = średnia."""
    gs = [g for g in o["groups"] if g["n"]]
    if not gs:
        return ""
    allg = [v for g in gs for v in g["gains"]]
    lo, hi = min(allg + [0]), max(allg + [0])
    lo, hi = 10 * (int(lo) // 10) - (10 if lo < 0 and lo % 10 == 0 else 0), 10 * (-(-int(hi) // 10))
    hi = max(hi, lo + 20)
    W, rowh, L, R, T = 560, 70, 110, 20, 10
    H = T + rowh * len(gs) + 34
    X = lambda v: L + (v - lo) / (hi - lo) * (W - L - R)
    out = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{escape(o["label"])}: przyrost wyniku u każdego uczestnika">']
    step = 10 if hi - lo <= 80 else 20
    v = lo
    while v <= hi:
        out.append(f'<line class="grid{" zero" if v == 0 else ""}" x1="{X(v):.1f}" x2="{X(v):.1f}" y1="{T}" y2="{H - 30}"/><text class="ax" x="{X(v):.1f}" y="{H - 12}" text-anchor="middle">{"+" if v > 0 else ""}{v}</text>')
        v += step
    for i, g in enumerate(gs):
        cls = "s1" if g["g"] == "I" else "s2"
        cy = T + rowh * i + rowh / 2
        out.append(f'<text class="lbl" x="{L - 12}" y="{cy + 4:.1f}" text-anchor="end">{g["name"]}</text>')
        rnd = random.Random(i)
        for val in g["gains"]:
            out.append(f'<circle class="{cls} dot" cx="{X(val):.1f}" cy="{cy + rnd.uniform(-16, 16):.1f}" r="4"><title>{_f(val)} pp</title></circle>')
        m = g["gain"]["mean"]
        out.append(f'<line class="mean" x1="{X(m):.1f}" x2="{X(m):.1f}" y1="{cy - 26:.1f}" y2="{cy + 26:.1f}"><title>Średnia {_f(m)} pp</title></line>')
    out.append("</svg>")
    return "".join(out)


# ---------- widoki ----------

@login_required
def studies(request):
    """Zwykłe konto dołącza kodem jako uczestnik; badania zakłada i prowadzi tylko administrator."""
    err = ""
    if request.method == "POST":
        a = request.POST.get("action")
        if a in ("create", "demo") and not request.user.is_superuser:
            raise PermissionDenied
        if a == "create" and request.POST.get("name", "").strip():
            design = request.POST.get("design") if request.POST.get("design") in Study.Design.values else Study.Design.RCT
            st = Study.objects.create(name=request.POST["name"].strip()[:160], code=_code(), owner=request.user, design=design, consent=CONSENT)
            return redirect("rytmy:badanie", code=st.code)
        if a == "join":
            st = Study.objects.filter(code=request.POST.get("code", "").strip().upper(), demo=False).first()
            if st:
                return redirect("rytmy:badanie", code=st.code)
            err = "Nie ma badania o takim kodzie."
        if a == "demo":
            st = make_demo(request.user)
            return redirect("rytmy:badanie", code=st.code)
    own = Study.objects.filter(owner=request.user)
    mine = Subject.objects.filter(user=request.user).select_related("study")
    return render(request, "rytmy/badania.html", {"nav": "badania", "own": own, "mine": mine, "err": err})


@login_required
def study(request, code):
    """Kierownik (administrator) widzi panel; każdy inny zalogowany – tylko stronę uczestnika."""
    st = get_object_or_404(Study, code=code.upper())
    if st.owner_id == request.user.id:
        if not request.user.is_superuser:
            raise PermissionDenied
        return _dashboard(request, st)
    if st.demo:
        raise Http404
    sub = _subject(request, st)
    if request.method == "POST":
        a = request.POST.get("action")
        if a == "consent" and not sub and st.recruiting and request.POST.get("agree") == "1":
            idx = max([int(p[1:]) for p in st.subjects.values_list("pid", flat=True) if p[1:].isdigit()] + [0])
            for attempt in range(5):
                group, forms = _assign(st, idx + attempt)
                year = request.POST.get("year", "")
                try:
                    with transaction.atomic():
                        Subject.objects.create(study=st, pid=f"P{idx + attempt + 1:03d}", user=request.user, group=group, forms=forms,
                                               year=int(year) if year.isdigit() and 1 <= int(year) <= 6 else None,
                                               prior={"1": True, "0": False}.get(request.POST.get("prior")), consent_at=timezone.now())
                    break
                except IntegrityError:  # dwie osoby dołączyły w tej samej chwili – bierzemy kolejny numer
                    continue
        elif a == "sus" and sub and sub.tests.filter(phase="post").exists() and not hasattr(sub, "sus"):
            try:
                items = [int(request.POST.get(f"q{i}", "")) for i in range(10)]
                with transaction.atomic():
                    SusResponse.objects.create(subject=sub, items=items, score=S.sus_score(items), comment=request.POST.get("comment", "")[:2000])
            except (ValueError, IntegrityError):
                pass
        elif a == "withdraw" and sub:
            sub.delete()
        return redirect("rytmy:badanie", code=st.code)
    done = {t.phase: t for t in sub.tests.all()} if sub else {}
    return render(request, "rytmy/badanie_uczestnik.html", {"nav": "badania", "st": st, "sub": sub, "done": done,
                                                             "has_sus": bool(sub and hasattr(sub, "sus")), "sus_items": SUS})


def _dashboard(request, st):
    if request.method == "POST":
        a = request.POST.get("action")
        if a in ("recruiting", "pre_open", "post_open"):
            setattr(st, a, not getattr(st, a))
            st.save(update_fields=[a])
        elif a == "delete" and request.POST.get("confirm") == st.code:
            st.delete()
            return redirect("rytmy:badania")
        return redirect("rytmy:badanie", code=st.code)
    res = analyze(st)
    for o in res["outcomes"]:
        o["svg_means"] = chart_means(o)
        o["svg_gains"] = chart_gains(o)
    return render(request, "rytmy/badanie.html", {"nav": "badania", "st": st, "r": res, "ia": item_analysis(st), "consort": consort_svg(st, res),
                                                  "join_url": request.build_absolute_uri(reverse("rytmy:badania"))})


def _p(p):
    return "p < 0,001" if p < .001 else f"p = {S.fmt_p(p)}"


def results_text(st, r):
    """Akapity „Wyniki” w stylu APA – szkic do pracy, liczony z danych."""
    out = []
    fl = r["flow"]
    if st.design == Study.Design.RCT:
        out.append(f"Do badania włączono {fl['I']['n'] + fl['K']['n']} osób: {fl['I']['n']} przydzielono losowo do grupy interwencyjnej, "
                   f"{fl['K']['n']} do kontrolnej. Oba testy wypełniło odpowiednio {fl['I']['post']} i {fl['K']['post']} osób; "
                   f"te osoby objęto analizą.")
    else:
        out.append(f"Do badania włączono {fl['I']['n']} osób, oba testy wypełniło {fl['I']['post']}.")
    if r["baseline"]:
        b = r["baseline"]
        out.append(f"Wyniki testu wstępnego nie różniły się istotnie między grupami (różnica {_f(b['diff'])} pp; {_p(b['p'])})." if b["p"] >= .05 else
                   f"Grupy różniły się już w teście wstępnym (różnica {_f(b['diff'])} pp; {_p(b['p'])}), dlatego analizę główną skorygowano o wynik wstępny.")
    for o in r["outcomes"]:
        parts = []
        for g in o["groups"]:
            pt = g["paired"]
            if not pt:
                continue
            parts.append(f"w grupie {'interwencyjnej' if g['g'] == 'I' else 'kontrolnej'} średni wynik wzrósł z {_f(g['pre']['mean'])}% (SD {_f(g['pre']['sd'])}) "
                         f"do {_f(g['post']['mean'])}% (SD {_f(g['post']['sd'])}); t({pt['df']}) = {_f(pt['t'], 2)}, {_p(pt['p'])}, dz = {_f(pt['dz'], 2)}")
        if parts:
            txt = f"{o['label']}: " + "; ".join(parts) + "."
            a = o.get("ancova")
            if a:
                txt += (f" Po uwzględnieniu wyniku wstępnego grupa interwencyjna uzyskała w teście końcowym wynik wyższy o {_f(a['effect'])} pp "
                        f"(95% CI {_f(a['ci'][0])} do {_f(a['ci'][1])}; {_p(a['p'])}; η²p = {_f(a['eta2p'], 2)})." if a["effect"] >= 0 else
                        f" Po uwzględnieniu wyniku wstępnego różnica między grupami wyniosła {_f(a['effect'])} pp (95% CI {_f(a['ci'][0])} do {_f(a['ci'][1])}; {_p(a['p'])}).")
            out.append(txt)
    if r["corr"]:
        c = r["corr"]
        out.append(f"W grupie interwencyjnej liczba wykonanych ćwiczeń (mediana {_f(r['act']['median'], 0)}) korelowała z przyrostem wyniku łącznego: "
                   f"ρ = {_f(c['rho'], 2)}, {_p(c['p'])}, n = {c['n']}.")
    if r["sus"].get("n"):
        out.append(f"Średni wynik SUS wyniósł {_f(r['sus']['mean'])} (SD {_f(r['sus']['sd'])}; n = {r['sus']['n']}), co oznacza użyteczność {r['sus_label']}.")
    return out


@admin_required
def report(request, code):
    st = get_object_or_404(Study, code=code.upper(), owner=request.user)
    res = analyze(st)
    for o in res["outcomes"]:
        o["svg_means"] = chart_means(o)
        o["svg_gains"] = chart_gains(o)
    return render(request, "rytmy/badanie_raport.html", {"st": st, "r": res, "today": timezone.localdate(), "text": results_text(st, res),
                                                         "ia": item_analysis(st), "consort": consort_svg(st, res)})


@login_required
def test(request, code, phase):
    st = get_object_or_404(Study, code=code.upper(), demo=False)
    sub = _subject(request, st)
    if phase not in ("pre", "post") or not sub:
        return redirect("rytmy:badanie", code=st.code)
    if sub.tests.filter(phase=phase).exists() or not (st.pre_open if phase == "pre" else st.post_open) or (phase == "post" and not sub.tests.filter(phase="pre").exists()):
        return redirect("rytmy:badanie", code=st.code)
    form = sub.forms[0 if phase == "pre" else 1]
    ecg, als = FORMS[form]
    names = list(Rhythm.objects.filter(active=True, group__lte=4).values_list("name", flat=True))
    cfg = {"phase": phase, "form": form, "ecg": ecg, "als": [{"q": q, "o": o} for q, o, _ in als], "names": sorted(names),
           "submit": reverse("rytmy:badanie_zapisz", args=[st.code, phase]), "back": reverse("rytmy:badanie", args=[st.code])}
    return render(request, "rytmy/badanie_test.html", {"nav": "badania", "st": st, "phase": phase, "cfg": cfg})


@login_required
@require_POST
def submit(request, code, phase):
    st = get_object_or_404(Study, code=code.upper(), demo=False)
    sub = _subject(request, st)
    if not sub or phase not in ("pre", "post"):
        return JsonResponse({"error": "Nie jesteś uczestnikiem tego badania."}, status=403)
    if not (st.pre_open if phase == "pre" else st.post_open) or (phase == "post" and not sub.tests.filter(phase="pre").exists()):
        return JsonResponse({"error": "Ten test jest teraz zamknięty."}, status=400)
    try:
        body = json.loads(request.body or b"{}")
    except ValueError:
        body = {}
    form = sub.forms[0 if phase == "pre" else 1]
    ecg, als = FORMS[form]
    ea, aa = body.get("ecg"), body.get("als")
    if not isinstance(ea, list) or not isinstance(aa, list) or len(ea) != len(ecg) or len(aa) != len(als):
        return JsonResponse({"error": "Niepełne odpowiedzi."}, status=400)
    aliases = {r.slug: {normalize(a) for a in r.alias_list()} for r in Rhythm.objects.exclude(aliases="")}
    e_ok = [judge(str(a)[:200], s, aliases).kind == "ok" for s, a in zip(ecg, ea)]
    a_ok = [isinstance(a, int) and a == c for a, (_, _, c) in zip(aa, als)]
    if sub.tests.filter(phase=phase).exists():
        return JsonResponse({"error": "Ten test został już zapisany."}, status=400)
    try:
        with transaction.atomic():
            Assessment.objects.create(subject=sub, phase=phase, form=form, ecg=sum(e_ok), ecg_total=len(ecg), als=sum(a_ok), als_total=len(als),
                                      seconds=max(1, min(int(body.get("seconds") or 0), 36000)),
                                      details={"ecg": [str(a)[:200] for a in ea], "ecg_ok": e_ok, "als": aa, "als_ok": a_ok})
    except IntegrityError:
        return JsonResponse({"error": "Ten test został już zapisany."}, status=400)
    return JsonResponse({"ok": True, "score": sum(e_ok) + sum(a_ok), "total": len(ecg) + len(als)})


@require_POST
def api_activity(request):
    sub = active_subject(request)
    if not sub:
        return JsonResponse({"logged": False})
    try:
        body = json.loads(request.body or b"{}")
    except ValueError:
        body = {}
    kind = str(body.get("kind") or "")
    if kind not in ACT_KINDS:
        return JsonResponse({"logged": False}, status=400)
    sc = body.get("score")
    Activity.objects.create(subject=sub, kind=kind, score=max(-999, min(999, int(sc))) if isinstance(sc, (int, float)) else None)
    return JsonResponse({"logged": True})


@admin_required
def export_csv(request, code):
    from .views import _csv
    st = get_object_or_404(Study, code=code.upper(), owner=request.user)
    res = analyze(st)
    resp, w = _csv(f"badanie-{st.code}{'-DANE-SYMULOWANE' if st.demo else ''}-{timezone.localdate():%Y-%m-%d}.csv")
    kinds = sorted(ACT_KINDS)
    w.writerow(["id", "grupa", "kolejnosc_wersji", "rok_studiow", "wczesniejszy_kurs", "pre_ekg", "pre_ekg_max", "pre_als", "pre_als_max", "pre_czas_s",
                "post_ekg", "post_ekg_max", "post_als", "post_als_max", "post_czas_s", "pre_proc", "post_proc", "przyrost_pp", "sus", "aktywnosc_razem"]
               + [f"akt_{k}" for k in kinds])
    for r in res["rows"]:
        pre, post = r["pre"], r["post"]
        cell = lambda x, a: getattr(x, a) if x else ""
        w.writerow([r["pid"], r["group"], r["forms"], r["year"] or "", {True: 1, False: 0}.get(r["prior"], ""),
                    cell(pre, "ecg"), cell(pre, "ecg_total"), cell(pre, "als"), cell(pre, "als_total"), cell(pre, "seconds"),
                    cell(post, "ecg"), cell(post, "ecg_total"), cell(post, "als"), cell(post, "als_total"), cell(post, "seconds"),
                    _f(r["pre_tot"]) if pre else "", _f(r["post_tot"]) if post else "", _f(r["gain_tot"]) if r["complete"] else "",
                    _f(r["sus"]) if r["sus"] is not None else "", r["act"]] + [r["act_by"].get(k, 0) for k in kinds])
    return resp


# ---------- dane demonstracyjne ----------

def make_demo(owner):
    """Badanie z SYMULOWANYMI danymi 64 uczestników – tylko po to, żeby zobaczyć panel i raport. Nie są to wyniki badań."""
    st = Study.objects.create(name="PRZYKŁAD – dane symulowane", code=_code(), owner=owner, design=Study.Design.RCT, consent=CONSENT,
                              demo=True, recruiting=False, pre_open=False, post_open=False)
    rnd = random.Random(st.code)
    now = timezone.now()
    kinds = ["quiz", "quiz", "quiz", "train", "flash", "scn", "osce", "capno", "triage", "sbar", "challenge"]
    clip = lambda v, n: max(0, min(n, round(v)))
    for i in range(64):
        group, forms = _assign(st, i)
        sub = Subject.objects.create(study=st, pid=f"P{i + 1:03d}", group=group, forms=forms, year=rnd.choice([2, 2, 3, 3, 3]),
                                     prior=rnd.random() < .3, consent_at=now - timedelta(days=30))
        if rnd.random() < .06:  # nie przyszli na test końcowy
            dropped = True
        else:
            dropped = False
        skill = rnd.gauss(0, 1)
        d = _demo_items(forms[0], skill - 1.0, skill * .9 - .8, rnd)
        Assessment.objects.create(subject=sub, phase="pre", form=forms[0], ecg=sum(d["ecg_ok"]), ecg_total=12, als=sum(d["als_ok"]), als_total=10,
                                  seconds=rnd.randint(500, 1100), details=d)
        n_act = max(0, round(rnd.gauss(70, 30))) if group == "I" else max(0, round(rnd.gauss(4, 3)))
        Activity.objects.bulk_create([Activity(subject=sub, kind=rnd.choice(kinds)) for _ in range(n_act)])
        if dropped:
            continue
        gain = (.45 + .006 * n_act) if group == "I" else .45  # umiarkowany efekt, typowy dla badań edukacyjnych
        s2 = skill + rnd.gauss(0, .4)
        d = _demo_items(forms[1], s2 - 1.0 + gain * 1.1, s2 * .9 - .8 + gain * .8, rnd)
        Assessment.objects.create(subject=sub, phase="post", form=forms[1], ecg=sum(d["ecg_ok"]), ecg_total=12, als=sum(d["als_ok"]), als_total=10,
                                  seconds=rnd.randint(400, 1000), details=d)
        if group == "I":
            items = [clip((4.2 if k % 2 == 0 else 1.8) + rnd.gauss(0, .7), 5) or 1 for k in range(10)]
            SusResponse.objects.create(subject=sub, items=items, score=S.sus_score(items))
    return st


# symulowana łatwość pozycji (im wyżej, tym łatwiej) – tylko do danych przykładowych
_DEMO_EASY = {"nsr": 2.2, "sbrady": 1.6, "stachy": 1.6, "asys": 2.4, "vf": 1.8, "vt": 1.1, "af": .9, "afl": .3, "svt": .4,
              "avb1": -.1, "mob2": -1.1, "avb3": -.5}
_DEMO_ALS = {"A": [1.6, 1.4, .2, .6, .8, 1.8, .9, .3, .5, .7], "B": [.4, -.2, 1.2, 1.0, .5, .3, 1.7, .6, .9, .2]}


def _demo_items(form, th_ecg, th_als, rnd):
    """Odpowiedzi na poszczególne pytania z prostego modelu IRT: P(poprawna) = logistyczna(1,4·(umiejętność + łatwość))."""
    ecg, _ = FORMS[form]
    ans = lambda th, easy: [rnd.random() < 1 / (1 + 2.718281828 ** (-1.4 * (th + e))) for e in easy]
    return {"ecg_ok": ans(th_ecg, [_DEMO_EASY.get(sl, 0) for sl in ecg]), "als_ok": ans(th_als, _DEMO_ALS[form]), "simulated": True}
