// js/topic.js — Día 3: detalle de tema + comentarios (listar y crear)
$(function () {
  // ------ Helpers ------
  const qs = new URLSearchParams(location.search);
  const topicId = Number(qs.get('topicId') || 0);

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

  function getUserName(id) {
    const u = DataAPI.getUsers().find(u => u.id === id);
    return u ? u.username : 'Anónimo';
  }

  // ------ Cargar tema ------
  const topics = DataAPI.getTopics();
  const topic = topics.find(t => t.id === topicId);

  if (!topic) {
    $('#topicCard .card-body').html(`
      <div class="alert alert-danger mb-0">
        Tema no encontrado. Vuelve a las <a href="index.html">secciones</a>.
      </div>
    `);
    $('#commentForm').hide();
    return;
  }

  // Rellenar cabecera del tema
  $('#topicTitle').text(topic.title);
  $('#topicMeta').text(`Por ${getUserName(topic.authorId)} · ${formatDate(topic.createdAt)}`);
  $('#topicContent').text(topic.content);

  // ------ Render de comentarios ------
  function renderComments() {
    const all = DataAPI.getComments()
      .filter(c => c.topicId === topic.id && c.status !== 'hidden')
      .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));

    const $list = $('#commentsList');
    $list.empty();

    if (!all.length) {
      $list.append(`
        <div class="card">
          <div class="card-body text-secondary">Sé el primero en comentar.</div>
        </div>
      `);
      return;
    }

    all.forEach(c => {
      const item = `
        <div class="card">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <div class="small text-secondary">Por ${escapeHTML(getUserName(c.authorId))}</div>
              <div class="small text-secondary">${formatDate(c.createdAt)}</div>
            </div>
            <div>${escapeHTML(c.content)}</div>
          </div>
        </div>`;
      $list.append(item);
    });
  }

  renderComments();

  // ------ Nuevo comentario ------
  $('#commentForm').on('submit', function (e) {
    e.preventDefault();

    const user = DataAPI.getCurrentUser();
    if (!user) { alert('Inicia sesión para comentar.'); return; }
    if (user.banned) { alert('No puede comentar: su usuario está baneado.'); return; }

    const content = String($('#commentText').val() || '').trim();
    if (content.length < 3 || content.length > 1000) {
      alert('El comentario debe tener entre 3 y 1000 caracteres.');
      return;
    }

    const comments = DataAPI.getComments();
    const id = DataAPI.nextId(comments);
    const now = new Date().toISOString();

    comments.push({
      id,
      topicId: topic.id,
      authorId: user.id,
      content,
      status: 'active',
      ratings: [],
      createdAt: now,
      updatedAt: null
    });

    DataAPI.setComments(comments);

    // Limpiar y agregar al DOM sin recargar
    $('#commentText').val('');
    $('#commentsList').append(`
      <div class="card">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <div class="small text-secondary">Por ${escapeHTML(user.username)}</div>
            <div class="small text-secondary">${formatDate(now)}</div>
          </div>
          <div>${escapeHTML(content)}</div>
        </div>
      </div>
    `);
  });

  // ------ Botones de acciones (toggle + persistencia, sin alerts) ------
  const currentUser = DataAPI.getCurrentUser();

  function ensureArrays() {
    let changed = false;
    if (!Array.isArray(topic.likes))     { topic.likes = []; changed = true; }
    if (!Array.isArray(topic.dislikes))  { topic.dislikes = []; changed = true; }
    if (!Array.isArray(topic.favorites)) { topic.favorites = []; changed = true; }
    if (changed) DataAPI.setTopics(topics);
  }

  function hasLiked(uid)    { return topic.likes.includes(uid); }
  function hasDisliked(uid) { return topic.dislikes.includes(uid); }
  function hasFaved(uid)    { return topic.favorites.includes(uid); }

  function updateActionButtons() {
    ensureArrays();

    const likeCount    = topic.likes.length;
    const dislikeCount = topic.dislikes.length;
    const favCount     = topic.favorites.length;

    $("#likeBtn").text(`👍 ${likeCount}`);
    $("#dislikeBtn").text(`👎 ${dislikeCount}`);

    const favIsOn = currentUser ? hasFaved(currentUser.id) : false;
    $("#favBtn")
      .text(favIsOn ? `⭐ Quitar favorito (${favCount})` : (favCount > 0 ? `⭐ Favorito (${favCount})` : `⭐ Favorito`));

    const liked    = currentUser ? hasLiked(currentUser.id)    : false;
    const disliked = currentUser ? hasDisliked(currentUser.id) : false;

    $("#likeBtn")
      .toggleClass("btn-primary", liked)
      .toggleClass("btn-outline-primary", !liked)
      .attr("aria-pressed", liked);

    $("#dislikeBtn")
      .toggleClass("btn-secondary", disliked)
      .toggleClass("btn-outline-secondary", !disliked)
      .attr("aria-pressed", disliked);

    $("#favBtn")
      .toggleClass("btn-warning", favIsOn)
      .toggleClass("btn-outline-warning", !favIsOn)
      .attr("aria-pressed", favIsOn);

    const enabled = !!currentUser;
    $("#likeBtn, #dislikeBtn, #favBtn").prop("disabled", !enabled);
  }

  function saveAndRefresh() { 
    DataAPI.setTopics(topics);
    updateActionButtons();
  }

  $("#likeBtn").off("click").on("click", function () {  
    if (!currentUser) return;
    ensureArrays();
    const uid = currentUser.id;

    if (hasLiked(uid)) {
      topic.likes = topic.likes.filter(id => id !== uid);
    } else {
      if (!hasLiked(uid)) topic.likes.push(uid);
      topic.dislikes = topic.dislikes.filter(id => id !== uid);
    }
    saveAndRefresh();
  });

  $("#dislikeBtn").off("click").on("click", function () { 
    if (!currentUser) return;
    ensureArrays();
    const uid = currentUser.id;

    if (hasDisliked(uid)) {
      topic.dislikes = topic.dislikes.filter(id => id !== uid);
    } else {
      if (!hasDisliked(uid)) topic.dislikes.push(uid);
      topic.likes = topic.likes.filter(id => id !== uid);
    }
    saveAndRefresh();
  });

  $("#favBtn").off("click").on("click", function () { 
    if (!currentUser) return;
    ensureArrays();
    const uid = currentUser.id;

    if (hasFaved(uid)) {
      topic.favorites = topic.favorites.filter(id => id !== uid);
    } else {
      topic.favorites.push(uid);
    }
    saveAndRefresh();
  });

  updateActionButtons();
});

