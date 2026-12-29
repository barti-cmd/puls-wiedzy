import csv
import json
import random
import secrets
import string
import uuid
from datetime import date, timedelta

from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.signals import user_logged_in
from django.contrib.staticfiles import finders
from django.core.exceptions import PermissionDenied
from django.db.models import Count, Q
from django.dispatch import receiver
from django.http import FileResponse, Http404, HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.template.loader import render_to_string
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from .access import admin_required
from .matching import judge, normalize
from .research import active_subject
from .models import Attempt, ChallengeResult, Course, ExamResult, Homework, Membership, Participant, Rhythm, Room

HINTS = [("Częstość", None), ("Miarowość", "regularity"), ("Załamki P", "p_waves"), ("Odstęp PR", "pr"), ("Zespoły QRS", "qrs")]
LEVELS = {"basic", "all"}
GROUPS = [label for _, label in Rhythm.Group.choices]
PT_NUM = {"spo2", "sbp", "dia", "rr", "glu", "temp", "kg", "age"}
PT_SEL = {"lung": {"normal", "crackles", "wheeze", "absent_r", "absent_l"}, "heart": {"normal", "murmur"},
          "cond": {"anaph", "hypo", "opioid", "asthma", "edema", "seizure", "bleed"}}


# ---------- tożsamość: własny klucz w sesji (przetrwa logowanie) + konto, jeśli zalogowany ----------

def _key(request):
    if "sk" not in request.session:
        request.session["sk"] = uuid.uuid4().hex
    return request.session["sk"]


def _mine(request, qs):
    key = _key(request)
    if request.user.is_authenticated:
        return qs.filter(Q(user=request.user) | Q(session_key=key))
    return qs.filter(session_key=key)


@receiver(user_logged_in)
def _attach_on_login(sender, request, user, **kwargs):
    """Wyniki zebrane przed zalogowaniem przechodzą na konto."""
    key = request.session.get("sk") if request is not None else None
    if key:
        Attempt.objects.filter(session_key=key, user=None).update(user=user)
        ExamResult.objects.filter(session_key=key, user=None).update(user=user)
        ChallengeResult.objects.filter(session_key=key, user=None).update(user=user)


def _level(request):
    return request.session.get("level", "basic")


def _pool(level):
    qs = Rhythm.objects.filter(active=True)
    return qs.filter(basic=True) if level == "basic" else qs


def _stats(qs):
    return qs.values("rhythm").annotate(seen=Count("id"), ok=Count("id", filter=Q(solved=True, tries=1, hints=0)))


def _weak(request):
    rows = [r for r in _stats(_mine(request, Attempt.objects.all())) if r["ok"] < r["seen"]]
    rows.sort(key=lambda r: r["ok"] / r["seen"])
    by_id = Rhythm.objects.in_bulk([r["rhythm"] for r in rows[:6]])
    return [(by_id[r["rhythm"]], r["ok"], r["seen"]) for r in rows[:6] if r["rhythm"] in by_id]


def _score(request):
    attempts = list(_mine(request, Attempt.objects.all()).only("solved", "tries", "hints")[:500])
    streak = 0
    for a in attempts:  # od najnowszego
        if not a.clean:
            break
        streak += 1
    return {"ok": sum(a.clean for a in attempts), "total": len(attempts), "streak": streak}


def _aliases():
    return {r.slug: {normalize(a) for a in r.alias_list()} for r in Rhythm.objects.exclude(aliases="")}


def _body(request):
    try:
        return json.loads(request.body or b"{}")
    except ValueError:
        return {}


def _rhythm_list(full=False):
    rows = []
    for r in Rhythm.objects.filter(active=True):
        row = {"slug": r.slug, "name": r.name, "group": r.group}
        if full:
            row.update(name_en=r.name_en, basic=r.basic, tip=r.tip, rate=r.rate, regularity=r.regularity, p_waves=r.p_waves, pr=r.pr, qrs=r.qrs)
        rows.append(row)
    return rows


