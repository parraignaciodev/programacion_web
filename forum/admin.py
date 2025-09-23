# forum/admin.py
from django.contrib import admin
from django.contrib.auth.models import User
from .models import Section, Topic, Comment, Rating, Profile

@admin.register(Section)
class SectionAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "status")
    list_filter  = ("status",)
    search_fields = ("name",)


@admin.register(Topic)
class TopicAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "section", "author", "status", "created_at", "comments_count")
    list_filter  = ("status", "section")
    search_fields = ("title", "content", "author__username")
    autocomplete_fields = ("section", "author")

    def comments_count(self, obj):
        return obj.comments.count()
    comments_count.short_description = "Comentarios"


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ("id", "topic", "author", "status", "created_at")
    list_filter  = ("status",)
    search_fields = ("content", "author__username", "topic__title")
    autocomplete_fields = ("topic", "author")


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "role", "banned", "is_active_user")
    list_filter  = ("role", "banned")
    search_fields = ("user__username", "user__email")
    actions = ("banear", "desbanear")

    def is_active_user(self, obj):
        return obj.user.is_active
    is_active_user.boolean = True
    is_active_user.short_description = "Usuario activo"

    def banear(self, request, queryset):
        updated = 0
        for p in queryset:
            if not p.user.is_superuser:  # no banear superusers
                p.banned = True
                p.save()
                updated += 1
        self.message_user(request, f"{updated} perfiles baneados y desactivados.")
    banear.short_description = "Banear usuarios seleccionados"

    def desbanear(self, request, queryset):
        updated = 0
        for p in queryset:
            p.banned = False
            p.save()
            updated += 1
        self.message_user(request, f"{updated} perfiles desbaneados y activados.")
    desbanear.short_description = "Desbanear usuarios seleccionados"


admin.site.register(Rating)

