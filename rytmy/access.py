"""Uprawnienia: tryb instruktora i prowadzenie badań naukowych ma tylko administrator (superużytkownik Django)."""
from functools import wraps

from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied


def admin_required(view):
    """Niezalogowany trafia na stronę logowania, zalogowany bez uprawnień dostaje 403."""
    @login_required
    @wraps(view)
    def inner(request, *args, **kwargs):
        if not request.user.is_superuser:
            raise PermissionDenied
        return view(request, *args, **kwargs)
    return inner
