"""Statystyka do modułu badań – czysty Python, bez numpy/scipy (żeby wdrożenie było lekkie).

Zawiera: statystyki opisowe, test t dla prób zależnych i Welcha, Wilcoxona, Manna–Whitneya,
korelację Spearmana, ANCOVA (wynik końcowy ~ grupa + wynik wstępny) oraz wielkości efektu.
Wyniki zgadzają się ze scipy (patrz tests.py). Wartości p dla testów rangowych – przybliżenie normalne.
"""
import math
from statistics import mean, median, stdev


# ---------- rozkłady ----------

def _betacf(a, b, x):
    m_max, eps, fpmin = 300, 3e-14, 1e-300
    qab, qap, qam = a + b, a + 1, a - 1
    c, d = 1.0, 1 - qab * x / qap
    d = 1 / (d if abs(d) > fpmin else fpmin)
    h = d
    for m in range(1, m_max + 1):
        m2 = 2 * m
        aa = m * (b - m) * x / ((qam + m2) * (a + m2))
        d = 1 + aa * d
        d = 1 / (d if abs(d) > fpmin else fpmin)
        c = 1 + aa / c
        c = c if abs(c) > fpmin else fpmin
        h *= d * c
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
        d = 1 + aa * d
        d = 1 / (d if abs(d) > fpmin else fpmin)
        c = 1 + aa / c
        c = c if abs(c) > fpmin else fpmin
        de = d * c
        h *= de
        if abs(de - 1) < eps:
            break
    return h


def betainc(a, b, x):
    """Regularyzowana niekompletna funkcja beta I_x(a, b)."""
    if x <= 0:
        return 0.0
    if x >= 1:
        return 1.0
    lbt = math.lgamma(a + b) - math.lgamma(a) - math.lgamma(b) + a * math.log(x) + b * math.log(1 - x)
    if x < (a + 1) / (a + b + 2):
        return math.exp(lbt) * _betacf(a, b, x) / a
    return 1 - math.exp(lbt) * _betacf(b, a, 1 - x) / b


def t_sf2(t, df):
    """Dwustronne p dla statystyki t."""
    if df <= 0 or t != t:
        return float("nan")
    return betainc(df / 2, 0.5, df / (df + t * t))


def t_ppf(q, df):
    """Kwantyl rozkładu t (bisekcja) – do przedziałów ufności."""
    lo, hi = 0.0, 1000.0
    target = 2 * (1 - q)
    for _ in range(200):
        mid = (lo + hi) / 2
        if t_sf2(mid, df) > target:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def norm_sf2(z):
    return math.erfc(abs(z) / math.sqrt(2))


# ---------- opis ----------

def _q(xs, p):
    s = sorted(xs)
    k = (len(s) - 1) * p
    f = math.floor(k)
    return s[f] + (s[min(f + 1, len(s) - 1)] - s[f]) * (k - f)


def describe(xs):
    xs = [float(x) for x in xs if x is not None]
    n = len(xs)
    if not n:
        return {"n": 0}
    return {"n": n, "mean": mean(xs), "sd": stdev(xs) if n > 1 else 0.0, "median": median(xs),
            "q1": _q(xs, .25), "q3": _q(xs, .75), "min": min(xs), "max": max(xs)}


def ci_mean(xs, level=.95):
    n = len(xs)
    if n < 2:
        return None
    m, s = mean(xs), stdev(xs)
    h = t_ppf(1 - (1 - level) / 2, n - 1) * s / math.sqrt(n)
    return m - h, m + h


# ---------- testy ----------

def paired_t(pre, post):
    d = [b - a for a, b in zip(pre, post)]
    n = len(d)
    if n < 3:
        return None
    md, sd = mean(d), stdev(d)
    if sd == 0:
        return None
    t = md / (sd / math.sqrt(n))
    lo, hi = ci_mean(d)
    return {"n": n, "diff": md, "ci": (lo, hi), "t": t, "df": n - 1, "p": t_sf2(t, n - 1), "dz": md / sd}


