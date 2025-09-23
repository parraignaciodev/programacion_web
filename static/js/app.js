// static/js/app.js
// SazónComún — Helpers de UI + CSRF para Django (sin DataAPI/localStorage)

(function () {
  // ===== Año del footer =====
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ===== Bootstrap tooltips (opcional) =====
  if (window.bootstrap) {
    const triggers = document.querySelectorAll('[data-bs-toggle="tooltip"]');
    [...triggers].forEach((el) => new bootstrap.Tooltip(el));
  }

  // ===== CSRF para fetch/jQuery (recomendado en Django) =====
  function getCookie(name) {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return decodeURIComponent(parts.pop().split(';').shift());
  }
  const csrftoken = getCookie('csrftoken');

  // Si usas jQuery AJAX
  if (window.jQuery) {
    $.ajaxSetup({
      beforeSend: function (xhr, settings) {
        const safe = /^(GET|HEAD|OPTIONS|TRACE)$/i.test(settings.type);
        const sameOrigin = !/^https?:\/\//i.test(settings.url);
        if (!safe && sameOrigin && csrftoken) {
          xhr.setRequestHeader('X-CSRFToken', csrftoken);
        }
      }
    });
  }

  // Helper para fetch con CSRF
  window.scFetch = async function (url, opts = {}) {
    const method = (opts.method || 'GET').toUpperCase();
    const isSafe = /^(GET|HEAD|OPTIONS|TRACE)$/.test(method);
    const isSameOrigin = url.startsWith('/') || url.startsWith(location.origin);

    const headers = { ...(opts.headers || {}) };
    if (!isSafe && isSameOrigin && csrftoken) {
      headers['X-CSRFToken'] = csrftoken;
    }

    const res = await fetch(url, { ...opts, headers });
    if (!res.ok) {
      // Intenta devolver texto de error útil
      let msg = res.statusText;
      try { msg = await res.text(); } catch {}
      throw new Error(msg || `HTTP ${res.status}`);
    }
    // Intenta parsear JSON; si no, devuelve texto
    try { return await res.json(); } catch { return await res.text(); }
  };

  // ===== Marcar enlace activo en navbar (opcional) =====
  const navLinks = document.querySelectorAll('.navbar .nav-link[href]');
  const here = location.pathname.replace(/\/+$/, '');
  navLinks.forEach((a) => {
    try {
      const hrefPath = new URL(a.href, location.origin).pathname.replace(/\/+$/, '');
      if (hrefPath === here) {
        navLinks.forEach(n => { n.classList.remove('active'); n.removeAttribute('aria-current'); });
        a.classList.add('active');
        a.setAttribute('aria-current', 'page');
      }
    } catch {}
  });

})();
