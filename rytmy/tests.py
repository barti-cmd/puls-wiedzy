import json
import pathlib

from django.contrib.auth.models import User
from django.test import Client, TestCase
from django.urls import reverse

from .matching import judge
from .models import Attempt, ExamResult, Rhythm, Room


def post(c, name, body=None, args=None):
    return c.post(reverse(name, args=args), json.dumps(body or {}), content_type="application/json")


class SeedTests(TestCase):
    def test_rhythms_loaded(self):
        self.assertEqual(Rhythm.objects.count(), 37)
        self.assertEqual(Rhythm.objects.filter(basic=True).count(), 10)
        self.assertTrue(Rhythm.objects.filter(group=Rhythm.Group.TWELVE).exists())


class MatchingTests(TestCase):
    def test_names(self):
        self.assertEqual(judge("migotanie przedsionkuw", "af").kind, "ok")
        self.assertEqual(judge("AF", "af").kind, "ok")
        self.assertEqual(judge("wenckebach", "mob1").kind, "ok")
        self.assertEqual(judge("WPW", "wpw").kind, "ok")
        self.assertEqual(judge("częstoskurcz komorowy", "tdp").kind, "near")
        self.assertEqual(judge("migotanie komór", "af").kind, "bad")
        self.assertEqual(judge("xyz", "af").kind, "unknown")
        self.assertEqual(judge("  ", "af").kind, "empty")