def welch_t(a, b):
    na, nb = len(a), len(b)
    if na < 2 or nb < 2:
        return None
    ma, mb, va, vb = mean(a), mean(b), stdev(a) ** 2, stdev(b) ** 2
    se = math.sqrt(va / na + vb / nb)
    if se == 0:
        return None
    t = (ma - mb) / se
    df = (va / na + vb / nb) ** 2 / ((va / na) ** 2 / (na - 1) + (vb / nb) ** 2 / (nb - 1))
    h = t_ppf(.975, df) * se
    sp = math.sqrt(((na - 1) * va + (nb - 1) * vb) / (na + nb - 2))
    d = (ma - mb) / sp if sp else 0.0
    g = d * (1 - 3 / (4 * (na + nb) - 9))
    return {"diff": ma - mb, "ci": (ma - mb - h, ma - mb + h), "t": t, "df": df, "p": t_sf2(t, df), "d": d, "g": g}


def _rank(xs):
    order = sorted(range(len(xs)), key=lambda i: xs[i])
    r = [0.0] * len(xs)
    ties = []
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and xs[order[j + 1]] == xs[order[i]]:
            j += 1
        for k in range(i, j + 1):
            r[order[k]] = (i + j) / 2 + 1
        if j > i:
            ties.append(j - i + 1)
        i = j + 1
    return r, ties


def wilcoxon(pre, post):
    """Test znakowanych rang Wilcoxona (zera pominięte, poprawka na remisy, bez poprawki na ciągłość)."""
    d = [b - a for a, b in zip(pre, post) if b != a]
    n = len(d)
    if n < 5:
        return None
    r, ties = _rank([abs(x) for x in d])
    wp = sum(rk for rk, x in zip(r, d) if x > 0)
    mu = n * (n + 1) / 4
    var = n * (n + 1) * (2 * n + 1) / 24 - sum(t ** 3 - t for t in ties) / 48
    z = (wp - mu) / math.sqrt(var) if var > 0 else 0.0
    return {"n": n, "W": min(wp, n * (n + 1) / 2 - wp), "z": z, "p": norm_sf2(z), "r": abs(z) / math.sqrt(n)}


def mann_whitney(a, b):
    na, nb = len(a), len(b)
    if na < 3 or nb < 3:
        return None
    r, ties = _rank(list(a) + list(b))
    u1 = sum(r[:na]) - na * (na + 1) / 2
    n = na + nb
    mu = na * nb / 2
    var = na * nb / 12 * ((n + 1) - sum(t ** 3 - t for t in ties) / (n * (n - 1)))
    z = (u1 - mu) / math.sqrt(var) if var > 0 else 0.0
    return {"U": u1, "z": z, "p": norm_sf2(z), "r": abs(z) / math.sqrt(n)}


def pearson(x, y):
    n = len(x)
    if n < 3:
        return None
    mx, my = mean(x), mean(y)
    sxy = sum((a - mx) * (b - my) for a, b in zip(x, y))
    sxx = sum((a - mx) ** 2 for a in x)
    syy = sum((b - my) ** 2 for b in y)
    if not sxx or not syy:
        return None
    r = sxy / math.sqrt(sxx * syy)
    r = max(-1.0, min(1.0, r))
    t = r * math.sqrt((n - 2) / (1 - r * r)) if abs(r) < 1 else float("inf")
    return {"n": n, "r": r, "p": t_sf2(t, n - 2) if abs(r) < 1 else 0.0}


def spearman(x, y):
    res = pearson(_rank(list(x))[0], _rank(list(y))[0])
    if res:
        res["rho"] = res.pop("r")
    return res


def _solve(A, b):
    n = len(A)
    M = [row[:] + [v] for row, v in zip(A, b)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(M[r][c]))
        if abs(M[p][c]) < 1e-12:
            return None
        M[c], M[p] = M[p], M[c]
        for r in range(n):
            if r != c:
                f = M[r][c] / M[c][c]
                M[r] = [x - f * y for x, y in zip(M[r], M[c])]
    return [M[i][n] / M[i][i] for i in range(n)]


def _inv(A):
    n = len(A)
    cols = [_solve(A, [1.0 if i == j else 0.0 for i in range(n)]) for j in range(n)]
    if any(c is None for c in cols):
        return None
    return [[cols[j][i] for j in range(n)] for i in range(n)]


