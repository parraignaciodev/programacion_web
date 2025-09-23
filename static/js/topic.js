// static/js/topic.js
// SazónComún — Detalle de tema (progressive enhancement: AJAX opcional)

(function () {
  // --- Helpers ---
  function getCookie(name) {
    const m = document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)');
    return m ? m.pop() : '';
  }
  const csrftoken = getCookie('csrftoken');

  async function scFetch(url, opts = {}) {
    const defaults = {
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'X-CSRFToken': csrftoken
      },
      credentials: 'same-origin'
    };
    const res = await fetch(url, { ...defaults, ...opts });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  }

  // =========================
  // Comentarios (solo AJAX si hay data-comment-create-url)
  // =========================
  const commentForm = document.getElementById('commentForm');
  const commentsList = document.getElementById('commentsList');

  if (commentForm && commentsList) {
    const createUrl = commentForm.getAttribute('data-comment-create-url');
    if (createUrl) {
      commentForm.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const textarea = commentForm.querySelector('#commentText');
        const content = (textarea?.value || '').trim();

        if (content.length < 3 || content.length > 1000) {
          alert('El comentario debe tener entre 3 y 1000 caracteres.');
          return;
        }

        try {
          const formData = new FormData(commentForm);
          const res = await scFetch(createUrl, { method: 'POST', body: formData });
          const data = await res.json(); // {html: "..."} o {author, created_at, content}

          if (data.html) {
            commentsList.insertAdjacentHTML('beforeend', data.html);
          } else {
            const escape = (s) =>
              String(s || '').replace(/[&<>"']/g, (ch) => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
              })[ch]);

            const item = `
              <div class="card">
                <div class="card-body">
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <div class="small text-secondary">Por ${escape(data.author || 'Tú')}</div>
                    <div class="small text-secondary">${escape(data.created_at || '')}</div>
                  </div>
                  <div>${escape(data.content || '')}</div>
                </div>
              </div>`;
            commentsList.insertAdjacentHTML('beforeend', item);
          }

          if (textarea) textarea.value = '';
        } catch (err) {
          console.error(err);
          alert('No se pudo enviar el comentario. Si el problema persiste, recarga la página.');
        }
      });
    }
    // Si NO hay createUrl => sin listener => se usa POST clásico
  }

  // =========================
  // Likes / Dislikes (solo AJAX si hay data-rate-url)
  // =========================
  const likeBtn = document.getElementById('likeBtn');
  const dislikeBtn = document.getElementById('dislikeBtn');

  async function sendRate(url, value) {
    const res = await scFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrftoken, 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ value })
    });
    return res.json(); // {likes, dislikes, user_state}
  }

  if (likeBtn) {
    const likeUrl = likeBtn.getAttribute('data-rate-url');
    if (likeUrl) {
      likeBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
          const data = await sendRate(likeUrl, 1);
          likeBtn.textContent = `👍 ${data.likes ?? 0}`;
          likeBtn.classList.toggle('btn-primary', data.user_state === 'like');
          likeBtn.classList.toggle('btn-outline-primary', data.user_state !== 'like');

          if (dislikeBtn) {
            dislikeBtn.textContent = `👎 ${data.dislikes ?? 0}`;
            dislikeBtn.classList.toggle('btn-secondary', data.user_state === 'dislike');
            dislikeBtn.classList.toggle('btn-outline-secondary', data.user_state !== 'dislike');
          }
        } catch (err) {
          console.error(err);
          alert('No se pudo registrar tu voto.');
        }
      });
    }
    // Si NO hay likeUrl => sin listener => form clásico
  }

  if (dislikeBtn) {
    const dislikeUrl = dislikeBtn.getAttribute('data-rate-url');
    if (dislikeUrl) {
      dislikeBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
          const data = await sendRate(dislikeUrl, -1);
          dislikeBtn.textContent = `👎 ${data.dislikes ?? 0}`;
          dislikeBtn.classList.toggle('btn-secondary', data.user_state === 'dislike');
          dislikeBtn.classList.toggle('btn-outline-secondary', data.user_state !== 'dislike');

          if (likeBtn) {
            likeBtn.textContent = `👍 ${data.likes ?? 0}`;
            likeBtn.classList.toggle('btn-primary', data.user_state === 'like');
            likeBtn.classList.toggle('btn-outline-primary', data.user_state !== 'like');
          }
        } catch (err) {
          console.error(err);
          alert('No se pudo registrar tu voto.');
        }
      });
    }
    // Si NO hay dislikeUrl => sin listener => form clásico
  }

  // =========================
  // Favorito (solo AJAX si hay data-fav-url)
  // =========================
  const favBtn = document.getElementById('favBtn');
  if (favBtn) {
    const favUrl = favBtn.getAttribute('data-fav-url');
    if (favUrl) {
      favBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
          const res = await scFetch(favUrl, { method: 'POST' });
          const data = await res.json(); // {is_favorite, count}
          const isOn = !!data.is_favorite;
          const count = data.count ?? 0;

          favBtn.classList.toggle('btn-warning', isOn);
          favBtn.classList.toggle('btn-outline-warning', !isOn);
          favBtn.textContent = isOn
            ? (count > 0 ? `⭐ Quitar favorito (${count})` : `⭐ Quitar favorito`)
            : (count > 0 ? `⭐ Favorito (${count})` : `⭐ Favorito`);
        } catch (err) {
          console.error(err);
          alert('No se pudo actualizar tu favorito.');
        }
      });
    }
    // Si NO hay favUrl => sin listener => form clásico
  }
})();



