from django.contrib.auth import views as auth_views
from django.urls import path

from . import research, views

app_name = "rytmy"

urlpatterns = [
    path("", views.quiz, name="quiz"),
    path("atlas/", views.atlas, name="atlas"),
    path("atlas/<slug:slug>/", views.atlas, name="rytm"),
    path("symulator/", views.sim, name="sim"),
    path("algorytmy/", views.algorithms, name="algorytmy"),
    path("leki/", views.leki, name="leki"),
    path("fiszki/", views.flash, name="fiszki"),
    path("trening/", views.train, name="trening"),
    path("wyniki/", views.wyniki, name="wyniki"),
    path("wyniki/csv/", views.wyniki_csv, name="wyniki_csv"),
    path("instruktor/<str:code>/csv/", views.room_csv, name="room_csv"),
    path("instruktor/", views.instructor, name="instruktor"),
    path("kursy/", views.courses, name="kursy"),
    path("kursy/<str:code>/", views.course, name="kurs"),
    path("kursy/<str:code>/csv/", views.course_csv, name="kurs_csv"),
    path("badania/", research.studies, name="badania"),
    path("badania/<str:code>/", research.study, name="badanie"),
    path("badania/<str:code>/test/<str:phase>/", research.test, name="badanie_test"),
    path("badania/<str:code>/test/<str:phase>/zapisz/", research.submit, name="badanie_zapisz"),
    path("badania/<str:code>/csv/", research.export_csv, name="badanie_csv"),
    path("badania/<str:code>/raport/", research.report, name="badanie_raport"),
    path("api/aktywnosc/", research.api_activity, name="api_activity"),
    path("ekran/", views.screen_join, name="dolacz"),
    path("ekran/<str:code>/", views.screen, name="ekran"),
    path("konto/logowanie/", auth_views.LoginView.as_view(), name="login"),
    path("konto/wyloguj/", auth_views.LogoutView.as_view(), name="logout"),
    path("konto/nowe/", views.signup, name="signup"),
    path("manifest.webmanifest", views.manifest, name="manifest"),
    path("sw.js", views.service_worker, name="sw"),
    path("offline/", views.offline, name="offline"),
    path("api/pasek/", views.api_strip, name="api_strip"),
    path("api/sprawdz/", views.api_check, name="api_check"),
    path("api/podpowiedz/", views.api_hint, name="api_hint"),
    path("api/odpowiedz/", views.api_reveal, name="api_reveal"),
    path("api/egzamin/", views.api_exam, name="api_exam"),
    path("api/wyzwanie/", views.api_challenge, name="api_challenge"),
    path("api/sala/<str:code>/stan/", views.api_room_state, name="api_room_state"),
    path("api/sala/<str:code>/ustaw/", views.api_room_set, name="api_room_set"),
    path("api/sala/<str:code>/zdarzenie/", views.api_room_event, name="api_room_event"),
    path("api/sala/<str:code>/zdarzenia/", views.api_room_events, name="api_room_events"),
]
