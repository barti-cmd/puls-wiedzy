from django.conf import settings
from django.db import models


class Rhythm(models.Model):
    """Rytm EKG albo wzorzec 12-odprowadzeniowy: nazwa, kryteria i wskazówka.

    Kształt zapisu rysuje przeglądarka (static/rytmy/ekg.js) na podstawie pola `slug`,
    więc nowy rytm dodany w panelu potrzebuje też generatora w ekg.js.
    """

    class Group(models.IntegerChoices):
        SINUS = 0, "Zatokowe"
        SUPRA = 1, "Nadkomorowe"
        BLOCK = 2, "Bloki przewodzenia"
        VENT = 3, "Komorowe"
        OTHER = 4, "Inne"
        TWELVE = 5, "Zmiany w 12 odprowadzeniach"
        CHILD = 6, "Dzieci i noworodki"

    slug = models.SlugField("identyfikator", unique=True, help_text="Musi pasować do generatora w static/rytmy/ekg.js.")
    name = models.CharField("nazwa", max_length=120)
    name_en = models.CharField("nazwa angielska", max_length=120, blank=True)
    group = models.PositiveSmallIntegerField("grupa", choices=Group.choices)
    basic = models.BooleanField("w zestawie podstawowym", default=False)
    rate = models.CharField("częstość", max_length=200)
    regularity = models.CharField("miarowość", max_length=200)
    p_waves = models.CharField("załamki P", max_length=200)
    pr = models.CharField("odstęp PR", max_length=200)
    qrs = models.CharField("zespoły QRS", max_length=250)
    tip = models.TextField("jak rozpoznać")
    aliases = models.TextField("dodatkowe akceptowane nazwy", blank=True,
                               help_text="Jedna nazwa w linii. Wielkość liter i polskie znaki nie mają znaczenia.")
    order = models.PositiveSmallIntegerField("kolejność", default=0)
    active = models.BooleanField("aktywny", default=True)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "rytm"
        verbose_name_plural = "rytmy"

    def __str__(self):
        return self.name

    @property
    def criteria(self):
        return [("Częstość", self.rate), ("Miarowość", self.regularity), ("Załamki P", self.p_waves),
                ("Odstęp PR", self.pr), ("Zespoły QRS", self.qrs)]

    def alias_list(self):
        return [a.strip() for a in self.aliases.splitlines() if a.strip()]


class Attempt(models.Model):
    """Jeden pasek w quizie: czy trafiony, ile prób i podpowiedzi."""

    session_key = models.CharField("sesja", max_length=40, db_index=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.CASCADE,
                             verbose_name="użytkownik", related_name="ekg_attempts")
    rhythm = models.ForeignKey(Rhythm, on_delete=models.CASCADE, verbose_name="rytm", related_name="attempts")
    solved = models.BooleanField("rozpoznany", default=False)
    tries = models.PositiveSmallIntegerField("próby", default=0)
    hints = models.PositiveSmallIntegerField("podpowiedzi", default=0)
    created = models.DateTimeField("kiedy", auto_now_add=True)

    class Meta:
        ordering = ["-created", "-id"]
        verbose_name = "odpowiedź"
        verbose_name_plural = "odpowiedzi"

    @property
    def clean(self):
        """Trafiony za pierwszym razem i bez podpowiedzi."""
        return self.solved and self.tries == 1 and self.hints == 0

    def __str__(self):
        return f"{self.rhythm} – {'trafiony' if self.solved else 'nie'}"


class ExamResult(models.Model):
    """Egzamin: 20 pasków bez podpowiedzi."""

    session_key = models.CharField("sesja", max_length=40, db_index=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.CASCADE,
                             verbose_name="użytkownik", related_name="ekg_exams")
    level = models.CharField("zakres", max_length=10, default="basic")
    score = models.PositiveSmallIntegerField("poprawne")
    total = models.PositiveSmallIntegerField("wszystkie")
    seconds = models.PositiveIntegerField("czas (s)", default=0)
    details = models.JSONField("odpowiedzi", default=list)
    created = models.DateTimeField("kiedy", auto_now_add=True)

    class Meta:
        ordering = ["-created"]
        verbose_name = "egzamin"
        verbose_name_plural = "egzaminy"

    @property
    def percent(self):
        return round(100 * self.score / self.total) if self.total else 0


