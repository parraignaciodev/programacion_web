# forum/views.py
from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required, user_passes_test
from django.views.decorators.http import require_GET, require_POST
from django.http import JsonResponse, Http404
from django.db.models import Count, IntegerField, OuterRef, Subquery, Value
from django.db.models.functions import Coalesce
from django.contrib.auth.models import User
from django.contrib import messages
from django.urls import reverse
from django.utils.decorators import method_decorator
from .forms import ProfileEditForm

from .models import Section, Topic, Comment, Profile, Rating


# =========================
# VISTAS PÚBLICAS
# =========================

def index(request):
    """Portada. Muestra secciones activas destacadas."""
    sections = Section.objects.filter(status="active").order_by("name")[:6]
    ctx = {"sections": sections, "is_admin": _is_staff_or_admin(request.user),}
    return render(request, "index.html", ctx)


# --- Secciones ---

@require_GET
def sections_list(request):
    """Lista de secciones (puedes filtrar solo activas si lo prefieres)."""
    sections_qs = Section.objects.all().order_by("name")
    ctx = {"sections": sections_qs, "mode": "list"}
    return render(request, "forum.html", ctx)


@require_GET
def section_detail(request, section_id: int):
    """Detalle de una sección + sus temas activos."""
    section = get_object_or_404(Section, pk=section_id)
    topics = (
        Topic.objects
        .filter(section=section, status="active")
        .select_related("author", "section")
        .order_by("-created_at")
    )
    ctx = {"mode": "detail", "section": section, "topics": topics}
    return render(request, "forum.html", ctx)


# --- Tema y comentarios ---

@require_GET
def topic_detail(request, topic_id: int):
    """Vista del detalle de un tema + comentarios y estado de votos/favoritos."""
    topic = get_object_or_404(
        Topic.objects.select_related("section", "author"),
        pk=topic_id
    )
    if topic.status == "deleted":
        raise Http404("Este tema fue eliminado")

    # Comentarios activos (más nuevo primero o como prefieras)
    comments = (
        Comment.objects
        .filter(topic=topic, status="active")
        .select_related("author")
        .order_by("-created_at")
    )

    # Votos
    likes_count = Rating.objects.filter(topic=topic, value=1).count()
    dislikes_count = Rating.objects.filter(topic=topic, value=-1).count()

    user_liked = False
    user_disliked = False
    is_favorite = False

    if request.user.is_authenticated:
        user_rating = Rating.objects.filter(topic=topic, user=request.user).only("value").first()
        if user_rating:
            user_liked = user_rating.value == 1
            user_disliked = user_rating.value == -1
        is_favorite = topic.favorites.filter(pk=request.user.pk).exists()

    favorites_count = topic.favorites.count()

    ctx = {
        "section": topic.section,
        "topic": topic,
        "comments": comments,
        "likes_count": likes_count,
        "dislikes_count": dislikes_count,
        "user_liked": user_liked,
        "user_disliked": user_disliked,
        "is_favorite": is_favorite,
        "favorites_count": favorites_count,
    }
    return render(request, "topic.html", ctx)


@login_required
@require_POST
def comment_create(request, topic_id: int):
    """Crea un comentario y vuelve al detalle del tema (POST clásico, no AJAX)."""
    topic = get_object_or_404(Topic, pk=topic_id, status__in=["active", "hidden"])
    content = (request.POST.get("content") or "").strip()

    if not (3 <= len(content) <= 1000):
        # Muy simple: podrías almacenar mensaje en django.contrib.messages
        return redirect(reverse("forum:topic_detail", args=[topic.id]))

    Comment.objects.create(
        topic=topic,
        author=request.user,
        content=content,
        status="active",
    )
    return redirect(reverse("forum:topic_detail", args=[topic.id]))


@login_required
@require_POST
def topic_like(request, topic_id: int):
    """Toggle like (1). Si existía dislike, lo cambia. Si ya era like, lo quita (neutral)."""
    topic = get_object_or_404(Topic, pk=topic_id, status__in=["active", "hidden"])
    rating = Rating.objects.filter(topic=topic, user=request.user).first()

    if rating and rating.value == 1:
        rating.delete()
        user_state = None
    else:
        if rating:
            rating.value = 1
            rating.save(update_fields=["value"])
        else:
            Rating.objects.create(topic=topic, user=request.user, value=1)
        user_state = "like"

    likes = Rating.objects.filter(topic=topic, value=1).count()
    dislikes = Rating.objects.filter(topic=topic, value=-1).count()

    if request.headers.get("x-requested-with") == "XMLHttpRequest":
        return JsonResponse({"likes": likes, "dislikes": dislikes, "user_state": user_state})

    return redirect(reverse("forum:topic_detail", args=[topic.id]))


