from django.db import migrations


def seed(apps, schema_editor):
    from rytmy.data import RHYTHMS
    Rhythm = apps.get_model("rytmy", "Rhythm")
    for row in RHYTHMS:
        Rhythm.objects.update_or_create(slug=row["slug"], defaults={k: v for k, v in row.items() if k != "slug"})


def unseed(apps, schema_editor):
    from rytmy.data import RHYTHMS
    apps.get_model("rytmy", "Rhythm").objects.filter(slug__in=[r["slug"] for r in RHYTHMS]).delete()


class Migration(migrations.Migration):
    dependencies = [("rytmy", "0001_initial")]
    operations = [migrations.RunPython(seed, unseed)]