class PageTests(TestCase):
    def test_pages(self):
        for name, args in [("quiz", None), ("atlas", None), ("rytm", ["vf"]), ("sim", None), ("ekg", None), ("fizjologia", None), ("algorytmy", None), ("leki", None),
                           ("fiszki", None), ("trening", None), ("wyniki", None), ("wyniki_csv", None), ("dolacz", None), ("login", None), ("signup", None), ("offline", None)]:
            r = self.client.get(reverse("rytmy:" + name, args=args))
            self.assertEqual(r.status_code, 200, name)
            if name != "wyniki_csv":
                self.assertContains(r, "<footer", count=1, msg_prefix=name)
        self.assertEqual(self.client.get(reverse("rytmy:rytm", args=["nie-ma"])).status_code, 404)

    def test_app_page_has_all_views(self):
        html = self.client.get("/").content.decode()
        for v in ["v-quiz", "v-sim", "v-ekg", "v-fiz", "v-atlas", "v-algo", "v-leki", "v-flash", "v-train", "data-daily", "data-calc", "data-s-mcr", "app-dj.js", "physio.js", 'id="app-cfg"']:
            self.assertIn(v, html)

    def test_ekg_tab_for_everyone(self):
        """„EKG od podstaw”: zakładka i treść dla niezalogowanych, zwykłych kont i administratora."""
        for user in (None, User.objects.create_user("zwykly", password="x"), User.objects.create_superuser("admin", password="x")):
            c = Client()
            if user:
                c.force_login(user)
            for url in ("/", reverse("rytmy:ekg")):
                html = c.get(url).content.decode()
                self.assertIn('data-v="ekg"', html, (user, url))
                for part in ("ekg-serce", "ekg-elektrody", "ekg-odprowadzenia", "ekg-odczyt", "ekg-patologie"):
                    self.assertEqual(html.count(f'id="{part}"'), 1, (user, url, part))

    def test_physiology_tab_for_everyone(self):
        """„Fizjologia człowieka”: zakładka, rozdziały i symulator dla każdego rodzaju konta."""
        for user in (None, User.objects.create_user("zwykly2", password="x"), User.objects.create_superuser("admin2", password="x")):
            c = Client()
            if user:
                c.force_login(user)
            for url in ("/", reverse("rytmy:fizjologia")):
                html = c.get(url).content.decode()
                self.assertIn('data-v="fizjologia"', html, (user, url))
                for part in ("fz-krazenie", "fz-oddychanie", "fz-tlen", "fz-regulacja", "fz-symulator"):
                    self.assertEqual(html.count(f'id="{part}"'), 1, (user, url, part))
                for hook in ("data-fz-body", "data-fz-strip", "data-fz-num", "data-fz-curve", "data-fz-vent"):
                    self.assertIn(hook, html, (user, url, hook))

    def test_offline_list_has_all_app_scripts(self):
        from .views import APP_JS
        sw = b"".join(self.client.get("/sw.js").streaming_content).decode()
        for name in APP_JS:
            self.assertIn(f'"/static/rytmy/{name}"', sw)
        self.assertIn('"/ekg/"', sw)
        self.assertIn('"/fizjologia/"', sw)

    def test_english_dictionary_covers_physiology_tab(self):
        """Każdy napis z szablonu zakładki „Fizjologia człowieka” ma odpowiednik w słowniku angielskim."""
        import re
        from django.conf import settings

        base = pathlib.Path(settings.BASE_DIR) / "rytmy" / "static" / "rytmy"
        src = (base / "en-dict.js").read_text(encoding="utf-8")
        dic = json.loads(re.search(r"window\.EN_DICT = (\{.*\});\s*$", src, re.S).group(1))
        tpl = (pathlib.Path(settings.BASE_DIR) / "rytmy" / "templates" / "rytmy" / "_fizjologia.html").read_text(encoding="utf-8")

        texts = {" ".join(m.group(1).split()) for m in re.finditer(r">([^<>{}]+)<", tpl)}
        texts |= {m.group(1).strip() for m in re.finditer(r'(?:aria-label|title|placeholder)="([^"{}]+)"', tpl)}
        missing = sorted(t for t in texts if t and re.search(r"[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]", t) and t not in dic)
        self.assertEqual(missing, [], f"brak tłumaczeń: {missing[:5]}")
        for term in ("Fizjologia człowieka", "Wstrząs krwotoczny", "Kapnogram", "Zagrożenie życia"):
            self.assertIn(term, dic, term)

    def test_english_dictionary_covers_physiology_scripts(self):
        """Napisy wpisane w skryptach zakładki też muszą mieć tłumaczenie.

        Polskie słownictwo bierzemy z samego słownika: słowa, które występują w kluczach
        (po polsku), a w żadnym tłumaczeniu (po angielsku). Dzięki temu test wyłapuje
        także napisy bez znaków diakrytycznych, np. „Razem” czy „hiperwentylacja”.
        """
        import re
        from django.conf import settings

        base = pathlib.Path(settings.BASE_DIR) / "rytmy" / "static" / "rytmy"
        src = (base / "en-dict.js").read_text(encoding="utf-8")
        dic = json.loads(re.search(r"window\.EN_DICT = (\{.*\});\s*$", src, re.S).group(1))
        words = lambda t: set(re.findall(r"[a-ząćęłńóśźż]{4,}", t.lower()))
        in_keys, in_values = set(), set()
        for k, v in dic.items():
            in_keys |= words(k)
            in_values |= words(v)
        polish = in_keys - in_values

        prose = re.compile(r"^[0-9A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż ,.:;!?()„”«»'’–—%‰°₀-₉/+×−-]+$")
        missing = []
        for name in ("physio.js", "physio-states.js", "physio-body.js", "physio-sim.js"):
            text = re.sub(r"/\*.*?\*/", "", (base / name).read_text(encoding="utf-8"), flags=re.S)
            text = re.sub(r"(?m)^\s*//.*$", "", text)
            for m in re.finditer(r'"((?:[^"\\\n]|\\.)*)"', text):
                lit = " ".join(m.group(1).split())
                # pomijamy selektory, nazwy atrybutów i inne napisy techniczne
                if not lit or not prose.match(lit):
                    continue
                if " " not in lit and not re.fullmatch(r"[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+", lit):
                    continue
                if lit not in dic and words(lit) & polish:
                    missing.append((name, lit[:60]))
        self.assertEqual(missing, [], f"napisy bez tłumaczenia: {missing[:5]}")

    def test_service_worker_version_matches_files(self):
        """Wersja pamięci podręcznej musi zmieniać się razem z plikami, inaczej przeglądarka
        poda stare pliki po aktualizacji. Odcisk liczymy z zawartości wszystkich plików
        wymienionych w PRE oraz szablonów."""
        import hashlib
        import re
        from django.conf import settings

        base = pathlib.Path(settings.BASE_DIR)
        src = (base / "rytmy" / "static" / "rytmy" / "sw.js").read_text(encoding="utf-8")
        pre = re.findall(r'"([^"]+)"', re.search(r"const PRE = \[(.*?)\];", src, re.S).group(1))
        h = hashlib.sha256()
        for url in sorted(pre):
            if url.startswith("/static/rytmy/"):
                h.update((base / "rytmy" / "static" / "rytmy" / url.split("/static/rytmy/")[1]).read_bytes())
        for tpl in sorted((base / "rytmy" / "templates" / "rytmy").glob("*.html")):
            h.update(tpl.read_bytes())
        want = "ekg-" + h.hexdigest()[:10]
        have = re.search(r'const VER = "([^"]+)"', src).group(1)
        self.assertEqual(have, want, f'zmieniły się pliki: wpisz const VER = "{want}" w sw.js')

    def test_pwa(self):
        m = self.client.get(reverse("rytmy:manifest"))
        self.assertEqual(m["Content-Type"], "application/manifest+json")
        self.assertEqual(json.loads(m.content)["display"], "standalone")
        sw = self.client.get("/sw.js")
        self.assertEqual(sw.status_code, 200)
        self.assertEqual(sw["Service-Worker-Allowed"], "/")
        self.assertIn(b"caches", b"".join(sw.streaming_content))