# ---------- strony ----------

APP_JS = ["ekg.js", "clinical.js", "drugs.js", "syringe.js", "patient.js", "device.js", "judge.js", "quiz-core.js",
          "scenarios.js", "sim.js", "equip.js", "atlas-core.js", "compare.js", "leki.js", "flash.js", "cases.js", "capno.js", "triage.js", "path.js", "challenge.js", "train.js",
          "basics-heart.js", "basics-body.js", "basics-leads.js", "basics-sim.js", "basics-patho.js", "basics.js",
          "physio-sim.js", "physio-body.js", "physio-states.js", "physio.js", "app-dj.js"]
SIM_JS = ["ekg.js", "clinical.js", "drugs.js", "syringe.js", "patient.js", "device.js", "judge.js", "quiz-core.js", "scenarios.js", "sim.js", "equip.js"]


def _app(request, start, atlas=None):
    """Jedna strona z widokami Quiz / Symulator / EKG / Atlas / Algorytmy / Leki / Fiszki (przełączanie na #hash)."""
    level = _level(request)
    rhythms = _rhythm_list(full=True)
    if not rhythms:
        raise Http404("Brak rytmów w bazie. Uruchom migracje.")
    return render(request, "rytmy/app.html", {
        "nav": start, "names": _pool(level), "weak": _weak(request), "js": APP_JS,
        "cfg": {"start": start, "atlas": atlas, "level": level, "rhythms": rhythms, "groups": GROUPS, "score": _score(request),
                "pools": {lv: [r.slug for r in _pool(lv)] for lv in LEVELS}, "urls": {
                    "strip": reverse("rytmy:api_strip"), "check": reverse("rytmy:api_check"), "hint": reverse("rytmy:api_hint"),
                    "reveal": reverse("rytmy:api_reveal"), "exam": reverse("rytmy:api_exam")},
                "challenge": {**_challenge_info(request), "submit": reverse("rytmy:api_challenge")},
                "study_log": reverse("rytmy:api_activity") if active_subject(request) else None},
    })


def quiz(request):
    return _app(request, "quiz")


def atlas(request, slug=None):
    if slug:
        get_object_or_404(Rhythm, slug=slug, active=True)
    return _app(request, "atlas", slug)


def sim(request):
    return _app(request, "symulator")


def ekg(request):
    return _app(request, "ekg")


def physiology(request):
    return _app(request, "fizjologia")


def algorithms(request):
    return _app(request, "algorytmy")


def leki(request):
    return _app(request, "leki")


def flash(request):
    return _app(request, "fiszki")


def train(request):
    return _app(request, "trening")


def wyniki(request):
    """Moje wyniki: skuteczność w rytmach, aktywność z 14 dni, egzaminy."""
    att = _mine(request, Attempt.objects.all())
    by_id = Rhythm.objects.in_bulk()
    per = []
    for r in _stats(att):
        rh = by_id.get(r["rhythm"])
        if rh:
            per.append({"name": rh.name, "slug": rh.slug, "ok": r["ok"], "seen": r["seen"], "pct": round(100 * r["ok"] / r["seen"])})
    per.sort(key=lambda x: (x["pct"], -x["seen"]))
    today = timezone.localdate()
    days = []
    for i in range(13, -1, -1):
        d = today - timedelta(days=i)
        qs = att.filter(created__date=d)
        days.append({"d": d, "n": qs.count(), "ok": qs.filter(solved=True, tries=1, hints=0).count()})
    top = max([x["n"] for x in days] + [1])
    for x in days:
        x["h"] = round(100 * x["n"] / top)
    exams = list(_mine(request, ExamResult.objects.all())[:15])
    sc = _score(request)
    return render(request, "rytmy/wyniki.html", {"nav": "wyniki", "per": per, "days": days, "top": top, "exams": exams, "score": sc,
                                                 "pct": round(100 * sc["ok"] / sc["total"]) if sc["total"] else 0})


