# api/views.py
from django.shortcuts import get_object_or_404
from django.db.models import Count, OuterRef, Subquery, IntegerField
from django.db.models.functions import Coalesce
from rest_framework import generics, permissions
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.response import Response
from rest_framework.authentication import TokenAuthentication
from rest_framework.authtoken.views import ObtainAuthToken

from forum.models import Section, Topic, Comment, Rating, Profile
from .serializers import SectionSerializer, TopicSerializer, CommentSerializer, ProfileSerializer


# ============
# API #1: Pública (read-only) para compartir contenido
# ============

class SectionListAPI(generics.ListAPIView):
    queryset = Section.objects.all().order_by("name")
    serializer_class = SectionSerializer

    def get_serializer_context(self):
        return {"request": self.request}


class SectionTopicsAPI(generics.ListAPIView):
    serializer_class = TopicSerializer

    def get_queryset(self):
        section_id = self.kwargs["section_id"]

        comment_sq = (
            Comment.objects
            .filter(topic_id=OuterRef("pk"))
            .values("topic")
            .annotate(c=Count("id"))
            .values("c")
        )

        return (
            Topic.objects
            .filter(section_id=section_id, status="active")
            .select_related("author", "section")
            .annotate(
                comment_count=Coalesce(Subquery(comment_sq, output_field=IntegerField()), 0)
            )
            .order_by("-created_at")
        )

    def get_serializer_context(self):
        return {"request": self.request}


class TopicDetailAPI(generics.RetrieveAPIView):
    lookup_url_kwarg = "topic_id"
    serializer_class = TopicSerializer

    def get_queryset(self):
        comment_sq = (
            Comment.objects
            .filter(topic_id=OuterRef("pk"))
            .values("topic")
            .annotate(c=Count("id"))
            .values("c")
        )
        return (
            Topic.objects
            .select_related("author", "section")
            .annotate(
                comment_count=Coalesce(Subquery(comment_sq, output_field=IntegerField()), 0)
            )
        )

    def get_serializer_context(self):
        return {"request": self.request}


class TopicCommentsAPI(generics.ListAPIView):
    serializer_class = CommentSerializer

    def get_queryset(self):
        topic_id = self.kwargs["topic_id"]
        return Comment.objects.filter(topic_id=topic_id, status="active").select_related("author").order_by("-created_at")


# ============
# API #2: Privada (Token) para datos/acciones del usuario
# ============

@api_view(["GET", "PUT"])
@authentication_classes([TokenAuthentication])
@permission_classes([permissions.IsAuthenticated])
def me_profile(request):
    # asegurar que exista perfil
    profile, _ = Profile.objects.get_or_create(user=request.user, defaults={"role": "user", "banned": False})

    if request.method == "GET":
        ser = ProfileSerializer(instance={"user": request.user, "profile": profile})
        return Response(ser.data)

    # PUT (editar username/bio)
    ser = ProfileSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    updated = ser.update({"user": request.user, "profile": profile}, ser.validated_data)
    out = ProfileSerializer(instance=updated).data
    return Response(out)


@api_view(["POST"])
@authentication_classes([TokenAuthentication])
@permission_classes([permissions.IsAuthenticated])
def topic_comment_create_api(request, topic_id: int):
    content = str(request.data.get("content", "")).strip()
    if not (3 <= len(content) <= 1000):
        return Response({"error": "El comentario debe tener entre 3 y 1000 caracteres."}, status=400)

    topic = get_object_or_404(Topic, pk=topic_id, status__in=["active", "hidden"])
    c = Comment.objects.create(topic=topic, author=request.user, content=content, status="active")
    return Response(CommentSerializer(c).data, status=201)


@api_view(["POST"])
@authentication_classes([TokenAuthentication])
@permission_classes([permissions.IsAuthenticated])
def topic_rate_api(request, topic_id: int):
    # body: {"value": 1} o {"value": -1}
    val = int(request.data.get("value", 0))
    if val not in (1, -1):
        return Response({"error": "value debe ser 1 o -1"}, status=400)

    topic = get_object_or_404(Topic, pk=topic_id, status__in=["active", "hidden"])
    rating, created = Rating.objects.get_or_create(topic=topic, user=request.user, defaults={"value": val})
    if not created and rating.value != val:
        rating.value = val
        rating.save(update_fields=["value"])

    likes = Rating.objects.filter(topic=topic, value=1).count()
    dislikes = Rating.objects.filter(topic=topic, value=-1).count()
    user_state = "like" if val == 1 else "dislike"
    return Response({"likes": likes, "dislikes": dislikes, "user_state": user_state})


@api_view(["POST"])
@authentication_classes([TokenAuthentication])
@permission_classes([permissions.IsAuthenticated])
def topic_favorite_toggle_api(request, topic_id: int):
    topic = get_object_or_404(Topic, pk=topic_id, status__in=["active", "hidden"])
    is_fav = topic.favorites.filter(pk=request.user.pk).exists()
    if is_fav:
        topic.favorites.remove(request.user)
    else:
        topic.favorites.add(request.user)

    count = topic.favorites.count()
    return Response({"is_favorite": not is_fav, "count": count})


# Token endpoint (para ARC/Postman): POST username/password -> token
class LoginObtainTokenAPI(ObtainAuthToken):
    # usa el serializer por defecto de DRF (username/password)
    pass
