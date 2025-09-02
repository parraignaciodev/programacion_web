// --- Manejar submit del formulario ---
$("#loginForm").on("submit", function(e) {
  e.preventDefault();

  const username = $("#username").val().trim();
  const password = $("#password").val().trim();

  // Buscar usuario por nombre de usuario
  const user = DataAPI.findUserByUsername(username);

  if (!user) {
    alert("Usuario o contraseña incorrectos");
    return;
  }

  // Verificar si está baneado
  if (user.banned) {
    alert("Tu cuenta ha sido bloqueada");
    return;
  }

  // Verificar contraseña
  if (user.password !== password) {
    alert("Usuario o contraseña incorrectos");
    return;
  }

  // Inicio de sesión exitoso
  DataAPI.setCurrentUser(user.id);
  alert("Bienvenido " + user.username);
  window.location.href = "index.html"; // redirige al inicio
});



