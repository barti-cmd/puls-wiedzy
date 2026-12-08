from django import template

from ..stats import fmt_p

register = template.Library()


@register.filter
def n1(v, d=1):
    """Liczba z przecinkiem dziesiętnym."""
    if v is None or v == "":
        return "–"
    try:
        return f"{float(v):.{int(d)}f}".replace(".", ",")
    except (TypeError, ValueError):
        return "–"


@register.filter
def pv(p):
    return fmt_p(p)


@register.filter
def ci(t):
    return f"{n1(t[0])} do {n1(t[1])}" if t else "–"


@register.filter
def get(d, k):
    return d.get(k) if d else None