def ancova(pre, post, group):
    """post = b0 + b1·grupa(1 = interwencja) + b2·pre. Zwraca efekt grupy skorygowany o wynik wstępny."""
    n = len(post)
    if n < 6 or len(set(group)) < 2:
        return None
    X = [[1.0, float(g), float(p)] for g, p in zip(group, pre)]
    XtX = [[sum(r[i] * r[j] for r in X) for j in range(3)] for i in range(3)]
    Xty = [sum(r[i] * y for r, y in zip(X, post)) for i in range(3)]
    inv = _inv(XtX)
    if inv is None:
        return None
    b = [sum(inv[i][j] * Xty[j] for j in range(3)) for i in range(3)]
    resid = [y - sum(bi * xi for bi, xi in zip(b, r)) for r, y in zip(X, post)]
    df = n - 3
    sse = sum(e * e for e in resid)
    mse = sse / df
    se = math.sqrt(mse * inv[1][1])
    t = b[1] / se if se else float("nan")
    h = t_ppf(.975, df) * se
    sst = sum((y - mean(post)) ** 2 for y in post)
    # cząstkowe eta² dla grupy: porównanie z modelem bez grupy
    X0 = [[1.0, float(p)] for p in pre]
    A0 = [[sum(r[i] * r[j] for r in X0) for j in range(2)] for i in range(2)]
    b0 = _solve(A0, [sum(r[i] * y for r, y in zip(X0, post)) for i in range(2)])
    sse0 = sum((y - b0[0] - b0[1] * r[1]) ** 2 for r, y in zip(X0, post)) if b0 else sse
    eta = (sse0 - sse) / sse0 if sse0 else 0.0
    return {"n": n, "effect": b[1], "ci": (b[1] - h, b[1] + h), "t": t, "df": df, "p": t_sf2(t, df), "pre_b": b[2],
            "eta2p": eta, "r2": 1 - sse / sst if sst else 0.0}


def sus_score(items):
    """10 odpowiedzi 1–5 → wynik SUS 0–100."""
    if len(items) != 10 or any(not 1 <= int(v) <= 5 for v in items):
        raise ValueError("SUS wymaga 10 odpowiedzi w skali 1–5")
    s = sum((int(v) - 1) if i % 2 == 0 else (5 - int(v)) for i, v in enumerate(items))
    return s * 2.5


def sus_label(score):
    """Interpretacja wg Bangor i in. (2009) / Sauro: 68 = przeciętna."""
    if score is None:
        return ""
    if score >= 85:
        return "doskonała"
    if score >= 72:
        return "dobra"
    if score >= 68:
        return "powyżej przeciętnej"
    if score >= 51:
        return "akceptowalna z zastrzeżeniami"
    return "niska"


def fmt_p(p):
    if p is None or p != p:
        return "–"
    return "< 0,001" if p < .001 else f"{p:.3f}".replace(".", ",")


def sample_size(d=.5, alpha=.05, power=.8, paired=False):
    """Liczebność (przybliżenie normalne + poprawka t). Dla grup niezależnych – na grupę."""
    za = 1.959963984540054 if alpha == .05 else _z(1 - alpha / 2)
    zb = _z(power)
    if paired:
        n = ((za + zb) / d) ** 2 + za ** 2 / 2
    else:
        n = 2 * ((za + zb) / d) ** 2 + za ** 2 / 4
    return math.ceil(n)


def _z(p):
    lo, hi = -10.0, 10.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if 0.5 * math.erfc(-mid / math.sqrt(2)) < p:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


# ---------- analiza pozycji testu (klasyczna teoria testu) ----------

def kr20(matrix):
    """Rzetelność testu z pozycjami 0/1 (Kuder–Richardson 20). matrix: lista osób, każda to lista 0/1."""
    n = len(matrix)
    if n < 3 or not matrix[0]:
        return None
    k = len(matrix[0])
    if k < 2:
        return None
    totals = [sum(r) for r in matrix]
    var = sum((t - mean(totals)) ** 2 for t in totals) / n  # wariancja populacyjna, spójna z p·q
    if not var:
        return None
    pq = sum((p := sum(r[i] for r in matrix) / n) * (1 - p) for i in range(k))
    return k / (k - 1) * (1 - pq / var)


def item_stats(matrix):
    """Dla każdej pozycji: trudność p (odsetek poprawnych) i moc różnicująca – skorygowana korelacja
    punktowo-dwuseryjna (pozycja vs suma pozostałych pozycji)."""
    n = len(matrix)
    if not n:
        return []
    out = []
    for i in range(len(matrix[0])):
        item = [r[i] for r in matrix]
        rest = [sum(r) - r[i] for r in matrix]
        pr = pearson(item, rest)
        out.append({"p": sum(item) / n, "r": pr["r"] if pr else None})
    return out