def signup(request):
    form = UserCreationForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        user = form.save()
        login(request, user)
        return redirect("rytmy:wyniki")
    return render(request, "registration/signup.html", {"form": form, "nav": "konto"})


# ---------- aplikacja na telefon (PWA): manifest i service worker z katalogu głównego ----------

@never_cache
def service_worker(request):
    path = finders.find("rytmy/sw.js")
    resp = FileResponse(open(path, "rb"), content_type="application/javascript")
    resp["Service-Worker-Allowed"] = "/"
    return resp


def manifest(request):
    from django.templatetags.static import static
    return JsonResponse({
        "name": "Puls Wiedzy", "short_name": "Puls Wiedzy", "lang": "pl", "start_url": "/", "scope": "/",
        "display": "standalone", "background_color": "#eef3f3", "theme_color": "#0f2329",
        "description": "Quiz rytmów EKG, monitor-defibrylator, symulator, leki i algorytmy.",
        "icons": [{"src": static("rytmy/icon-192.png"), "sizes": "192x192", "type": "image/png"},
                  {"src": static("rytmy/icon-512.png"), "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}],
    }, content_type="application/manifest+json")


def offline(request):
    return render(request, "rytmy/offline.html", {"nav": ""})


# ---------- API quizu (JSON) ----------

@require_GET
def api_strip(request):
    """Losuje nowy pasek. Częściej trafiają się rytmy, które sprawiały kłopot."""
    level = request.GET.get("poziom")
    if level in LEVELS:
        request.session["level"] = level
    level = _level(request)
    prev = (request.session.get("cur") or {}).get("slug")
    pool = [r for r in _pool(level) if r.slug != prev] or list(_pool(level))
    if not pool:
        return JsonResponse({"error": "Brak aktywnych rytmów."}, status=404)
    stats = {r["rhythm"]: r for r in _stats(_mine(request, Attempt.objects.all()))}
    weights = [1 + 1.5 * (stats[r.id]["seen"] - stats[r.id]["ok"]) / (1 + .2 * stats[r.id]["seen"]) if r.id in stats else 1 for r in pool]
    rhythm = random.choices(pool, weights=weights)[0]
    number = request.session.get("nr", 0) + 1
    request.session["nr"] = number
    request.session["cur"] = {"slug": rhythm.slug, "tries": 0, "hints": 0, "done": False}
    return JsonResponse({"slug": rhythm.slug, "nr": number, "poziom": level, "names": [r.name for r in _pool(level)]})


def _current(request):
    cur = request.session.get("cur")
    if not cur:
        return None, None
    return cur, Rhythm.objects.filter(slug=cur["slug"]).first()


def _finish(request, cur, rhythm, solved):
    cur["done"] = True
    request.session["cur"] = cur
    Attempt.objects.create(session_key=_key(request), user=request.user if request.user.is_authenticated else None,
                           rhythm=rhythm, solved=solved, tries=cur["tries"], hints=cur["hints"])
    return {
        "html": render_to_string("rytmy/_result.html", {"r": rhythm}),
        "weak": render_to_string("rytmy/_weak.html", {"weak": _weak(request)}),
        "score": _score(request),
    }


@require_POST
def api_check(request):
    cur, rhythm = _current(request)
    if not rhythm:
        return JsonResponse({"error": "Najpierw wylosuj pasek."}, status=400)
    if cur["done"]:
        return JsonResponse({"error": "Ten pasek jest już rozwiązany."}, status=409)
    v = judge(_body(request).get("answer", ""), rhythm.slug, _aliases())
    if v.kind == "empty":
        return JsonResponse({"kind": "empty", "message": "Wpisz nazwę rytmu, np. „rytm zatokowy”."})
    cur["tries"] += 1
    request.session["cur"] = cur
    if v.kind == "ok":
        clean = cur["tries"] == 1 and cur["hints"] == 0
        msg = ("Dobrze! " if clean else "Jest! ") + f"To {rhythm.name[0].lower() + rhythm.name[1:]}." + (" (Mała literówka, ale zaliczone.)" if v.typo else "")
        return JsonResponse({"kind": "ok", "message": msg, **_finish(request, cur, rhythm, True)})
    if v.kind == "near":
        return JsonResponse({"kind": "near", "message": v.message})
    if v.kind == "bad":
        other = Rhythm.objects.filter(slug=v.other).first()
        name = other.name if other else v.other
        return JsonResponse({"kind": "bad", "message": f"To nie {name[0].lower() + name[1:]}. Spróbuj jeszcze raz albo weź podpowiedź."})
    return JsonResponse({"kind": "unknown", "message": "Nie rozpoznaję tej nazwy. Spróbuj inaczej albo zajrzyj do listy rytmów poniżej."})


@require_POST
def api_hint(request):
    cur, rhythm = _current(request)
    if not rhythm or cur["done"]:
        return JsonResponse({"error": "Brak aktywnego paska."}, status=400)
    if cur["hints"] >= len(HINTS):
        return JsonResponse({"error": "Brak kolejnych podpowiedzi."}, status=409)
    label, field = HINTS[cur["hints"]]
    cur["hints"] += 1
    request.session["cur"] = cur
    # częstość liczy przeglądarka z narysowanego paska, więc value = None
    return JsonResponse({"n": cur["hints"], "of": len(HINTS), "label": label, "value": getattr(rhythm, field) if field else None})


@require_POST
def api_reveal(request):
    cur, rhythm = _current(request)
    if not rhythm or cur["done"]:
        return JsonResponse({"error": "Brak aktywnego paska."}, status=400)
    return JsonResponse({"kind": "reveal", "message": f"Odpowiedź: {rhythm.name}.", **_finish(request, cur, rhythm, False)})


@require_POST
def api_exam(request):
    """Ocenia egzamin: {answers: [{slug, answer}], seconds, level}."""
    body = _body(request)
    answers = body.get("answers") or []
    if not isinstance(answers, list) or not answers or len(answers) > 50:
        return JsonResponse({"error": "Brak odpowiedzi."}, status=400)
    by_slug = {r.slug: r for r in Rhythm.objects.filter(slug__in=[a.get("slug") for a in answers if isinstance(a, dict)])}
    aliases, results = _aliases(), []
    for a in answers:
        r = by_slug.get(a.get("slug")) if isinstance(a, dict) else None
        if not r:
            return JsonResponse({"error": "Nieznany rytm w odpowiedziach."}, status=400)
        ans = str(a.get("answer", ""))[:200]
        results.append({"slug": r.slug, "name": r.name, "answer": ans, "ok": judge(ans, r.slug, aliases).kind == "ok"})
    score = sum(x["ok"] for x in results)
    ExamResult.objects.create(session_key=_key(request), user=request.user if request.user.is_authenticated else None,
                              level=body.get("level") if body.get("level") in LEVELS else "basic", score=score, total=len(results),
                              seconds=max(0, min(int(body.get("seconds") or 0), 36000)), details=results)
    return JsonResponse({"results": results, "score": score, "total": len(results)})


# ---------- tryb instruktora ----------

def _new_code():
    alphabet = string.ascii_uppercase.replace("O", "").replace("I", "") + "23456789"
    while True:
        code = "".join(secrets.choice(alphabet) for _ in range(5))
        if not Room.objects.filter(code=code).exists():
            return code


@admin_required
def instructor(request):
    key = _key(request)
    room = Room.objects.filter(code=request.session.get("room"), owner_key=key).first()
    if not room or request.GET.get("nowa"):
        room = Room.objects.create(code=_new_code(), owner_key=key, state={"slug": "nsr", "state": "stable", "ctx": "", "art": {}, "pt": {}})
        request.session["room"] = room.code
        return redirect("rytmy:instruktor")
    return render(request, "rytmy/instruktor.html", {"nav": "instr", "room": room, "cfg": {
        "code": room.code, "rhythms": _rhythm_list(), "groups": GROUPS, "state": room.state, "version": room.version,
        "algos": reverse("rytmy:algorytmy"),
        "urls": {"set": reverse("rytmy:api_room_set", args=[room.code]), "events": reverse("rytmy:api_room_events", args=[room.code]),
                 "csv": reverse("rytmy:room_csv", args=[room.code])}},
        "screen_url": request.build_absolute_uri(reverse("rytmy:ekran", args=[room.code]))})


def _participant(request, room):
    return Participant.objects.filter(room=room, key=_key(request)).first()


def screen(request, code):
    room = get_object_or_404(Room, code=code.upper())
    me = _participant(request, room)
    if not me:
        return redirect(reverse("rytmy:dolacz") + "?kod=" + room.code)
    return render(request, "rytmy/ekran.html", {"nav": "instr", "room": room, "me": me, "js": SIM_JS, "cfg": {
        "code": room.code, "nick": me.nick, "rhythms": _rhythm_list(), "groups": GROUPS, "algos": reverse("rytmy:algorytmy"),
        "urls": {"state": reverse("rytmy:api_room_state", args=[room.code]), "event": reverse("rytmy:api_room_event", args=[room.code])}}})


def screen_join(request):
    code = (request.GET.get("kod") or "").strip().upper()
    nick = " ".join((request.GET.get("imie") or "").split())[:40]
    room = Room.objects.filter(code=code).first() if code else None
    if room:
        me = _participant(request, room)
        if nick:
            request.session["nick"] = nick
            if me:
                me.nick = nick
                me.save(update_fields=["nick"])
            else:
                Participant.objects.create(room=room, key=_key(request), nick=nick)
            return redirect("rytmy:ekran", code=room.code)
        if me and "imie" not in request.GET:
            return redirect("rytmy:ekran", code=room.code)
    return render(request, "rytmy/dolacz.html", {"nav": "instr", "error": bool(code) and not room, "code": code if room else "",
                                                 "need_nick": bool(room), "nick": request.session.get("nick", "")})


@require_GET
def api_room_state(request, code):
    room = get_object_or_404(Room, code=code.upper())
    Participant.objects.filter(room=room, key=_key(request), seen__lt=timezone.now() - timedelta(seconds=3)).update(seen=timezone.now())
    return JsonResponse({"version": room.version, "state": room.state})


@require_POST
def api_room_set(request, code):
    room = get_object_or_404(Room, code=code.upper())
    if not request.user.is_superuser or room.owner_key != _key(request):
        return JsonResponse({"error": "Tylko prowadzący może zmieniać stan."}, status=403)
    b = _body(request)
    slugs = set(Rhythm.objects.values_list("slug", flat=True))
    if b.get("slug") not in slugs or b.get("state") not in {"arrest", "unstable", "stable"}:
        return JsonResponse({"error": "Nieprawidłowy rytm lub stan."}, status=400)
    art = {k: bool(v) for k, v in (b.get("art") or {}).items() if k in {"leadoff", "tremor", "mains"}}
    pt = {}
    for k, v in (b.get("pt") or {}).items():
        if k in PT_SEL and v in PT_SEL[k]:
            pt[k] = v
        elif k in PT_NUM:
            try:
                pt[k] = float(v)
            except (TypeError, ValueError):
                pass
    room.state = {"slug": b["slug"], "state": b["state"], "ctx": str(b.get("ctx", ""))[:200], "art": art, "pt": pt}
    room.version += 1
    room.save(update_fields=["state", "version", "updated"])
    return JsonResponse({"version": room.version})


@require_POST
def api_room_event(request, code):
    room = get_object_or_404(Room, code=code.upper())
    b = _body(request)
    me = _participant(request, room)
    verdict = str(b.get("verdict", ""))[:8]
    ev = {"t": timezone.localtime().strftime("%H:%M:%S"), "who": me.nick if me else "?", "type": str(b.get("type", ""))[:20],
          "text": str(b.get("text", ""))[:200], "verdict": verdict}
    room.events = (room.events + [ev])[-500:]
    room.save(update_fields=["events", "updated"])
    if me:
        me.actions += 1
        if verdict in ("ok", "warn", "bad"):
            setattr(me, verdict, getattr(me, verdict) + 1)
        if ev["type"] == "summary":
            try:
                me.scores = (me.scores + [{"score": max(0, min(100, int(b.get("score")))), "title": str(b.get("title", ""))[:80], "t": ev["t"]}])[-30:]
            except (TypeError, ValueError):
                pass
        me.seen = timezone.now()
        me.save()
    return JsonResponse({"n": len(room.events)})


def _people(room):
    now = timezone.now()
    rows = [{"nick": p.nick, "online": (now - p.seen).total_seconds() < 8, "actions": p.actions, "ok": p.ok, "warn": p.warn, "bad": p.bad,
             "last": p.scores[-1] if p.scores else None, "n": len(p.scores), "points": p.points,
             "avg": round(sum(s["score"] for s in p.scores) / len(p.scores)) if p.scores else None} for p in room.participants.all()]
    rows.sort(key=lambda r: -r["points"])
    return rows


@require_GET
def api_room_events(request, code):
    room = get_object_or_404(Room, code=code.upper())
    if not request.user.is_superuser or room.owner_key != _key(request):
        return JsonResponse({"error": "Tylko dla prowadzącego."}, status=403)
    return JsonResponse({"events": room.events[-80:], "people": _people(room)})


def _csv(filename):
    resp = HttpResponse(content_type="text/csv; charset=utf-8")
    resp["Content-Disposition"] = f'attachment; filename="{filename}"'
    resp.write("\ufeff")  # Excel rozpozna polskie znaki
    return resp, csv.writer(resp, delimiter=";")


@admin_required
def room_csv(request, code):
    """Eksport sali do Excela: ranking kursantów i wszystkie zdarzenia."""
    room = get_object_or_404(Room, code=code.upper())
    if room.owner_key != _key(request):
        return HttpResponse("Tylko dla prowadzącego.", status=403)
    resp, w = _csv(f"sala-{room.code}-{timezone.localdate():%Y-%m-%d}.csv")
    w.writerow(["Ranking", "Kursant", "Punkty", "Działania", "Dobre decyzje", "Uwagi", "Błędy", "Scenariusze", "Średni wynik", "Ostatni scenariusz"])
    for i, r in enumerate(_people(room), 1):
        w.writerow([i, r["nick"], r["points"], r["actions"], r["ok"], r["warn"], r["bad"], r["n"], "" if r["avg"] is None else r["avg"], (r["last"] or {}).get("title", "")])
    w.writerow([])
    w.writerow(["Godzina", "Kursant", "Zdarzenie", "Ocena", "Szczegóły"])
    for e in room.events:
        w.writerow([e.get("t"), e.get("who", ""), e.get("type"), e.get("verdict"), e.get("text")])
    return resp


def wyniki_csv(request):
    """Moje odpowiedzi z quizu i egzaminy do Excela."""
    resp, w = _csv(f"wyniki-ekg-{timezone.localdate():%Y-%m-%d}.csv")
    w.writerow(["Data", "Rytm", "Rozpoznany", "Próby", "Podpowiedzi", "Czysto"])
    for a in _mine(request, Attempt.objects.select_related("rhythm"))[:5000]:
        w.writerow([timezone.localtime(a.created).strftime("%Y-%m-%d %H:%M"), a.rhythm.name, "tak" if a.solved else "nie", a.tries, a.hints, "tak" if a.clean else "nie"])
    w.writerow([])
    w.writerow(["Data", "Egzamin", "Wynik", "Procent", "Czas (s)"])
    for e in _mine(request, ExamResult.objects.all()):
        w.writerow([timezone.localtime(e.created).strftime("%Y-%m-%d %H:%M"), e.level, f"{e.score}/{e.total}", e.percent, e.seconds])
    return resp


# ---------- wyzwanie tygodnia ----------

CH_N = 10


def _week(d=None):
    y, w, _ = (d or timezone.localdate()).isocalendar()
    return f"{y}-W{w:02d}"


def _week_slugs(week):
    """Te same paski dla wszystkich w danym tygodniu (losowanie z ziarnem = numer tygodnia)."""
    pool = sorted(r.slug for r in _pool("basic"))
    return random.Random(f"pulswiedzy-{week}").sample(pool, min(CH_N, len(pool)))


def _board(week, limit=10):
    best = {}
    for r in ChallengeResult.objects.filter(week=week):
        k = f"u{r.user_id}" if r.user_id else r.session_key
        if k not in best or (r.score, -r.seconds) > (best[k].score, -best[k].seconds):
            best[k] = r
    rows = sorted(best.values(), key=lambda r: (-r.score, r.seconds, r.created))
    return [{"nick": r.nick, "score": r.score, "total": r.total, "seconds": r.seconds, "key": f"u{r.user_id}" if r.user_id else r.session_key} for r in rows][:limit], rows


def _challenge_info(request):
    week = _week()
    board, _ = _board(week)
    me = request.user.username if request.user.is_authenticated else request.session.get("nick", "")
    return {"week": week, "slugs": _week_slugs(week), "board": [{k: v for k, v in b.items() if k != "key"} for b in board], "nick": me}


@require_POST
def api_challenge(request):
    """{answers: [str x10], seconds, nick} → wynik, miejsce i ranking tygodnia."""
    body = _body(request)
    week, answers = _week(), body.get("answers")
    slugs = _week_slugs(week)
    if not isinstance(answers, list) or len(answers) != len(slugs):
        return JsonResponse({"error": "Niepełne odpowiedzi."}, status=400)
    nick = (request.user.username if request.user.is_authenticated else str(body.get("nick") or "").strip()[:40]) or "Anonim"
    request.session["nick"] = nick
    aliases = _aliases()
    names = {r.slug: r.name for r in Rhythm.objects.filter(slug__in=slugs)}
    res = [{"slug": s, "name": names.get(s, s), "answer": str(a)[:200], "ok": judge(str(a)[:200], s, aliases).kind == "ok"} for s, a in zip(slugs, answers)]
    score = sum(x["ok"] for x in res)
    ChallengeResult.objects.create(week=week, session_key=_key(request), user=request.user if request.user.is_authenticated else None, nick=nick,
                                   score=score, total=len(res), seconds=max(1, min(int(body.get("seconds") or 0), 36000)))
    board, rows = _board(week)
    me = f"u{request.user.id}" if request.user.is_authenticated else _key(request)
    place = next((i for i, r in enumerate(rows, 1) if (f"u{r.user_id}" if r.user_id else r.session_key) == me), None)
    return JsonResponse({"results": res, "score": score, "total": len(res), "place": place, "of": len(rows),
                         "board": [{k: v for k, v in b.items() if k != "key"} for b in board]})


# ---------- kursy: grupy, prace domowe, postęp grupy ----------

def _course_code():
    alphabet = string.ascii_uppercase.replace("O", "").replace("I", "") + "23456789"
    while True:
        code = "".join(secrets.choice(alphabet) for _ in range(6))
        if not Course.objects.filter(code=code).exists():
            return code


@login_required
def courses(request):
    """Zwykłe konto dołącza kodem; kurs zakłada tylko administrator."""
    err = ""
    if request.method == "POST":
        if request.POST.get("action") == "create" and not request.user.is_superuser:
            raise PermissionDenied
        if request.POST.get("action") == "create" and request.POST.get("name", "").strip():
            c = Course.objects.create(name=request.POST["name"].strip()[:120], code=_course_code(), owner=request.user)
            return redirect("rytmy:kurs", code=c.code)
        if request.POST.get("action") == "join":
            c = Course.objects.filter(code=request.POST.get("code", "").strip().upper()).first()
            if c:
                Membership.objects.get_or_create(course=c, user=request.user)
                return redirect("rytmy:kurs", code=c.code)
            err = "Nie ma kursu o takim kodzie."
    own = Course.objects.filter(owner=request.user).annotate(n=Count("members"))
    joined = Course.objects.filter(members__user=request.user).select_related("owner")
    return render(request, "rytmy/kursy.html", {"nav": "kursy", "own": own, "joined": joined, "err": err})


@login_required
def course(request, code):
    c = get_object_or_404(Course, code=code.upper())
    owner = c.owner_id == request.user.id
    if not owner and not c.members.filter(user=request.user).exists():
        return redirect("rytmy:kursy")
    if owner and request.method == "POST":
        a = request.POST.get("action")
        if a == "hw":
            try:
                due = date.fromisoformat(request.POST.get("due", ""))
            except ValueError:
                due = timezone.localdate() + timedelta(days=7)
            kind = request.POST.get("kind") if request.POST.get("kind") in Homework.Kind.values else Homework.Kind.STRIPS

            def num(k, d, lo, hi):
                v = str(request.POST.get(k) or "")
                return max(lo, min(hi, int(v))) if v.isdigit() else d
            Homework.objects.create(course=c, title=(request.POST.get("title") or "Praca domowa").strip()[:120], kind=kind,
                                    count=num("count", 20, 1, 500), min_pct=num("min_pct", 80, 1, 100), due=due)
        elif a == "delhw":
            Homework.objects.filter(course=c, id=request.POST.get("id")).delete()
        elif a == "kick":
            Membership.objects.filter(course=c, id=request.POST.get("id")).delete()
        return redirect("rytmy:kurs", code=c.code)
    hws = list(c.homework.all())
    week_ago = timezone.now() - timedelta(days=7)
    if owner:
        rows = []
        for m in c.members.select_related("user"):
            att = Attempt.objects.filter(user=m.user)
            week = att.filter(created__gte=week_ago)
            n7, ok7 = week.count(), week.filter(solved=True, tries=1, hints=0).count()
            exams = [e.percent for e in ExamResult.objects.filter(user=m.user)[:50]]
            rows.append({"m": m, "n7": n7, "pct7": round(100 * ok7 / n7) if n7 else None, "total": att.count(),
                         "exam": max(exams) if exams else None, "hw": [h.progress(m.user) for h in hws]})
        done = [sum(1 for r in rows if r["hw"][i][2]) for i in range(len(hws))]
        return render(request, "rytmy/kurs.html", {"nav": "kursy", "c": c, "owner": True, "hws": list(zip(hws, done)), "rows": rows,
                                                   "today": timezone.localdate(), "join_url": request.build_absolute_uri(reverse("rytmy:kursy"))})
    mine = [(h, *h.progress(request.user)) for h in hws]
    return render(request, "rytmy/kurs.html", {"nav": "kursy", "c": c, "owner": False, "mine": mine, "today": timezone.localdate()})


@login_required
def course_csv(request, code):
    c = get_object_or_404(Course, code=code.upper(), owner=request.user)
    hws = list(c.homework.all())
    resp, w = _csv(f"kurs-{c.code}-{timezone.localdate():%Y-%m-%d}.csv")
    w.writerow(["Kursant", "Paski (wszystkie)", "Najlepszy egzamin %"] + [f"{h.title} (do {h.due:%Y-%m-%d})" for h in hws])
    for m in c.members.select_related("user"):
        exams = [e.percent for e in ExamResult.objects.filter(user=m.user)[:50]]
        w.writerow([m.user.username, Attempt.objects.filter(user=m.user).count(), max(exams) if exams else ""] +
                   [("zaliczone " if v[2] else "") + f"{v[0]}/{v[1]}" for v in (h.progress(m.user) for h in hws)])
    return resp
