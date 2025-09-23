# accounts/views.py
from django.contrib.auth.views import LoginView
from django.contrib.auth import login, logout
from django.contrib.auth.forms import AuthenticationForm
from django.shortcuts import render, redirect
from django.urls import reverse_lazy
from django.views.decorators.http import require_POST
from django.contrib import messages

from .forms import RegisterForm


class AppLoginView(LoginView):
    template_name = "accounts/login.html"
    authentication_form = AuthenticationForm
    redirect_authenticated_user = True

    def get_success_url(self):
        return reverse_lazy("forum:home")


@require_POST
def logout_view(request):
    """
    Cierre de sesión solo por POST (recomendado).
    Asegúrate de usar un <form method="post"> en las plantillas.
    """
    logout(request)
    messages.success(request, "Sesión cerrada correctamente.")
    return redirect("forum:home")


def register(request):
    if request.user.is_authenticated:
        return redirect("forum:home")

    if request.method == "POST":
        form = RegisterForm(request.POST)
        if form.is_valid():
            user = form.save()
            messages.success(request, "¡Tu cuenta fue creada! Ya estás dentro 👋")
            login(request, user)
            return redirect("forum:home")
        else:
            messages.error(request, "Corrige los errores del formulario.")
    else:
        form = RegisterForm()
    return render(request, "accounts/register.html", {"form": form})

