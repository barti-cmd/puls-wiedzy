from django.db import migrations, models

SLUGS = ["nsr_inf", "stachy_inf", "svt_inf", "brady_neo"]


def seed(apps, schema_editor):
    from rytmy.data import RHYTHMS
    Rhythm = apps.get_model("rytmy", "Rhythm")
    for row in RHYTHMS:
        if row["slug"] in SLUGS:
            Rhythm.objects.update_or_create(slug=row["slug"], defaults={k: v for k, v in row.items() if k != "slug"})


def unseed(apps, schema_editor):
    apps.get_model("rytmy", "Rhythm").objects.filter(slug__in=SLUGS).delete()


class Migration(migrations.Migration):
    dependencies = [("rytmy", "0004_participants")]
    operations = [
        migrations.AlterField(model_name="rhythm", name="group", field=models.PositiveSmallIntegerField(
            choices=[(0, "Zatokowe"), (1, "Nadkomorowe"), (2, "Bloki przewodzenia"), (3, "Komorowe"), (4, "Inne"), (5, "Zmiany w 12 odprowadzeniach"), (6, "Dzieci i noworodki")], verbose_name="grupa")),
        migrations.RunPython(seed, unseed),
    ]
