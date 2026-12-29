# Puls Wiedzy (pulswiedzy.pl)

Autor: Bartłomiej Miłak

Nauka rozpoznawania rytmów na monitorze-defibrylatorze „DS-12”:

- quiz z egzaminem – 37 rytmów i wzorców (w tym 12-odprowadzeniowe oraz dziecięce i noworodkowe),
- trening pomiarów (częstość, PR, QRS, QT/QTc, oś) i pełnego opisu EKG, przypadek tygodnia z archiwum, ćwiczenie dnia z serią dni,
- EKG od podstaw (bez logowania): animowana praca serca i cykl PQRST, miejsca naklejania elektrod (także V3R–V6R i V7–V9),
  12 odprowadzeń z rzutem wektora serca, papier EKG i odczyt krok po kroku,
- symulator patologii w zakładce EKG (bez logowania): praca serca w każdym z 37 rytmów i chorób z Atlasu – fala pobudzenia, skurcz ścian,
  zastawki, przepływ krwi, tętno i ciśnienie zsynchronizowane z zapisem, zwolnione tempo, porównanie ze zdrowym sercem i 12 odprowadzeń,
- fizjologia człowieka (bez logowania): krążenie, oddychanie, transport tlenu i mechanizmy obronne, a na końcu symulator
  25 stanów ustroju (34 obrazy z odmianami ciężkości) na modelu całego ciała – od snu i wysiłku po wstrząs, zatrucia i kwasicę;
  tętno, ciśnienie, wysycenie, kapnogram, mleczan, pH i diureza wyliczają się z równań fizjologicznych, nie są wpisane na sztywno,
- atlas z porównywarką dwóch rytmów (klasyczne pułapki, różnice w kryteriach),
- symulator z 24 scenariuszami (NZK z ukrytą przyczyną 4H/4T, udar, uraz głowy, oparzenia, poród, NLS noworodka, hipotermia, sepsa, dzieci),
  zdarzeniami losowymi (wymioty, odłączona elektroda, brak tlenu, utrata dostępu, bateria, rodzina), raportem z osią czasu i drukiem do PDF,
- ABCDE, GCS, SAMPLE, drogi oddechowe z kapnografią, 47 leków ze strzykawką, kalkulator dawek, karta MCR, fiszki,
- algorytmy ALS, NLS i normy u dzieci, tryb ciemny, pełna wersja angielska (przycisk EN),
- tryb instruktora dla wielu kursantów (ranking, zestawy zajęć, eksport do Excela), konta i wyniki, aplikacja offline (PWA).

## Uruchomienie

```bash
python -m venv venv && source venv/bin/activate     # Windows: venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate          # tworzy bazę i wczytuje 26 rytmów
python manage.py createsuperuser  # administrator: /admin/, tryb instruktora, prowadzenie badań, zakładanie kursów
python manage.py runserver
```

Otwórz http://127.0.0.1:8000/

## Co gdzie jest

| Adres | Co |
|---|---|
| `/` | Aplikacja: Quiz, Symulator, Trening, EKG, Fizjologia, Atlas, Algorytmy, Leki, Fiszki (przełączanie zakładkami) |
| `/ekg/` | EKG od podstaw: praca serca i PQRST, elektrody, odprowadzenia, odczyt, symulator patologii; dla wszystkich, także niezalogowanych |
| `/fizjologia/` | Fizjologia człowieka: krążenie, oddychanie, transport tlenu, regulacja i symulator 25 stanów ustroju na modelu ciała; dla wszystkich, także niezalogowanych |
| `/wyniki/` | Skuteczność w rytmach, aktywność z 14 dni, egzaminy; `/wyniki/csv/` – eksport do Excela |
| `/instruktor/` | Tylko administrator. Prowadzący: gotowe zestawy zajęć, rytm, stan i parametry pacjenta, ranking kursantów na żywo, eksport sali do CSV |
| `/ekran/` | Kursant wpisuje kod sali i imię (widoczne w rankingu) |
| `/konto/nowe/`, `/konto/logowanie/` | Konto: wyniki na każdym urządzeniu (wcześniejsze odpowiedzi przechodzą na konto) |
| `/admin/` | Rytmy, odpowiedzi, egzaminy, sale |

## Aplikacja na telefon (PWA)

