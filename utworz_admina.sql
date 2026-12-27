/* Konto administratora do testów lokalnych (login: admin). Nie uruchamiaj na produkcji – tam: manage.py createsuperuser.

   Uruchomienie:  docker exec puls-wiedzy python -m sqlite3 /data/db.sqlite3 "$(cat utworz_admina.sql)"
   Usunięcie konta: w panelu /admin/ → Użytkownicy.

   Hasło jest zapisane jako hash Django. Hash dla własnego hasła:
   docker exec -it puls-wiedzy python manage.py shell -c "from getpass import getpass; from django.contrib.auth.hashers import make_password; print(make_password(getpass()))" */
INSERT INTO auth_user (username, password, is_superuser, is_staff, is_active, first_name, last_name, email, date_joined)
VALUES ('admin', 'pbkdf2_sha256$1000000$DDryQmUuvq8eQMw3vWYbBc$QZ6nbZgE/4q+zBxxs38/KvQxeM4cUb4Pvui/C9cyiQ4=',
        TRUE, TRUE, TRUE, '', '', '', CURRENT_TIMESTAMP);
