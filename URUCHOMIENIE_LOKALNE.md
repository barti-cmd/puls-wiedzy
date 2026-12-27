# Uruchomienie lokalne (Docker)

Potrzebny jest tylko działający [Docker Desktop](https://www.docker.com/products/docker-desktop/).
Wersja bez Dockera (venv) jest opisana w [README.md](README.md#uruchomienie).

## Pierwsze uruchomienie

W katalogu projektu:

```bash
docker build -t puls-wiedzy .
docker run -d --name puls-wiedzy -p 127.0.0.1:8000:8000 \
  -e DJANGO_DEBUG=1 -v puls-wiedzy-data:/data puls-wiedzy
```

Otwórz http://localhost:8000/

- Migracje i wczytanie rytmów wykonują się same przy starcie kontenera.
- Baza SQLite leży w wolumenie `puls-wiedzy-data`, więc usunięcie kontenera nie kasuje danych.
- `DJANGO_DEBUG=1` jest lokalnie konieczne: bez niego aplikacja przekierowuje wszystko na HTTPS i nie otworzy się na `localhost`.

## Na co dzień

```bash
docker start puls-wiedzy      # uruchom
docker stop puls-wiedzy       # zatrzymaj
docker logs -f puls-wiedzy    # logi (Ctrl+C kończy podgląd)
```

Konto administratora (panel http://localhost:8000/admin/, **Tryb instruktora**, prowadzenie badań i zakładanie kursów – zwykłe konta tego nie widzą):

```bash
docker exec -it puls-wiedzy python manage.py createsuperuser
```

Testy:

```bash
docker exec puls-wiedzy python manage.py test rytmy
```

## Po zmianie kodu

Kod jest kopiowany do obrazu, więc zmiany widać dopiero po przebudowaniu:

```bash
docker build -t puls-wiedzy .
docker rm -f puls-wiedzy
docker run -d --name puls-wiedzy -p 127.0.0.1:8000:8000 \
  -e DJANGO_DEBUG=1 -v puls-wiedzy-data:/data puls-wiedzy
```

## Usunięcie wszystkiego

**Uwaga:** ostatnie polecenie bezpowrotnie kasuje lokalną bazę (konta, wyniki, badania).

```bash
docker rm -f puls-wiedzy
docker rmi puls-wiedzy
docker volume rm puls-wiedzy-data
```

## Typowe problemy

| Objaw | Rozwiązanie |
|---|---|
| `Cannot connect to the Docker daemon` | Uruchom Docker Desktop i poczekaj, aż wystartuje |
| `container name "/puls-wiedzy" is already in use` | Kontener już istnieje: `docker start puls-wiedzy` albo najpierw `docker rm -f puls-wiedzy` |
| `port is already allocated` / `address already in use` | Port 8000 jest zajęty: użyj `-p 127.0.0.1:8001:8000` i adresu http://localhost:8001/ |
| Przeglądarka przechodzi na `https://localhost` | Kontener wystartował bez `-e DJANGO_DEBUG=1`: usuń go i uruchom ponownie z tą opcją |
| Po przebudowaniu widać stary JS/CSS | Service worker podaje pliki statyczne z pamięci podręcznej. W Chrome: DevTools → Application → Service workers → zaznacz „Bypass for network” (działa przy otwartych DevTools). Na stałe: zmień wartość `VER` w `rytmy/static/rytmy/sw.js` i przebuduj obraz |

## A `docker compose`?

`docker-compose.yml` to konfiguracja **produkcyjna** (PostgreSQL + aplikacja + Caddy z HTTPS dla prawdziwej domeny)
i wymaga pliku `.env`. Do pracy lokalnej używaj poleceń z tego pliku.
