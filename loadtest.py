"""Test obciążenia: N wirtualnych kursantów robi quiz jednocześnie (bez dodatkowych bibliotek).

Użycie:  python loadtest.py http://127.0.0.1:8000 --users 100 --seconds 60 --think 1.0
Każdy kursant: otwiera stronę, pobiera CSS, potem w pętli losuje pasek, odpowiada, co jakiś czas otwiera wyniki.
"""
import argparse
import http.client
import json
import random
import statistics
import threading
import time
from urllib.parse import urlparse

ANSWERS = ["migotanie przedsionków", "rytm zatokowy", "częstoskurcz komorowy", "asystolia", "blok AV III stopnia", "nie wiem"]


class User(threading.Thread):
    def __init__(self, base, until, think, log):
        super().__init__(daemon=True)
        u = urlparse(base)
        self.host, self.port, self.until, self.think, self.log = u.hostname, u.port or 80, until, think, log
        self.cookies = {}

    def req(self, method, path, body=None, name=None):
        h = {"Cookie": "; ".join(f"{k}={v}" for k, v in self.cookies.items()), "Accept-Encoding": "gzip"}
        if body is not None:
            h.update({"Content-Type": "application/json", "X-CSRFToken": self.cookies.get("csrftoken", "")})
        t0 = time.perf_counter()
        try:
            self.c.request(method, path, body=json.dumps(body) if body is not None else None, headers=h)
            r = self.c.getresponse()
            r.read()
            ok = r.status < 400
            for k, v in r.getheaders():
                if k.lower() == "set-cookie":
                    kv = v.split(";", 1)[0].split("=", 1)
                    self.cookies[kv[0]] = kv[1]
        except Exception:
            ok = False
            self.c.close()
            self.c = http.client.HTTPConnection(self.host, self.port, timeout=30)
        self.log.append((name or path, time.perf_counter() - t0, ok))

    def run(self):
        self.c = http.client.HTTPConnection(self.host, self.port, timeout=30)
        self.req("GET", "/", name="strona główna")
        self.req("GET", "/static/rytmy/style.css", name="CSS")
        n = 0
        while time.time() < self.until:
            self.req("GET", "/api/pasek/", name="nowy pasek")
            time.sleep(random.uniform(.5, 1.5) * self.think)
            self.req("POST", "/api/sprawdz/", {"answer": random.choice(ANSWERS)}, name="sprawdź odpowiedź")
            n += 1
            if n % 8 == 0:
                self.req("GET", "/wyniki/", name="moje wyniki")
            time.sleep(random.uniform(.5, 1.5) * self.think)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("base")
    ap.add_argument("--users", type=int, default=100)
    ap.add_argument("--seconds", type=int, default=60)
    ap.add_argument("--think", type=float, default=1.0, help="średni czas namysłu kursanta (s)")
    a = ap.parse_args()
    log = []
    until = time.time() + a.seconds
    users = [User(a.base, until, a.think, log) for _ in range(a.users)]
    t0 = time.time()
    for u in users:
        u.start()
        time.sleep(2 / a.users)  # wszyscy wchodzą w ciągu ~2 s
    for u in users:
        u.join()
    dur = time.time() - t0
    lat = sorted(x[1] for x in log)
    errs = sum(1 for x in log if not x[2])
    q = lambda p: lat[min(len(lat) - 1, int(p * len(lat)))] * 1000
    print(f"{a.users} kursantów, {dur:.0f} s: {len(log)} żądań ({len(log) / dur:.0f}/s), błędy: {errs} ({100 * errs / max(1, len(log)):.2f}%)")
    print(f"czas odpowiedzi: mediana {q(.5):.0f} ms, p95 {q(.95):.0f} ms, p99 {q(.99):.0f} ms, max {lat[-1] * 1000:.0f} ms")
    by = {}
    for name, t, ok in log:
        by.setdefault(name, []).append(t)
    for name, ts in by.items():
        ts.sort()
        print(f"  {name:20s} n={len(ts):6d}  mediana {statistics.median(ts) * 1000:6.0f} ms  p95 {ts[int(.95 * (len(ts) - 1))] * 1000:6.0f} ms")


if __name__ == "__main__":
    main()
