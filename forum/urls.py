# forum/urls.py
from django.urls import path
from . import views

app_name = "forum"

urlpatterns = [
    # Home / portada
    path("", views.index, name="home"),

    # Secciones (canónicas)
    path("secciones/", views.sections_list, name="sections_list"),
    path("secciones/<int:section_id>/", views.section_detail, name="section_detail"),

    # (Compat) antiguo /forum/?sectionId=... -> mantenemos para no romper enlaces viejos
    path("forum/", views.sections_legacy, name="forum_sections_legacy"),

    # Tema por ID (ruta canónica)
    path("tema/<int:topic_id>/", views.topic_detail, name="topic_detail"),

    # Acciones sobre el tema (POST clásico, sin AJAX por ahora)
    path("tema/<int:topic_id>/comentar/", views.comment_create, name="comment_create"),
    path("tema/<int:topic_id>/like/", views.topic_like, name="topic_like"),
    path("tema/<int:topic_id>/dislike/", views.topic_dislike, name="topic_dislike"),
    path("tema/<int:topic_id>/favorito/", views.topic_toggle_fav, name="topic_toggle_fav"),

    # Perfil (requiere login)
    path("perfil/", views.profile, name="profile"),
    path("perfil/editar/", views.profile_update, name="profile_update"),

    # Panel admin propio (requiere staff/admin)
    path("admin-panel/", views.admin_panel, name="admin_panel"),

    # ---- API Admin (para admin.js) ----
    path("api/admin/users/", views.admin_users, name="admin_users"),
    path("api/admin/users/toggle-ban/", views.admin_toggle_ban, name="admin_toggle_ban"),

    path("api/admin/sections/", views.admin_sections, name="admin_sections"),
    path("api/admin/sections/create/", views.admin_create_section, name="admin_create_section"),
    path("api/admin/sections/toggle/", views.admin_section_toggle, name="admin_section_toggle"),
    path("api/admin/sections/delete/", views.admin_section_delete, name="admin_section_delete"),

    path("api/admin/topics/", views.admin_topics, name="admin_topics"),
    path("api/admin/topics/toggle/", views.admin_topic_toggle, name="admin_topic_toggle"),
    path("api/admin/topics/delete/", views.admin_topic_delete, name="admin_topic_delete"),
    path("api/admin/topics/<int:topic_id>/comments/", views.admin_comments_for_topic, name="admin_comments_for_topic"),
    path("api/admin/comments/delete/", views.admin_comment_delete, name="admin_comment_delete"),
    # Crear sección/tema (POST clásico)
    path("secciones/nueva/", views.new_section, name="new_section"),
    path("secciones/<int:section_id>/nuevo/", views.new_topic, name="new_topic"),

    path("inspiracion/", views.inspiration, name="inspiration"),

]

