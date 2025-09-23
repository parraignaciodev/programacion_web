// static/js/forum.js
// SazónComún — Mejora ligera de la página de secciones/temas (sin DataAPI)

(function () {
  // Auto-enfoque al abrir el modal "Nuevo tema" (si existe)
  const newTopicModalEl = document.getElementById('newTopicModal');
  if (newTopicModalEl && window.bootstrap) {
    newTopicModalEl.addEventListener('shown.bs.modal', () => {
      const input = newTopicModalEl.querySelector('#topicTitleInput');
      if (input) input.focus();
    });
  }

  // Validación mínima de longitud en el cliente (el servidor valida de verdad)
  const form = document.getElementById('newTopicForm');
  if (form) {
    form.addEventListener('submit', (ev) => {
      const title = (document.getElementById('topicTitleInput')?.value || '').trim();
      const content = (document.getElementById('topicContentInput')?.value || '').trim();

      if (title.length < 5 || title.length > 120) {
        ev.preventDefault();
        alert('El título debe tener entre 5 y 120 caracteres.');
        return;
      }
      if (content.length < 10 || content.length > 5000) {
        ev.preventDefault();
        alert('El contenido debe tener entre 10 y 5000 caracteres.');
        return;
      }
      // Deja pasar: el formulario irá al backend (Django) vía POST clásico.
    });
  }

  // Si tienes tarjetas con imágenes sin object-fit en Safari antiguo:
  // (apenas necesario hoy, pero por si acaso)
  document.querySelectorAll('img.card-img-top.object-fit-cover').forEach(img => {
    // Si quisieras hacer ajustes responsivos finos, hazlos aquí
  });

})();


