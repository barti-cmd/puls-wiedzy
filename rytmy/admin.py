from django.contrib import admin

from .models import Attempt, ChallengeResult, Course, ExamResult, Homework, Membership, Rhythm, Room


@admin.register(Rhythm)
class RhythmAdmin(admin.ModelAdmin):
    list_display = ("name", "group", "basic", "active", "order")
    list_editable = ("basic", "active", "order")
    list_filter = ("group", "basic", "active")
    search_fields = ("name", "name_en", "aliases")
    prepopulated_fields = {"slug": ("name",)}
    fieldsets = (
        (None, {"fields": ("name", "name_en", "slug", "group", "basic", "active", "order")}),
        ("Kryteria", {"fields": ("rate", "regularity", "p_waves", "pr", "qrs", "tip")}),
        ("Odpowiedzi", {"fields": ("aliases",)}),
    )


@admin.register(Attempt)
class AttemptAdmin(admin.ModelAdmin):
    list_display = ("rhythm", "user", "solved", "tries", "hints", "created")
    list_filter = ("solved", "rhythm")
    date_hierarchy = "created"


@admin.register(ExamResult)
class ExamResultAdmin(admin.ModelAdmin):
    list_display = ("user", "score", "total", "level", "seconds", "created")
    list_filter = ("level",)


@admin.register(Room)
class RoomAdmin(admin.ModelAdmin):
    list_display = ("code", "version", "updated")


class HomeworkInline(admin.TabularInline):
    model = Homework
    extra = 0


class MembershipInline(admin.TabularInline):
    model = Membership
    extra = 0


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "owner", "created")
    search_fields = ("name", "code")
    inlines = [HomeworkInline, MembershipInline]


@admin.register(ChallengeResult)
class ChallengeResultAdmin(admin.ModelAdmin):
    list_display = ("week", "nick", "score", "total", "seconds", "created")
    list_filter = ("week",)


from .models import Activity, Assessment, Study, Subject, SusResponse  # noqa: E402


class SubjectInline(admin.TabularInline):
    model = Subject
    extra = 0
    fields = ("pid", "group", "forms", "year", "prior", "consent_at")
    readonly_fields = ("consent_at",)


@admin.register(Study)
class StudyAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "owner", "design", "recruiting", "pre_open", "post_open", "demo", "created")
    list_filter = ("design", "demo")
    inlines = [SubjectInline]


@admin.register(Assessment)
class AssessmentAdmin(admin.ModelAdmin):
    list_display = ("subject", "phase", "form", "ecg", "ecg_total", "als", "als_total", "seconds", "created")
    list_filter = ("phase", "subject__study")


admin.site.register(SusResponse)
admin.site.register(Activity)