class QuizApiTests(TestCase):
    def test_flow(self):
        r = self.client.get(reverse("rytmy:api_strip") + "?poziom=basic").json()
        slug = r["slug"]
        self.assertTrue(Rhythm.objects.get(slug=slug).basic)
        self.assertEqual(len(r["names"]), 10)
        bad = "asystolia" if slug != "asys" else "rytm zatokowy"
        self.assertIn(post(self.client, "rytmy:api_check", {"answer": bad}).json()["kind"], {"bad", "near"})
        h = post(self.client, "rytmy:api_hint").json()
        self.assertEqual((h["n"], h["label"], h["value"]), (1, "Częstość", None))
        ok = post(self.client, "rytmy:api_check", {"answer": Rhythm.objects.get(slug=slug).name}).json()
        self.assertEqual(ok["kind"], "ok")
        self.assertIn("crit", ok["html"])
        self.assertEqual(ok["score"], {"ok": 0, "total": 1, "streak": 0})
        self.assertEqual(post(self.client, "rytmy:api_check", {"answer": "x"}).status_code, 409)
        a = Attempt.objects.get()
        self.assertEqual((a.solved, a.tries, a.hints), (True, 2, 1))

    def test_reveal_and_no_strip(self):
        self.assertEqual(post(self.client, "rytmy:api_check", {"answer": "af"}).status_code, 400)
        self.client.get(reverse("rytmy:api_strip"))
        r = post(self.client, "rytmy:api_reveal").json()
        self.assertEqual(r["kind"], "reveal")
        self.assertFalse(Attempt.objects.get().solved)

    def test_exam(self):
        r = post(self.client, "rytmy:api_exam", {"answers": [{"slug": "af", "answer": "AF"}, {"slug": "vf", "answer": "asystolia"}], "seconds": 70, "level": "basic"}).json()
        self.assertEqual((r["score"], r["total"]), (1, 2))
        self.assertEqual(ExamResult.objects.get().percent, 50)
        self.assertEqual(post(self.client, "rytmy:api_exam", {"answers": [{"slug": "zzz", "answer": "a"}]}).status_code, 400)
        self.assertEqual(post(self.client, "rytmy:api_exam", {"answers": []}).status_code, 400)