@login_required
@require_POST
def topic_dislike(request, topic_id: int):
    """Toggle dislike (-1). Si existía like, lo cambia. Si ya era dislike, lo quita (neutral)."""
    topic = get_object_or_404(Topic, pk=topic_id, status__in=["active", "hidden"])
    rating = Rating.objects.filter(topic=topic, user=request.user).first()

    if rating and rating.value == -1:
        # ya tenía dislike -> quitar
        rating.delete()
        user_state = None
    else:
        # no tenía dislike -> poner dislike (y si había like, se sobreescribe)
        if rating:
            rating.value = -1
            rating.save(update_fields=["value"])
        else:
            Rating.objects.create(topic=topic, user=request.user, value=-1)
        user_state = "dislike"

    likes = Rating.objects.filter(topic=topic, value=1).count()
    dislikes = Rating.objects.filter(topic=topic, value=-1).count()

    if request.headers.get("x-requested-with") == "XMLHttpRequest":
        return JsonResponse({"likes": likes, "dislikes": dislikes, "user_state": user_state})

    return redirect(reverse("forum:topic_detail", args=[topic.id]))


@login_required
@require_POST
def topic_toggle_fav(request, topic_id: int):
    """Añade o quita el tema de favoritos del usuario."""
    topic = get_object_or_404(Topic, pk=topic_id, status__in=["active", "hidden"])

    if topic.favorites.filter(pk=request.user.pk).exists():
        topic.favorites.remove(request.user)
        is_favorite = False
    else:
        topic.favorites.add(request.user)
        is_favorite = True

    count = topic.favorites.count()

    # Si es AJAX, responder JSON
    if request.headers.get("x-requested-with") == "XMLHttpRequest":
        return JsonResponse({"is_favorite": is_favorite, "count": count})

    return redirect(reverse("forum:topic_detail", args=[topic.id]))


@login_required
def profile(request):
    """Perfil del usuario autenticado (lectura + formulario)."""
    me = request.user

    # Asegura que el Profile exista
    profile, _ = Profile.objects.get_or_create(user=me, defaults={"role": "user", "banned": False})

    # Datos de listas
    my_comments = (
        Comment.objects
        .filter(author=me, status="active")
        .select_related("topic", "topic__section")
        .order_by("-created_at")
    )
    my_favorites = (
        Topic.objects
        .filter(favorites=me, status="active")
        .select_related("section", "author")
        .order_by("-created_at")
    )

    # Form pre-cargado
    form = ProfileEditForm(initial={
        "username": me.username,
        "bio": profile.bio or "",
    })

    ctx = {"me": me, "my_comments": my_comments, "my_favorites": my_favorites, "profile": profile, "form": form}
    return render(request, "profile.html", ctx)


# =========================
# CONTROL DE ACCESO ADMIN
# =========================

def _is_staff_or_admin(user):
    """Helper para proteger el panel/endpoints propios del admin."""
    if not user.is_authenticated:
        return False
    if user.is_staff or user.is_superuser:
        return True
    try:
        return getattr(user.profile, "role", "") == "admin"
    except Profile.DoesNotExist:
        return False


@user_passes_test(_is_staff_or_admin)
def admin_panel(request):
    """Panel propio de administración (frontend custom)."""
    sections_qs = Section.objects.all().order_by("name")
    last_topics = Topic.objects.select_related("section", "author").order_by("-created_at")[:20]
    ctx = {"sections": sections_qs, "last_topics": last_topics}
    return render(request, "admin.html", ctx)


# =========================
# ENDPOINTS JSON ADMIN (para admin.js)
# (Se mantienen como en tu código original)
# =========================

@user_passes_test(_is_staff_or_admin)
@require_GET
def admin_users(request):
    users = User.objects.select_related("profile").order_by("id")
    data = []
    for u in users:
        profile, _ = Profile.objects.get_or_create(user=u, defaults={"role": "user", "banned": False})
        data.append({"id": u.id, "username": u.username, "role": profile.role, "banned": profile.banned})
    return JsonResponse(data, safe=False)


@user_passes_test(_is_staff_or_admin)
@require_POST
def admin_toggle_ban(request):
    user_id = request.POST.get("user_id")
    if not user_id:
        return JsonResponse({"error": "user_id requerido"}, status=400)
    try:
        u = User.objects.get(pk=int(user_id))
    except (User.DoesNotExist, ValueError):
        return JsonResponse({"error": "Usuario no encontrado"}, status=404)
    profile, _ = Profile.objects.get_or_create(user=u, defaults={"role": "user", "banned": False})
    profile.banned = not profile.banned
    profile.save(update_fields=["banned"])
    return JsonResponse({"ok": True, "banned": profile.banned})


