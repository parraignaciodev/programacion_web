// js/admin.js
$(function () {
  // 1) Permisos: solo admin
  const currentUser = DataAPI.getCurrentUser();
  if (!currentUser || currentUser.role !== 'admin') {
    // No es admin: redirigir al inicio
    window.location.href = 'index.html';
    return;
  }

  // Helpers
  function escapeHTML(str) {
    return String(str || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  // Contenedores
  const $tabUsers    = $('#tabUsers');
  const $tabSections = $('#tabSections'); // por si quieres implementar secciones luego
  const $tabTopics   = $('#tabTopics');

  // ---------- Usuarios: render + ban/unban ----------
  function renderUsers() {
    const users = DataAPI.getUsers();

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

    // No permitir banearte a ti mismo (deshabilitar botón)
    $tabUsers.find(`.toggle-ban-btn[data-id="${currentUser.id}"]`).prop('disabled', true).attr('title', 'No puedes banearte a ti mismo');
  }

  // Handler ban/unban (delegado)
  $tabUsers.off('click', '.toggle-ban-btn').on('click', '.toggle-ban-btn', function () {
    const id = Number($(this).data('id'));
    const users = DataAPI.getUsers();
    const user = users.find(u => u.id === id);
    if (!user) return;

    user.banned = !user.banned;
    DataAPI.setUsers(users);

    // Si el usuario baneado está actualmente logueado en este navegador, lo deslogueamos localmente
    const curId = Number(localStorage.getItem(DataAPI.KEYS.currentUserId));
    if (user.banned && curId === user.id) {
      DataAPI.logout();
      // Si el admin baneó a alguien que estaba logueado en este mismo navegador,
      // esa sesión local queda cerrada. No podemos cerrar sesiones en otros navegadores.
    }

    renderUsers();
  });

  // ---------- Temas & Comentarios ----------
  function renderTopics() {
    const topics = DataAPI.getTopics();
    const users = DataAPI.getUsers();

    let html = '';
    topics.forEach(t => {
      const section = DataAPI.getSectionById(t.sectionId);
      const author = users.find(u => u.id === t.authorId) || {};
      const status = t.status || 'active';
      const commentCount = DataAPI.getComments().filter(c => c.topicId === t.id).length;

      html += `
        <div class="card mb-2" data-id="${t.id}">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-start">
              <div>
                <h5 class="mb-1">${escapeHTML(t.title)}</h5>
                <div class="small text-secondary">Sección: ${escapeHTML(section ? section.name : '')} · Autor: ${escapeHTML(author.username || 'Anónimo')}</div>
              </div>
              <div class="text-end">
                <div class="mb-2"><span class="badge ${status === 'hidden' ? 'bg-secondary' : 'bg-success'}">${escapeHTML(status)}</span></div>
                <button class="btn btn-sm btn-outline-secondary toggle-hide-topic" data-id="${t.id}">${status === 'hidden' ? 'Mostrar' : 'Ocultar'}</button>
                <button class="btn btn-sm btn-danger ms-1 delete-topic" data-id="${t.id}">Eliminar</button>
              </div>
            </div>

            <div class="mt-2">
              <button class="btn btn-sm btn-link view-comments" data-id="${t.id}">Ver comentarios (${commentCount})</button>
              <div class="comments-container mt-2" style="display:none;"></div>
            </div>
          </div>
        </div>
      `;
    });

    $tabTopics.html(html);
  }

  // Render comentarios para un tema dentro de su .comments-container
  function renderCommentsForTopic(topicId, $container) {
    const comments = DataAPI.getComments().filter(c => c.topicId === topicId);

    if (!comments.length) {
      $container.html('<div class="small text-secondary">Sin comentarios.</div>');
      return;
    }

    let html = '';
    comments.forEach(c => {
      const author = DataAPI.getUsers().find(u => u.id === c.authorId) || {};
      html += `
        <div class="card mb-1" data-comment-id="${c.id}">
          <div class="card-body p-2">
            <div class="d-flex justify-content-between">
              <div class="small text-secondary">${escapeHTML(author.username || 'Anónimo')}</div>
              <div class="small text-secondary">${new Date(c.createdAt || '').toLocaleString()}</div>
            </div>
            <div class="mt-1">${escapeHTML(c.content)}</div>
            <div class="text-end mt-2">
              <button class="btn btn-sm btn-danger delete-comment" data-id="${c.id}" data-topic-id="${topicId}">Eliminar comentario</button>
            </div>
          </div>
        </div>
      `;
    });

    $container.html(html);
  }

  // Delegated handlers para acciones sobre topics/comments
  $tabTopics.off('click', '.toggle-hide-topic').on('click', '.toggle-hide-topic', function () {
    const id = Number($(this).data('id'));
    const topics = DataAPI.getTopics();
    const t = topics.find(x => x.id === id);
    if (!t) return;
    t.status = t.status === 'hidden' ? 'active' : 'hidden';
    DataAPI.setTopics(topics);
    renderTopics();
  });

  $tabTopics.off('click', '.delete-topic').on('click', '.delete-topic', function () {
    const id = Number($(this).data('id'));
    // confirm (admin)
    if (!confirm('¿Eliminar este tema? Esta acción borrará también los comentarios y es irreversible.')) return;

    // Borrar tema
    let topics = DataAPI.getTopics();
    topics = topics.filter(t => t.id !== id);
    DataAPI.setTopics(topics);

    // Borrar comentarios del tema
    let comments = DataAPI.getComments();
    comments = comments.filter(c => c.topicId !== id);
    DataAPI.setComments(comments);

    renderTopics();
  });

  $tabTopics.off('click', '.view-comments').on('click', '.view-comments', function () {
    const id = Number($(this).data('id'));
    const $card = $(this).closest('.card[data-id]');
    const $container = $card.find('.comments-container');

    if ($container.is(':visible')) {
      $container.slideUp();
      return;
    }

    renderCommentsForTopic(id, $container);
    $container.slideDown();
  });

  $tabTopics.off('click', '.delete-comment').on('click', '.delete-comment', function () {
    const id = Number($(this).data('id'));
    const topicId = Number($(this).data('topic-id'));

    if (!confirm('¿Eliminar este comentario? Esta acción es irreversible.')) return;

    let comments = DataAPI.getComments();
    comments = comments.filter(c => c.id !== id);
    DataAPI.setComments(comments);

    // Actualizar contador y vista del topic (re-render)
    renderTopics();
    // volver a abrir los comentarios para ese topic
    const $topicCard = $tabTopics.find(`.card[data-id="${topicId}"]`);
    const $container = $topicCard.find('.comments-container');
    if ($container.length && $container.is(':visible')) {
      renderCommentsForTopic(topicId, $container);
    }
  });

      // ---------- Secciones: render + hide/show + delete ----------
  function renderSections() {
    const sections = DataAPI.getSections();
  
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
  
    const topics = DataAPI.getTopics();
  
    sections.forEach(s => {
      const topicCount = topics.filter(t => t.sectionId === s.id).length;
      const status = s.status || 'active';
      html += `
        <tr data-id="${s.id}">
          <td>${s.id}</td>
          <td>${escapeHTML(s.name)}</td>
          <td class="text-secondary">${escapeHTML(s.description || '')}</td>
          <td>
            <span class="badge ${status === 'hidden' ? 'bg-secondary' : 'bg-success'}">${escapeHTML(status)}</span>
          </td>
          <td>${topicCount}</td>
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
  
    // Modal inline para crear sección rápida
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
                  <input id="adminSectionName" type="text" class="form-control" maxlength="50" required>
                </div>
                <div class="mb-3">
                  <label class="form-label">Descripción</label>
                  <textarea id="adminSectionDesc" class="form-control" rows="3" maxlength="200"></textarea>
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
  
    // Abrir modal "Nueva sección"
    $('#adminNewSectionBtn').on('click', function () {
      $('#adminNewSectionForm')[0].reset();
      new bootstrap.Modal(document.getElementById('adminNewSectionModal')).show();
    });
  
    // Guardar nueva sección
    $('#adminNewSectionForm').on('submit', function (e) {
      e.preventDefault();
      const name = String($('#adminSectionName').val() || '').trim();
      const description = String($('#adminSectionDesc').val() || '').trim();
    
      if (name.length < 3 || name.length > 50) {
        alert('El nombre debe tener entre 3 y 50 caracteres.');
        return;
      }
    
      const sections = DataAPI.getSections();
      if (sections.some(x => x.name.toLowerCase() === name.toLowerCase())) {
        alert('Ya existe una sección con ese nombre.');
        return;
      }
    
      const id = DataAPI.nextId(sections);
      sections.push({ id, name, description, status: 'active' });
      DataAPI.setSections(sections);
    
      bootstrap.Modal.getInstance(document.getElementById('adminNewSectionModal')).hide();
      renderSections();
    });
  }
  
    // Handlers delegados para SECCIONES
  $tabSections
    .off('click', '.toggle-hide-section')
    .on('click', '.toggle-hide-section', function () {
      const id = Number($(this).data('id'));
      const sections = DataAPI.getSections();
      const s = sections.find(x => x.id === id);
      if (!s) return;
    
      s.status = s.status === 'hidden' ? 'active' : 'hidden';
      DataAPI.setSections(sections);
      renderSections();
    });
  
  $tabSections
    .off('click', '.delete-section')
    .on('click', '.delete-section', function () {
      const id = Number($(this).data('id'));
      if (!confirm('¿Eliminar esta sección y TODO su contenido (temas y comentarios)?')) return;
    
      // 1) borrar sección
      let sections = DataAPI.getSections().filter(s => s.id !== id);
      DataAPI.setSections(sections);
    
      // 2) borrar temas de la sección
      const topicsToRemove = DataAPI.getTopics().filter(t => t.sectionId === id).map(t => t.id);
      let topics = DataAPI.getTopics().filter(t => t.sectionId !== id);
      DataAPI.setTopics(topics);
    
      // 3) borrar comentarios de esos temas
      let comments = DataAPI.getComments().filter(c => !topicsToRemove.includes(c.topicId));
      DataAPI.setComments(comments);
    
      renderSections();
    });



  // Inicial render
  renderUsers();
  renderSections();
  renderTopics();

});
