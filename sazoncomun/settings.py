"""
Django settings for sazoncomun project.
"""

from pathlib import Path
import os
import dj_database_url

BASE_DIR = Path(__file__).resolve().parent.parent

# =========================
# Seguridad / Debug
# =========================
# Mantén tu SECRET_KEY local aquí si quieres; en producción Render usa env SECRET_KEY
SECRET_KEY = os.getenv("SECRET_KEY", "django-insecure-5lw6$ct#sj5z8rmlbp*%9ll09=2(_8k1yv0y=ml4ii7-(x)uk3")

# En local puedes dejar DEBUG=True con variable, en Render pon DEBUG=False en env
DEBUG = os.getenv("DEBUG", "False") == "True"

# Ajusta hosts según tu despliegue (en Render añade tu dominio)
ALLOWED_HOSTS = os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

# Si despliegas a Render y no defines CSRF_TRUSTED_ORIGINS por env, usamos uno por defecto
CSRF_TRUSTED_ORIGINS = [o.strip() for o in os.getenv(
    "CSRF_TRUSTED_ORIGINS",
    "https://sazoncomun.onrender.com"
).split(",")]

# =========================
# Apps
# =========================
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    'rest_framework',
    'rest_framework.authtoken',

    'accounts',
    'forum',
    'api',
]

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.TokenAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.AllowAny",
    ],
}

# =========================
# Middleware
# =========================
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',  # estáticos en producción
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'sazoncomun.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / "templates"],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'sazoncomun.wsgi.application'

# =========================
# Base de datos
# - Local: Oracle (wallet) EXACTO como lo tienes
# - Producción (Render): si existe DATABASE_URL, se usa Postgres automáticamente
# =========================
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.oracle",
        "NAME": "tcps://adb.sa-santiago-1.oraclecloud.com:1522/ge156105420d859_omzyec140qquouhi_high.adb.oraclecloud.com?wallet_location=C:\\wallet_OMZYEC140QQUOUHI&ssl_server_dn_match=true&retry_count=20&retry_delay=3",
        "USER": "ADMIN",
        "PASSWORD": "Basededatos1.",
        "OPTIONS": {
            "wallet_password": "Cartera1."
        }
    }
}

# Si en Render defines DATABASE_URL (Postgres), pisa la configuración anterior.
# No cambia nada en tu local: si no hay DATABASE_URL, sigues en Oracle.
if os.getenv("DATABASE_URL"):
    DATABASES["default"] = dj_database_url.config(conn_max_age=600)

# =========================
# Password validators
# =========================
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', "OPTIONS": {"min_length": 8}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# =========================
# I18N / TZ
# =========================
LANGUAGE_CODE = 'es'
TIME_ZONE = 'America/Santiago'
USE_I18N = True
USE_TZ = True

# =========================
# Archivos estáticos / media
# =========================
STATIC_URL = 'static/'
STATICFILES_DIRS = [BASE_DIR / "static"]
STATIC_ROOT = BASE_DIR / "staticfiles"  # necesario para collectstatic en Render

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / "media"

# (Opcional) WhiteNoise storage con hashes y compresión:
# STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# =========================
# Auth redirects
# =========================
LOGIN_URL = "accounts:login"
LOGIN_REDIRECT_URL = "forum:home"
LOGOUT_REDIRECT_URL = "forum:home"

# =========================
# Email: consola en dev, SMTP real en prod
# =========================
if DEBUG:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
    DEFAULT_FROM_EMAIL = "no-reply@sazoncomun.local"
else:
    EMAIL_BACKEND = os.getenv("EMAIL_BACKEND", "django.core.mail.backends.smtp.EmailBackend")
    EMAIL_HOST = os.getenv("EMAIL_HOST")
    EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
    EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "True") == "True"
    EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER")
    EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD")
    DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", EMAIL_HOST_USER)