@user_passes_test(_is_staff_or_admin)
@require_GET
def admin_sections(request):
    # Subquery para contar temas por sección sin agrupar CLOB/NCLOB
    topic_count_sq = (
        Topic.objects
        .filter(section_id=OuterRef('pk'))
        .values('section_id')
        .annotate(c=Count('id'))
        .values('c')[:1]
    )

    sections = (
        Section.objects
        .order_by('name')
        .values('id', 'name', 'status')  # limitar a campos seguros (no TextField)
        .annotate(topic_count=Coalesce(Subquery(topic_count_sq, output_field=IntegerField()), Value(0)))
    )

    data = [{
        "id": s["id"],
        "name": s["name"],
        # Para evitar ORA-00932 no devolvemos description (TextField) aquí.
        # Si necesitas mostrar una descripción corta, dímelo y armamos un truncado seguro.
        "description": "",
        "status": s["status"],
        "topic_count": s["topic_count"] or 0,
    } for s in sections]
    return JsonResponse(data, safe=False)


@user_passes_test(_is_staff_or_admin)
@require_POST
def admin_create_section(request):
    name = (request.POST.get("name") or "").strip()
    description = (request.POST.get("description") or "").strip()
    if not (3 <= len(name) <= 80):
        return JsonResponse({"error": "El nombre debe tener entre 3 y 80 caracteres."}, status=400)
    if Section.objects.filter(name__iexact=name).exists():
        return JsonResponse({"error": "Ya existe una sección con ese nombre."}, status=400)
    Section.objects.create(name=name, description=description, status="active")
    return JsonResponse({"ok": True})


@user_passes_test(_is_staff_or_admin)
@require_POST
def admin_section_toggle(request):
    section_id = request.POST.get("section_id")
    if not section_id:
        return JsonResponse({"error": "section_id requerido"}, status=400)
    try:
        s = Section.objects.get(pk=int(section_id))
    except (Section.DoesNotExist, ValueError):
        return JsonResponse({"error": "Sección no encontrada"}, status=404)
    s.status = "active" if s.status == "hidden" else "hidden"
    s.save(update_fields=["status"])
    return JsonResponse({"ok": True, "status": s.status})


@user_passes_test(_is_staff_or_admin)
@require_POST
def admin_section_delete(request):
    section_id = request.POST.get("section_id")
    if not section_id:
        return JsonResponse({"error": "section_id requerido"}, status=400)
    try:
        s = Section.objects.get(pk=int(section_id))
    except (Section.DoesNotExist, ValueError):
        return JsonResponse({"error": "Sección no encontrada"}, status=404)
    s.delete()
    return JsonResponse({"ok": True})


@user_passes_test(_is_staff_or_admin)
@require_GET
def admin_topics(request):
    topics = (
        Topic.objects
        .select_related("section", "author")
        .values("id", "title", "status", "section__name", "author__username")  # evitar content (TextField)
        .annotate(comment_count=Count("comments"))
        .order_by("-id")  # orden seguro
    )

    data = [{
        "id": t["id"],
        "title": t["title"],
        "section_name": t["section__name"] or "",
        "author_username": t["author__username"] or "",
        "status": t["status"],
        "comment_count": t["comment_count"] or 0,
    } for t in topics]
    return JsonResponse(data, safe=False)


@user_passes_test(_is_staff_or_admin)
@require_POST
def admin_topic_toggle(request):
    topic_id = request.POST.get("topic_id")
    if not topic_id:
        return JsonResponse({"error": "topic_id requerido"}, status=400)
    try:
        t = Topic.objects.get(pk=int(topic_id))
    except (Topic.DoesNotExist, ValueError):
        return JsonResponse({"error": "Tema no encontrado"}, status=404)
    if t.status == "deleted":
        return JsonResponse({"error": "El tema está eliminado."}, status=400)
    t.status = "active" if t.status == "hidden" else "hidden"
    t.save(update_fields=["status"])
    return JsonResponse({"ok": True, "status": t.status})


@user_passes_test(_is_staff_or_admin)
@require_POST
def admin_topic_delete(request):
    topic_id = request.POST.get("topic_id")
    if not topic_id:
        return JsonResponse({"error": "topic_id requerido"}, status=400)
    try:
        t = Topic.objects.get(pk=int(topic_id))
    except (Topic.DoesNotExist, ValueError):
        return JsonResponse({"error": "Tema no encontrado"}, status=404)
    t.delete()
    return JsonResponse({"ok": True})