class AccountTests(TestCase):
    def test_signup_moves_results(self):
        self.client.get(reverse("rytmy:api_strip"))
        post(self.client, "rytmy:api_reveal")
        post(self.client, "rytmy:api_exam", {"answers": [{"slug": "af", "answer": "AF"}]})
        r = self.client.post(reverse("rytmy:signup"), {"username": "kursant", "password1": "Trudne-Haslo-123", "password2": "Trudne-Haslo-123"})
        self.assertRedirects(r, reverse("rytmy:wyniki"))
        u = User.objects.get(username="kursant")
        self.assertEqual(Attempt.objects.filter(user=u).count(), 1)
        self.assertEqual(ExamResult.objects.filter(user=u).count(), 1)
        # na innym urządzeniu po zalogowaniu widać te same wyniki
        c2 = Client()
        c2.login(username="kursant", password="Trudne-Haslo-123")
        self.assertContains(c2.get(reverse("rytmy:wyniki")), "1/1 (100%)".split()[0])

    def test_logout_post(self):
        User.objects.create_user("a", password="Trudne-Haslo-123")
        self.client.login(username="a", password="Trudne-Haslo-123")
        self.assertEqual(self.client.post(reverse("rytmy:logout")).status_code, 302)


class AdminOnlyTests(TestCase):
    """Tryb instruktora i prowadzenie badań: tylko administrator (superużytkownik)."""

    def setUp(self):
        from .models import Study
        self.admin = User.objects.create_superuser("admin", password="x")
        # is_staff nie wystarcza
        self.user = User.objects.create_user("zwykly", password="x", is_staff=True)
        self.own = Study.objects.create(name="Stare", code="STARE2", owner=self.user)
        self.room = Room.objects.create(code="SALA2", owner_key="k", state={"slug": "nsr", "state": "stable"})
        self.pages = [reverse("rytmy:instruktor"), reverse("rytmy:room_csv", args=["SALA2"]),
                      reverse("rytmy:badanie_csv", args=["STARE2"]), reverse("rytmy:badanie_raport", args=["STARE2"])]

    def test_menu(self):
        for user, visible in [(None, False), (self.user, False), (self.admin, True)]:
            c = Client()
            if user:
                c.force_login(user)
            html = c.get(reverse("rytmy:wyniki")).content.decode()
            for text in ("Tryb instruktora", reverse("rytmy:instruktor")):
                self.assertEqual(text in html, visible, (user, text))
            self.assertIn("Badania naukowe", html)  # ta sekcja jest dla wszystkich

    def test_research_cards(self):
        for user, join, lead in [(self.user, True, False), (self.admin, False, True)]:
            self.client.force_login(user)
            html = self.client.get(reverse("rytmy:badania")).content.decode()
            self.assertEqual(("Dołącz jako uczestnik" in html, "Prowadzę badanie" in html), (join, lead), user)
            self.assertNotIn("Stare", html)  # dawne badanie zwykłego konta nie jest na żadnej liście

    def test_anonymous_goes_to_login(self):
        for url in self.pages + [reverse("rytmy:badania")]:
            self.assertRedirects(self.client.get(url), reverse("rytmy:login") + "?next=" + url)

    def test_regular_user_gets_403(self):
        from .models import Study
        self.client.force_login(self.user)
        for url in self.pages + [reverse("rytmy:badanie", args=["STARE2"])]:  # także własne, dawniej założone badanie
            self.assertContains(self.client.get(url), "tylko dla administratora", status_code=403)
        for action in ("create", "demo"):
            self.assertEqual(self.client.post(reverse("rytmy:badania"), {"action": action, "name": "X"}).status_code, 403)
        self.client.post(reverse("rytmy:badanie", args=["STARE2"]), {"action": "delete", "confirm": "STARE2"})
        self.assertEqual(Study.objects.count(), 1)
        self.assertEqual(Room.objects.count(), 1)

    def test_old_room_owner_without_admin(self):
        for user in (None, self.user):  # klucz sali w sesji nie daje już uprawnień prowadzącego
            c = Client()
            if user:
                c.force_login(user)
            s = c.session
            s["sk"], s["room"] = "k", "SALA2"
            s.save()
            self.assertEqual(post(c, "rytmy:api_room_set", {"slug": "vf", "state": "arrest"}, ["SALA2"]).status_code, 403)
            self.assertEqual(c.get(reverse("rytmy:api_room_events", args=["SALA2"])).status_code, 403)
        self.room.refresh_from_db()
        self.assertEqual(self.room.version, 0)


