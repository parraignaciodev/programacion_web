// js/app.js (versión sin usuarios intercambiables, con auth básica)
// Almacena todo en localStorage. DEMO: contraseñas en texto plano (solo fines académicos).

(function () {
  const APP_VERSION = 'v2-auth-basic';
  const KEYS = {
    users: 'fs_users',
    sections: 'fs_sections',
    topics: 'fs_topics',
    comments: 'fs_comments',
    currentUserId: 'fs_current_user_id',
    meta: 'fs_meta'
  };

  // ---------- Utils: localStorage ----------
  function loadJSON(key, fallback = []) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.warn('Error parseando', key, e);
      return fallback;
    }
  }

  function saveJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function nextId(list) {
    if (!Array.isArray(list) || list.length === 0) return 1;
    return Math.max(...list.map(x => Number(x.id) || 0)) + 1;
  }

  // ---------- Seed / Migración ----------
  function initDemoData(force = false) {
    const meta = loadJSON(KEYS.meta, {});
    const needsReseed = force || meta.version !== APP_VERSION;

    if (!needsReseed) return;

    // Usuarios: SOLO admin y un usuario normal
    const users = [
      { id: 1, username: 'admin',   password: 'Admin123.',   role: 'admin', banned: false },
      { id: 2, username: 'usuario', password: 'Usuario123.', role: 'user',  banned: false }
    ];

    // Secciones base
    const sections = [
      { id: 1, name: 'Postres & Pasteles', description: 'Tartas, queques, galletas, mousses y más.', status: 'active', imageUrl: './img/postres.jpg'},
      { id: 2, name: 'Platos Rápidos (≤30 min)', description: 'Cenas express, meal prep, sándwiches y woks.', status: 'active', imageUrl: './img/rapidos.jpg'},
      { id: 3, name: 'Cocina Chilena', description: 'Empanadas, pastel de choclo, cazuelas, pebre…', status: 'active', imageUrl: './img/chilena.jpg'}
    ];


    const now = () => new Date().toISOString();

    const topics = [
  {
    id: 1,
    sectionId: 1,
    authorId: 2, // 'usuario'
    title: 'Receta Torta Matilda',
    content: `Harina, Cacao`,
    status: 'active',
    favorites: [],
    ratings: [],
    createdAt: now(),
    updatedAt: null
  }
];

    const comments = [
      {
        id: 1,
        topicId: 1,
        authorId: 1, // admin
        content: 'Comentario de ejemplo del admin.',
        status: 'active',
        ratings: [],
        createdAt: now(),
        updatedAt: null
      }
    ];

    saveJSON(KEYS.users, users);
    saveJSON(KEYS.sections, sections);
    saveJSON(KEYS.topics, topics);
    saveJSON(KEYS.comments, comments);

    // Remueve sesión anterior (si había)
    localStorage.removeItem(KEYS.currentUserId);

    // Guarda versión de datos
    saveJSON(KEYS.meta, { version: APP_VERSION, reseededAt: now() });
  }

  // ---------- API mínima de datos ----------
  const DataAPI = {
    KEYS,
    loadJSON,
    saveJSON,
    nextId,

    // Colecciones
    getUsers() { return loadJSON(KEYS.users, []); },
    getSections() { return loadJSON(KEYS.sections, []); },
    getTopics() { return loadJSON(KEYS.topics, []); },
    getComments() { return loadJSON(KEYS.comments, []); },

    setUsers(list) { saveJSON(KEYS.users, list); },
    setSections(list) { saveJSON(KEYS.sections, list); },
    setTopics(list) { saveJSON(KEYS.topics, list); },
    setComments(list) { saveJSON(KEYS.comments, list); },

    // Auth
    getCurrentUser() {
      const id = Number(localStorage.getItem(KEYS.currentUserId));
      return this.getUsers().find(u => u.id === id) || null;
    },
    setCurrentUser(id) {
      if (id == null) localStorage.removeItem(KEYS.currentUserId);
      else localStorage.setItem(KEYS.currentUserId, String(id));
    },
    logout() {
      localStorage.removeItem(KEYS.currentUserId);
    },

    // Buscar por username
    findUserByUsername(username) {
      return this.getUsers().find(u => u.username === username) || null;
    },

    // Buscar por credenciales
    findUserByCredentials(username, password) {
      return this.getUsers().find(u => u.username === username && u.password === password) || null;
    },

    // Validación de contraseña
    validatePassword(password) {
      const minLength = 8;
      const maxLength = 16;
      // Al menos una mayúscula, un número, un carácter especial permitido, y longitud 8-16
      const pattern = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_\-+=\[\]{};':"\\|,.<>\/?]).{8,16}$/;
      if (typeof password !== "string") return false;
      if (password.length < minLength || password.length > maxLength) return false;
      if (!pattern.test(password)) return false;
      return true;
    },

    isUsernameTaken(username) {
      return !!this.getUsers().find(u => u.username.toLowerCase() === String(username).toLowerCase());
    },
    createUser({ username, password, role = 'user' }) {
      if (this.isUsernameTaken(username)) throw new Error('username_taken');
      if (!this.validatePassword(password)) throw new Error('invalid_password');
      const users = this.getUsers();
      const id = nextId(users);
      const user = { id, username, password, role, banned: false };
      users.push(user);
      this.setUsers(users);
      return user;
    },

    // Helpers dominio
    getSectionById(id) {
      return this.getSections().find(s => s.id === Number(id)) || null;
    },
    getTopicsBySection(sectionId) {
      return this.getTopics().filter(t => t.sectionId === Number(sectionId));
    }
  };

  window.DataAPI = DataAPI;

  // ---------- UI Helpers ----------
  function updateYear() {
    $("#year").text(new Date().getFullYear());
  }

  function escapeHTML(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  // Renderiza el área de autenticación en navbar
  function renderAuthArea() {
    const $area = $('#authArea');
    if (!$area.length) return;

    const user = DataAPI.getCurrentUser();

    const isAdmin = user && user.role === 'admin';
    $('a[href="admin.html"]').toggle(isAdmin);

    // Mostrar/ocultar Perfil según login
    $('#navProfile').toggle(!!user);

    if (!user) {
      $area.html(`
        <a href="login.html" class="btn btn-outline-primary btn-sm">Iniciar sesión</a>
        <a href="register.html" class="btn btn-primary btn-sm">Registrarse</a>
      `);
      return;
    }

    $area.html(`
      <span class="text-secondary small">Hola, <strong>${escapeHTML(user.username)}</strong> ${user.role === 'admin' ? '(admin)' : ''}</span>
      <button id="logoutBtn" class="btn btn-outline-secondary btn-sm">Cerrar sesión</button>
    `);

    $('#logoutBtn').on('click', function () {
      DataAPI.logout();
      // Tras logout, volvemos al inicio por claridad (puedes cambiarlo)
      window.location.href = 'index.html';
    });
  }

  // Render dinámico de secciones en Home
  function renderSectionsHome() {
    const grid = $('#sectionsGrid');
    if (!grid.length) return;
    const sections = DataAPI.getSections();

    grid.empty();

    if (!sections.length) {
      grid.append(`
        <div class="col-12">
          <div class="alert alert-warning">No hay secciones aún. Crea algunas en Admin.</div>
        </div>
      `);
      return;
    }

    sections
      .filter(s => s.status !== 'hidden')
      .forEach(s => {
        const card = `
          <div class="col-12 col-md-6 col-lg-4">
            <div class="card h-100">
              ${s.imageUrl ? `<img src="${s.imageUrl}" class="card-img-top" alt="${escapeHTML(s.name)}">` : ''}
              <div class="card-body">
                <h3 class="card-title h6 mb-1">${escapeHTML(s.name)}</h3>
                <p class="card-text text-secondary mb-3">${escapeHTML(s.description || '')}</p>
                <a class="btn btn-outline-primary btn-sm w-100" href="forum.html?sectionId=${s.id}">Ver temas</a>
              </div>
            </div>
          </div>`;
        grid.append(card);
      });
  }

  // ---------- Init global ----------
  $(function () {
    // 1) Re-seed a la nueva versión (sin usuarios intercambiables)
    initDemoData();

    // 2) Año footer
    updateYear();

    // 3) Navbar auth
    renderAuthArea();

    // 4) Home: secciones
    renderSectionsHome();

    // 5) Marcar active en navbar
    const path = window.location.pathname.split("/").pop();
    $(".navbar .nav-link").each(function () {
      const href = $(this).attr("href");
      if (href === path) {
        $(".navbar .nav-link").removeClass("active").removeAttr("aria-current");
        $(this).addClass("active").attr("aria-current", "page");
      }
    });
  });

})();