class Room(models.Model):
    """Tryb instruktora: prowadzący ustawia stan pacjenta, ekran kursantów go odczytuje."""

    code = models.CharField("kod", max_length=8, unique=True)
    owner_key = models.CharField("sesja prowadzącego", max_length=40, db_index=True)
    state = models.JSONField("stan", default=dict)
    version = models.PositiveIntegerField("wersja", default=0)
    events = models.JSONField("zdarzenia", default=list)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "sala"
        verbose_name_plural = "sale"

    def __str__(self):
        return self.code


class Participant(models.Model):
    """Kursant w sali instruktora: imię, obecność i zebrane punkty."""

    room = models.ForeignKey(Room, on_delete=models.CASCADE, related_name="participants", verbose_name="sala")
    key = models.CharField("sesja", max_length=40)
    nick = models.CharField("imię / pseudonim", max_length=40)
    joined = models.DateTimeField("dołączył", auto_now_add=True)
    seen = models.DateTimeField("ostatnio widziany", auto_now_add=True)
    actions = models.PositiveIntegerField("działania", default=0)
    ok = models.PositiveIntegerField("dobre decyzje", default=0)
    warn = models.PositiveIntegerField("uwagi", default=0)
    bad = models.PositiveIntegerField("błędy", default=0)
    scores = models.JSONField("wyniki scenariuszy", default=list)

    class Meta:
        unique_together = [("room", "key")]
        ordering = ["joined"]
        verbose_name = "kursant w sali"
        verbose_name_plural = "kursanci w sali"

    def __str__(self):
        return f"{self.nick} ({self.room})"

    @property
    def points(self):
        """Ranking: średni wynik scenariuszy + 2 pkt za dobrą decyzję − 5 za błąd."""
        avg = sum(s["score"] for s in self.scores) / len(self.scores) if self.scores else 0
        return round(avg + 2 * self.ok - 5 * self.bad - self.warn)


class Course(models.Model):
    """Kurs prowadzony przez instruktora: kursanci dołączają kodem, instruktor zadaje prace domowe."""

    name = models.CharField("nazwa", max_length=120)
    code = models.CharField("kod", max_length=8, unique=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ekg_courses", verbose_name="prowadzący")
    created = models.DateTimeField("utworzony", auto_now_add=True)

    class Meta:
        ordering = ["-created"]
        verbose_name = "kurs"
        verbose_name_plural = "kursy"

    def __str__(self):
        return f"{self.name} ({self.code})"


class Membership(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="members", verbose_name="kurs")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ekg_memberships", verbose_name="kursant")
    joined = models.DateTimeField("dołączył", auto_now_add=True)

    class Meta:
        unique_together = [("course", "user")]
        ordering = ["user__username"]
        verbose_name = "uczestnik kursu"
        verbose_name_plural = "uczestnicy kursu"


class Homework(models.Model):
    """Praca domowa: N rozpoznanych pasków albo egzamin z wynikiem co najmniej X% do terminu."""

    class Kind(models.TextChoices):
        STRIPS = "strips", "Rozpoznane paski w quizie"
        EXAM = "exam", "Egzamin z minimalnym wynikiem"

    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="homework", verbose_name="kurs")
    title = models.CharField("tytuł", max_length=120)
    kind = models.CharField("rodzaj", max_length=10, choices=Kind.choices, default=Kind.STRIPS)
    count = models.PositiveSmallIntegerField("liczba pasków", default=20)
    min_pct = models.PositiveSmallIntegerField("minimalny wynik egzaminu (%)", default=80)
    due = models.DateField("termin")
    created = models.DateTimeField("zadano", auto_now_add=True)

    class Meta:
        ordering = ["due", "id"]
        verbose_name = "praca domowa"
        verbose_name_plural = "prace domowe"

    def __str__(self):
        return self.title

    def progress(self, user):
        """(wartość, cel, zaliczone) dla kursanta – liczone od zadania do końca dnia terminu."""
        if self.kind == self.Kind.EXAM:
            exams = ExamResult.objects.filter(user=user, created__gte=self.created, created__date__lte=self.due)
            best = max([e.percent for e in exams] + [0])
            return best, self.min_pct, best >= self.min_pct
        n = Attempt.objects.filter(user=user, solved=True, created__gte=self.created, created__date__lte=self.due).count()
        return min(n, self.count), self.count, n >= self.count