class RoomTests(TestCase):
    def test_room(self):
        self.client.force_login(User.objects.create_superuser("prowadzacy", password="x"))
        r = self.client.get(reverse("rytmy:instruktor"))
        self.assertRedirects(r, reverse("rytmy:instruktor"))
        room = Room.objects.get()
        self.assertContains(self.client.get(reverse("rytmy:instruktor")), room.code)
        ok = post(self.client, "rytmy:api_room_set", {"slug": "vt", "state": "unstable", "ctx": "ból", "art": {"tremor": 1, "zly": 1},
                                                      "pt": {"spo2": "88", "lung": "wheeze", "cond": "asthma", "heart": "zle", "foo": 1, "sbp": "abc"}}, [room.code])
        self.assertEqual(ok.json()["version"], 1)
        room.refresh_from_db()
        self.assertEqual(room.state["art"], {"tremor": True})
        self.assertEqual(room.state["pt"], {"spo2": 88.0, "lung": "wheeze", "cond": "asthma"})
        self.assertEqual(post(self.client, "rytmy:api_room_set", {"slug": "zzz", "state": "stable"}, [room.code]).status_code, 400)

        student = Client()
        self.assertEqual(post(student, "rytmy:api_room_set", {"slug": "vf", "state": "arrest"}, [room.code]).status_code, 403)
        self.assertEqual(student.get(reverse("rytmy:api_room_state", args=[room.code])).json()["state"]["slug"], "vt")
        # bez imienia ekran odsyła do formularza dołączenia
        self.assertRedirects(student.get(reverse("rytmy:ekran", args=[room.code.lower()])), reverse("rytmy:dolacz") + "?kod=" + room.code)
        self.assertContains(student.get(reverse("rytmy:dolacz") + "?kod=" + room.code.lower()), "Imię lub pseudonim")
        self.assertRedirects(student.get(reverse("rytmy:dolacz") + "?kod=" + room.code.lower() + "&imie=Ania"), reverse("rytmy:ekran", args=[room.code]))
        self.assertContains(student.get(reverse("rytmy:ekran", args=[room.code])), "ekran.js")
        post(student, "rytmy:api_room_event", {"type": "shock", "text": "{}", "verdict": "ok"}, [room.code])
        post(student, "rytmy:api_room_event", {"type": "summary", "score": 80, "title": "VF", "verdict": "ok"}, [room.code])
        bob = Client()
        bob.get(reverse("rytmy:dolacz") + "?kod=" + room.code + "&imie=Bob")
        post(bob, "rytmy:api_room_event", {"type": "drug", "verdict": "bad"}, [room.code])
        self.assertEqual(student.get(reverse("rytmy:api_room_events", args=[room.code])).status_code, 403)
        j = self.client.get(reverse("rytmy:api_room_events", args=[room.code])).json()
        self.assertEqual((j["events"][0]["type"], j["events"][0]["who"]), ("shock", "Ania"))
        self.assertEqual([p["nick"] for p in j["people"]], ["Ania", "Bob"])
        self.assertEqual((j["people"][0]["ok"], j["people"][0]["last"]["score"], j["people"][0]["points"]), (2, 80, 84))
        self.assertTrue(j["people"][0]["online"])
        c = self.client.get(reverse("rytmy:room_csv", args=[room.code]))
        self.assertEqual(c.status_code, 200)
        self.assertIn("Ania", c.content.decode("utf-8"))
        self.assertEqual(student.get(reverse("rytmy:room_csv", args=[room.code])).status_code, 302)  # do logowania


