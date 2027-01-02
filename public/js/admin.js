(() => {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Helpers                                                              */
  /* ------------------------------------------------------------------ */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);
  // Only photos stored inside this website's own image/upload folders are ever rendered.
  const SAFE_IMAGE_RE = /^\/(?:images|uploads)\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;
  const safeImageUrl = (value) => {
    const url = String(value || '');
    return SAFE_IMAGE_RE.test(url) && !url.includes('..') && !url.includes('//') ? url : '';
  };
  // A custom request can carry several reference photos; older saved requests may only have `image`.
  const requestImages = (request) => {
    const seen = new Set();
    const list = [];
    const add = (value) => {
      const url = safeImageUrl(value);
      if (url && !seen.has(url)) {
        seen.add(url);
        list.push(url);
      }
    };
    if (request && Array.isArray(request.images)) request.images.forEach(add);
    if (request) add(request.image);
    return list;
  };
  // Social links must be full https:// links on the platform's own domain (empty is allowed).
  const isPlatformUrl = (value, host) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      const hostname = url.hostname.toLowerCase();
      return url.protocol === 'https:' && (hostname === host || hostname.endsWith(`.${host}`));
    } catch {
      return false;
    }
  };

  const priceFormatter = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
  const formatPKR = (value) => `PKR ${priceFormatter.format(Math.round(Number(value) || 0))}`;
  const digitsOnly = (value) => String(value || '').replace(/[^0-9]/g, '');
  const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

  const ICONS = {
    piece: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2c.8 4.7 3.1 7 7.8 7.8-4.7.8-7 3.1-7.8 7.8-.8-4.7-3.1-7-7.8-7.8 4.7-.8 7-3.1 7.8-7.8Z"/><circle cx="18.6" cy="18.4" r="1.4"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.2 2.6 2.6 4.9-5"/></svg>',
    inbox: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H9.5L5 20v-3.5H4Z"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8L12 3.6Z"/></svg>',
    eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4.2L19.4 8.8a2.1 2.1 0 0 0 0-3l-1.2-1.2a2.1 2.1 0 0 0-3 0L4 15.8V20Z"/><path d="m13.8 6 4.2 4.2"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2h9.2L17.5 7M10 11v4.5M14 11v4.5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3S4.5 15.9 4.5 9.9a4.2 4.2 0 0 1 7.5-2.6 4.2 4.2 0 0 1 7.5 2.6c0 6-7.5 10.4-7.5 10.4Z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 4h2.8l1.3 3.8-1.9 1.4a11 11 0 0 0 5.9 5.9l1.4-1.9L20 14.5v2.8a2 2 0 0 1-2.2 2A14.5 14.5 0 0 1 4.6 6.2 2 2 0 0 1 6.6 4Z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.2"/><path d="m4.5 7.5 7.5 5.6 7.5-5.6"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.7a8 8 0 0 1-11.8 7L4 20l1.3-4A8 8 0 1 1 20 11.7Z"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/></svg>',
    image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="8.7" cy="9.6" r="1.5"/><path d="m4.5 17 4.6-4.4 3.3 3.1 2.4-2.2 4.7 4.3"/></svg>',
    quote: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14v10H9.5L5 19.5V6Z"/><path d="M9 10h6M9 13h4"/></svg>',
  };

  const VIEW_META = {
    overview: { eyebrow: 'Owner Studio', title: 'Overview' },
    products: { eyebrow: 'Your Catalogue', title: 'Collection' },
    categories: { eyebrow: 'Organise', title: 'Categories' },
    inquiries: { eyebrow: 'Customer Messages', title: 'Inquiries' },
    reviews: { eyebrow: 'Client Love', title: 'Client Reviews' },
    requests: { eyebrow: 'Custom Piece Studio', title: 'Custom Requests' },
    settings: { eyebrow: 'Make It Yours', title: 'Settings' },
  };

  const STATUS_PILL = {
    'in-stock': { label: 'In stock', cls: 'pill-green' },
    'made-to-order': { label: 'Made to order', cls: 'pill-gold' },
    'sold-out': { label: 'Sold out', cls: 'pill-red' },
  };

  const BADGE_PILL = { New: 'pill-badge-new', Bestseller: 'pill-badge-bestseller', Bridal: 'pill-badge-bridal', Limited: 'pill-badge-limited' };

  const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  const MAX_FILE_BYTES = 8 * 1024 * 1024;
  const MAX_IMAGES = 8;
  const MAX_DIMENSION = 1600;

  class ApiError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }

  const state = {
    overview: null,
    view: 'overview',
    loaded: false,
    loadingOverview: false,
    productSearch: '',
    productCategoryFilter: 'all',
    productStatusFilter: 'all',
    inquiryFilter: 'all',
    reviewFilter: 'all',
    requestFilter: 'all',
    categoryEditingId: null,
    editingProductId: null,
    formImages: [],
    formDirty: false,
    populatingForm: false,
    savingProduct: false,
    uploadingImages: 0,
    savingSettings: false,
    savingSettingImage: {},
    lastFocus: null,
    toastTimer: null,
    settingsMsgTimer: null,
    confirmAction: null,
    confirmLastFocus: null,
  };

  const el = {
    loginView: $('#loginView'),
    loginForm: $('#loginForm'),
    loginPassword: $('#loginPassword'),
    loginPassToggle: $('#loginPassToggle'),
    loginError: $('#loginError'),
    loginSubmit: $('#loginSubmit'),
    appView: $('#appView'),
    sidebar: $('#sidebar'),
    sidebarBackdrop: $('#sidebarBackdrop'),
    sidebarToggle: $('#sidebarToggle'),
    pageEyebrow: $('#pageEyebrow'),
    pageTitle: $('#pageTitle'),
    topbarActions: $('#topbarActions'),
    appLoading: $('#appLoading'),
    productDrawer: $('#productDrawer'),
    drawerBackdrop: $('#drawerBackdrop'),
    productForm: $('#productForm'),
    productMsg: $('#productMsg'),
    imageMsg: $('#imageMsg'),
    imageInput: $('#imageInput'),
    imageDropzone: $('#imageDropzone'),
    imageList: $('#imageList'),
    uploadQueue: $('#uploadQueue'),
    saveProductBtn: $('#saveProductBtn'),
    saveProductLabel: $('#saveProductLabel'),
    confirmLayer: $('#confirmLayer'),
    confirmTitle: $('#confirmTitle'),
    confirmText: $('#confirmText'),
    confirmOkBtn: $('#confirmOkBtn'),
    confirmCancelBtn: $('#confirmCancelBtn'),
    toast: $('#adminToast'),
  };

  /* ------------------------------------------------------------------ */
  /* API                                                                  */
  /* ------------------------------------------------------------------ */

  async function api(path, { method = 'GET', body } = {}) {
    const options = { method, headers: { Accept: 'application/json' }, cache: 'no-store' };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    let response;
    try {
      response = await fetch(path, options);
    } catch {
      throw new ApiError('Could not connect to the server. Please check that the server is running.', 0);
    }
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && path !== '/api/auth/login') {
      handleSessionExpired();
      throw new ApiError(data.error || 'Your session has expired. Please sign in again.', 401);
    }
    if (!response.ok) {
      const error = new ApiError(data.error || `Something went wrong (${response.status}). Please try again.`, response.status);
      throw error;
    }
    return data;
  }

  function handleSessionExpired() {
    if (el.appView.hidden) return;
    closeProductEditor({ force: true });
    el.appView.hidden = true;
    showLogin();
    showToast('Your session has expired. Please sign in again.', 'error');
  }

  /* ------------------------------------------------------------------ */
  /* Toasts                                                               */
  /* ------------------------------------------------------------------ */

  function showToast(message, type = 'ok') {
    if (!el.toast) return;
    clearTimeout(state.toastTimer);
    el.toast.textContent = message;
    el.toast.classList.toggle('is-error', type === 'error');
    el.toast.hidden = false;
    requestAnimationFrame(() => el.toast.classList.add('is-visible'));
    state.toastTimer = setTimeout(() => {
      el.toast.classList.remove('is-visible');
      setTimeout(() => {
        if (!el.toast.classList.contains('is-visible')) el.toast.hidden = true;
      }, 320);
    }, type === 'error' ? 4200 : 2800);
  }

  /* ------------------------------------------------------------------ */
  /* Confirm dialog                                                       */
  /* ------------------------------------------------------------------ */

  function askConfirm({ title, text, okLabel = 'Delete', cancelLabel = 'Cancel' }) {
    return new Promise((resolve) => {
      state.confirmAction = resolve;
      state.confirmLastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      el.confirmTitle.textContent = title;
      el.confirmText.textContent = text;
      el.confirmOkBtn.textContent = okLabel;
      el.confirmCancelBtn.textContent = cancelLabel;
      el.confirmLayer.hidden = false;
      setTimeout(() => el.confirmOkBtn.focus({ preventScroll: true }), 40);
    });
  }

  function settleConfirm(result) {
    const resolve = state.confirmAction;
    state.confirmAction = null;
    el.confirmLayer.hidden = true;
    if (resolve) resolve(result);
    const focusTarget = state.confirmLastFocus;
    state.confirmLastFocus = null;
    if (focusTarget && document.contains(focusTarget) && focusTarget.offsetParent !== null) {
      focusTarget.focus({ preventScroll: true });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Login                                                                */
  /* ------------------------------------------------------------------ */

  function showLogin() {
    state.loaded = false;
    document.title = 'Owner Login — Sang e Noor';
    el.appView.hidden = true;
    el.loginView.hidden = false;
    el.loginError.hidden = true;
    el.loginForm.reset();
    el.loginPassword.classList.remove('invalid');
    setTimeout(() => el.loginPassword.focus({ preventScroll: true }), 60);
  }

  async function submitLogin(event) {
    event.preventDefault();
    el.loginError.hidden = true;
    const password = el.loginPassword.value;
    if (!password) {
      el.loginError.textContent = 'Please enter your password first.';
      el.loginError.hidden = false;
      el.loginPassword.classList.add('invalid');
      el.loginPassword.focus();
      return;
    }

    const label = el.loginSubmit.querySelector('span');
    const original = label.textContent;
    label.textContent = 'Checking…';
    el.loginSubmit.disabled = true;

    try {
      await api('/api/auth/login', { method: 'POST', body: { password } });
      el.loginForm.reset();
      await enterApp();
    } catch (error) {
      el.loginError.textContent = error.message || 'Could not sign in.';
      el.loginError.hidden = false;
      el.loginPassword.classList.add('invalid');
      el.loginPassword.focus();
      el.loginPassword.select();
    } finally {
      label.textContent = original;
      el.loginSubmit.disabled = false;
    }
  }

  function togglePasswordVisibility() {
    const isPassword = el.loginPassword.type === 'password';
    el.loginPassword.type = isPassword ? 'text' : 'password';
    el.loginPassToggle.setAttribute('aria-pressed', String(isPassword));
    el.loginPassToggle.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
    el.loginPassword.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ */
  /* App boot + navigation                                                */
  /* ------------------------------------------------------------------ */

  async function enterApp() {
    el.loginView.hidden = true;
    el.appView.hidden = false;
    document.title = 'Owner Studio — Sang e Noor';
    state.loaded = false;
    state.loadingOverview = true;
    el.appLoading.hidden = false;
    $$('.view').forEach((panel) => { panel.hidden = true; });
    state.view = 'overview';
    syncNav();
    try {
      const data = await api('/api/admin/overview');
      state.loadingOverview = false;
      el.appLoading.hidden = true;
      applyOverview(data, { rerender: false });
      showView('overview');
    } catch (error) {
      state.loadingOverview = false;
      el.appLoading.hidden = true;
      if (error.status !== 401) {
        el.appView.hidden = true;
        showLogin();
        showToast(error.message || 'Could not load the collection.', 'error');
      }
    }
  }

  function syncNav() {
    $$('.side-link[data-view]').forEach((button) => {
      const active = button.dataset.view === state.view;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }

  function closeSidebar() {
    el.sidebar.classList.remove('is-open');
    el.sidebarBackdrop.hidden = true;
  }

  function openSidebar() {
    el.sidebar.classList.add('is-open');
    el.sidebarBackdrop.hidden = false;
  }

  function updateTopbar() {
    const meta = VIEW_META[state.view] || VIEW_META.overview;
    el.pageEyebrow.textContent = meta.eyebrow;
    el.pageTitle.textContent = meta.title;

    const addPieceBtn = `<button class="abtn abtn-dark abtn-small" type="button" data-quick="add-product">${ICONS.plus}<span class="abtn-long">Add a piece</span><span class="sr-only">Add a piece</span></button>`;
    let actions = '';
    if (state.view === 'overview' || state.view === 'products') actions += addPieceBtn;
    if (state.view === 'categories') actions += '<button class="abtn abtn-outline abtn-small" type="button" data-quick="focus-category">' + ICONS.plus + 'New category</button>';
    if (state.view === 'inquiries' || state.view === 'reviews' || state.view === 'requests') actions += `<button class="abtn abtn-outline abtn-small" type="button" id="refreshInquiriesBtn">${ICONS.refresh}<span class="abtn-long">Refresh</span></button>`;
    actions += `<span class="topbar-user" title="Logged in as owner"><span aria-hidden="true">Z</span><small>Owner</small></span>`;
    el.topbarActions.innerHTML = actions;
  }

  function showView(view) {
    if (!VIEW_META[view]) view = 'overview';
    state.view = view;
    syncNav();
    updateTopbar();
    closeSidebar();
    const panels = $$('.view');
    panels.forEach((panel) => { panel.hidden = panel.dataset.viewPanel !== view; });
    el.appLoading.hidden = true;
    if (!state.loaded) return;

    if (view === 'overview') renderOverview();
    else if (view === 'products') renderProductsView();
    else if (view === 'categories') renderCategoriesView();
    else if (view === 'inquiries') renderInquiriesView();
    else if (view === 'reviews') renderReviewsAdminView();
    else if (view === 'requests') renderRequestsAdminView();
    else if (view === 'settings') {
      fillSettingsForm();
      refreshPasswordIntro();
    }
    const content = $('#content');
    if (content) content.scrollTop = 0;
    window.scrollTo({ top: 0 });
  }

  function applyOverview(data, { rerender = true } = {}) {
    if (!data || !Array.isArray(data.products)) {
      if (rerender) renderCurrentView();
      return;
    }
    state.overview = {
      products: data.products,
      categories: Array.isArray(data.categories) ? data.categories : [],
      settings: data.settings && typeof data.settings === 'object' ? data.settings : {},
      inquiries: Array.isArray(data.inquiries) ? data.inquiries : [],
      reviews: Array.isArray(data.reviews) ? data.reviews : [],
      requests: Array.isArray(data.requests) ? data.requests : [],
      stats: data.stats || {},
      isDefaultPassword: Boolean(data.isDefaultPassword),
    };
    state.loaded = true;
    updateChrome();
    if (rerender) renderCurrentView();
  }

  function renderCurrentView() {
    if (!state.loaded) return;
    if (state.view === 'overview') renderOverview();
    else if (state.view === 'products') renderProductsView();
    else if (state.view === 'categories') renderCategoriesView();
    else if (state.view === 'inquiries') renderInquiriesView();
    else if (state.view === 'reviews') renderReviewsAdminView();
    else if (state.view === 'requests') renderRequestsAdminView();
    else if (state.view === 'settings') refreshPasswordIntro();
  }

  function updateChrome() {
    const stats = state.overview.stats || {};
    const productBadge = $('#navProductCount');
    const inquiryBadge = $('#navInquiryCount');
    const reviewBadge = $('#navReviewCount');
    const requestBadge = $('#navRequestCount');
    if (productBadge) productBadge.textContent = String(stats.total ?? state.overview.products.length);
    if (inquiryBadge) {
      const count = Number(stats.newInquiries ?? 0);
      inquiryBadge.textContent = String(count);
      inquiryBadge.hidden = count === 0;
    }
    if (reviewBadge) {
      const count = Number(stats.totalReviews ?? (state.overview.reviews || []).length);
      reviewBadge.textContent = String(count);
      reviewBadge.hidden = count === 0;
    }
    if (requestBadge) {
      const count = Number(stats.newRequests ?? 0);
      requestBadge.textContent = String(count);
      requestBadge.hidden = count === 0;
    }
  }

  async function refreshOverview({ silent = false } = {}) {
    try {
      const data = await api('/api/admin/overview');
      applyOverview(data, { rerender: true });
      if (!silent) showToast('Data refreshed');
    } catch (error) {
      if (error.status !== 401) showToast(error.message || 'Could not refresh.', 'error');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Overview                                                             */
  /* ------------------------------------------------------------------ */

  function timeAgo(iso) {
    const time = Date.parse(iso);
    if (!Number.isFinite(time)) return '';
    const seconds = Math.max(0, Math.floor((Date.now() - time) / 1000));
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
    return new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatDateTime(iso) {
    const time = Date.parse(iso);
    if (!Number.isFinite(time)) return '';
    return new Date(time).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
  }

  function renderOverview() {
    const { products, inquiries, reviews = [], requests = [], stats, settings } = state.overview;
    const s = {
      total: stats.total ?? products.length,
      published: stats.published ?? products.filter((p) => p.published).length,
      drafts: stats.drafts ?? products.filter((p) => !p.published).length,
      featured: stats.featured ?? products.filter((p) => p.featured).length,
      demo: stats.demo ?? products.filter((p) => p.isDemo).length,
      newInquiries: stats.newInquiries ?? inquiries.filter((i) => i.status === 'new').length,
      totalInquiries: stats.totalInquiries ?? inquiries.length,
      newRequests: stats.newRequests ?? requests.filter((r) => r.status === 'new').length,
      totalRequests: stats.totalRequests ?? requests.length,
      totalReviews: stats.totalReviews ?? reviews.length,
    };

    const statCards = [
      { icon: ICONS.piece, value: s.total, label: 'Total pieces', note: `${s.published} published · ${s.drafts} draft`, cls: '' },
      { icon: ICONS.star, value: s.published, label: 'Live on website', note: `${s.featured} featured in hero & top row`, cls: 'stat-emerald' },
      { icon: ICONS.inbox, value: s.newInquiries, label: 'New inquiries', note: `${s.totalInquiries} total messages received`, cls: '' },
      { icon: ICONS.image, value: s.newRequests, label: 'Custom requests', note: `${s.totalRequests} total custom piece ${s.totalRequests === 1 ? 'request' : 'requests'} received`, cls: '' },
      { icon: ICONS.heart, value: s.demo, label: 'Demo pieces', note: s.demo ? 'Ready to be replaced by your own' : 'All pieces are your own', cls: '' },
    ];
    $('#overviewStats').innerHTML = statCards
      .map(
        (card) => `
        <article class="stat-card ${card.cls}">
          <span class="stat-icon">${card.icon}</span>
          <strong class="stat-value">${esc(card.value)}</strong>
          <span class="stat-label">${esc(card.label)}</span>
          <small class="stat-note">${esc(card.note)}</small>
        </article>`
      )
      .join('');

    const demoBanner = $('#overviewDemo');
    if (s.demo > 0) {
      demoBanner.hidden = false;
      $('#overviewDemoText').textContent = `There ${s.demo === 1 ? 'is' : 'are'} currently ${plural(s.demo, 'demo piece', 'demo pieces')} shown on the website. Add your own photos and pieces, or remove the demo pieces in one click when you are ready.`;
    } else {
      demoBanner.hidden = true;
    }

    const recent = [...products].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 5);
    $('#overviewRecent').innerHTML = recent.length
      ? recent
          .map((product) => {
            const image = (product.images && product.images[0]) || { url: '' };
            return `
              <div class="recent-item">
                <div class="recent-thumb"><img src="${esc(safeImageUrl(image.url))}" alt="" width="48" height="58" loading="lazy"></div>
                <div style="min-width:0">
                  <button class="recent-name" type="button" data-edit-product="${esc(product.id)}">${esc(product.name)}</button>
                  <p class="recent-meta">${esc(product.category)} · ${product.published ? 'Published' : 'Draft'}${product.isDemo ? ' · Demo' : ''}</p>
                </div>
                <div class="recent-side">
                  <span class="recent-price">${formatPKR(product.price)}</span>
                  <span class="pill ${product.published ? 'pill-green' : 'pill-gold'}">${product.published ? 'Live' : 'Draft'}</span>
                </div>
              </div>`;
          })
          .join('')
      : `<div class="empty-card" style="padding:30px 16px;border-style:dashed;box-shadow:none;background:var(--white)">
          <h3 style="font-size:1.4rem">No pieces yet</h3>
          <p>Add your first piece and make the website your own.</p>
          <button class="abtn abtn-dark abtn-small" type="button" data-quick="add-product">Add a piece</button>
        </div>`;

    const latestInquiries = inquiries.slice(0, 4);
    $('#overviewInquiries').innerHTML = latestInquiries.length
      ? latestInquiries
          .map(
            (inquiry) => `
            <div class="recent-inquiry">
              <div class="recent-inquiry-top">
                <strong>${esc(inquiry.name)}</strong>
                <span class="pill ${inquiry.status === 'new' ? 'pill-gold' : 'pill-plain'}">${inquiry.status === 'new' ? 'New' : 'Handled'}</span>
              </div>
              <p>${esc(inquiry.message)}</p>
              <time datetime="${esc(inquiry.createdAt)}">${esc(timeAgo(inquiry.createdAt))} · ${esc(inquiry.interest || 'General enquiry')}</time>
            </div>`
          )
          .join('')
      : `<div class="empty-card" style="padding:30px 16px;border-style:dashed;box-shadow:none;background:var(--white)">
          <h3 style="font-size:1.4rem">No messages yet</h3>
          <p>Inquiries from the website contact form will appear here.</p>
        </div>`;

    void settings; /* reviews + requests are rendered below */
    renderOverviewExtras();
  }

  /* ------------------------------------------------------------------ */
  /* Overview — extra lists (custom requests + client reviews)            */
  /* ------------------------------------------------------------------ */

  function renderOverviewExtras() {
    const { reviews = [], requests = [] } = state.overview;
    const latestRequests = requests.slice(0, 4);
    const requestsNode = $('#overviewRequests');
    if (requestsNode) {
      requestsNode.innerHTML = latestRequests.length
        ? latestRequests
            .map(
              (request) => `
              <div class="recent-inquiry">
                <div class="recent-inquiry-top">
                  <strong>${esc(request.name)}</strong>
                  <span class="pill ${request.status === 'new' ? 'pill-gold' : 'pill-green'}">${request.status === 'new' ? 'New' : 'Handled'}</span>
                </div>
                <p>${esc(request.pieceType)}${request.style ? ` · ${esc(request.style)}` : ''} — ${esc(request.details)}</p>
                <time datetime="${esc(request.createdAt)}">${esc(timeAgo(request.createdAt))} · Custom request</time>
              </div>`
            )
            .join('')
        : `<div class="empty-card" style="padding:30px 16px;border-style:dashed;box-shadow:none;background:var(--white)">
            <h3 style="font-size:1.4rem">No custom requests yet</h3>
            <p>Custom piece requests from the website will appear here.</p>
          </div>`;
    }

    const latestReviews = reviews.slice(0, 4);
    const reviewsNode = $('#overviewReviews');
    if (reviewsNode) {
      reviewsNode.innerHTML = latestReviews.length
        ? latestReviews
            .map((review) => {
              const rating = Math.max(1, Math.min(5, Math.round(Number(review.rating) || 5)));
              return `
                <div class="recent-inquiry">
                  <div class="recent-inquiry-top">
                    <strong>${esc(review.name)}</strong>
                    <span class="pill ${review.image ? 'pill-gold' : 'pill-plain'}">${review.image ? 'With photo' : 'Text review'}</span>
                  </div>
                  <p>${esc(review.text)}</p>
                  <time datetime="${esc(review.createdAt)}">${esc(timeAgo(review.createdAt))} · ${rating}/5${review.city ? ` · ${esc(review.city)}` : ''}</time>
                </div>`;
            })
            .join('')
        : `<div class="empty-card" style="padding:30px 16px;border-style:dashed;box-shadow:none;background:var(--white)">
            <h3 style="font-size:1.4rem">No reviews yet</h3>
            <p>Reviews posted by clients on the website will appear here.</p>
          </div>`;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Collection (products)                                                */
  /* ------------------------------------------------------------------ */

  function getProduct(id) {
    return (state.overview && state.overview.products.find((product) => product.id === id)) || null;
  }

  function productPayload(product, overrides = {}) {
    const merged = { ...product, ...overrides };
    return {
      name: merged.name,
      category: merged.category,
      price: merged.price,
      compareAtPrice: merged.compareAtPrice ?? null,
      description: merged.description,
      details: merged.details || '',
      badge: merged.badge || '',
      status: merged.status || 'in-stock',
      featured: Boolean(merged.featured),
      published: Boolean(merged.published),
      sku: merged.sku || '',
      images: (merged.images || []).map((image) => ({ url: image.url, alt: image.alt || '' })),
    };
  }

  function renderProductsView() {
    const { categories } = state.overview;
    const categorySelect = $('#productCategoryFilter');
    categorySelect.innerHTML =
      '<option value="all">All categories</option>' +
      categories.map((category) => `<option value="${esc(category.name)}">${esc(category.name)} (${category.count})</option>`).join('');
    if (state.productCategoryFilter !== 'all' && !categories.some((category) => category.name === state.productCategoryFilter)) {
      state.productCategoryFilter = 'all';
    }
    categorySelect.value = state.productCategoryFilter;
    $('#productStatusFilter').value = state.productStatusFilter;
    const searchInput = $('#productSearch');
    if (searchInput.value !== state.productSearch) searchInput.value = state.productSearch;

    renderProductsList();
  }

  function getFilteredProducts() {
    const { products } = state.overview;
    const terms = state.productSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list = [...products].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    if (state.productCategoryFilter !== 'all') list = list.filter((product) => product.category === state.productCategoryFilter);
    if (state.productStatusFilter === 'published') list = list.filter((product) => product.published);
    else if (state.productStatusFilter === 'drafts') list = list.filter((product) => !product.published);
    else if (state.productStatusFilter === 'featured') list = list.filter((product) => product.featured);
    else if (state.productStatusFilter === 'demo') list = list.filter((product) => product.isDemo);

    if (terms.length) {
      list = list.filter((product) => {
        const haystack = `${product.name} ${product.sku || ''} ${product.category} ${product.badge || ''}`.toLowerCase();
        return terms.every((term) => haystack.includes(term));
      });
    }
    return list;
  }

  function renderProductsList() {
    const list = getFilteredProducts();
    const total = state.overview.products.length;
    const container = $('#productsList');
    const empty = $('#productsEmpty');
    const hasFilters = Boolean(state.productSearch.trim()) || state.productCategoryFilter !== 'all' || state.productStatusFilter !== 'all';

    if (!list.length) {
      container.innerHTML = '';
      container.hidden = true;
      empty.hidden = false;
      if (total === 0) {
        $('#productsEmptyTitle').textContent = 'No pieces yet';
        $('#productsEmptyText').textContent = 'Add your first jewellery piece — just upload a photo and we will take care of the rest.';
        empty.querySelector('button').textContent = 'Add your first piece';
        empty.querySelector('button').dataset.quick = 'add-product';
        delete empty.querySelector('button').dataset.clearProductFilters;
      } else {
        $('#productsEmptyTitle').textContent = 'No pieces match';
        $('#productsEmptyText').textContent = 'Change the search or filters — or view all pieces again.';
        empty.querySelector('button').textContent = 'Clear filters';
        delete empty.querySelector('button').dataset.quick;
        empty.querySelector('button').dataset.clearProductFilters = '1';
      }
      return;
    }

    empty.hidden = true;
    container.hidden = false;

    container.innerHTML = list
      .map((product) => {
        const image = (product.images && product.images[0]) || { url: '', alt: product.name };
        const statusInfo = STATUS_PILL[product.status] || STATUS_PILL['in-stock'];
        return `
          <article class="product-row ${product.published ? '' : 'is-draft'}" data-product-id="${esc(product.id)}">
            <button class="row-media" type="button" data-edit-product="${esc(product.id)}" aria-label="Edit ${esc(product.name)}">
              <img src="${esc(safeImageUrl(image.url))}" alt="" width="62" height="76" loading="lazy">
            </button>
            <div class="row-main">
              <div class="row-name">
                <button type="button" data-edit-product="${esc(product.id)}">${esc(product.name)}</button>
                ${product.badge ? `<span class="pill ${BADGE_PILL[product.badge] || 'pill-ink'}">${esc(product.badge)}</span>` : ''}
                ${product.published ? '' : '<span class="pill pill-gold">Draft</span>'}
                ${product.isDemo ? '<span class="pill pill-plain">Demo</span>' : ''}
              </div>
              <p class="row-sub">
                <span>${esc(product.category)}</span><span class="dot"></span>
                <span>${product.sku ? `SKU ${esc(product.sku)}` : 'No SKU'}</span><span class="dot"></span>
                <span>${plural((product.images || []).length, 'photo', 'photos')}</span><span class="dot"></span>
                <span>${esc(statusInfo.label)}</span>
              </p>
            </div>
            <div class="row-price">
              <strong>${formatPKR(product.price)}</strong>
              ${product.compareAtPrice ? `<s>${formatPKR(product.compareAtPrice)}</s>` : ''}
            </div>
            <div class="row-toggles">
              <button class="mini-toggle is-star ${product.featured ? 'is-on' : ''}" type="button" data-toggle-featured="${esc(product.id)}" aria-pressed="${Boolean(product.featured)}" title="Featured pieces appear in the hero and top row">
                ${ICONS.star}<span>Featured</span>
              </button>
              <button class="mini-toggle ${product.published ? 'is-on' : ''}" type="button" data-toggle-publish="${esc(product.id)}" aria-pressed="${Boolean(product.published)}" title="Publish or move to draft">
                ${ICONS.eye}<span>${product.published ? 'Live' : 'Draft'}</span>
              </button>
            </div>
            <div class="row-actions">
              <button class="icon-btn act-edit" type="button" data-edit-product="${esc(product.id)}" aria-label="Edit ${esc(product.name)}" title="Edit">${ICONS.edit}</button>
              <button class="icon-btn act-delete" type="button" data-delete-product="${esc(product.id)}" aria-label="Delete ${esc(product.name)}" title="Delete">${ICONS.trash}</button>
            </div>
          </article>`;
      })
      .join('');
  }

  function clearProductFilters() {
    state.productSearch = '';
    state.productCategoryFilter = 'all';
    state.productStatusFilter = 'all';
    $('#productSearch').value = '';
    renderProductsView();
  }

  async function toggleProductFlag(id, field, button) {
    const product = getProduct(id);
    if (!product) return;
    const nextValue = !product[field];
    button.disabled = true;
    try {
      const data = await api(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: productPayload(product, { [field]: nextValue }),
      });
      applyOverview(data, { rerender: state.view === 'overview' || state.view === 'products' });
      if (field === 'published') {
        showToast(nextValue ? `${product.name} is now live on the website` : `${product.name} moved to draft`);
      } else {
        showToast(nextValue ? `${product.name} is now featured` : `${product.name} removed from featured`);
      }
    } catch (error) {
      if (error.status !== 401) showToast(error.message || 'Could not update. Please try again.', 'error');
      button.disabled = false;
    }
  }

  async function deleteProduct(id) {
    const product = getProduct(id);
    if (!product) return;
    const confirmed = await askConfirm({
      title: 'Delete this piece?',
      text: `“${product.name}” will be permanently deleted. Its uploaded photos will also be removed (if they are not used anywhere else). This action cannot be undone.`,
      okLabel: 'Delete piece',
    });
    if (!confirmed) return;
    try {
      const data = await api(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
      applyOverview(data, { rerender: state.view === 'overview' || state.view === 'products' });
      showToast(`“${product.name}” deleted`);
    } catch (error) {
      if (error.status !== 401) showToast(error.message || 'Could not delete.', 'error');
    }
  }

  async function clearDemoPieces() {
    const demoCount = state.overview.stats.demo ?? 0;
    if (!demoCount) return;
    const confirmed = await askConfirm({
      title: 'Remove demo pieces?',
      text: `${plural(demoCount, 'demo piece', 'demo pieces')} and their demo categories will be removed from the website. Pieces you added yourself will stay safe. This action cannot be undone.`,
      okLabel: 'Clear demo pieces',
    });
    if (!confirmed) return;
    try {
      const data = await api('/api/admin/demo-clear', { method: 'POST' });
      applyOverview(data, { rerender: true });
      showToast(`${plural(data.removed ?? demoCount, 'demo piece', 'demo pieces')} removed`);
    } catch (error) {
      if (error.status !== 401) showToast(error.message || 'Could not remove the demo pieces. Please try again.', 'error');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Categories                                                           */
  /* ------------------------------------------------------------------ */

  function getCategory(id) {
    return (state.overview && state.overview.categories.find((category) => category.id === id)) || null;
  }

  function resetCategoryForm() {
    state.categoryEditingId = null;
    $('#categoryId').value = '';
    $('#categoryName').value = '';
    $('#categoryDescription').value = '';
    $('#categoryName').classList.remove('invalid');
    $('#categoryFormTitle').textContent = 'Add a new category';
    $('#categorySubmit').textContent = 'Add category';
    $('#categoryCancel').hidden = true;
    const msg = $('#categoryMsg');
    msg.hidden = true;
    msg.classList.remove('ok');
    msg.textContent = '';
  }

  function renderCategoriesView() {
    resetCategoryForm();
    renderCategoryList();
  }

  function renderCategoryList() {
    const { categories, products } = state.overview;
    $('#categoryCount').textContent = `${plural(categories.length, 'category', 'categories')} · ${plural(products.length, 'piece', 'pieces')}`;
    const container = $('#categoriesList');
    if (!categories.length) {
      container.innerHTML = `<div class="empty-card" style="padding:34px 18px;box-shadow:none;background:var(--white)"><h3 style="font-size:1.4rem">No categories yet</h3><p>Add your first category from the left side.</p></div>`;
      return;
    }
    container.innerHTML = categories
      .map((category, index) => {
        const count = category.count ?? 0;
        const published = category.publishedCount ?? 0;
        const detail = category.description ? `${category.description} · ` : '';
        return `
          <div class="category-row">
            <span class="category-num" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
            <div class="category-info">
              <strong>${esc(category.name)}</strong>
              <small>${esc(detail)}${plural(count, 'piece', 'pieces')}${published !== count ? ` (${published} live)` : ''}${category.isDemo ? ' · Demo' : ''}</small>
            </div>
            <div class="category-actions">
              <button class="icon-btn act-edit" type="button" data-edit-category="${esc(category.id)}" aria-label="Edit ${esc(category.name)}" title="Edit">${ICONS.edit}</button>
              <button class="icon-btn act-delete" type="button" data-delete-category="${esc(category.id)}" aria-label="Delete ${esc(category.name)}" title="${count > 0 ? 'This category still has pieces — move or delete them first' : 'Delete'}" ${count > 0 ? 'disabled' : ''}>${ICONS.trash}</button>
            </div>
          </div>`;
      })
      .join('');
  }

  function editCategory(id) {
    const category = getCategory(id);
    if (!category) return;
    state.categoryEditingId = id;
    $('#categoryId').value = id;
    $('#categoryName').value = category.name;
    $('#categoryDescription').value = category.description || '';
    $('#categoryName').classList.remove('invalid');
    $('#categoryFormTitle').textContent = 'Edit category';
    $('#categorySubmit').textContent = 'Save changes';
    $('#categoryCancel').hidden = false;
    const msg = $('#categoryMsg');
    msg.hidden = true;
    msg.classList.remove('ok');
    const form = $('#categoryForm');
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => $('#categoryName').focus({ preventScroll: true }), 250);
  }

  async function submitCategory(event) {
    event.preventDefault();
    const msg = $('#categoryMsg');
    msg.hidden = true;
    msg.classList.remove('ok');
    const nameInput = $('#categoryName');
    const name = nameInput.value.trim();
    const description = $('#categoryDescription').value.trim();

    if (name.length < 2) {
      nameInput.classList.add('invalid');
      msg.textContent = 'Category name must be at least 2 characters.';
      msg.hidden = false;
      nameInput.focus();
      return;
    }
    nameInput.classList.remove('invalid');

    const editingId = state.categoryEditingId;
    const submitBtn = $('#categorySubmit');
    const originalLabel = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving…';
    try {
      const data = editingId
        ? await api(`/api/admin/categories/${encodeURIComponent(editingId)}`, { method: 'PUT', body: { name, description } })
        : await api('/api/admin/categories', { method: 'POST', body: { name, description } });
      applyOverview(data, { rerender: true });
      showToast(editingId ? `“${name}” category updated` : `“${name}” category added`);
    } catch (error) {
      if (error.status !== 401) {
        msg.textContent = error.message || 'Could not save the category.';
        msg.hidden = false;
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalLabel;
    }
  }

  async function deleteCategory(id) {
    const category = getCategory(id);
    if (!category) return;
    if ((category.count ?? 0) > 0) {
      showToast(`“${category.name}” has ${plural(category.count, 'piece', 'pieces')}. Edit those pieces to move them to another category, or delete them first.`, 'error');
      return;
    }
    const confirmed = await askConfirm({
      title: 'Delete category?',
      text: `The “${category.name}” category will be permanently deleted.`,
      okLabel: 'Delete category',
    });
    if (!confirmed) return;
    try {
      const data = await api(`/api/admin/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
      applyOverview(data, { rerender: true });
      showToast(`“${category.name}” category deleted`);
    } catch (error) {
      if (error.status !== 401) showToast(error.message || 'Could not delete the category.', 'error');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Inquiries                                                            */
  /* ------------------------------------------------------------------ */

  function renderInquiriesView() {
    const { inquiries } = state.overview;
    const counts = {
      all: inquiries.length,
      new: inquiries.filter((inquiry) => inquiry.status === 'new').length,
      handled: inquiries.filter((inquiry) => inquiry.status === 'handled').length,
    };
    $('#inquiryFilters').innerHTML = ['all', 'new', 'handled']
      .map((key) => {
        const label = key === 'all' ? 'All' : key === 'new' ? 'New' : 'Handled';
        return `<button class="chip ${state.inquiryFilter === key ? 'is-active' : ''}" type="button" data-inquiry-filter="${key}">${label} <span>${counts[key]}</span></button>`;
      })
      .join('');

    const list = inquiries.filter((inquiry) => state.inquiryFilter === 'all' || inquiry.status === state.inquiryFilter);
    const container = $('#inquiriesList');
    const empty = $('#inquiriesEmpty');

    if (!list.length) {
      container.innerHTML = '';
      container.hidden = true;
      empty.hidden = false;
      empty.querySelector('h3').textContent = inquiries.length ? 'No inquiries in this filter' : 'No inquiries yet';
      empty.querySelector('p').textContent = inquiries.length
        ? 'Choose another filter or click “All”.'
        : 'When a customer sends a message through the website contact form, it will appear here.';
      return;
    }

    empty.hidden = true;
    container.hidden = false;
    container.innerHTML = list
      .map((inquiry) => {
        const isNew = inquiry.status === 'new';
        const phone = inquiry.phone || '';
        const telHref = phone ? `tel:${phone.replace(/[^+0-9]/g, '')}` : '';
        const waDigits = digitsOnly(phone);
        const waHref = waDigits.length >= 7 ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hello ${inquiry.name}! Thank you for your enquiry${inquiry.productName ? ` about the ${inquiry.productName}` : ''}.`)}` : '';
        const chips = [];
        if (phone) chips.push(`<a class="contact-chip" href="${esc(telHref)}">${ICONS.phone}${esc(phone)}</a>`);
        if (inquiry.email) chips.push(`<a class="contact-chip" href="mailto:${esc(inquiry.email)}">${ICONS.mail}${esc(inquiry.email)}</a>`);
        return `
          <article class="inquiry-card ${isNew ? 'is-new' : ''}" data-inquiry-id="${esc(inquiry.id)}">
            <div class="inquiry-top">
              <div class="inquiry-who">
                <strong>${esc(inquiry.name)}</strong>
                <span class="pill ${isNew ? 'pill-gold' : 'pill-green'}">${isNew ? 'New' : 'Handled'}</span>
              </div>
              <span class="inquiry-time" title="${esc(formatDateTime(inquiry.createdAt))}">${esc(timeAgo(inquiry.createdAt))} · ${esc(formatDateTime(inquiry.createdAt))}</span>
            </div>
            ${chips.length ? `<div class="inquiry-contact">${chips.join('')}</div>` : ''}
            <div class="inquiry-interest">
              <span class="pill pill-plain">${esc(inquiry.interest || 'General enquiry')}</span>
              ${inquiry.productName ? `<span class="pill pill-ink">Piece: ${esc(inquiry.productName)}</span>` : ''}
            </div>
            <p class="inquiry-message">${esc(inquiry.message)}</p>
            <div class="inquiry-actions">
              <button class="abtn ${isNew ? 'abtn-dark' : 'abtn-outline'}" type="button" data-toggle-inquiry="${esc(inquiry.id)}" data-next-status="${isNew ? 'handled' : 'new'}">
                ${isNew ? 'Mark as handled' : 'Mark as new'}
              </button>
              ${waHref ? `<a class="abtn abtn-outline" href="${esc(waHref)}" target="_blank" rel="noopener noreferrer">${ICONS.whatsapp} WhatsApp reply</a>` : ''}
              <span class="spacer"></span>
              <button class="abtn abtn-ghost" type="button" data-delete-inquiry="${esc(inquiry.id)}">${ICONS.trash} Delete</button>
            </div>
          </article>`;
      })
      .join('');
  }

  async function toggleInquiryStatus(id, nextStatus) {
    try {
      const data = await api(`/api/admin/inquiries/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status: nextStatus } });
      applyOverview(data, { rerender: true });
      showToast(nextStatus === 'handled' ? 'Inquiry marked as “handled”' : 'Inquiry marked as “new” again');
    } catch (error) {
      if (error.status !== 401) showToast(error.message || 'Could not update the status.', 'error');
    }
  }

  async function deleteInquiry(id) {
    const inquiry = state.overview.inquiries.find((item) => item.id === id);
    if (!inquiry) return;
    const confirmed = await askConfirm({
      title: 'Delete inquiry?',
      text: `The inquiry from “${inquiry.name}” will be permanently deleted.`,
      okLabel: 'Delete inquiry',
    });
    if (!confirmed) return;
    try {
      const data = await api(`/api/admin/inquiries/${encodeURIComponent(id)}`, { method: 'DELETE' });
      applyOverview(data, { rerender: true });
      showToast('Inquiry deleted');
    } catch (error) {
      if (error.status !== 401) showToast(error.message || 'Could not delete the inquiry.', 'error');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Client reviews (admin)                                               */
  /* ------------------------------------------------------------------ */

  function adminStars(rating) {
    const rounded = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
    let html = '';
    for (let star = 1; star <= 5; star += 1) {
      html += `<span class="${star <= rounded ? 'is-on' : ''}">&#9733;</span>`;
    }
    return `<span class="admin-stars" role="img" aria-label="Rated ${rounded} out of 5 stars">${html}</span>`;
  }

  function renderReviewsAdminView() {
    const reviews = state.overview.reviews || [];
    const filters = [
      { key: 'all', label: 'All', count: reviews.length },
      { key: 'photo', label: 'With photo', count: reviews.filter((review) => Boolean(review.image)).length },
      { key: 'text', label: 'Text only', count: reviews.filter((review) => !review.image).length },
    ];
    $('#reviewFilters').innerHTML = filters
      .map((filter) => `<button class="chip ${state.reviewFilter === filter.key ? 'is-active' : ''}" type="button" data-review-filter="${filter.key}">${filter.label} <span>${filter.count}</span></button>`)
      .join('');

    const list = reviews.filter((review) => {
      if (state.reviewFilter === 'photo') return Boolean(review.image);
      if (state.reviewFilter === 'text') return !review.image;
      return true;
    });
    const container = $('#reviewsAdminList');
    const empty = $('#reviewsAdminEmpty');

    if (!list.length) {
      container.innerHTML = '';
      container.hidden = true;
      empty.hidden = false;
      empty.querySelector('h3').textContent = reviews.length ? 'No reviews in this filter' : 'No reviews yet';
      empty.querySelector('p').textContent = reviews.length
        ? 'Choose another filter or click "All".'
        : 'When a client posts a review on the website - with a photo or just words - it will appear here.';
      return;
    }

    empty.hidden = true;
    container.hidden = false;
    container.innerHTML = list
      .map((review) => {
        const rating = Math.max(1, Math.min(5, Math.round(Number(review.rating) || 5)));
        const image = safeImageUrl(review.image);
        return `
          <article class="inquiry-card admin-review-card" data-review-id="${esc(review.id)}">
            <div class="admin-review-layout ${image ? 'has-photo' : ''}">
              ${
                image
                  ? `<a class="admin-review-photo" href="${esc(image)}" target="_blank" rel="noopener noreferrer" aria-label="Open photo shared by ${esc(review.name)}">
                      <img src="${esc(image)}" alt="Photo shared by ${esc(review.name)}" width="132" height="156" loading="lazy">
                    </a>`
                  : ''
              }
              <div class="admin-review-body">
                <div class="inquiry-top">
                  <div class="inquiry-who">
                    <strong>${esc(review.name)}</strong>
                    ${adminStars(rating)}
                    <span class="pill ${image ? 'pill-gold' : 'pill-plain'}">${image ? 'With photo' : 'Text only'}</span>
                    ${review.isDemo ? '<span class="pill pill-plain">Demo</span>' : ''}
                  </div>
                  <span class="inquiry-time" title="${esc(formatDateTime(review.createdAt))}">${esc(timeAgo(review.createdAt))} &middot; ${esc(formatDateTime(review.createdAt))}</span>
                </div>
                ${review.city ? `<p class="admin-review-city">${esc(review.city)}</p>` : ''}
                <p class="inquiry-message">${esc(review.text)}</p>
                <div class="inquiry-actions">
                  ${image ? `<a class="abtn abtn-outline" href="${esc(image)}" target="_blank" rel="noopener noreferrer">${ICONS.eye} View photo</a>` : ''}
                  <span class="spacer"></span>
                  <button class="abtn abtn-ghost" type="button" data-delete-review="${esc(review.id)}">${ICONS.trash} Delete review</button>
                </div>
              </div>
            </div>
          </article>`;
      })
      .join('');
  }

  async function deleteReview(id) {
    const review = (state.overview.reviews || []).find((item) => item.id === id);
    if (!review) return;
    const confirmed = await askConfirm({
      title: 'Delete this review?',
      text: `The review from "${review.name}" will be permanently removed from the website. If it has a photo, the photo will also be deleted. This action cannot be undone.`,
      okLabel: 'Delete review',
    });
    if (!confirmed) return;
    try {
      const data = await api(`/api/admin/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' });
      applyOverview(data, { rerender: true });
      showToast('Review deleted');
    } catch (error) {
      if (error.status !== 401) showToast(error.message || 'Could not delete the review.', 'error');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Custom requests (admin)                                              */
  /* ------------------------------------------------------------------ */

  function renderRequestsAdminView() {
    const requests = state.overview.requests || [];
    const counts = {
      all: requests.length,
      new: requests.filter((request) => request.status === 'new').length,
      handled: requests.filter((request) => request.status === 'handled').length,
    };
    $('#requestFilters').innerHTML = ['all', 'new', 'handled']
      .map((key) => {
        const label = key === 'all' ? 'All' : key === 'new' ? 'New' : 'Handled';
        return `<button class="chip ${state.requestFilter === key ? 'is-active' : ''}" type="button" data-request-filter="${key}">${label} <span>${counts[key]}</span></button>`;
      })
      .join('');

    const list = requests.filter((request) => state.requestFilter === 'all' || request.status === state.requestFilter);
    const container = $('#requestsList');
    const empty = $('#requestsEmpty');

    if (!list.length) {
      container.innerHTML = '';
      container.hidden = true;
      empty.hidden = false;
      empty.querySelector('h3').textContent = requests.length ? 'No custom requests in this filter' : 'No custom requests yet';
      empty.querySelector('p').textContent = requests.length
        ? 'Choose another filter or click "All".'
        : 'When a client uploads reference photos, picks their custom piece choices and shares the details they want made, their request will appear here.';
      return;
    }

    empty.hidden = true;
    container.hidden = false;
    container.innerHTML = list
      .map((request) => {
        const isNew = request.status === 'new';
        const images = requestImages(request);
        const hasPhotos = images.length > 0;
        const phone = request.phone || '';
        const telHref = phone ? `tel:${phone.replace(/[^+0-9]/g, '')}` : '';
        const waDigits = digitsOnly(phone);
        const waHref =
          waDigits.length >= 7
            ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hello ${request.name}! Thank you for your custom piece request - we have received your reference photos and details for the ${request.pieceType || 'custom piece'}.`)}`
            : '';
        const chips = [];
        if (phone) chips.push(`<a class="contact-chip" href="${esc(telHref)}">${ICONS.phone}${esc(phone)}</a>`);
        if (request.email) chips.push(`<a class="contact-chip" href="mailto:${esc(request.email)}">${ICONS.mail}${esc(request.email)}</a>`);
        const metaItems = [
          ['Jewellery type', request.pieceType || 'Not specified'],
          ['Design style', request.style],
          ['Occasion', request.occasion],
          ['Needed by', request.neededBy],
          ['Size / measurements', request.size],
          ['Engraving', request.engraving],
        ].filter(([, value]) => value && String(value).trim());
        return `
          <article class="inquiry-card request-card ${isNew ? 'is-new' : ''}" data-request-id="${esc(request.id)}">
            <div class="request-layout ${hasPhotos ? 'has-photo' : ''}">
              ${
                hasPhotos
                  ? `<div class="request-photos" aria-label="Reference photos from ${esc(request.name)}">
                      ${images
                        .map(
                          (url, index) => `<a class="request-photo ${index === 0 ? 'is-cover' : ''}" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="Open reference photo ${index + 1} of ${images.length} from ${esc(request.name)}">
                            <img src="${esc(url)}" alt="Reference photo ${index + 1} shared by ${esc(request.name)}" width="${index === 0 ? 196 : 94}" height="${index === 0 ? 228 : 94}" loading="lazy">
                            <span>${ICONS.eye} ${index === 0 ? 'View full photo' : `Photo ${index + 1}`}</span>
                          </a>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              <div class="request-body">
                <div class="inquiry-top">
                  <div class="inquiry-who">
                    <strong>${esc(request.name)}</strong>
                    <span class="pill ${isNew ? 'pill-gold' : 'pill-green'}">${isNew ? 'New' : 'Handled'}</span>
                  </div>
                  <span class="inquiry-time" title="${esc(formatDateTime(request.createdAt))}">${esc(timeAgo(request.createdAt))} &middot; ${esc(formatDateTime(request.createdAt))}</span>
                </div>
                ${chips.length ? `<div class="inquiry-contact">${chips.join('')}</div>` : ''}
                <div class="request-meta">
                  ${metaItems.map(([label, value]) => `<span><small>${esc(label)}</small><strong>${esc(value)}</strong></span>`).join('')}
                </div>
                <p class="inquiry-message">${esc(request.details)}</p>
                <div class="inquiry-actions">
                  <button class="abtn ${isNew ? 'abtn-dark' : 'abtn-outline'}" type="button" data-toggle-request="${esc(request.id)}" data-next-status="${isNew ? 'handled' : 'new'}">
                    ${isNew ? 'Mark as handled' : 'Mark as new'}
                  </button>
                  ${waHref ? `<a class="abtn abtn-outline" href="${esc(waHref)}" target="_blank" rel="noopener noreferrer">${ICONS.whatsapp} WhatsApp reply</a>` : ''}
                  <span class="spacer"></span>
                  <button class="abtn abtn-ghost" type="button" data-delete-request="${esc(request.id)}">${ICONS.trash} Delete</button>
                </div>
              </div>
            </div>
          </article>`;
      })
      .join('');
  }

  async function toggleRequestStatus(id, nextStatus) {
    try {
      const data = await api(`/api/admin/requests/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status: nextStatus } });
      applyOverview(data, { rerender: true });
      showToast(nextStatus === 'handled' ? 'Custom request marked as "handled"' : 'Custom request marked as "new" again');
    } catch (error) {
      if (error.status !== 401) showToast(error.message || 'Could not update the status.', 'error');
    }
  }

  async function deleteCustomRequest(id) {
    const request = (state.overview.requests || []).find((item) => item.id === id);
    if (!request) return;
    const confirmed = await askConfirm({
      title: 'Delete this custom request?',
      text: `The custom request from "${request.name}" and their reference photos will be permanently deleted. This action cannot be undone.`,
      okLabel: 'Delete request',
    });
    if (!confirmed) return;
    try {
      const data = await api(`/api/admin/requests/${encodeURIComponent(id)}`, { method: 'DELETE' });
      applyOverview(data, { rerender: true });
      showToast('Custom request deleted');
    } catch (error) {
      if (error.status !== 401) showToast(error.message || 'Could not delete the custom request.', 'error');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Settings                                                             */
  /* ------------------------------------------------------------------ */

  const SETTING_FIELDS = {
    brandName: 'setBrandName',
    tagline: 'setTagline',
    announcement: 'setAnnouncement',
    heroEyebrow: 'setHeroEyebrow',
    heroTitle: 'setHeroTitle',
    heroTitleItalic: 'setHeroItalic',
    heroText: 'setHeroText',
    heroImage: 'setHeroImage',
    heroImageAlt: 'setHeroImageAlt',
    bridalImage: 'setBridalImage',
    bridalImageAlt: 'setBridalImageAlt',
    storyImage: 'setStoryImage',
    storyImageAlt: 'setStoryImageAlt',
    email: 'setEmail',
    phone: 'setPhone',
    whatsapp: 'setWhatsapp',
    whatsappGroup: 'setWhatsappGroup',
    instagram: 'setInstagram',
    facebook: 'setFacebook',
    tiktok: 'setTikTok',
    address: 'setAddress',
    hours: 'setHours',
  };

  const SECURITY_FIELDS = {
    securityHeaders: { id: 'setSecSecurityHeaders', label: 'Browser security headers' },
    strictOrigin: { id: 'setSecStrictOrigin', label: 'Strict origin check' },
    blockAttackPatterns: { id: 'setSecBlockAttackPatterns', label: 'Block hacking probes' },
    loginThrottle: { id: 'setSecLoginThrottle', label: 'Login lockout' },
    publicRateLimit: { id: 'setSecPublicRateLimit', label: 'Public form rate limits' },
    honeypot: { id: 'setSecHoneypot', label: 'Honeypot spam trap' },
    uploadValidation: { id: 'setSecUploadValidation', label: 'Image content check' },
    strongPasswords: { id: 'setSecStrongPasswords', label: 'Strong password rule' },
    revokeSessionsOnPasswordChange: { id: 'setSecRevokeSessions', label: 'Sign out other devices on password change' },
  };

  const SETTING_IMAGE_META = {
    hero: { key: 'heroImage', preview: '#heroImagePreview', label: 'Hero' },
    bridal: { key: 'bridalImage', preview: '#bridalImagePreview', label: 'Bridal' },
    story: { key: 'storyImage', preview: '#storyImagePreview', label: 'Story' },
  };

  function securitySettings() {
    const raw = currentSettings().security;
    return raw && typeof raw === 'object' ? raw : {};
  }

  function updateSecurityStatus() {
    const pill = $('#securityStatus');
    if (!pill) return;
    const boxes = $$('#settingsForm input[data-security]');
    const total = boxes.length;
    const on = boxes.filter((box) => box.checked).length;
    pill.textContent = on === total ? `All ${total} protections on` : `${on} of ${total} protections on`;
    pill.className = `pill ${on === total ? 'pill-green' : on === 0 ? 'pill-red' : 'pill-gold'}`;
  }

  function currentSettings() {
    return (state.overview && state.overview.settings) || {};
  }

  function setSettingPreview(kind, url) {
    const meta = SETTING_IMAGE_META[kind];
    if (!meta) return;
    const safe = safeImageUrl(url);
    const hidden = $(`#${SETTING_FIELDS[meta.key]}`);
    if (hidden) hidden.value = safe;
    const preview = $(meta.preview);
    if (preview) preview.innerHTML = safe ? `<img src="${esc(safe)}" alt="" width="132" height="165">` : '';
  }

  function setSettingStatus(kind, message, cls = '', busy = false) {
    const node = $(`[data-setting-status="${kind}"]`);
    if (node) {
      node.hidden = !message;
      node.className = `inline-status ${cls}`.trim();
      node.innerHTML = `${busy ? '<span class="spinner" aria-hidden="true"></span>' : ''}<span>${esc(message)}</span>`;
    }
    const input = $(`input[data-setting-image="${kind}"]`);
    const label = input && input.closest('.file-btn');
    if (label) label.classList.toggle('is-busy', busy);
    const labelText = label && label.querySelector('.file-btn-label');
    if (labelText) labelText.textContent = busy ? 'Uploading…' : 'Change photo';
  }

  function fillSettingsForm() {
    const settings = currentSettings();
    for (const [key, id] of Object.entries(SETTING_FIELDS)) {
      const node = $(`#${id}`);
      if (!node) continue;
      if (node.type === 'hidden') continue;
      node.value = settings[key] ?? '';
      node.classList.remove('invalid');
    }
    for (const kind of Object.keys(SETTING_IMAGE_META)) {
      setSettingPreview(kind, settings[SETTING_IMAGE_META[kind].key] || '');
      setSettingStatus(kind, '');
      state.savingSettingImage[kind] = false;
    }
    const security = securitySettings();
    for (const [key, meta] of Object.entries(SECURITY_FIELDS)) {
      const node = $(`#${meta.id}`);
      if (node) node.checked = security[key] !== false;
    }
    updateSecurityStatus();
    const msg = $('#settingsMsg');
    if (msg) {
      msg.hidden = true;
      msg.classList.remove('ok');
      msg.textContent = '';
    }
    clearTimeout(state.settingsMsgTimer);
  }

  function refreshPasswordIntro() {
    const intro = $('#passwordIntro');
    if (!intro || !state.overview) return;
    const security = securitySettings();
    const revokeOthers = security.revokeSessionsOnPasswordChange !== false;
    intro.textContent = revokeOthers
      ? 'Keep your password strong. After you change it, all other devices will be signed out.'
      : 'Keep your password strong. Other devices will stay signed in after you change it (you can turn this off in Security protections above).';
    const hint = $('#newPasswordHint');
    if (hint) {
      hint.textContent = security.strongPasswords !== false
        ? '(at least 8 characters, with a letter and a number)'
        : '(at least 8 characters)';
    }
  }

  async function handleSettingImage(input) {
    const kind = input.dataset.settingImage;
    const meta = SETTING_IMAGE_META[kind];
    const file = input.files && input.files[0];
    input.value = '';
    if (!meta || !file || state.savingSettingImage[kind]) return;

    const problem = validateImageFile(file);
    if (problem) {
      setSettingStatus(kind, problem, 'is-error');
      return;
    }

    state.savingSettingImage[kind] = true;
    setSettingStatus(kind, 'Uploading photo…', '', true);
    try {
      const uploadedUrl = await uploadImageFile(file);
      const saved = await api('/api/admin/settings', { method: 'PUT', body: { [meta.key]: uploadedUrl } });
      if (state.overview && saved.settings) {
        state.overview.settings = { ...(state.overview.settings || {}), ...saved.settings };
      }
      setSettingPreview(kind, uploadedUrl);
      setSettingStatus(kind, 'Photo updated ✓ (no need to click Save changes)', 'is-ok');
      showToast(`${meta.label} photo updated`);
      setTimeout(() => {
        if (!state.savingSettingImage[kind]) setSettingStatus(kind, '');
      }, 4200);
    } catch (error) {
      if (error.status !== 401) setSettingStatus(kind, error.message || 'Could not upload the photo.', 'is-error');
    } finally {
      state.savingSettingImage[kind] = false;
    }
  }

  function showSettingsMsg(message, ok = false) {
    const msg = $('#settingsMsg');
    if (!msg) return;
    clearTimeout(state.settingsMsgTimer);
    msg.textContent = message;
    msg.classList.toggle('ok', ok);
    msg.hidden = false;
    if (ok) {
      state.settingsMsgTimer = setTimeout(() => {
        msg.hidden = true;
      }, 5000);
    }
  }

  async function submitSettings(event) {
    event.preventDefault();
    $('#settingsMsg').hidden = true;

    const get = (key) => {
      const node = $(`#${SETTING_FIELDS[key]}`);
      return node ? node.value.trim() : '';
    };
    const brandName = get('brandName');
    const tagline = get('tagline');
    const announcement = get('announcement');
    const heroEyebrow = get('heroEyebrow');
    const heroTitle = get('heroTitle');
    const heroTitleItalic = get('heroTitleItalic');
    const heroText = get('heroText');
    const heroImageAlt = get('heroImageAlt');
    const bridalImageAlt = get('bridalImageAlt');
    const storyImageAlt = get('storyImageAlt');
    const email = get('email');
    const phone = get('phone');
    const whatsapp = get('whatsapp');
    const whatsappGroup = get('whatsappGroup');
    const instagram = get('instagram');
    const facebook = get('facebook');
    const tiktok = get('tiktok');
    const address = get('address');
    const hours = get('hours');
    const heroImage = get('heroImage');
    const bridalImage = get('bridalImage');
    const storyImage = get('storyImage');

    const errors = [];
    const check = (key, condition, message) => {
      if (!condition) errors.push([$(SETTING_FIELDS[key]), message]);
    };
    check('brandName', brandName.length >= 2, 'Brand name must be at least 2 characters.');
    check('heroTitle', heroTitle.length >= 2, 'Hero heading is required.');
    check('heroText', heroText.length >= 20, 'Hero paragraph must be at least 20 characters.');
    check('email', !email || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), 'Email address is not valid.');
    check('whatsapp', !whatsapp || /^\+?[0-9\s-]{7,22}$/.test(whatsapp), 'WhatsApp number may only contain digits, spaces, + or - (e.g. 923001234567).');
    check('phone', !phone || /^[+0-9()\s-]{7,30}$/.test(phone), 'Phone number is not valid (e.g. +92 42 1234 5678).');
    check('instagram', !instagram || /^@?[A-Za-z0-9._]{1,40}$/.test(instagram.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')), 'Instagram username is not valid.');
    check('whatsappGroup', isPlatformUrl(whatsappGroup, 'chat.whatsapp.com'), 'Enter a full WhatsApp group link starting with https://chat.whatsapp.com/.');
    check('facebook', isPlatformUrl(facebook, 'facebook.com'), 'Enter a full Facebook page link starting with https://www.facebook.com/.');
    check('tiktok', isPlatformUrl(tiktok, 'tiktok.com'), 'Enter a full TikTok profile link starting with https://www.tiktok.com/.');
    check('heroImage', Boolean(heroImage), 'Please upload a hero photo.');
    check('bridalImage', Boolean(bridalImage), 'Please upload a bridal photo.');
    check('storyImage', Boolean(storyImage), 'Please upload a story photo.');

    if (errors.length) {
      $$('.invalid', $('#settingsForm')).forEach((node) => node.classList.remove('invalid'));
      errors.forEach(([field]) => { if (field) field.classList.add('invalid'); });
      const [firstField, message] = errors[0];
      showSettingsMsg(errors.length > 1 ? `${message} (and ${errors.length - 1} more ${errors.length - 1 === 1 ? 'field' : 'fields'} to check)` : message, false);
      if (firstField) {
        firstField.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstField.focus({ preventScroll: true });
      }
      return;
    }

    const security = {};
    for (const [key, meta] of Object.entries(SECURITY_FIELDS)) {
      const node = $(`#${meta.id}`);
      security[key] = node ? Boolean(node.checked) : true;
    }
    const reduced = Object.entries(security).filter(([, value]) => !value);

    const payload = {
      brandName,
      tagline,
      announcement,
      heroEyebrow,
      heroTitle,
      heroTitleItalic,
      heroText,
      heroImage,
      heroImageAlt,
      bridalImage,
      bridalImageAlt,
      storyImage,
      storyImageAlt,
      email,
      phone,
      whatsapp,
      whatsappGroup,
      instagram,
      facebook,
      tiktok,
      address,
      hours,
      security,
    };

    const button = $('#saveSettings');
    const label = button.querySelector('span');
    const original = label.textContent;
    button.disabled = true;
    label.textContent = 'Saving…';
    state.savingSettings = true;

    try {
      const data = await api('/api/admin/settings', { method: 'PUT', body: payload });
      if (state.overview && data.settings) state.overview.settings = data.settings;
      fillSettingsForm();
      refreshPasswordIntro();
      if (reduced.length) {
        const names = reduced.map(([key]) => SECURITY_FIELDS[key].label).join(', ');
        showSettingsMsg(`Settings saved ✓ — changes are now live. Security switch off: ${names}. Turn it back on for full protection.`, true);
        showToast('Settings saved — some security protections are off');
      } else {
        showSettingsMsg('Settings saved ✓ — all security protections are on and live on the website.', true);
        showToast('Settings saved');
      }
    } catch (error) {
      if (error.status !== 401) showSettingsMsg(error.message || 'Could not save settings. Please try again.', false);
    } finally {
      state.savingSettings = false;
      button.disabled = false;
      label.textContent = original;
    }
  }

  async function submitPassword(event) {
    event.preventDefault();
    const msg = $('#passwordMsg');
    msg.hidden = true;
    msg.classList.remove('ok');
    const current = $('#currentPassword');
    const next = $('#newPassword');
    const confirmField = $('#confirmPassword');
    [current, next, confirmField].forEach((node) => node.classList.remove('invalid'));

    const fail = (node, text) => {
      node.classList.add('invalid');
      msg.textContent = text;
      msg.hidden = false;
      node.focus();
    };
    const strongRequired = securitySettings().strongPasswords !== false;
    if (!current.value) return fail(current, 'Please enter your current password.');
    if (next.value.length < 8) return fail(next, 'New password must be at least 8 characters.');
    if (strongRequired && (!/[A-Za-z]/.test(next.value) || !/[0-9]/.test(next.value))) {
      return fail(next, 'New password must include at least one letter and one number.');
    }
    if (!/^[\x20-\x7e]+$/.test(next.value)) return fail(next, 'New password may only contain letters, numbers and keyboard symbols.');
    if (next.value !== confirmField.value) return fail(confirmField, 'The new passwords do not match.');
    if (next.value === current.value) return fail(next, 'New password must be different from the current password.');

    const button = $('#passwordSubmit');
    const original = button.textContent;
    button.disabled = true;
    button.textContent = 'Updating…';
    try {
      await api('/api/admin/password', { method: 'POST', body: { currentPassword: current.value, newPassword: next.value } });
      if (state.overview) state.overview.isDefaultPassword = false;
      refreshPasswordIntro();
      $('#passwordForm').reset();
      msg.textContent =
        securitySettings().revokeSessionsOnPasswordChange !== false
          ? 'Password updated. All other devices have been signed out.'
          : 'Password updated. Other signed-in devices are still active.';
      msg.classList.add('ok');
      msg.hidden = false;
      showToast('Password updated');
    } catch (error) {
      if (error.status !== 401) {
        msg.textContent = error.message || 'Could not update the password.';
        msg.hidden = false;
      }
    } finally {
      button.disabled = false;
      button.textContent = original;
      return undefined;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Image helpers                                                        */
  /* ------------------------------------------------------------------ */

  function validateImageFile(file) {
    const typeOk = ALLOWED_MIME.includes(file.type);
    const nameOk = /\.(jpe?g|png|webp|avif)$/i.test(file.name || '');
    if (!typeOk && !(file.type === '' && nameOk)) return 'Only JPG, PNG, WebP or AVIF photos can be uploaded.';
    if (file.size > MAX_FILE_BYTES) return 'Photo must not be larger than 8 MB.';
    if (file.size === 0) return 'This file appears to be empty.';
    return '';
  }

  async function decodeImage(file) {
    if ('createImageBitmap' in window) {
      try {
        return await createImageBitmap(file);
      } catch {
        /* fall through to the <img> loader */
      }
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('This photo could not be opened in the browser. Please try another file.'));
      };
      image.src = url;
    });
  }

  async function compressImage(file) {
    let source;
    try {
      source = await decodeImage(file);
    } catch (error) {
      throw new Error(error.message || 'Could not read the photo.');
    }
    const width = source.width || source.naturalWidth || 0;
    const height = source.height || source.naturalHeight || 0;
    if (!width || !height) throw new Error('Could not read the photo dimensions.');

    const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('The browser could not process the photo.');
    ctx.fillStyle = '#fcf9f4';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (typeof source.close === 'function') source.close();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    if (!dataUrl.startsWith('data:image/jpeg;base64,')) throw new Error('Could not process the photo.');
    return dataUrl;
  }

  async function uploadImageFile(file) {
    const dataUrl = await compressImage(file);
    const result = await api('/api/admin/upload', {
      method: 'POST',
      body: { dataUrl, filename: file.name || 'jewellery.jpg' },
    });
    if (!result.url) throw new Error('The upload response was not valid.');
    return result.url;
  }

  /* ------------------------------------------------------------------ */
  /* Product editor drawer                                                */
  /* ------------------------------------------------------------------ */

  function showImageMsg(message) {
    el.imageMsg.textContent = message;
    el.imageMsg.hidden = false;
  }

  function hideImageMsg() {
    el.imageMsg.hidden = true;
    el.imageMsg.textContent = '';
  }

  function renderImageList() {
    const images = state.formImages;
    el.imageList.innerHTML = images
      .map((image, index) => {
        const isCover = index === 0;
        return `
          <div class="image-tile ${isCover ? 'is-cover' : ''}">
            <div class="image-tile-media">
              <img src="${esc(safeImageUrl(image.url))}" alt="" width="140" height="175">
              ${isCover ? '<span class="cover-flag">Cover</span>' : ''}
              <button class="image-tile-remove" type="button" data-remove-image="${index}" aria-label="Remove photo ${index + 1}">${ICONS.close}</button>
            </div>
            <div class="image-tile-foot">
              <button class="cover-btn" type="button" data-cover-image="${index}" ${isCover ? 'disabled' : ''}>${isCover ? 'Cover photo' : 'Make cover'}</button>
              <input class="alt-input" type="text" data-alt-image="${index}" value="${esc(image.alt || '')}" placeholder="Alt text (optional)" maxlength="160" aria-label="Photo ${index + 1} alt text">
            </div>
          </div>`;
      })
      .join('');
    if (images.length) hideImageMsg();
  }

  function updateSaveProductState() {
    const uploading = state.uploadingImages > 0;
    const saving = state.savingProduct;
    el.saveProductBtn.disabled = saving || uploading;
    if (saving) el.saveProductLabel.textContent = 'Saving…';
    else if (uploading) el.saveProductLabel.textContent = 'Uploading photos…';
    else el.saveProductLabel.textContent = state.editingProductId ? 'Save changes' : 'Save piece';
  }

  function addQueueRow(file) {
    const row = document.createElement('div');
    row.className = 'queue-item';
    const spinner = document.createElement('span');
    spinner.className = 'spinner';
    spinner.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = file.name || 'Photo';
    row.append(spinner, text);
    el.uploadQueue.hidden = false;
    el.uploadQueue.appendChild(row);
    return row;
  }

  function queueRowText(row, message) {
    const spans = row.querySelectorAll('span');
    const textSpan = spans[spans.length - 1];
    if (textSpan) textSpan.textContent = message;
  }

  async function handleProductImages(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const room = MAX_IMAGES - state.formImages.length - state.uploadingImages;
    if (room <= 0) {
      showImageMsg(`You can add up to ${MAX_IMAGES} photos. Please remove a photo first.`);
      return;
    }

    const accepted = [];
    const problems = [];
    for (const file of files) {
      const problem = validateImageFile(file);
      if (problem) {
        problems.push(`${file.name || 'File'}: ${problem}`);
        continue;
      }
      if (accepted.length >= room) {
        problems.push(`Only ${MAX_IMAGES} photos can be added to one piece — extra files were skipped.`);
        break;
      }
      accepted.push(file);
    }

    if (problems.length) showImageMsg(problems.join(' '));
    if (!accepted.length) return;

    state.uploadingImages += accepted.length;
    updateSaveProductState();

    await Promise.all(
      accepted.map(async (file) => {
        const row = addQueueRow(file);
        try {
          const url = await uploadImageFile(file);
          state.formImages.push({ url, alt: '' });
          state.formDirty = true;
          row.classList.add('is-ok');
          queueRowText(row, `${file.name || 'Photo'} — uploaded`);
          renderImageList();
          setTimeout(() => {
            row.remove();
            if (!el.uploadQueue.children.length) el.uploadQueue.hidden = true;
          }, 2200);
        } catch (error) {
          row.classList.add('is-error');
          queueRowText(row, `${file.name || 'Photo'} — ${error.message || 'upload failed'}`);
          if (error.status !== 401) showImageMsg(error.message || 'Could not upload the photo. Please try again.');
        } finally {
          state.uploadingImages -= 1;
          updateSaveProductState();
        }
      })
    );
  }

  function fillProductCategoryOptions(selectedName) {
    const categories = state.overview.categories || [];
    const select = $('#pCategory');
    select.innerHTML = categories.map((category) => `<option value="${esc(category.name)}">${esc(category.name)}</option>`).join('');
    if (selectedName && categories.some((category) => category.name === selectedName)) select.value = selectedName;
    else if (categories.length) select.value = categories[0].name;
  }

  function openDrawerLayer() {
    el.drawerBackdrop.hidden = false;
    document.body.classList.add('no-scroll');
    el.productDrawer.setAttribute('aria-hidden', 'false');
    void el.productDrawer.offsetWidth;
    el.drawerBackdrop.classList.add('is-open');
    el.productDrawer.classList.add('is-open');
    const body = el.productDrawer.querySelector('.drawer-body');
    if (body) body.scrollTop = 0;
  }

  function openProductEditor(productId = null) {
    if (!state.loaded) return;
    const categories = state.overview.categories || [];
    if (!categories.length) {
      showToast('Add a category first, then you can add pieces.', 'error');
      showView('categories');
      setTimeout(() => { const name = $('#categoryName'); if (name) name.focus({ preventScroll: true }); }, 180);
      return;
    }

    const product = productId ? getProduct(productId) : null;
    if (productId && !product) {
      showToast('This piece no longer exists. It may have been deleted.', 'error');
      return;
    }

    state.populatingForm = true;
    state.editingProductId = product ? product.id : null;
    state.formImages = product ? (product.images || []).map((image) => ({ url: image.url, alt: image.alt || '' })) : [];
    state.formDirty = false;
    state.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    $('#productId').value = product ? product.id : '';
    const preferredCategory = state.productCategoryFilter !== 'all' ? state.productCategoryFilter : null;
    fillProductCategoryOptions(product ? product.category : preferredCategory);
    $('#pName').value = product ? product.name : '';
    $('#pPrice').value = product ? product.price : '';
    $('#pCompare').value = product && product.compareAtPrice ? product.compareAtPrice : '';
    $('#pDescription').value = product ? product.description : '';
    $('#pDetails').value = product ? product.details || '' : '';
    $('#pBadge').value = product ? product.badge || '' : '';
    $('#pStatus').value = product ? product.status : 'in-stock';
    $('#pSku').value = product ? product.sku || '' : '';
    $('#pPublished').checked = product ? Boolean(product.published) : true;
    $('#pFeatured').checked = product ? Boolean(product.featured) : false;

    $('#drawerTitle').textContent = product ? 'Edit piece' : 'Add a new piece';
    $('#drawerEyebrow').textContent = product ? 'Editing piece' : 'Add a piece';
    el.productMsg.hidden = true;
    el.productMsg.textContent = '';
    el.productMsg.classList.remove('ok');
    hideImageMsg();
    el.uploadQueue.innerHTML = '';
    el.uploadQueue.hidden = true;
    el.imageInput.value = '';
    $$('.invalid', el.productForm).forEach((node) => node.classList.remove('invalid'));
    state.uploadingImages = 0;
    state.savingProduct = false;

    renderImageList();
    updateSaveProductState();
    state.populatingForm = false;

    openDrawerLayer();
    setTimeout(() => {
      if (el.productDrawer.classList.contains('is-open')) $('#pName').focus({ preventScroll: true });
    }, 360);
  }

  async function closeProductEditor({ force = false } = {}) {
    if (!el.productDrawer.classList.contains('is-open')) return;
    if (!force && state.formDirty) {
      const confirmed = await askConfirm({
        title: 'Close without saving?',
        text: 'You have unsaved changes in this piece. If you close now, those changes will be lost.',
        okLabel: 'Discard changes',
        cancelLabel: 'Keep editing',
      });
      if (!confirmed) return;
    }

    state.formDirty = false;
    state.savingProduct = false;
    el.productDrawer.classList.remove('is-open');
    el.productDrawer.setAttribute('aria-hidden', 'true');
    el.drawerBackdrop.classList.remove('is-open');
    setTimeout(() => {
      if (!el.productDrawer.classList.contains('is-open')) el.drawerBackdrop.hidden = true;
    }, 430);
    if (el.confirmLayer.hidden) document.body.classList.remove('no-scroll');

    const focusTarget = state.lastFocus;
    state.lastFocus = null;
    state.editingProductId = null;
    if (focusTarget && document.contains(focusTarget) && focusTarget.offsetParent !== null) {
      focusTarget.focus({ preventScroll: true });
    }
  }

  async function saveProduct(event) {
    event.preventDefault();
    if (state.savingProduct) return;
    el.productMsg.hidden = true;
    hideImageMsg();
    $$('.invalid', el.productForm).forEach((node) => node.classList.remove('invalid'));

    if (state.uploadingImages > 0) {
      showImageMsg('Photos are still uploading — please wait a moment, then save.');
      return;
    }

    const fields = {
      name: $('#pName'),
      category: $('#pCategory'),
      price: $('#pPrice'),
      compare: $('#pCompare'),
      description: $('#pDescription'),
      details: $('#pDetails'),
      badge: $('#pBadge'),
      status: $('#pStatus'),
      sku: $('#pSku'),
      published: $('#pPublished'),
      featured: $('#pFeatured'),
    };

    if (!state.formImages.length) {
      showImageMsg('Please upload at least one photo.');
      el.imageDropzone.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.imageDropzone.focus({ preventScroll: true });
      return;
    }

    const errors = [];
    const name = fields.name.value.trim();
    if (name.length < 2) errors.push([fields.name, 'Piece name must be at least 2 characters.']);

    const category = fields.category.value;
    if (!category) errors.push([fields.category, 'Please select a category.']);

    const priceRaw = fields.price.value.trim();
    const price = Number(priceRaw);
    const priceValid = priceRaw !== '' && Number.isInteger(price) && price > 0;
    if (!priceValid) errors.push([fields.price, 'Enter the price as a valid number (e.g. 18500).']);

    const compareRaw = fields.compare.value.trim();
    let compareAtPrice = null;
    if (compareRaw !== '') {
      const compare = Number(compareRaw);
      if (!Number.isInteger(compare) || compare <= 0) {
        errors.push([fields.compare, 'Enter the compare-at price as a valid number.']);
      } else if (priceValid && compare <= price) {
        errors.push([fields.compare, 'Compare-at price must be higher than the price.']);
      } else if (priceValid) {
        compareAtPrice = compare;
      }
    }

    const description = fields.description.value.trim();
    if (description.length < 10) errors.push([fields.description, 'Description must be at least 10 characters.']);

    const sku = fields.sku.value.trim().toUpperCase();
    if (sku && !/^[A-Z0-9][A-Z0-9._-]{1,29}$/.test(sku)) {
      errors.push([fields.sku, 'SKU may only use English letters, numbers, dashes or dots (2–30 characters).']);
    }

    if (errors.length) {
      errors.forEach(([field]) => field.classList.add('invalid'));
      const [firstField, message] = errors[0];
      el.productMsg.textContent = errors.length > 1 ? `${message} (and ${errors.length - 1} more ${errors.length - 1 === 1 ? 'issue' : 'issues'} to check)` : message;
      el.productMsg.hidden = false;
      firstField.scrollIntoView({ behavior: 'smooth', block: 'center' });
      firstField.focus({ preventScroll: true });
      return;
    }

    const payload = {
      name,
      category,
      price,
      compareAtPrice,
      description,
      details: fields.details.value.trim(),
      badge: fields.badge.value,
      status: fields.status.value,
      featured: fields.featured.checked,
      published: fields.published.checked,
      sku,
      images: state.formImages.map((image) => ({ url: image.url, alt: image.alt || '' })),
    };

    const editingId = state.editingProductId;
    state.savingProduct = true;
    updateSaveProductState();

    try {
      const data = editingId
        ? await api(`/api/admin/products/${encodeURIComponent(editingId)}`, { method: 'PUT', body: payload })
        : await api('/api/admin/products', { method: 'POST', body: payload });
      state.formDirty = false;
      state.savingProduct = false;
      applyOverview(data, { rerender: state.view === 'overview' || state.view === 'products' });
      showToast(editingId ? `Changes to “${name}” saved` : `“${name}” added to the collection`);
      await closeProductEditor({ force: true });
      updateSaveProductState();
    } catch (error) {
      state.savingProduct = false;
      updateSaveProductState();
      if (error.status !== 401) {
        el.productMsg.textContent = error.message || 'Could not save the piece. Please try again.';
        el.productMsg.hidden = false;
        el.productMsg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }

  function onImageListClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const remove = target.closest('[data-remove-image]');
    if (remove) {
      const index = Number(remove.dataset.removeImage);
      if (Number.isInteger(index) && index >= 0 && index < state.formImages.length) {
        state.formImages.splice(index, 1);
        state.formDirty = true;
        renderImageList();
        updateSaveProductState();
      }
      return;
    }

    const cover = target.closest('[data-cover-image]');
    if (cover && !cover.disabled) {
      const index = Number(cover.dataset.coverImage);
      if (Number.isInteger(index) && index > 0 && index < state.formImages.length) {
        const [image] = state.formImages.splice(index, 1);
        state.formImages.unshift(image);
        state.formDirty = true;
        renderImageList();
      }
    }
  }

  function onImageListInput(event) {
    const target = event.target;
    if (!(target instanceof Element) || !target.matches('[data-alt-image]')) return;
    const index = Number(target.dataset.altImage);
    if (Number.isInteger(index) && index >= 0 && index < state.formImages.length) {
      state.formImages[index].alt = target.value;
      state.formDirty = true;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Quick actions + logout                                               */
  /* ------------------------------------------------------------------ */

  function handleQuick(action) {
    if (action === 'add-product') {
      openProductEditor(null);
      return;
    }
    if (action === 'add-category' || action === 'focus-category') {
      const alreadyThere = state.view === 'categories';
      if (!alreadyThere) showView('categories');
      setTimeout(() => {
        const input = $('#categoryName');
        if (!input) return;
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input.focus({ preventScroll: true });
      }, alreadyThere ? 0 : 120);
      return;
    }
    if (action === 'edit-brand') {
      showView('settings');
      setTimeout(() => {
        const input = $('#setBrandName');
        if (!input) return;
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input.focus({ preventScroll: true });
      }, 160);
    }
  }

  async function logout() {
    const confirmed = await askConfirm({
      title: 'Sign out?',
      text: 'You will need to enter your password to sign in again.',
      okLabel: 'Logout',
      cancelLabel: 'Stay logged in',
    });
    if (!confirmed) return;
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      /* the cookie may already be gone — either way we return to login */
    }
    state.overview = null;
    state.loaded = false;
    await closeProductEditor({ force: true });
    closeSidebar();
    el.appView.hidden = true;
    showLogin();
    showToast('Signed out');
  }

  /* ------------------------------------------------------------------ */
  /* Event wiring                                                         */
  /* ------------------------------------------------------------------ */

  function trapFocus(container, event) {
    if (!container) return;
    const nodes = $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', container).filter(
      (node) => node.offsetParent !== null && !node.hidden && !node.closest('[hidden]')
    );
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !container.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !container.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  function onGlobalKeydown(event) {
    if (!el.confirmLayer.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        settleConfirm(false);
      } else if (event.key === 'Tab') {
        trapFocus($('.confirm-box', el.confirmLayer), event);
      }
      return;
    }
    if (el.loginView.hidden) {
      if (el.productDrawer.classList.contains('is-open')) {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeProductEditor();
          return;
        }
        if (event.key === 'Tab') {
          trapFocus(el.productDrawer, event);
          return;
        }
      }
      if (event.key === 'Escape' && el.sidebar.classList.contains('is-open')) closeSidebar();
    }
  }

  function onContentClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const quick = target.closest('[data-quick]');
    if (quick) {
      handleQuick(quick.dataset.quick);
      return;
    }

    const gotoView = target.closest('[data-goto-view]');
    if (gotoView) {
      showView(gotoView.dataset.gotoView);
      return;
    }

    if (target.closest('#clearDemoBtn')) {
      clearDemoPieces();
      return;
    }

    if (target.closest('[data-clear-product-filters]')) {
      clearProductFilters();
      return;
    }

    const editProductBtn = target.closest('[data-edit-product]');
    if (editProductBtn) {
      openProductEditor(editProductBtn.dataset.editProduct);
      return;
    }

    const deleteProductBtn = target.closest('[data-delete-product]');
    if (deleteProductBtn) {
      deleteProduct(deleteProductBtn.dataset.deleteProduct);
      return;
    }

    const featuredBtn = target.closest('[data-toggle-featured]');
    if (featuredBtn) {
      if (!featuredBtn.disabled) toggleProductFlag(featuredBtn.dataset.toggleFeatured, 'featured', featuredBtn);
      return;
    }

    const publishBtn = target.closest('[data-toggle-publish]');
    if (publishBtn) {
      if (!publishBtn.disabled) toggleProductFlag(publishBtn.dataset.togglePublish, 'published', publishBtn);
      return;
    }

    const editCategoryBtn = target.closest('[data-edit-category]');
    if (editCategoryBtn) {
      editCategory(editCategoryBtn.dataset.editCategory);
      return;
    }

    const deleteCategoryBtn = target.closest('[data-delete-category]');
    if (deleteCategoryBtn) {
      if (!deleteCategoryBtn.disabled) deleteCategory(deleteCategoryBtn.dataset.deleteCategory);
      return;
    }

    const inquiryFilter = target.closest('[data-inquiry-filter]');
    if (inquiryFilter) {
      state.inquiryFilter = inquiryFilter.dataset.inquiryFilter;
      renderInquiriesView();
      return;
    }

    const toggleInquiryBtn = target.closest('[data-toggle-inquiry]');
    if (toggleInquiryBtn) {
      toggleInquiryStatus(toggleInquiryBtn.dataset.toggleInquiry, toggleInquiryBtn.dataset.nextStatus);
      return;
    }

    const deleteInquiryBtn = target.closest('[data-delete-inquiry]');
    if (deleteInquiryBtn) {
      deleteInquiry(deleteInquiryBtn.dataset.deleteInquiry);
      return;
    }

    const reviewFilter = target.closest('[data-review-filter]');
    if (reviewFilter) {
      state.reviewFilter = reviewFilter.dataset.reviewFilter;
      renderReviewsAdminView();
      return;
    }

    const deleteReviewBtn = target.closest('[data-delete-review]');
    if (deleteReviewBtn) {
      deleteReview(deleteReviewBtn.dataset.deleteReview);
      return;
    }

    const requestFilter = target.closest('[data-request-filter]');
    if (requestFilter) {
      state.requestFilter = requestFilter.dataset.requestFilter;
      renderRequestsAdminView();
      return;
    }

    const toggleRequestBody = target.closest('[data-toggle-request]');
    if (toggleRequestBody) {
      toggleRequestStatus(toggleRequestBody.dataset.toggleRequest, toggleRequestBody.dataset.nextStatus);
      return;
    }

    const deleteRequestBody = target.closest('[data-delete-request]');
    if (deleteRequestBody) {
      deleteCustomRequest(deleteRequestBody.dataset.deleteRequest);
      return;
    }
  }

  function bindEvents() {
    // Login
    el.loginForm.addEventListener('submit', submitLogin);
    el.loginPassToggle.addEventListener('click', togglePasswordVisibility);
    el.loginPassword.addEventListener('input', () => {
      el.loginPassword.classList.remove('invalid');
      el.loginError.hidden = true;
    });

    // Sidebar / navigation
    $$('.side-link[data-view]').forEach((button) => {
      button.addEventListener('click', () => showView(button.dataset.view));
    });
    el.sidebarToggle.addEventListener('click', openSidebar);
    el.sidebarBackdrop.addEventListener('click', closeSidebar);
    $('#logoutBtn').addEventListener('click', logout);

    el.topbarActions.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (target.closest('#refreshInquiriesBtn')) {
        refreshOverview({ silent: true });
        return;
      }
      const quick = target.closest('[data-quick]');
      if (quick) handleQuick(quick.dataset.quick);
    });

    // Content (delegated)
    $('#content').addEventListener('click', onContentClick);

    // Collection toolbar
    const searchInput = $('#productSearch');
    let searchTimer = null;
    searchInput.addEventListener('input', () => {
      state.productSearch = searchInput.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(renderProductsList, 90);
    });
    $('#productCategoryFilter').addEventListener('change', (event) => {
      state.productCategoryFilter = event.target.value;
      renderProductsList();
    });
    $('#productStatusFilter').addEventListener('change', (event) => {
      state.productStatusFilter = event.target.value;
      renderProductsList();
    });

    // Categories form
    $('#categoryForm').addEventListener('submit', submitCategory);
    $('#categoryCancel').addEventListener('click', resetCategoryForm);
    $('#categoryName').addEventListener('input', () => {
      $('#categoryName').classList.remove('invalid');
      $('#categoryMsg').hidden = true;
    });

    // Settings + password
    $('#settingsForm').addEventListener('submit', submitSettings);
    $$('input[data-setting-image]').forEach((input) => {
      input.addEventListener('change', () => handleSettingImage(input));
    });
    $('#settingsForm').addEventListener('input', (event) => {
      const field = event.target;
      if (field instanceof Element && field.classList) field.classList.remove('invalid');
    });
    $('#settingsForm').addEventListener('change', (event) => {
      const field = event.target;
      if (field instanceof Element && field.matches && field.matches('input[data-security]')) {
        updateSecurityStatus();
        const msg = $('#settingsMsg');
        if (msg) msg.hidden = true;
      }
    });
    $('#passwordForm').addEventListener('submit', submitPassword);
    ['#currentPassword', '#newPassword', '#confirmPassword'].forEach((selector) => {
      $(selector).addEventListener('input', () => {
        $(selector).classList.remove('invalid');
        $('#passwordMsg').hidden = true;
      });
    });

    // Product editor form
    el.productForm.addEventListener('submit', saveProduct);
    el.productForm.addEventListener('input', (event) => {
      if (state.populatingForm) return;
      state.formDirty = true;
      el.productMsg.hidden = true;
      const field = event.target;
      if (field instanceof Element && field.classList) field.classList.remove('invalid');
    });
    el.productForm.addEventListener('change', () => {
      if (!state.populatingForm) state.formDirty = true;
    });
    $('#closeDrawerBtn').addEventListener('click', () => closeProductEditor());
    $('#cancelProductBtn').addEventListener('click', () => closeProductEditor());
    el.drawerBackdrop.addEventListener('click', () => closeProductEditor());

    // Image uploader
    el.imageDropzone.addEventListener('click', () => {
      if (!state.savingProduct) el.imageInput.click();
    });
    el.imageDropzone.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!state.savingProduct) el.imageInput.click();
      }
    });
    el.imageInput.addEventListener('change', () => {
      handleProductImages(el.imageInput.files);
      el.imageInput.value = '';
    });
    ['dragenter', 'dragover'].forEach((type) => {
      el.imageDropzone.addEventListener(type, (event) => {
        event.preventDefault();
        event.stopPropagation();
        el.imageDropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'dragend'].forEach((type) => {
      el.imageDropzone.addEventListener(type, (event) => {
        event.preventDefault();
        el.imageDropzone.classList.remove('is-dragover');
      });
    });
    el.imageDropzone.addEventListener('drop', (event) => {
      event.preventDefault();
      event.stopPropagation();
      el.imageDropzone.classList.remove('is-dragover');
      const files = event.dataTransfer && event.dataTransfer.files;
      if (files && files.length) handleProductImages(files);
    });
    // Dropping a file outside the dropzone should never navigate away from the studio.
    window.addEventListener('dragover', (event) => {
      if (el.productDrawer.classList.contains('is-open')) event.preventDefault();
    });
    window.addEventListener('drop', (event) => {
      if (el.productDrawer.classList.contains('is-open')) event.preventDefault();
    });
    el.imageList.addEventListener('click', onImageListClick);
    el.imageList.addEventListener('input', onImageListInput);

    // Confirm dialog
    el.confirmOkBtn.addEventListener('click', () => settleConfirm(true));
    el.confirmCancelBtn.addEventListener('click', () => settleConfirm(false));
    el.confirmLayer.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target && target.matches('[data-confirm-cancel]')) settleConfirm(false);
    });

    // Global keyboard
    document.addEventListener('keydown', onGlobalKeydown);
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                 */
  /* ------------------------------------------------------------------ */

  async function init() {
    bindEvents();
    try {
      const status = await api('/api/auth/status');
      if (status.authenticated) {
        await enterApp();
        return;
      }
    } catch {
      /* fall through to the login screen */
    }
    showLogin();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
