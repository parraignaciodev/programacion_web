// js/forum.js — Listar SECCIONES (sin sectionId) o TEMAS (con sectionId) + crear sección/tema + imagen por tema
$(function () {
  // ------ Helpers ------
  const qs = new URLSearchParams(location.search);
  const sectionId = Number(qs.get('sectionId') || 0);

  function escapeHTML(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function formatDate(iso) {
    try { return new Date(iso).toLocaleString(); } catch { return iso || ''; }
  }

  
  // Reemplaza tu sanitizeUrl por este:
  function sanitizeUrl(u) {
    if (!u) return '';
    // bloquea javascript: u otros esquemas peligrosos
    if (/^\s*javascript:/i.test(u)) return '';
    try {
      // ¡clave!: usar location.href para respetar /foro/...
      const url = new URL(u, location.href);
      // acepta http/https y también rutas file servidas por el dev server
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
      return '';
    } catch {
      return '';
    }
  }


  function commentCount(topicId) {
    const all = DataAPI.getComments();
    return all.filter(c => c.topicId === topicId && c.status !== 'hidden').length;
  }

  const $pageTitle     = $('#pageTitle');
  const $sectionsGrid  = $('#sectionsGrid');
  const $topicsGrid    = $('#topicsGrid');
  const $newSectionBtn = $('#newSectionBtn');
  const $newTopicBtn   = $('#newTopicBtn');

  // ------ Modo SECCIONES (no hay sectionId) ------
  if (!sectionId) {
    $pageTitle.text('Secciones');
    $topicsGrid.empty().hide();
    $sectionsGrid.show();

    // Mostrar botón "Nueva sección" solo si eres admin
    const me = DataAPI.getCurrentUser();
    if (me && me.role === 'admin') {
      $newSectionBtn.removeClass('d-none');
    } else {
      $newSectionBtn.addClass('d-none');
    }
    $newTopicBtn.addClass('d-none');

    function renderSections() {
      const sections = DataAPI.getSections().filter(s => s.status === 'active');
      $sectionsGrid.empty();

      if (!sections.length) {
        $sectionsGrid.append(`
          <div class="col-12">
            <div class="alert alert-secondary">No hay secciones aún.</div>
          </div>
        `);
        return;
      }

      sections.forEach(s => {
        const img = sanitizeUrl(s.imageUrl);
        const card = `
          <div class="col-12 col-md-6 col-lg-4">
            <div class="card h-100">
              ${img ? `<img src="${img}" class="card-img-top object-fit-cover" style="height:180px;" alt="${escapeHTML(s.name)}">` : ''}
              <div class="card-body d-flex flex-column">
                <h3 class="card-title h6 mb-1">${escapeHTML(s.name)}</h3>
                <p class="card-text text-secondary mb-3">${escapeHTML(s.description || '')}</p>
                <div class="mt-auto">
                  <a class="btn btn-outline-primary btn-sm w-100" href="forum.html?sectionId=${s.id}">Ver temas</a>
                </div>
              </div>
            </div>
          </div>`;
        $sectionsGrid.append(card);
      });
    }

    renderSections();

    // Crear nueva sección (admin)
    $newSectionBtn.on('click', function (e) {
      e.preventDefault();
      if (!(me && me.role === 'admin')) {
        alert('Solo un administrador puede crear secciones.');
        return;
      }
      const modal = new bootstrap.Modal(document.getElementById('newSectionModal'));
      $('#newSectionForm')[0].reset();
      modal.show();
    });

    $('#newSectionForm').on('submit', function (e) {
      e.preventDefault();
      const me = DataAPI.getCurrentUser();
      if (!(me && me.role === 'admin')) {
        alert('No autorizado.');
        return;
      }

      const name = String($('#sectionNameInput').val() || '').trim();
      const description = String($('#sectionDescInput').val() || '').trim();
      const imageUrl = sanitizeUrl(String($('#sectionImageInput').val() || '').trim()); // si añadiste el campo opcional

      if (name.length < 3 || name.length > 50) {
        alert('El nombre debe tener entre 3 y 50 caracteres.');
        return;
      }

      const sections = DataAPI.getSections();
      if (sections.some(s => s.name.toLowerCase() === name.toLowerCase())) {
        alert('Ya existe una sección con ese nombre.');
        return;
      }

      const id = DataAPI.nextId(sections);
      sections.push({ id, name, description, status: 'active', imageUrl: imageUrl || undefined });
      DataAPI.setSections(sections);

      bootstrap.Modal.getInstance(document.getElementById('newSectionModal')).hide();
      renderSections();
    });

    return; // ← salimos: no ejecutamos el modo Temas
  }

  // ------ Modo TEMAS (sí hay sectionId) ------
  const section = DataAPI.getSectionById(sectionId);
  if (!section) {
    $pageTitle.text('Sección no encontrada');
    $sectionsGrid.hide();
    $topicsGrid.show().html(`
      <div class="col-12">
        <div class="alert alert-danger">La sección ${sectionId} no existe. Vuelve al <a href="index.html">inicio</a>.</div>
      </div>
    `);
    $newTopicBtn.addClass('d-none');
    return;
  }

  $pageTitle.text(section.name);
  $sectionsGrid.hide();
  $topicsGrid.show();

  if (section.status === 'hidden') {
    $('<div class="alert alert-warning mb-3">Esta sección está oculta por un administrador.</div>').insertBefore($topicsGrid);
  }

  // Mostrar botón "Nuevo tema" (si hay sectionId)
  $newTopicBtn.removeClass('d-none');

  function renderTopics() {
    const topics = DataAPI.getTopicsBySection(sectionId)
      .filter(t => t.status === 'active')
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const users = DataAPI.getUsers();
    $topicsGrid.empty();

    if (!topics.length) {
      $topicsGrid.append(`
        <div class="col-12">
          <div class="alert alert-secondary">No hay temas en esta sección. ¡Crea el primero!</div>
        </div>
      `);
      return;
    }

    topics.forEach(t => {
      const author = users.find(u => u.id === t.authorId);
      const authorName = author ? author.username : 'Anónimo';
      const comments = commentCount(t.id);
      const img = sanitizeUrl(t.imageUrl);

      const card = `
        <div class="col-12 col-md-6 col-lg-4">
          <div class="card h-100">
            ${img ? `<img src="${img}" class="card-img-top object-fit-cover" style="height:160px;" alt="${escapeHTML(t.title)}">` : ''}
            <div class="card-body d-flex flex-column">
              <h3 class="card-title h6 mb-1">${escapeHTML(t.title)}</h3>
              <div class="small text-secondary mb-2">Por ${escapeHTML(authorName)} · ${formatDate(t.createdAt)}</div>
              <p class="card-text text-secondary mb-3" style="min-height:3em;max-height:6em;overflow:hidden;">${escapeHTML(t.content)}</p>
              <div class="mt-auto d-flex justify-content-between align-items-center">
                <span class="badge bg-light text-dark">${comments} comentario${comments === 1 ? '' : 's'}</span>
                <a href="topic.html?topicId=${t.id}" class="btn btn-outline-primary btn-sm">Ver tema</a>
              </div>
            </div>
          </div>
        </div>`;
      $topicsGrid.append(card);
    });
  }

  renderTopics();

  // Nuevo tema: abrir modal
  $newTopicBtn.on('click', function (e) {
    e.preventDefault();

    const user = DataAPI.getCurrentUser();
    if (!user) { alert('Inicia sesión para crear un tema.'); return; }
    if (user.banned) { alert('No puede crear temas: su usuario está baneado.'); return; }

    const modal = new bootstrap.Modal(document.getElementById('newTopicModal'));
    $('#newTopicForm')[0].reset();
    modal.show();
  });

  // Nuevo tema: guardar (incluye imageUrl)
  $('#newTopicForm').on('submit', function (e) {
    e.preventDefault();

    const user = DataAPI.getCurrentUser();
    if (!user) { alert('Inicia sesión para crear un tema.'); return; }
    if (user.banned) { alert('No puede crear temas: su usuario está baneado.'); return; }

    const title = String($('#topicTitleInput').val() || '').trim();
    const content = String($('#topicContentInput').val() || '').trim();
    const imageUrl = sanitizeUrl(String($('#topicImageInput').val() || '').trim()); // ← nuevo

    if (title.length < 5 || title.length > 100) {
      alert('El título debe tener entre 5 y 100 caracteres.');
      return;
    }
    if (content.length < 10 || content.length > 2000) {
      alert('El contenido debe tener entre 10 y 2000 caracteres.');
      return;
    }

    const topics = DataAPI.getTopics();
    const id = DataAPI.nextId(topics);
    const now = new Date().toISOString();

    topics.push({
      id,
      sectionId,
      authorId: user.id,
      title,
      content,
      imageUrl: imageUrl || undefined, // ← guardamos si existe
      status: 'active',
      favorites: [],
      ratings: [],
      createdAt: now,
      updatedAt: null
    });

    DataAPI.setTopics(topics);

    // Cerrar modal e ir al tema
    bootstrap.Modal.getInstance(document.getElementById('newTopicModal')).hide();
    location.href = `topic.html?topicId=${id}`;
  });
});


