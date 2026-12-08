from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "Trener rytmów EKG – administracja"
admin.site.site_title = "Trener rytmów EKG"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("", include("rytmy.urls")),
]