class ChallengeResult(models.Model):
    """Wyzwanie tygodnia: te same paski dla wszystkich, ranking wg liczby trafień i czasu."""

    week = models.CharField("tydzień", max_length=8, db_index=True)
    session_key = models.CharField("sesja", max_length=40)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.CASCADE, related_name="ekg_challenges", verbose_name="użytkownik")
    nick = models.CharField("pseudonim", max_length=40)
    score = models.PositiveSmallIntegerField("trafienia")
    total = models.PositiveSmallIntegerField("paski")
    seconds = models.PositiveIntegerField("czas (s)")
    created = models.DateTimeField("kiedy", auto_now_add=True)

    class Meta:
        ordering = ["-score", "seconds", "created"]
        verbose_name = "wynik wyzwania"
        verbose_name_plural = "wyniki wyzwań"


# ---------- badania naukowe: test wstępny/końcowy, grupy, SUS, aktywność ----------

class Study(models.Model):
    """Badanie: uczestnicy dołączają kodem, wyrażają zgodę, wypełniają test wstępny i końcowy oraz ankietę SUS."""

    class Design(models.TextChoices):
        RCT = "rct", "Dwie grupy: interwencja i kontrola (losowy przydział)"
        SINGLE = "single", "Jedna grupa: test przed i po"

    name = models.CharField("nazwa", max_length=160)
    code = models.CharField("kod", max_length=8, unique=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ekg_studies", verbose_name="kierownik badania")
    design = models.CharField("schemat", max_length=8, choices=Design.choices, default=Design.RCT)
    consent = models.TextField("informacja i zgoda")
    recruiting = models.BooleanField("rekrutacja otwarta", default=True)
    pre_open = models.BooleanField("test wstępny dostępny", default=True)
    post_open = models.BooleanField("test końcowy dostępny", default=False)
    demo = models.BooleanField("dane demonstracyjne (symulowane)", default=False)
    created = models.DateTimeField("utworzone", auto_now_add=True)

    class Meta:
        ordering = ["-created"]
        verbose_name = "badanie"
        verbose_name_plural = "badania"

    def __str__(self):
        return f"{self.name} ({self.code})"


class Subject(models.Model):
    """Uczestnik badania – w analizach i eksporcie występuje tylko jako numer (P001…)."""

    GROUPS = [("I", "Interwencja"), ("K", "Kontrola")]

    study = models.ForeignKey(Study, on_delete=models.CASCADE, related_name="subjects", verbose_name="badanie")
    pid = models.CharField("numer", max_length=8)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.CASCADE, related_name="ekg_subjects", verbose_name="konto")
    group = models.CharField("grupa", max_length=1, choices=GROUPS, default="I")
    forms = models.CharField("kolejność wersji testu", max_length=2, default="AB")
    year = models.PositiveSmallIntegerField("rok studiów", null=True, blank=True)
    prior = models.BooleanField("wcześniejszy kurs EKG/ALS", null=True, blank=True)
    consent_at = models.DateTimeField("zgoda wyrażona")
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("study", "pid")]
        ordering = ["pid"]
        verbose_name = "uczestnik badania"
        verbose_name_plural = "uczestnicy badania"

    def __str__(self):
        return f"{self.pid} ({self.study.code})"


class Assessment(models.Model):
    PHASES = [("pre", "Test wstępny"), ("post", "Test końcowy")]

    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="tests", verbose_name="uczestnik")
    phase = models.CharField("etap", max_length=4, choices=PHASES)
    form = models.CharField("wersja", max_length=1)
    ecg = models.PositiveSmallIntegerField("EKG – poprawne")
    ecg_total = models.PositiveSmallIntegerField("EKG – pytania")
    als = models.PositiveSmallIntegerField("ALS – poprawne")
    als_total = models.PositiveSmallIntegerField("ALS – pytania")
    seconds = models.PositiveIntegerField("czas (s)", default=0)
    details = models.JSONField("odpowiedzi", default=dict)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("subject", "phase")]
        verbose_name = "test badania"
        verbose_name_plural = "testy badania"

    @property
    def total(self):
        return self.ecg + self.als


class SusResponse(models.Model):
    subject = models.OneToOneField(Subject, on_delete=models.CASCADE, related_name="sus", verbose_name="uczestnik")
    items = models.JSONField("odpowiedzi 1–5")
    score = models.FloatField("wynik SUS")
    comment = models.TextField("komentarz", blank=True)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "ankieta SUS"
        verbose_name_plural = "ankiety SUS"


class Activity(models.Model):
    """Ślad aktywności uczestnika na platformie między testami (rodzaj ćwiczenia i wynik)."""

    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="activity", verbose_name="uczestnik")
    kind = models.CharField("rodzaj", max_length=20)
    score = models.SmallIntegerField("wynik", null=True, blank=True)
    created = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["created"]
        verbose_name = "aktywność"
        verbose_name_plural = "aktywność"