class CourseTests(TestCase):
    def test_course_flow(self):
        from datetime import timedelta
        from django.utils import timezone
        from .models import Course, Homework
        teacher, ania = User.objects.create_superuser("instruktor", password="x"), User.objects.create_user("ania", password="x")
        t, s = Client(), Client()
        self.assertEqual(t.get(reverse("rytmy:kursy")).status_code, 302)  # wymaga logowania
        t.force_login(teacher)
        s.force_login(ania)
        # dołącza zwykłe konto, zakłada administrator
        for client, join, create in [(s, True, False), (t, False, True)]:
            html = client.get(reverse("rytmy:kursy")).content.decode()
            self.assertEqual(("Dołącz do kursu" in html, "Załóż kurs" in html), (join, create))
        self.assertEqual(s.post(reverse("rytmy:kursy"), {"action": "create", "name": "Hak"}).status_code, 403)
        r = t.post(reverse("rytmy:kursy"), {"action": "create", "name": "Rok 2"})
        c = Course.objects.get()
        self.assertRedirects(r, reverse("rytmy:kurs", args=[c.code]))
        self.assertContains(s.post(reverse("rytmy:kursy"), {"action": "join", "code": "ZZZZZZ"}), "Nie ma kursu")
        self.assertRedirects(s.post(reverse("rytmy:kursy"), {"action": "join", "code": c.code.lower()}), reverse("rytmy:kurs", args=[c.code]))
        due = (timezone.localdate() + timedelta(days=3)).isoformat()
        t.post(reverse("rytmy:kurs", args=[c.code]), {"action": "hw", "title": "Paski", "kind": "strips", "count": "2", "due": due})
        t.post(reverse("rytmy:kurs", args=[c.code]), {"action": "hw", "title": "Egzamin", "kind": "exam", "min_pct": "70", "due": due})
        s.post(reverse("rytmy:kurs", args=[c.code]), {"action": "hw", "title": "Hak", "due": due})  # kursant nie zadaje prac
        self.assertEqual(Homework.objects.count(), 2)
        nsr = Rhythm.objects.get(slug="nsr")
        for _ in range(2):
            Attempt.objects.create(session_key="k", user=ania, rhythm=nsr, solved=True, tries=1)
        ExamResult.objects.create(session_key="k", user=ania, score=12, total=20)
        page = t.get(reverse("rytmy:kurs", args=[c.code])).content.decode()
        self.assertIn("ania", page)
        self.assertIn("2/2", page)
        self.assertIn("60/70", page)
        self.assertContains(s.get(reverse("rytmy:kurs", args=[c.code])), "2/2 rozpoznanych pasków")
        self.assertIn("ania", t.get(reverse("rytmy:kurs_csv", args=[c.code])).content.decode("utf-8"))
        self.assertEqual(s.get(reverse("rytmy:kurs_csv", args=[c.code])).status_code, 404)
        self.assertRedirects(Client().get(reverse("rytmy:kurs", args=[c.code])), reverse("rytmy:login") + "?next=" + reverse("rytmy:kurs", args=[c.code]))


class ChallengeTests(TestCase):
    def test_week_and_board(self):
        from . import views
        week = views._week()
        slugs = views._week_slugs(week)
        self.assertEqual(slugs, views._week_slugs(week))
        self.assertEqual(len(slugs), 10)
        self.assertEqual(self.client.get(reverse("rytmy:quiz")).context["cfg"]["challenge"]["slugs"], slugs)
        names = dict(Rhythm.objects.values_list("slug", "name"))
        self.assertEqual(post(self.client, "rytmy:api_challenge", {"answers": ["x"]}).status_code, 400)
        j = post(self.client, "rytmy:api_challenge", {"answers": [names[s] for s in slugs], "seconds": 90, "nick": "Ola"}).json()
        self.assertEqual((j["score"], j["place"], j["of"]), (10, 1, 1))
        other = Client()
        j = post(other, "rytmy:api_challenge", {"answers": [names[s] for s in slugs[:5]] + ["nie wiem"] * 5, "seconds": 40, "nick": "Bob"}).json()
        self.assertEqual((j["score"], j["place"]), (5, 2))
        post(self.client, "rytmy:api_challenge", {"answers": ["?"] * 10, "seconds": 5, "nick": "Ola"})
        j = post(other, "rytmy:api_challenge", {"answers": ["?"] * 10, "seconds": 5}).json()
        self.assertEqual([(b["nick"], b["score"]) for b in j["board"]], [("Ola", 10), ("Bob", 5)])  # liczy się najlepszy wynik


