# api/serializers.py
from rest_framework import serializers
from forum.models import Section, Topic, Comment, Profile

class SectionSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Section
        fields = ["id", "name", "description", "status", "image_url"]

    def get_image_url(self, obj):
        request = self.context.get("request")
        if obj.image and request:
            return request.build_absolute_uri(obj.image.url)
        return None


class TopicSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source="author.username", read_only=True)
    section_id = serializers.IntegerField(source="section.id", read_only=True)
    image_url = serializers.SerializerMethodField()
    comment_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Topic
        fields = [
            "id", "title", "content", "status", "created_at",
            "author_username", "section_id", "image_url", "comment_count"
        ]

    def get_image_url(self, obj):
        request = self.context.get("request")
        if obj.image and request:
            return request.build_absolute_uri(obj.image.url)
        return None


class CommentSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source="author.username", read_only=True)

    class Meta:
        model = Comment
        fields = ["id", "author_username", "content", "status", "created_at"]


class ProfileSerializer(serializers.Serializer):
    # Editaremos username del user y bio del profile
    username = serializers.CharField(min_length=4, max_length=20)
    bio = serializers.CharField(max_length=500, allow_blank=True, required=False)

    def update(self, instance, validated_data):
        # instance será un dict con {"user": user, "profile": profile}
        user = instance["user"]
        profile = instance["profile"]

        new_username = validated_data.get("username", user.username)
        if new_username != user.username:
            # validar unicidad
            from django.contrib.auth.models import User
            if User.objects.filter(username=new_username).exclude(pk=user.pk).exists():
                raise serializers.ValidationError({"username": "Ya existe un usuario con ese nombre."})
            user.username = new_username
            user.save(update_fields=["username"])

        profile.bio = validated_data.get("bio", profile.bio or "")
        profile.save(update_fields=["bio"])
        return {"user": user, "profile": profile}

    def to_representation(self, instance):
        user = instance["user"]
        profile = instance["profile"]
        return {
            "username": user.username,
            "bio": profile.bio or ""
        }
