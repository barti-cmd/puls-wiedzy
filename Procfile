release: python manage.py migrate --noinput
web: gunicorn ekg_trener.wsgi:application --bind 0.0.0.0:$PORT --workers ${WEB_CONCURRENCY:-3} --threads 8
