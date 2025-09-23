# forum/models.py
from django.db import models
from django.contrib.auth.models import User
from django.db.models.signals import post_save
from django.dispatch import receiver

STATUS_SECTION = (
    ("active", "Activa"),
    ("hidden", "Oculta"),
)

STATUS_TOPIC = (
    ("active", "Activa"),
    ("hidden", "Oculta"),
    ("deleted", "Eliminada"),
)

STATUS_COMMENT = (
    ("active", "Activo"),
    ("hidden", "Oculto"),
)

class Section(models.Model):
    name = models.CharField(max_length=80, unique=True)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=16, choices=STATUS_SECTION, default="active")
    image = models.ImageField(upload_to="sections/", blank=True, null=True)

    def __str__(self):
        return self.name


class Topic(models.Model):
    section = models.ForeignKey(Section, on_delete=models.CASCADE, related_name="topics")
    author = models.ForeignKey(User, on_delete=models.CASCADE, related_name="topics")
    title = models.CharField(max_length=120)
    content = models.TextField()
    image = models.ImageField(upload_to="topics/", blank=True, null=True)
    status = models.CharField(max_length=16, choices=STATUS_TOPIC, default="active")
    created_at = models.DateTimeField(auto_now_add=True)

    # favoritos (M2M)
    favorites = models.ManyToManyField(User, related_name="favorite_topics", blank=True)

    def __str__(self):
        return self.title


class Comment(models.Model):
    topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(User, on_delete=models.CASCADE, related_name="comments")
    content = models.TextField()
    status = models.CharField(max_length=16, choices=STATUS_COMMENT, default="active")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Comentario #{self.pk} en {self.topic}"


class Rating(models.Model):
    topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name="ratings")
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="ratings")
    value = models.SmallIntegerField()  # 1 (like) o -1 (dislike)

    class Meta:
        unique_together = ("topic", "user")

    def __str__(self):
        return f"{self.user} → {self.topic} ({self.value})"


class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    banned = models.BooleanField(default=False)
    role = models.CharField(max_length=16, default="user")  # user|admin
    bio    = models.TextField(blank=True)

    def __str__(self):
        return self.user.username


# ----- Signals -----
@receiver(post_save, sender=User)
def create_profile_for_user(sender, instance, created, **kwargs):
    if created:
        Profile.objects.create(user=instance, role="admin" if instance.is_staff else "user")


@receiver(post_save, sender=Profile)
def sync_user_active_with_ban(sender, instance, **kwargs):
    """
    Si el perfil está baneado -> desactiva el usuario (no puede iniciar sesión).
    Si no está baneado -> asegura que esté activo (a menos que lo haya desactivado un superuser manualmente).
    """
    user = instance.user
    desired_active = not instance.banned
    if user.is_active != desired_active:
        user.is_active = desired_active
        user.save(update_fields=["is_active"])