Strona ma manifest i service worker (`/sw.js`). Na telefonie: menu przeglądarki → „Dodaj do ekranu głównego”.
Bez internetu działają symulator, EKG od podstaw, fizjologia człowieka, atlas, algorytmy, leki, fiszki i quiz (sprawdzanie lokalne, wyniki
nie zapisują się wtedy w bazie). Instalacja wymaga HTTPS (poza `localhost`).

## Wdrożenie na własną domenę

Pliki: `Dockerfile`, `docker-compose.yml` (PostgreSQL + aplikacja + Caddy z automatycznym HTTPS), `Caddyfile`,
`render.yaml`, `Procfile`, `backup.sh`. Bez `DATABASE_URL` aplikacja używa SQLite (wystarcza do testów i małych grup).

**Zalecane: VPS w UE z Dockerem** (np. 2 vCPU / 4 GB RAM, serwerownia w Polsce lub Niemczech – ważne przy danych z badań):

```bash
git clone … /opt/pulswiedzy && cd /opt/pulswiedzy
cp .env.example .env        # domena, klucz, hasło do bazy
docker compose up -d --build
docker compose exec web python manage.py createsuperuser
crontab -e                  # 0 3 * * * cd /opt/pulswiedzy && ./backup.sh
```

W DNS (np. w Cloudflare) ustaw rekord A domeny na IP serwera. Caddy sam pobierze certyfikat HTTPS.

**Render.com (bez administrowania serwerem):** repozytorium na GitHubie → Render → New → Blueprint.
`render.yaml` zakłada bazę PostgreSQL i aplikację we Frankfurcie.

**Wydajność (test `loadtest.py`, 2 rdzenie, gunicorn 3×8, PostgreSQL 16):**
100 osób robiących quiz jednocześnie – 0 błędów, mediana 9 ms, p95 42 ms;
300 osób klikających bez przerwy – 0 błędów, mediana 0,44 s.

```bash
python loadtest.py https://twoja-domena.pl --users 100 --seconds 60
```

Zmienne: `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=0`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, `DATABASE_URL`
(albo `DJANGO_DB_PATH` dla SQLite), `WEB_CONCURRENCY`, `DJANGO_SSL_REDIRECT` (domyślnie 1).

## Badania naukowe

Menu konta → **Badania naukowe**. Administrator widzi tam „Prowadzę badanie”, zwykłe konto „Dołącz jako uczestnik”.
Kierownik badania (administrator) tworzy badanie (dwie grupy z losowaniem blokowym albo jedna grupa),
uczestnicy dołączają kodem, wyrażają zgodę i wypełniają test wstępny (12 zapisów EKG + 10 pytań ALS), potem końcowy
(wersje A/B w kolejności zrównoważonej) i ankietę SUS. Platforma zapisuje aktywność uczestnika między testami.
Panel liczy: test t dla prób zależnych, Wilcoxona, ANCOVA (główna analiza), Welcha, Manna–Whitneya, Spearmana, SUS;
raport do druku/PDF z gotowym szkicem akapitu „Wyniki”; eksport CSV (tylko numery uczestników) do SPSS/R.
Panel pokazuje też schemat przepływu uczestników (CONSORT) i analizę pytań testu: trudność, moc różnicującą
(skorygowana korelacja z sumą) i rzetelność KR-20, osobno dla wersji A i B – przydatne w pilotażu.
Przycisk „Utwórz przykład z danymi symulowanymi” pokazuje panel na fikcyjnych danych (wyraźnie oznaczonych).
Pytania testu są w `rytmy/research_items.py` (zgodne z Wytycznymi ERC 2025, tłumaczenie PRR) – przed badaniem musi je zatwierdzić ekspert.

## Testy

```bash
python manage.py test rytmy
```

## Wersja angielska

Przycisk EN w nagłówku przełącza całą aplikację na angielski: interfejs, kryteria rytmów, scenariusze, komunikaty symulatora,
fiszki, przypadki, algorytmy oraz komunikaty głosowe AED i zespołu. Tłumaczenie działa w przeglądarce
(`static/rytmy/en-dict.js`), więc baza i panel administracyjny pozostają po polsku.

## Uwaga

Materiał szkoleniowy. Zapisy EKG są generowane komputerowo, a reakcje pacjenta uproszczone.
Lista leków i dawki są orientacyjne – sprawdź je z aktualnymi przepisami, wytycznymi ERC/PRR i protokołami
swojej jednostki. Nie służy do podejmowania decyzji klinicznych.
