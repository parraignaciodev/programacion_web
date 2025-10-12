// static/js/admin.js
$(function () {
  // --- CSRF setup (Django) ---
  function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
      const cookies = document.cookie.split(';');
      for (let i = 0; i < cookies.length; i++) {
        const cookie = cookies[i].trim();
        // Does this cookie string begin with the name we want?
        if (cookie.substring(0, name.length + 1) === (name + '=')) {
          cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
          break;
        }
      }
    }
    return cookieValue;
  }
  const csrftoken = getCookie('csrftoken');

  $.ajaxSetup({
    beforeSend: function (xhr, settings) {
      const safeMethod = /^(GET|HEAD|OPTIONS|TRACE)$/i.test(settings.type);
      if (!safeMethod && !this.crossDomain) {
        xhr.setRequestHeader("X-CSRFToken", csrftoken);
      }
    }
  });

  // Helpers
  function escapeHTML(str) {
    return String(str || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString(); } catch { return iso || ''; }
  }
  function errorToast(msg) { alert(msg || 'Ocurrió un error.'); }

  // Contenedores
  const $tabUsers    = $('#tabUsers');
  const $tabSections = $('#tabSections');
  const $tabTopics   = $('#tabTopics');

  // =========================
  // USUARIOS
  // =========================
  function renderUsers() {
    $.getJSON('/api/admin/users/')
      .done(function (users) {
        let html = `
          <div class="table-responsive">
            <table class="table table-sm align-middle">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Baneado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
        `;
        users.forEach(u => {
          html += `
            <tr data-id="${u.id}">
              <td>${u.id}</td>
              <td>${escapeHTML(u.username)}</td>
              <td>${escapeHTML(u.role || '')}</td>
              <td>${u.banned ? 'Sí' : 'No'}</td>
              <td>
                <button class="btn btn-sm ${u.banned ? 'btn-success' : 'btn-danger'} toggle-ban-btn" data-id="${u.id}">
                  ${u.banned ? 'Desbanear' : 'Banear'}
                </button>
              </td>
            </tr>
          `;
        });
        html += `</tbody></table></div>`;
        $tabUsers.html(html);
      })
      .fail(function () {
        $tabUsers.html('<div class="alert alert-danger">No se pudieron cargar los usuarios.</div>');
      });
  }

  $tabUsers.on('click', '.toggle-ban-btn', function () {
    const userId = Number($(this).data('id'));
    $.post('/api/admin/users/toggle-ban/', { user_id: userId })
      .done(() => renderUsers())
      .fail(() => errorToast('No fue posible cambiar el estado de baneo.'));
  });

  // =========================
  // SECCIONES
  // =========================
  function renderSections() {
    $.getJSON('/api/admin/sections/')
      .done(function (sections) {
        let html = `
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h2 class="h6 mb-0">Secciones</h2>
            <button id="adminNewSectionBtn" class="btn btn-primary btn-sm">Nueva sección</button>
          </div>

          <div class="table-responsive">
            <table class="table table-sm align-middle">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nombre</th>
                  <th>Descripción</th>
                  <th>Estado</th>
                  <th>Temas</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
        `;

        sections.forEach(s => {
          const status = s.status || 'active';
          html += `
            <tr data-id="${s.id}">
              <td>${s.id}</td>
              <td>${escapeHTML(s.name)}</td>
              <td class="text-secondary">${escapeHTML(s.description || '')}</td>
              <td><span class="badge ${status === 'hidden' ? 'bg-secondary' : 'bg-success'}">${escapeHTML(status)}</span></td>
              <td>${s.topic_count || 0}</td>
              <td>
                <button class="btn btn-sm btn-outline-secondary toggle-hide-section" data-id="${s.id}">
                  ${status === 'hidden' ? 'Mostrar' : 'Ocultar'}
                </button>
                <button class="btn btn-sm btn-danger ms-1 delete-section" data-id="${s.id}">
                  Eliminar
                </button>
              </td>
            </tr>
          `;
        });

        html += `</tbody></table></div>`;

        // Modal para nueva sección
        html += `
          <div class="modal fade" id="adminNewSectionModal" tabindex="-1" aria-labelledby="adminNewSectionLabel" aria-hidden="true">
            <div class="modal-dialog">
              <div class="modal-content">
                <form id="adminNewSectionForm">
                  <div class="modal-header">
                    <h1 class="modal-title fs-6" id="adminNewSectionLabel">Crear nueva sección</h1>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
                  </div>
                  <div class="modal-body">
                    <div class="mb-3">
                      <label class="form-label">Nombre</label>
                      <input id="adminSectionName" type="text" class="form-control" maxlength="80" required>
                    </div>
                    <div class="mb-3">
                      <label class="form-label">Descripción</label>
                      <textarea id="adminSectionDesc" class="form-control" rows="3" maxlength="400"></textarea>
                    </div>
                  </div>
                  <div class="modal-footer">
                    <button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancelar</button>
                    <button class="btn btn-primary" type="submit">Crear</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        `;

        $tabSections.html(html);
      })
      .fail(function () {
        $tabSections.html('<div class="alert alert-danger">No se pudieron cargar las secciones.</div>');
      });
  }

  // Abrir modal "Nueva sección"
  $tabSections.on('click', '#adminNewSectionBtn', function () {
    new bootstrap.Modal(document.getElementById('adminNewSectionModal')).show();
  });

  // Crear nueva sección
  $tabSections.on('submit', '#adminNewSectionForm', function (e) {
    e.preventDefault();
    const name = String($('#adminSectionName').val() || '').trim();
    const description = String($('#adminSectionDesc').val() || '').trim();

    if (name.length < 3 || name.length > 80) {
      return errorToast('El nombre debe tener entre 3 y 80 caracteres.');
    }

    $.post('/api/admin/sections/create/', { name, description })
      .done(() => {
        bootstrap.Modal.getInstance(document.getElementById('adminNewSectionModal')).hide();
        renderSections();
      })
      .fail(xhr => {
        const msg = (xhr.responseJSON && xhr.responseJSON.error) ? xhr.responseJSON.error : 'No se pudo crear la sección.';
        errorToast(msg);
      });
  });

  // Ocultar/mostrar sección
  $tabSections.on('click', '.toggle-hide-section', function () {
    const id = Number($(this).data('id'));
    $.post('/api/admin/sections/toggle/', { section_id: id })
      .done(() => renderSections())
      .fail(() => errorToast('No fue posible cambiar el estado de la sección.'));
  });

  // Eliminar sección (con cascada de temas/comentarios)
  $tabSections.on('click', '.delete-section', function () {
    const id = Number($(this).data('id'));
    if (!confirm('¿Eliminar esta sección y TODO su contenido (temas y comentarios)?')) return;

    $.post('/api/admin/sections/delete/', { section_id: id })
      .done(() => renderSections())
      .fail(() => errorToast('No fue posible eliminar la sección.'));
  });

  // =========================
  // TEMAS & COMENTARIOS
  // =========================
  function renderTopics() {
    $.getJSON('/api/admin/topics/')
      .done(function (topics) {
        let html = '';
        topics.forEach(t => {
          const status = t.status || 'active';
          html += `
            <div class="card mb-2" data-id="${t.id}">
              <div class="card-body">
                <div class="d-flex justify-content-between align-items-start">
                  <div>
                    <h5 class="mb-1">${escapeHTML(t.title)}</h5>
                    <div class="small text-secondary">
                      Sección: ${escapeHTML(t.section_name || '')} · Autor: ${escapeHTML(t.author_username || 'Anónimo')}
                    </div>
                  </div>
                  <div class="text-end">
                    <div class="mb-2">
                      <span class="badge ${status === 'hidden' ? 'bg-secondary' : 'bg-success'}">${escapeHTML(status)}</span>
                    </div>
                    <button class="btn btn-sm btn-outline-secondary toggle-hide-topic" data-id="${t.id}">
                      ${status === 'hidden' ? 'Mostrar' : 'Ocultar'}
                    </button>
                    <button class="btn btn-sm btn-danger ms-1 delete-topic" data-id="${t.id}">Eliminar</button>
                  </div>
                </div>

                <div class="mt-2">
                  <button class="btn btn-sm btn-link view-comments" data-id="${t.id}">
                    Ver comentarios (${t.comment_count || 0})
                  </button>
                  <div class="comments-container mt-2" style="display:none;"></div>
                </div>
              </div>
            </div>
          `;
        });

        if (!topics.length) {
          html = '<div class="alert alert-secondary">No hay temas.</div>';
        }

        $tabTopics.html(html);
      })
      .fail(function () {
        $tabTopics.html('<div class="alert alert-danger">No se pudieron cargar los temas.</div>');
      });
  }

  // Toggle tema
  $tabTopics.on('click', '.toggle-hide-topic', function () {
    const id = Number($(this).data('id'));
    $.post('/api/admin/topics/toggle/', { topic_id: id })
      .done(() => renderTopics())
      .fail(() => errorToast('No fue posible cambiar el estado del tema.'));
  });

  // Eliminar tema
  $tabTopics.on('click', '.delete-topic', function () {
    const id = Number($(this).data('id'));
    if (!confirm('¿Eliminar este tema? Esta acción borrará también sus comentarios.')) return;

    $.post('/api/admin/topics/delete/', { topic_id: id })
      .done(() => renderTopics())
      .fail(() => errorToast('No fue posible eliminar el tema.'));
  });

  // Ver comentarios del tema
  $tabTopics.on('click', '.view-comments', function () {
    const topicId = Number($(this).data('id'));
    const $card = $(this).closest('.card[data-id]');
    const $container = $card.find('.comments-container');

    if ($container.is(':visible')) {
      $container.slideUp();
      return;
    } else {
      loadComments(topicId, $container);
    }

    // Cargar comentarios
    $.getJSON(`/api/admin/topics/${topicId}/comments/`)
      .done(function (comments) {
        if (!comments.length) {
          $container.html('<div class="small text-secondary">Sin comentarios.</div>').slideDown();
          return;
        }
        let html = '';
        comments.forEach(c => {
          html += `
            <div class="card mb-1" data-comment-id="${c.id}">
              <div class="card-body p-2">
                <div class="d-flex justify-content-between">
                  <div class="small text-secondary">${escapeHTML(c.author_username || 'Anónimo')}</div>
                  <div class="small text-secondary">${fmtDate(c.created_at)}</div>
                </div>
                <div class="mt-1">${escapeHTML(c.content)}</div>
                <div class="text-end mt-2">
                  <button class="btn btn-sm btn-danger delete-comment" data-id="${c.id}" data-topic-id="${topicId}">
                    Eliminar comentario
                  </button>
                </div>
              </div>
            </div>
          `;
        });
        $container.html(html).slideDown();
      })
      .fail(function () {
        $container.html('<div class="alert alert-danger">No se pudieron cargar los comentarios.</div>').slideDown();
      });
  });

  // Eliminar comentario
  $tabTopics.on('click', '.delete-comment', function () {
    const commentId = Number($(this).data('id'));
    const topicId = Number($(this).data('topic-id'));
    if (!confirm('¿Eliminar este comentario?')) return;

    $.post('/api/admin/comments/delete/', { comment_id: commentId })
      .done(() => {
        // Re-cargar comentarios del mismo topic sin perder el estado de despliegue
        const $topicCard = $tabTopics.find(`.card[data-id="${topicId}"]`);
        const $container = $topicCard.find('.comments-container');
        if ($container.length) {
          // dispara nuevamente el click "ver comentarios" para refrescar
          $topicCard.find('.view-comments').click();
          $topicCard.find('.view-comments').click(); // abre de nuevo
        }
      })
      .fail(() => errorToast('No fue posible eliminar el comentario.'));
  });

  // =========================
  // Render inicial
  // (el acceso a esta página ya está protegido por el decorador @login_required + admin)
  // =========================
  renderUsers();
  renderSections();
  renderTopics();
});

