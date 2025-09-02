$(function() {
  // --- Redirigir si ya está logeado ---
  const currentUser = DataAPI.getCurrentUser();
  if (currentUser) {
    alert(`Ya estás logeado como "${currentUser.username}". Serás redirigido al inicio.`);
    window.location.href = "index.html";
    return;
  }



  // --- Manejar submit del formulario ---
  $("#registerForm").on("submit", function(e) {
    e.preventDefault();

    const username = $("#username").val().trim();
    const password = $("#password").val().trim();

    try {
      DataAPI.createUser({ username, password, role: "user" });
      alert("Registro exitoso. Ahora puedes iniciar sesión.");
      window.location.href = "login.html";
    } catch (err) {
      if (err.message === "username_taken") {
        alert("Ese usuario ya existe. Intenta con otro.");
      } else if (err.message === "invalid_password") {
        alert("Contraseña inválida. Debe tener 8-16 caracteres, al menos una mayúscula, un número y un carácter especial permitido.");
      } else {
        alert("Error registrando usuario.");
      }
    }
  });
});

