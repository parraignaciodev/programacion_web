// js/profile.js
$(function () {
  const me = DataAPI.getCurrentUser();
  if (!me) {
    alert('Debes iniciar sesión para ver tu perfil.');
    window.location.href = 'login.html';
    return;
  }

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

  // --- Cabecera
  $('#profileUsername').text(me.username);
  $('#profileRole')
    .text(me.role === 'admin' ? 'admin' : 'usuario')
    .removeClass('text-bg-light text-bg-danger text-bg-success')
    .addClass(me.role === 'admin' ? 'text-bg-danger' : 'text-bg-success');

  // Datos base
  const topics   = DataAPI.getTopics();
  const sections = DataAPI.getSections();

  const getTopicById   = (id) => topics.find(t => t.id === id) || null;
  const getSectionById = (id) => sections.find(s => s.id === id) || null;

  // -------- Comentarios del usuario (solo si el tema existe y está activo) --------
  const allComments = DataAPI.getComments()
    .filter(c => c.authorId === me.id && c.status !== 'hidden')
    .filter(c => {
      const t = getTopicById(c.topicId);
      return t && t.status === 'active';
    })
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  const $comments = $('#userComments').empty();

  if (!allComments.length) {
    $comments.append(`
      <div class="card">
        <div class="card-body text-secondary">Aún no has escrito comentarios.</div>
      </div>
    `);
  } else {
    allComments.forEach(c => {
      const topic = getTopicById(c.topicId);
      const section = topic ? getSectionById(topic.sectionId) : null;

      const topicLink   = topic   ? `topic.html?topicId=${topic.id}`     : '#';
      const sectionLink = section ? `forum.html?sectionId=${section.id}` : '#';

      $comments.append(`
        <div class="card">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <div class="small text-secondary">${formatDate(c.createdAt)}</div>
              ${section ? `<a class="small text-decoration-none" href="${sectionLink}">${escapeHTML(section.name)}</a>` : ''}
            </div>
            <div class="mb-2">${escapeHTML(c.content)}</div>
            ${topic ? `<a class="btn btn-outline-primary btn-sm" href="${topicLink}">Ver tema</a>` : ''}
          </div>
        </div>
      `);
    });
  }

  // -------- Favoritos del usuario (solo activos) --------
  const myFavorites = topics
    .filter(t => t.status === 'active')
    .filter(t => Array.isArray(t.favorites) && t.favorites.includes(me.id))
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  const $favs = $('#userFavorites').empty();

  if (!myFavorites.length) {
    $favs.append(`
      <div class="col-12">
        <div class="card">
          <div class="card-body text-secondary">Aún no has marcado favoritos.</div>
        </div>
      </div>
    `);
  } else {
    myFavorites.forEach(t => {
      const section = getSectionById(t.sectionId);
      $favs.append(`
        <div class="col-12 col-md-6 col-lg-4">
          <div class="card h-100">
            <div class="card-body d-flex flex-column">
              <h3 class="card-title h6 mb-1">${escapeHTML(t.title)}</h3>
              <div class="small text-secondary mb-2">
                ${section ? `<a href="forum.html?sectionId=${section.id}" class="text-decoration-none">${escapeHTML(section.name)}</a>` : ''}
                · ${formatDate(t.createdAt)}
              </div>
              <p class="card-text text-secondary mb-3" style="min-height:3em;max-height:6em;overflow:hidden;">
                ${escapeHTML(t.content || '')}
              </p>
              <div class="mt-auto">
                <a class="btn btn-outline-primary btn-sm w-100" href="topic.html?topicId=${t.id}">Ver tema</a>
              </div>
            </div>
          </div>
        </div>
      `);
    });
  }

  // -------- Contadores en cabecera --------
  $('#countComments').text(allComments.length);
  $('#countFavorites').text(myFavorites.length);
});