class ResearchTests(TestCase):
    def setUp(self):
        from django.contrib.auth.models import User
        self.boss = User.objects.create_superuser("kierownik", password="x-Haslo-123")
        self.stud = User.objects.create_user("student", password="x-Haslo-123")

    def _study(self):
        from .models import Study
        self.client.force_login(self.boss)
        r = self.client.post(reverse("rytmy:badania"), {"action": "create", "name": "Pilot", "design": "rct"})
        return Study.objects.get(name="Pilot")

    def test_full_flow(self):
        from .models import Activity, Assessment, Subject
        from .research_items import ALS_A, ALS_B, ECG_A
        st = self._study()
        self.client.force_login(self.stud)
        # zwykłe konto dołącza kodem w sekcji Badania naukowe
        self.assertContains(self.client.post(reverse("rytmy:badania"), {"action": "join", "code": "ZZZZZZ"}), "Nie ma badania o takim kodzie")
        r = self.client.post(reverse("rytmy:badania"), {"action": "join", "code": st.code.lower()}, follow=True)
        self.assertRedirects(r, reverse("rytmy:badanie", args=[st.code]))
        self.assertContains(r, "Wyrażam zgodę i dołączam")
        self.client.post(reverse("rytmy:badanie", args=[st.code]), {"action": "consent", "agree": "1", "year": "2", "prior": "0"})
        sub = Subject.objects.get(study=st, user=self.stud)
        self.assertEqual(sub.pid, "P001")
        self.assertContains(self.client.get(reverse("rytmy:badania")), "Pilot")  # lista „Twoje badania”
        form = sub.forms[0]
        ecg, als = (ECG_A, ALS_A) if form == "A" else (__import__("rytmy.research_items", fromlist=["x"]).ECG_B, ALS_B)
        names = {r.slug: r.name for r in Rhythm.objects.all()}
        body = {"ecg": [names[s] for s in ecg[:6]] + ["nie wiem"] * 6, "als": [c for _, _, c in als[:5]] + [-1] * 5, "seconds": 600}
        r = self.client.post(reverse("rytmy:badanie_zapisz", args=[st.code, "pre"]), json.dumps(body), content_type="application/json")
        self.assertEqual(r.json()["score"], 11)
        # drugi raz nie wolno
        r = self.client.post(reverse("rytmy:badanie_zapisz", args=[st.code, "pre"]), json.dumps(body), content_type="application/json")
        self.assertEqual(r.status_code, 400)
        # aktywność liczy się między testami
        self.assertTrue(self.client.post(reverse("rytmy:api_activity"), json.dumps({"kind": "quiz", "score": 1}), content_type="application/json").json()["logged"])
        self.assertEqual(Activity.objects.filter(subject=sub).count(), 1)
        # test końcowy zamknięty, dopóki kierownik go nie otworzy
        r = self.client.post(reverse("rytmy:badanie_zapisz", args=[st.code, "post"]), json.dumps(body), content_type="application/json")
        self.assertEqual(r.status_code, 400)
        st.post_open = True
        st.save()
        self.assertEqual(self.client.get(reverse("rytmy:badanie_test", args=[st.code, "post"])).status_code, 200)
        self.client.post(reverse("rytmy:badanie_zapisz", args=[st.code, "post"]), json.dumps(body), content_type="application/json")
        self.assertEqual(Assessment.objects.filter(subject=sub).count(), 2)
        self.assertFalse(self.client.post(reverse("rytmy:api_activity"), json.dumps({"kind": "quiz"}), content_type="application/json").json()["logged"])
        if sub.group == "I":
            self.client.post(reverse("rytmy:badanie", args=[st.code]), {"action": "sus", **{f"q{i}": "5" if i % 2 == 0 else "1" for i in range(10)}})
            sub.refresh_from_db()
            self.assertEqual(sub.sus.score, 100)
        # kierownik widzi panel, raport i CSV bez nazw kont
        self.client.force_login(self.boss)
        self.assertContains(self.client.get(reverse("rytmy:badanie", args=[st.code])), "Przepływ uczestników")
        csv_txt = self.client.get(reverse("rytmy:badanie_csv", args=[st.code])).content.decode("utf-8-sig")
        self.assertIn("P001", csv_txt)
        self.assertNotIn("student", csv_txt)
        # wycofanie usuwa dane
        self.client.force_login(self.stud)
        self.client.post(reverse("rytmy:badanie", args=[st.code]), {"action": "withdraw"})
        self.assertFalse(Subject.objects.filter(study=st).exists())

    def test_randomization_balanced(self):
        from .models import Study
        from .research import _assign
        st = self._study()
        groups = [_assign(st, i)[0] for i in range(40)]
        self.assertEqual(groups.count("I"), 20)
        for b in range(10):
            self.assertEqual(groups[4 * b:4 * b + 4].count("I"), 2)

    def test_demo_dashboard_and_report(self):
        self._study()
        r = self.client.post(reverse("rytmy:badania"), {"action": "demo"})
        self.assertEqual(r.status_code, 302)
        page = self.client.get(r["Location"])
        self.assertContains(page, "DANE SYMULOWANE")
        self.assertContains(page, "ANCOVA")
        code = r["Location"].rstrip("/").split("/")[-1]
        rep = self.client.get(reverse("rytmy:badanie_raport", args=[code]))
        self.assertContains(rep, "Wyniki – szkic opisu")
        self.assertContains(page, "Analiza pytań testu")
        self.assertContains(page, "KR-20")
        self.assertContains(page, 'class="consort"')
        self.assertContains(rep, "Schemat przepływu uczestników (CONSORT)")
        # obcy nie widzi badania demonstracyjnego
        self.client.force_login(self.stud)
        self.assertEqual(self.client.get(reverse("rytmy:badanie", args=[code])).status_code, 404)

    def test_stats_match_reference(self):
        from . import stats as S
        # wartości referencyjne policzone w SciPy 1.18
        pre = [4, 6, 5, 7, 8, 6, 5, 9, 7, 6]
        post = [6, 7, 7, 9, 8, 8, 6, 11, 9, 7]
        self.assertAlmostEqual(S.paired_t(pre, post)["p"], 8.7714e-05, delta=1e-8)
        self.assertEqual(S.sus_score([3] * 10), 50)
        self.assertEqual(S.sample_size(.5), 64)

    def test_item_analysis(self):
        from . import stats as S
        # KR-20 dla pozycji 0/1 równa się alfa Cronbacha
        m = [[1, 1, 1, 0], [1, 1, 0, 0], [1, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [1, 1, 0, 1]]
        n, k = len(m), 4
        var = lambda xs: sum((x - sum(xs) / len(xs)) ** 2 for x in xs) / len(xs)
        alpha = k / (k - 1) * (1 - sum(var([r[i] for r in m]) for i in range(k)) / var([sum(r) for r in m]))
        self.assertAlmostEqual(S.kr20(m), alpha, places=10)
        it = S.item_stats(m)
        self.assertAlmostEqual(it[0]["p"], 5 / 6)
        self.assertGreater(it[1]["r"], 0)
        # w danych symulowanych KR-20 da się policzyć dla obu wersji
        from .research import item_analysis, make_demo
        st = make_demo(self.boss)
        ia = item_analysis(st)
        self.assertEqual([f["form"] for f in ia], ["A", "B"])
        self.assertTrue(all(f["n"] > 20 and f["kr20"] is not None for f in ia))
        self.assertEqual(len(ia[0]["items"]), 22)
