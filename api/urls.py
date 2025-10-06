# api/urls.py
from django.urls import path
from . import views

app_name = "api"

urlpatterns = [
    # Auth por token
    path("v1/auth/token/", views.LoginObtainTokenAPI.as_view(), name="obtain_token"),

    # API #1: pública
    path("v1/sections/", views.SectionListAPI.as_view(), name="sections"),
    path("v1/sections/<int:section_id>/topics/", views.SectionTopicsAPI.as_view(), name="section_topics"),
    path("v1/topics/<int:topic_id>/", views.TopicDetailAPI.as_view(), name="topic_detail"),
    path("v1/topics/<int:topic_id>/comments/", views.TopicCommentsAPI.as_view(), name="topic_comments"),

    # API #2: privada (Token)
    path("v1/me/profile/", views.me_profile, name="me_profile"),
    path("v1/topics/<int:topic_id>/comment/", views.topic_comment_create_api, name="topic_comment_api"),
    path("v1/topics/<int:topic_id>/rate/", views.topic_rate_api, name="topic_rate_api"),
    path("v1/topics/<int:topic_id>/favorite/", views.topic_favorite_toggle_api, name="topic_favorite_toggle_api"),
]