@user_passes_test(_is_staff_or_admin)
@require_GET
def admin_comments_for_topic(request, topic_id: int):
    topic = get_object_or_404(Topic, pk=topic_id)
    comments = (
        Comment.objects
        .filter(topic=topic)
        .select_related("author")
        .order_by("-created_at")
    )
    data = [{
        "id": c.id,
        "author_username": c.author.username if c.author_id else "",
        "content": c.content,
        "status": c.status,
        "created_at": c.created_at.isoformat(),
    } for c in comments]
    return JsonResponse(data, safe=False)


@user_passes_test(_is_staff_or_admin)
@require_POST
def admin_comment_delete(request):
    comment_id = request.POST.get("comment_id")
    if not comment_id:
        return JsonResponse({"error": "comment_id requerido"}, status=400)
    try:
        c = Comment.objects.get(pk=int(comment_id))
    except (Comment.DoesNotExist, ValueError):
        return JsonResponse({"error": "Comentario no encontrado"}, status=404)
    c.delete()
    return JsonResponse({"ok": True})

@require_GET
def sections_legacy(request):
    """
    Compatibilidad con el antiguo /forum/?sectionId=...
    - Sin sectionId -> redirige a la lista canónica /secciones/
    - Con sectionId -> redirige al detalle canónico /secciones/<id>/
    """
    section_id = request.GET.get("sectionId")
    if not section_id:
        return redirect("forum:sections_list")
    try:
        sid = int(section_id)
    except (TypeError, ValueError):
        raise Http404("Sección inválida")
    return redirect("forum:section_detail", section_id=sid)

@user_passes_test(_is_staff_or_admin)
@require_POST
def new_section(request):
    """Crea una sección desde el modal de /secciones/ (POST clásico)."""
    name = (request.POST.get("name") or "").strip()
    description = (request.POST.get("description") or "").strip()
    image = request.FILES.get("image")

    if not (3 <= len(name) <= 80):
        messages.error(request, "El nombre debe tener entre 3 y 80 caracteres.")
        return redirect("forum:sections_list")

    if Section.objects.filter(name__iexact=name).exists():
        messages.error(request, "Ya existe una sección con ese nombre.")
        return redirect("forum:sections_list")

    section = Section.objects.create(
        name=name,
        description=description,
        status="active",
        image=image if image else None,
    )
    messages.success(request, f"Sección “{section.name}” creada correctamente.")
    return redirect("forum:section_detail", section_id=section.id)


@login_required
@require_POST
def new_topic(request, section_id: int):
    """Crea un tema en la sección indicada (POST clásico, sin AJAX)."""
    section = get_object_or_404(Section, pk=section_id)
    title = (request.POST.get("title") or "").strip()
    content = (request.POST.get("content") or "").strip()
    image = request.FILES.get("image")

    if not (5 <= len(title) <= 120):
        messages.error(request, "El título debe tener entre 5 y 120 caracteres.")
        return redirect("forum:section_detail", section_id=section.id)

    if not (10 <= len(content) <= 4000):
        messages.error(request, "El contenido debe tener entre 10 y 4000 caracteres.")
        return redirect("forum:section_detail", section_id=section.id)

    topic = Topic.objects.create(
        section=section,
        author=request.user,
        title=title,
        content=content,
        status="active",
        image=image if image else None,
    )
    messages.success(request, "¡Tu tema fue publicado!")
    return redirect("forum:topic_detail", topic_id=topic.id)

@login_required
@require_POST
def profile_update(request):
    """Actualiza username y bio del usuario actual."""
    form = ProfileEditForm(request.POST)
    if not form.is_valid():
        messages.error(request, "Revisa el formulario.")
        return redirect("forum:profile")

    new_username = form.cleaned_data["username"].strip()
    new_bio = form.cleaned_data["bio"].strip()

    # Username único (ignorando mi propio usuario)
    if User.objects.filter(username__iexact=new_username).exclude(pk=request.user.pk).exists():
        messages.error(request, "Ese nombre de usuario ya está en uso.")
        return redirect("forum:profile")

    # Actualiza User.username
    u = request.user
    if u.username != new_username:
        u.username = new_username
        u.save(update_fields=["username"])

    # Actualiza Profile.bio
    profile, _ = Profile.objects.get_or_create(user=u, defaults={"role": "user", "banned": False})
    profile.bio = new_bio
    profile.save(update_fields=["bio"])

    messages.success(request, "Perfil actualizado correctamente.")
    return redirect("forum:profile")

@require_GET
def inspiration(request):
    return render(request, "inspiration.html")
