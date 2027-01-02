(() => {
  'use strict';

  document.documentElement.classList.add('js');

  // The local Node server uses root paths (/images, /uploads, /api).
  // The static GitHub Pages entry (root index.html) sets data-zn-mode="static"
  // so the same storefront runs from a sub-folder, or straight from disk.
  const DOC_ROOT = document.documentElement;
  const STATIC_MODE = DOC_ROOT.dataset.znMode === 'static';
  const STATIC_ASSET_BASE = DOC_ROOT.dataset.znAssetBase || '';
  const STATIC_UPLOAD_BASE = DOC_ROOT.dataset.znUploadBase || STATIC_ASSET_BASE;

  /* ------------------------------------------------------------------ */
  /* Helpers + icons                                                     */
  /* ------------------------------------------------------------------ */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);

  const priceFormatter = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
  const formatPKR = (value) => `PKR ${priceFormatter.format(Math.round(Number(value) || 0))}`;

  const QTY_MIN = 1;
  const QTY_MAX = 99;
  const clampQty = (value) => {
    const number = Math.round(Number(value));
    if (!Number.isFinite(number)) return QTY_MIN;
    return Math.min(QTY_MAX, Math.max(QTY_MIN, number));
  };

  const ICONS = {
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-5.5-5.5L19 12l-5.5 5.5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3S4.5 15.9 4.5 9.9a4.2 4.2 0 0 1 7.5-2.6 4.2 4.2 0 0 1 7.5 2.6c0 6-7.5 10.4-7.5 10.4Z"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s6.5-5.5 6.5-11a6.5 6.5 0 1 0-13 0c0 5.5 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.2"/><path d="m4.5 7.5 7.5 5.6 7.5-5.6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 4h2.8l1.3 3.8-1.9 1.4a11 11 0 0 0 5.9 5.9l1.4-1.9L20 14.5v2.8a2 2 0 0 1-2.2 2A14.5 14.5 0 0 1 4.6 6.2 2 2 0 0 1 6.6 4Z"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.7a8 8 0 0 1-11.8 7L4 20l1.3-4A8 8 0 1 1 20 11.7Z"/><path d="M9 9.2c.5 2.8 2.9 5.1 5.7 5.7l.9-1.1 1.8.9c-.2 1-1.2 1.8-2.3 1.6-3.6-.6-6.7-3.7-7.3-7.3-.2-1 .6-2 1.6-2.3l.9 1.8L9 9.2Z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.8" y="3.8" width="16.4" height="16.4" rx="4.6"/><circle cx="12" cy="12" r="3.8"/><circle cx="17.1" cy="6.9" r="0.9" fill="currentColor" stroke="none"/></svg>',
    whatsappGroup: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.7a8 8 0 0 1-11.8 7L4 20l1.3-4A8 8 0 1 1 20 11.7Z"/><circle cx="8.9" cy="11.9" r="1.05" fill="currentColor" stroke="none"/><circle cx="12" cy="11.9" r="1.05" fill="currentColor" stroke="none"/><circle cx="15.1" cy="11.9" r="1.05" fill="currentColor" stroke="none"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.8 21v-7.6h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.6-1.5h1.5V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.1H8.1v3h2.6V21h3.1Z" fill="currentColor" stroke="none"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9.6" cy="16.6" r="4.4" fill="currentColor" stroke="none"/><path d="M11.6 16.8V3.6c2.3 1.8 4.3 2.5 6.4 2.3v3c-2.3.2-4.3-.5-5.8-1.8v9.7Z" fill="currentColor" stroke="none"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8c.9 5 3.3 7.4 8.3 8.3-5 .9-7.4 3.3-8.3 8.3-.9-5-3.3-7.4-8.3-8.3 5-.9 7.4-3.3 8.3-8.3Z" fill="currentColor" stroke="none"/></svg>',
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 8.5h13l1 11h-15l1-11Z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/></svg>',
  };

  const STATUS_LABELS = { 'in-stock': 'In stock', 'made-to-order': 'Made to order', 'sold-out': 'Sold out' };
  const BADGE_CLASSES = { New: 'badge-new', Bestseller: 'badge-bestseller', Bridal: 'badge-bridal', Limited: 'badge-limited' };
  const badgeClass = (badge) => BADGE_CLASSES[badge] || '';
  const WHATSAPP_DIGITS = (value) => String(value || '').replace(/[^0-9]/g, '');

  // Only photos stored inside this website's own image/upload folders are ever rendered.
  const SAFE_IMAGE_RE = /^\/(?:images|uploads)\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;
  const safeImageUrl = (value) => {
    const url = String(value || '');
    if (!SAFE_IMAGE_RE.test(url) || url.includes('..') || url.includes('//')) return '';
    if (!STATIC_MODE) return url;
    return url.startsWith('/images/')
      ? `${STATIC_ASSET_BASE}${url.slice('/images/'.length)}`
      : `${STATIC_UPLOAD_BASE}${url.slice('/uploads/'.length)}`;
  };

  // Social buttons only open secure links on the expected platform's own domain.
  const safeSocialUrl = (value, host) => {
    try {
      const url = new URL(String(value || ''));
      if (url.protocol !== 'https:') return '';
      const hostname = url.hostname.toLowerCase();
      return hostname === host || hostname.endsWith(`.${host}`) ? url.href : '';
    } catch {
      return '';
    }
  };
  const displayPhone = (value) => {
    const digits = WHATSAPP_DIGITS(value);
    if (!digits) return '';
    return /^92\d{10}$/.test(digits) ? `+92 ${digits.slice(2, 5)} ${digits.slice(5)}` : `+${digits}`;
  };

  const state = {
    products: [],
    categories: [],
    settings: {},
    activeCategory: 'All',
    search: '',
    sort: 'curated',
    picks: [],
    enquiryProduct: null,
    enquiryQuantity: 1,
    modalProductId: null,
    modalImageIndex: 0,
    modalQty: 1,
    activeDrawer: null,
    activeModal: null,
    activePreview: false,
    lastDrawerFocus: null,
    lastModalFocus: null,
    lastPreviewFocus: null,
    toastTimer: null,
    loaded: false,
    reviews: [],
    reviewsShown: 3,
    reviewRating: 5,
    reviewPicker: null,
    customPicker: null,
  };

  const el = {
    overlay: $('#overlay'),
    mobileMenu: $('#mobileMenu'),
    picksDrawer: $('#picksDrawer'),
    productModal: $('#productModal'),
    mobileViewBtn: $('#mobileViewBtn'),
    mobilePreview: $('#mobilePreview'),
    mpFrame: $('#mpFrame'),
    mpClose: $('#mpClose'),
    toast: $('#toast'),
    categoryGrid: $('#categoryGrid'),
    productGrid: $('#productGrid'),
    filterChips: $('#filterChips'),
    searchInput: $('#searchInput'),
    searchClear: $('#searchClear'),
    sortSelect: $('#sortSelect'),
    shopEmpty: $('#shopEmpty'),
    resultCount: $('#resultCount'),
    clearFilters: $('#clearFilters'),
    picksList: $('#picksList'),
    picksFooter: $('#picksFooter'),
    picksCount: $('#picksCount'),
    picksDrawerCount: $('#picksDrawerCount'),
    contactForm: $('#contactForm'),
    contactError: $('#contactError'),
    contactSuccess: $('#contactSuccess'),
    contactSubmit: $('#contactSubmit'),
    productInterest: $('#productInterest'),
    contactDetails: $('#contactDetails'),
    contactQuickLinks: $('#contactQuickLinks'),
    footerContact: $('#footerContact'),
    footerSocial: $('#footerSocial'),
    footerAddress: $('#footerAddress'),
    footerHours: $('#footerHours'),
    floatingWhatsapp: $('#floatingWhatsapp'),
    reviewsSummary: $('#reviewsSummary'),
    reviewsList: $('#reviewsList'),
    reviewsEmpty: $('#reviewsEmpty'),
    reviewsMore: $('#reviewsMore'),
    reviewForm: $('#reviewForm'),
    reviewError: $('#reviewError'),
    reviewSuccess: $('#reviewSuccess'),
    reviewSubmit: $('#reviewSubmit'),
    ratingPicker: $('#ratingPicker'),
    ratingCaption: $('#ratingCaption'),
    customForm: $('#customPieceForm'),
    customError: $('#customPieceError'),
    customSuccess: $('#customPieceSuccess'),
    customSubmit: $('#customPieceSubmit'),
  };

  /* ------------------------------------------------------------------ */
  /* Picks (saved locally in this browser)                               */
  /* ------------------------------------------------------------------ */

  const PICKS_KEY = 'zn_picks_v1';

  function loadPicks() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PICKS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  function savePicks() {
    try {
      localStorage.setItem(PICKS_KEY, JSON.stringify(state.picks));
    } catch {
      /* storage can be full or disabled — picks still work for this visit */
    }
  }

  const isPicked = (id) => state.picks.includes(id);
  const getProduct = (id) => state.products.find((product) => product.id === id) || null;

  function togglePick(id) {
    const product = getProduct(id);
    if (!product) return;
    const wasPicked = isPicked(id);
    state.picks = wasPicked ? state.picks.filter((pickId) => pickId !== id) : [...state.picks, id];
    savePicks();
    syncPicksUI(id);
    showToast(wasPicked ? `${product.name} removed from My Picks` : `${product.name} saved to My Picks`);
  }

  function syncPicksUI(changedId) {
    const count = state.picks.length;
    el.picksCount.textContent = String(count);
    el.picksDrawerCount.textContent = String(count);
    $('#openPicks').setAttribute('aria-label', `Open my picks, ${count} saved`);

    if (changedId) {
      $$(`[data-toggle-pick="${CSS.escape(changedId)}"]`).forEach((button) => {
        const picked = isPicked(changedId);
        button.classList.toggle('is-picked', picked);
        button.setAttribute('aria-pressed', String(picked));
        const product = getProduct(changedId);
        button.setAttribute('aria-label', `${picked ? 'Remove' : 'Add'} ${product ? product.name : 'piece'} ${picked ? 'from' : 'to'} My Picks`);
      });
    } else {
      $$('[data-toggle-pick]').forEach((button) => {
        const picked = isPicked(button.dataset.togglePick);
        button.classList.toggle('is-picked', picked);
        button.setAttribute('aria-pressed', String(picked));
      });
    }

    renderPicksDrawer();
    syncModalPickButton();
  }

  /* ------------------------------------------------------------------ */
  /* Toasts                                                              */
  /* ------------------------------------------------------------------ */

  function showToast(message) {
    if (!el.toast) return;
    clearTimeout(state.toastTimer);
    el.toast.textContent = message;
    el.toast.hidden = false;
    requestAnimationFrame(() => el.toast.classList.add('is-visible'));
    state.toastTimer = setTimeout(() => {
      el.toast.classList.remove('is-visible');
      setTimeout(() => {
        if (!el.toast.classList.contains('is-visible')) el.toast.hidden = true;
      }, 320);
    }, 2600);
  }

  /* ------------------------------------------------------------------ */
  /* Settings + dynamic page copy                                        */
  /* ------------------------------------------------------------------ */

  function applySettings() {
    const s = state.settings;
    const brand = s.brandName || 'Sang e Noor';
    const tagline = s.tagline || 'Fine Jewellery';

    document.title = `${brand} — ${tagline}`;
    $$('[data-brand]').forEach((node) => { node.textContent = brand; });
    $$('[data-tagline]').forEach((node) => { node.textContent = tagline; });

    const announcementBar = $('#announcementBar');
    if (s.announcement) {
      $('#announcementText').textContent = s.announcement;
      announcementBar.hidden = false;
    } else {
      announcementBar.hidden = true;
    }

    const setText = (selector, value) => {
      const node = $(selector);
      if (node && value) node.textContent = value;
    };
    setText('[data-hero-eyebrow]', s.heroEyebrow);
    setText('[data-hero-title]', s.heroTitle);
    setText('[data-hero-italic]', s.heroTitleItalic);
    setText('[data-hero-text]', s.heroText);

    const setImage = (img, src, alt) => {
      const safe = safeImageUrl(src);
      if (!img || !safe) return;
      img.src = safe;
      if (alt) img.alt = alt;
    };
    setImage($('#heroImage'), s.heroImage, s.heroImageAlt);
    setImage($('#bridalImage'), s.bridalImage, s.bridalImageAlt);
    setImage($('#storyImage'), s.storyImage, s.storyImageAlt);

    const yearNode = $('#year');
    if (yearNode) yearNode.textContent = new Date().getFullYear();

    renderContactInfo();
  }

  function waLink(text) {
    const number = WHATSAPP_DIGITS(state.settings.whatsapp);
    if (!number) return '';
    return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
  }

  function renderContactInfo() {
    const s = state.settings;
    const waDirect = waLink('Hello! I would like to know more about your jewellery.');
    const whatsappNumber = displayPhone(s.whatsapp);
    const instagramUrl = s.instagram ? `https://www.instagram.com/${encodeURIComponent(s.instagram)}` : '';
    const groupUrl = safeSocialUrl(s.whatsappGroup, 'chat.whatsapp.com');
    const facebookUrl = safeSocialUrl(s.facebook, 'facebook.com');
    const tiktokUrl = safeSocialUrl(s.tiktok, 'tiktok.com');

    const items = [];
    if (s.address) items.push({ icon: ICONS.pin, label: 'The Studio', html: esc(s.address) });
    if (s.hours) items.push({ icon: ICONS.clock, label: 'Visiting', html: esc(s.hours) });
    if (s.email) items.push({ icon: ICONS.mail, label: 'Email', html: `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` });
    if (s.phone) {
      const tel = s.phone.replace(/[^+0-9]/g, '');
      items.push({ icon: ICONS.phone, label: 'Call', html: `<a href="tel:${esc(tel)}">${esc(s.phone)}</a>` });
    }
    if (waDirect) {
      items.push({
        icon: ICONS.whatsapp,
        label: 'WhatsApp',
        html: `<a href="${esc(waDirect)}" target="_blank" rel="noopener noreferrer">${esc(whatsappNumber || s.whatsapp)}</a>`,
      });
    }
    if (instagramUrl) {
      items.push({
        icon: ICONS.instagram,
        label: 'Instagram',
        html: `<a href="${esc(instagramUrl)}" target="_blank" rel="noopener noreferrer">@${esc(s.instagram)}</a>`,
      });
    }
    if (facebookUrl) {
      items.push({
        icon: ICONS.facebook,
        label: 'Facebook',
        html: `<a href="${esc(facebookUrl)}" target="_blank" rel="noopener noreferrer">Visit our Facebook page</a>`,
      });
    }
    if (tiktokUrl) {
      items.push({
        icon: ICONS.tiktok,
        label: 'TikTok',
        html: `<a href="${esc(tiktokUrl)}" target="_blank" rel="noopener noreferrer">Follow us on TikTok</a>`,
      });
    }
    if (groupUrl) {
      items.push({
        icon: ICONS.whatsappGroup,
        label: 'WhatsApp group',
        html: `<a href="${esc(groupUrl)}" target="_blank" rel="noopener noreferrer">Join our WhatsApp group</a>`,
      });
    }
    el.contactDetails.innerHTML = items
      .map((item) => `<li><span class="contact-icon">${item.icon}</span><div><span class="contact-label">${esc(item.label)}</span><p>${item.html}</p></div></li>`)
      .join('');

    const quick = [];
    if (waDirect) quick.push(`<a class="btn btn-outline" href="${esc(waDirect)}" target="_blank" rel="noopener noreferrer">${ICONS.whatsapp} WhatsApp</a>`);
    if (groupUrl) quick.push(`<a class="btn btn-outline" href="${esc(groupUrl)}" target="_blank" rel="noopener noreferrer">${ICONS.whatsappGroup} WhatsApp Group</a>`);
    if (instagramUrl) quick.push(`<a class="btn btn-outline" href="${esc(instagramUrl)}" target="_blank" rel="noopener noreferrer">${ICONS.instagram} Instagram</a>`);
    if (facebookUrl) quick.push(`<a class="btn btn-outline" href="${esc(facebookUrl)}" target="_blank" rel="noopener noreferrer">${ICONS.facebook} Facebook</a>`);
    if (tiktokUrl) quick.push(`<a class="btn btn-outline" href="${esc(tiktokUrl)}" target="_blank" rel="noopener noreferrer">${ICONS.tiktok} TikTok</a>`);
    if (s.email) quick.push(`<a class="btn btn-outline" href="mailto:${esc(s.email)}">${ICONS.mail} Email us</a>`);
    if (s.phone) {
      quick.push(`<a class="btn btn-outline" href="tel:${esc(s.phone.replace(/[^+0-9]/g, ''))}">${ICONS.phone} Call</a>`);
    }
    el.contactQuickLinks.innerHTML = quick.join('');
    el.contactQuickLinks.hidden = quick.length === 0;

    el.footerAddress.textContent = s.address || 'Karachi, Pakistan';
    el.footerHours.textContent = s.hours || 'to connect with me';

    const footerLines = [];
    if (s.phone) footerLines.push(`<a href="tel:${esc(s.phone.replace(/[^+0-9]/g, ''))}">${esc(s.phone)}</a>`);
    if (s.email) footerLines.push(`<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>`);
    if (waDirect) footerLines.push(`<a href="${esc(waDirect)}" target="_blank" rel="noopener noreferrer">WhatsApp ${esc(whatsappNumber)}</a>`);
    if (instagramUrl) footerLines.push(`<a href="${esc(instagramUrl)}" target="_blank" rel="noopener noreferrer">@${esc(s.instagram)}</a>`);
    el.footerContact.innerHTML = footerLines.join('');

    const social = [];
    if (waDirect) social.push(`<a href="${esc(waDirect)}" target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp" title="WhatsApp">${ICONS.whatsapp}</a>`);
    if (groupUrl) social.push(`<a href="${esc(groupUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Join our WhatsApp group" title="WhatsApp Group">${ICONS.whatsappGroup}</a>`);
    if (instagramUrl) social.push(`<a href="${esc(instagramUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Follow on Instagram" title="Instagram">${ICONS.instagram}</a>`);
    if (facebookUrl) social.push(`<a href="${esc(facebookUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Follow on Facebook" title="Facebook">${ICONS.facebook}</a>`);
    if (tiktokUrl) social.push(`<a href="${esc(tiktokUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Follow on TikTok" title="TikTok">${ICONS.tiktok}</a>`);
    if (s.email) social.push(`<a href="mailto:${esc(s.email)}" aria-label="Email the studio" title="Email">${ICONS.mail}</a>`);
    if (s.phone) social.push(`<a href="tel:${esc(s.phone.replace(/[^+0-9]/g, ''))}" aria-label="Call the studio" title="Call">${ICONS.phone}</a>`);
    el.footerSocial.innerHTML = social.join('');
    el.footerSocial.hidden = social.length === 0;

    if (waDirect) {
      el.floatingWhatsapp.href = waDirect;
      el.floatingWhatsapp.innerHTML = ICONS.whatsapp;
      el.floatingWhatsapp.hidden = false;
    } else {
      el.floatingWhatsapp.hidden = true;
      el.floatingWhatsapp.removeAttribute('href');
      el.floatingWhatsapp.innerHTML = '';
    }
  }

  /* ------------------------------------------------------------------ */
  /* Catalogue rendering                                                 */
  /* ------------------------------------------------------------------ */

  function renderCategories() {
    const validCategories = state.categories
      .filter((category) => category.count > 0)
      .map((category) => {
        const firstProduct = state.products.find((product) => product.category === category.name && product.images && product.images.length);
        return firstProduct ? { ...category, image: firstProduct.images[0] } : null;
      })
      .filter(Boolean);

    const section = $('#collections');
    if (!validCategories.length) {
      section.hidden = true;
      el.categoryGrid.innerHTML = '';
      return;
    }
    section.hidden = false;
    el.categoryGrid.innerHTML = validCategories
      .map(
        (category, index) => `
        <button class="category-card" type="button" data-category="${esc(category.name)}" style="--i:${index}" aria-label="Explore ${esc(category.name)}">
          <img src="${esc(safeImageUrl(category.image.url))}" alt="" loading="lazy" width="480" height="650">
          <span class="category-count">${category.count} ${category.count === 1 ? 'piece' : 'pieces'}</span>
          <span class="category-content">
            <h3>${esc(category.name)}</h3>
            ${category.description ? `<p>${esc(category.description)}</p>` : ''}
            <span class="category-link">Explore ${ICONS.arrow}</span>
          </span>
        </button>`
      )
      .join('');
  }

  function renderFilters() {
    const available = new Set(state.products.map((product) => product.category));
    if (state.activeCategory !== 'All' && !available.has(state.activeCategory)) state.activeCategory = 'All';

    const chips = [{ name: 'All', count: state.products.length }];
    for (const category of state.categories) {
      if (available.has(category.name)) chips.push({ name: category.name, count: category.count });
    }

    el.filterChips.innerHTML = chips
      .map(
        (chip) => `
        <button class="chip ${state.activeCategory === chip.name ? 'is-active' : ''}" type="button" data-filter="${esc(chip.name)}" aria-pressed="${state.activeCategory === chip.name}">
          ${esc(chip.name)} <span>${chip.count}</span>
        </button>`
      )
      .join('');
  }

  function getVisibleProducts() {
    const query = state.search.toLowerCase().split(/\s+/).filter(Boolean);
    let list = state.products.filter((product) => state.activeCategory === 'All' || product.category === state.activeCategory);
    if (query.length) {
      list = list.filter((product) => {
        const haystack = `${product.name} ${product.category} ${product.description} ${product.badge || ''}`.toLowerCase();
        return query.every((term) => haystack.includes(term));
      });
    }
    const sorted = [...list];
    if (state.sort === 'newest') sorted.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    if (state.sort === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    if (state.sort === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    return sorted;
  }

  function productCardHTML(product, index) {
    const image = product.images[0] || { url: '', alt: product.name };
    const picked = isPicked(product.id);
    return `
      <article class="product-card" style="--i:${Math.min(index, 9)}" data-id="${esc(product.id)}">
        <div class="product-media">
          <button class="product-img-btn" type="button" data-open-product="${esc(product.id)}" aria-label="View ${esc(product.name)}">
            <img src="${esc(safeImageUrl(image.url))}" alt="${esc(image.alt || product.name)}" width="900" height="1125" loading="lazy">
          </button>
          ${product.badge ? `<span class="badge ${badgeClass(product.badge)} product-badge">${esc(product.badge)}</span>` : ''}
          <button class="pick-btn ${picked ? 'is-picked' : ''}" type="button" data-toggle-pick="${esc(product.id)}" aria-pressed="${picked}" aria-label="${picked ? 'Remove' : 'Add'} ${esc(product.name)} ${picked ? 'from' : 'to'} My Picks">${ICONS.heart}</button>
          <button class="quick-view" type="button" data-open-product="${esc(product.id)}">View &amp; Order</button>
        </div>
        <div class="product-meta">
          <p class="product-cat">${esc(product.category)}</p>
          <h3 class="product-name"><button type="button" data-open-product="${esc(product.id)}">${esc(product.name)}</button></h3>
          <p class="product-price">${formatPKR(product.price)}${product.compareAtPrice ? ` <s>${formatPKR(product.compareAtPrice)}</s>` : ''}</p>
        </div>
      </article>`;
  }

  function renderProducts() {
    const visible = getVisibleProducts();
    el.productGrid.innerHTML = visible.map(productCardHTML).join('');
    const isEmpty = visible.length === 0 && state.loaded;
    el.shopEmpty.hidden = !isEmpty;
    el.productGrid.hidden = isEmpty;

    const total = state.products.length;
    if (!total) {
      el.resultCount.textContent = 'No pieces published yet';
    } else if (isEmpty) {
      el.resultCount.textContent = 'No pieces match your filters';
    } else if (state.activeCategory === 'All' && !state.search) {
      el.resultCount.textContent = `Showing all ${total} ${total === 1 ? 'piece' : 'pieces'}`;
    } else {
      el.resultCount.textContent = `Showing ${visible.length} of ${total} ${total === 1 ? 'piece' : 'pieces'}`;
    }
    const filtered = state.activeCategory !== 'All' || Boolean(state.search);
    el.clearFilters.hidden = !filtered;
  }

  function renderHeroPick() {
    const card = $('#heroFloatCard');
    if (!state.products.length) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    const featured = state.products.find((product) => product.featured) || state.products[0];
    const image = featured.images[0] || { url: '' };
    $('#heroFloatImg').src = safeImageUrl(image.url);
    $('#heroFloatImg').alt = '';
    $('#heroFloatName').textContent = featured.name;
    $('#heroFloatPrice').textContent = formatPKR(featured.price);
    card.dataset.productId = featured.id;
    card.setAttribute('aria-label', `View editor's pick: ${featured.name}`);
  }

  function renderCatalogueShell() {
    renderCategories();
    renderFilters();
    renderProducts();
    renderHeroPick();
  }

  function renderLoadError() {
    const help = STATIC_MODE
      ? 'Please check your internet connection, then try again.'
      : 'Please check that the local server is running, then try again.';
    const message = `
      <div class="empty-state" style="grid-column:1/-1">
        <span class="empty-spark" aria-hidden="true">✦</span>
        <h3>We couldn't load the collection</h3>
        <p>${help}</p>
        <button class="btn btn-dark" type="button" data-retry>Try again</button>
      </div>`;
    el.categoryGrid.innerHTML = '';
    $('#collections').hidden = true;
    el.filterChips.innerHTML = '';
    el.shopEmpty.hidden = true;
    el.productGrid.hidden = false;
    el.productGrid.innerHTML = message;
    el.resultCount.textContent = '';
    el.clearFilters.hidden = true;
    $('#heroFloatCard').hidden = true;
  }

  async function loadCatalog() {
    try {
      let data;
      if (STATIC_MODE && window.ZN_STATIC_CATALOG && typeof window.ZN_STATIC_CATALOG === 'object') {
        data = window.ZN_STATIC_CATALOG;
      } else {
        const catalogUrl = STATIC_MODE ? 'catalog.json' : '/api/catalog';
        const response = await fetch(catalogUrl, { headers: { Accept: 'application/json' }, cache: 'no-store' });
        if (!response.ok) throw new Error('Catalog request failed');
        data = await response.json();
      }

      state.products = Array.isArray(data.products) ? data.products : [];
      state.categories = Array.isArray(data.categories) ? data.categories : [];
      state.settings = data.settings && typeof data.settings === 'object' ? data.settings : {};
      state.reviews = Array.isArray(data.reviews) ? data.reviews : [];
      state.loaded = true;

      const validIds = new Set(state.products.map((product) => product.id));
      const cleaned = state.picks.filter((id) => validIds.has(id));
      if (cleaned.length !== state.picks.length) {
        state.picks = cleaned;
        savePicks();
      }

      applySettings();
      renderCatalogueShell();
      syncPicksUI();
      renderReviews();
    } catch (error) {
      console.error(error);
      state.loaded = true;
      renderLoadError();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Picks drawer                                                        */
  /* ------------------------------------------------------------------ */

  function renderPicksDrawer() {
    const picks = state.picks.map(getProduct).filter(Boolean);
    el.picksCount.textContent = String(picks.length);
    el.picksDrawerCount.textContent = String(picks.length);

    if (!picks.length) {
      el.picksList.innerHTML = `
        <div class="picks-empty">
          <span class="empty-spark" aria-hidden="true">✦</span>
          <h3>Your shortlist is empty</h3>
          <p>Tap the heart on any piece you love and it will wait for you here.</p>
          <button class="btn btn-dark" type="button" data-explore-from-picks>Explore the collection</button>
        </div>`;
      el.picksFooter.hidden = true;
      return;
    }

    el.picksFooter.hidden = false;
    el.picksList.innerHTML = picks
      .map((product) => {
        const image = product.images[0] || { url: '', alt: product.name };
        return `
          <div class="pick-item">
            <button class="pick-media" type="button" data-open-product="${esc(product.id)}" data-from-drawer="1" aria-label="View ${esc(product.name)}">
              <img src="${esc(safeImageUrl(image.url))}" alt="" width="80" height="100" loading="lazy">
            </button>
            <div>
              <p class="pick-cat">${esc(product.category)}</p>
              <button class="pick-name" type="button" data-open-product="${esc(product.id)}" data-from-drawer="1">${esc(product.name)}</button>
              <p class="pick-price">${formatPKR(product.price)}</p>
            </div>
            <button class="pick-remove" type="button" data-remove-pick="${esc(product.id)}" aria-label="Remove ${esc(product.name)} from My Picks">${ICONS.close}</button>
          </div>`;
      })
      .join('');
  }

  /* ------------------------------------------------------------------ */
  /* Contact form helpers                                                */
  /* ------------------------------------------------------------------ */

  function setContactMessage(text) {
    const field = $('#cfMessage');
    if (!field) return;
    field.value = text;
    field.dataset.auto = '1';
    field.classList.remove('invalid');
  }

  function scrollToContactAndFocus(focusSelector) {
    const contact = $('#contact');
    contact.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (focusSelector) {
      setTimeout(() => {
        const node = $(focusSelector);
        if (node) node.focus({ preventScroll: true });
      }, 520);
    }
  }

  function prefillInterest(interest) {
    const select = $('#cfInterest');
    if (!select) return;
    const option = Array.from(select.options).find((opt) => opt.value === interest);
    if (option) select.value = interest;
    clearEnquiryProduct({ keepMessage: true });
    scrollToContactAndFocus('#cfName');
  }

  function ensureProductInterestOption() {
    const select = $('#cfInterest');
    if (!select) return null;
    let option = Array.from(select.options).find((opt) => opt.value === 'Product enquiry');
    if (!option) {
      option = document.createElement('option');
      option.value = 'Product enquiry';
      option.textContent = 'Product enquiry';
      select.appendChild(option);
    }
    return select;
  }

  function orderSummary(product, quantity = 1) {
    const unit = Math.max(0, Number(product.price) || 0);
    const qty = clampQty(quantity);
    return { unit, quantity: qty, total: unit * qty };
  }

  function orderMessage(product, quantity = 1) {
    const { unit, quantity: qty, total } = orderSummary(product, quantity);
    return [
      `I'd like to order the ${product.name}${product.sku ? ` (${product.sku})` : ''}.`,
      `Quantity: ${qty}`,
      `Price per piece: ${formatPKR(unit)}`,
      `Total price: ${formatPKR(total)}`,
      '',
      'Please confirm availability, sizing and delivery details.',
    ].join('\n');
  }

  // WhatsApp click-to-chat links can only carry text, not attachments.
  // So when ordering on WhatsApp we prepare the product photo for the client:
  // it is copied to the clipboard (where the browser allows) and saved to Downloads,
  // ready to paste/attach in the WhatsApp chat before sending.
  let whatsappPhotoBusy = false;

  function whatsappPhotoInfo(product) {
    const url = safeImageUrl(product && product.images && product.images[0] && product.images[0].url);
    if (!url) return null;
    const match = url.match(/\.(jpe?g|png|webp|avif)$/i);
    const ext = (match ? match[1] : 'jpg').toLowerCase().replace('jpeg', 'jpg');
    const base = String(product.sku || product.id || 'piece').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'piece';
    return { url, filename: `Sang-e-Noor-${base}.${ext}` };
  }

  function resetWhatsAppNote() {
    const note = $('#pmWhatsAppNote');
    if (note) {
      note.hidden = true;
      note.textContent = '';
    }
  }

  function showWhatsAppNote(copied, downloaded) {
    const note = $('#pmWhatsAppNote');
    if (!note) return;
    if (copied) {
      note.textContent = `Product photo copied — press Ctrl+V in the WhatsApp chat to attach it before sending.${downloaded ? ' A backup copy was saved to your Downloads folder.' : ''}`;
    } else if (downloaded) {
      note.textContent = 'Product photo saved to your Downloads folder — attach it in WhatsApp (paperclip icon) before sending.';
    } else {
      note.textContent = 'Attach the product photo in WhatsApp before sending your order.';
    }
    note.hidden = false;
  }

  function savePhotoToDownloads(blob, filename) {
    try {
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 5000);
      return true;
    } catch {
      return false;
    }
  }

  function dataUrlToBlob(dataUrl) {
    try {
      const match = /^data:([^;,]+)?(?:;base64)?,(.*)$/s.exec(String(dataUrl || ''));
      if (!match) return null;
      const mime = match[1] || 'image/jpeg';
      const binary = atob(match[2].replace(/\s+/g, ''));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    } catch {
      return null;
    }
  }

  function fileExtensionForMime(mime) {
    const type = String(mime || '').toLowerCase();
    if (type.includes('png')) return 'png';
    if (type.includes('webp')) return 'webp';
    if (type.includes('avif')) return 'avif';
    return 'jpg';
  }

  function saveDataUrlPhoto(dataUrl, baseName) {
    const blob = dataUrlToBlob(dataUrl);
    if (!blob) return false;
    return savePhotoToDownloads(blob, `${baseName}.${fileExtensionForMime(blob.type)}`);
  }

  // Opens a WhatsApp chat draft in a new tab (used by the static GitHub Pages
  // build, where there is no Node server to save forms or uploads).
  function openWhatsAppDraft(text) {
    const href = waLink(text);
    if (!href) return false;
    const win = window.open(href, '_blank');
    if (win) {
      try { win.opener = null; } catch { /* ignore */ }
      return true;
    }
    return false;
  }

  function setFormSuccess(node, title, text) {
    if (!node) return;
    const strong = $('strong', node);
    const detail = $('p', node);
    if (strong) strong.textContent = title;
    if (detail) detail.textContent = text;
  }

  async function copyPhotoToClipboard(blob) {
    try {
      if (!window.isSecureContext || !navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof window.ClipboardItem !== 'function') return false;
      // Clipboard images are most reliably accepted as PNG.
      let png = blob;
      if (blob.type !== 'image/png') {
        const bitmap = await createImageBitmap(blob);
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        if (bitmap.close) bitmap.close();
        png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!png) return false;
      }
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': png })]);
      return true;
    } catch {
      return false;
    }
  }

  async function handleWhatsAppOrderClick(event) {
    // Let modified clicks, middle clicks and sold-out pieces follow normal link behaviour.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.currentTarget;
    const product = getProduct(state.modalProductId);
    if (!product || product.status === 'sold-out') return;
    const photo = whatsappPhotoInfo(product);
    const href = link.href || link.getAttribute('href') || '';
    if (!photo || !/^https:\/\/wa\.me\//.test(href)) return;
    event.preventDefault();
    if (whatsappPhotoBusy) return;
    whatsappPhotoBusy = true;
    link.classList.add('is-preparing');
    link.setAttribute('aria-busy', 'true');
    let copied = false;
    let downloaded = false;
    try {
      const response = await fetch(photo.url, { cache: 'force-cache' });
      if (response.ok) {
        const blob = await response.blob();
        if (blob && blob.size > 0) {
          copied = await copyPhotoToClipboard(blob);
          downloaded = savePhotoToDownloads(blob, photo.filename);
        }
      }
    } catch {
      /* The WhatsApp chat still opens even if the photo could not be prepared. */
    } finally {
      // Open WhatsApp only after the photo is ready, so the chat never opens without it by mistake.
      const win = window.open(href, '_blank');
      if (win) {
        try { win.opener = null; } catch { /* ignore */ }
      } else {
        window.location.href = href;
      }
      showWhatsAppNote(copied, downloaded);
      link.classList.remove('is-preparing');
      link.removeAttribute('aria-busy');
      whatsappPhotoBusy = false;
    }
  }

  function setEnquiryProduct(product, quantity = 1) {
    const { quantity: qty, total } = orderSummary(product, quantity);
    state.enquiryProduct = product;
    state.enquiryQuantity = qty;
    el.productInterest.hidden = false;
    $('#productInterestImg').src = safeImageUrl(product.images[0] && product.images[0].url);
    $('#productInterestImg').alt = '';
    $('#productInterestName').textContent = `${product.name} × ${qty} — ${formatPKR(total)}`;
    const select = ensureProductInterestOption();
    if (select) select.value = 'Product enquiry';
    el.contactSuccess.hidden = true;
    el.contactError.hidden = true;
  }

  function clearEnquiryProduct({ keepMessage = false } = {}) {
    state.enquiryProduct = null;
    state.enquiryQuantity = 1;
    el.productInterest.hidden = true;
    const nameNode = $('#productInterestName');
    if (nameNode) nameNode.textContent = '';
    const select = $('#cfInterest');
    if (select && select.value === 'Product enquiry') select.value = 'General enquiry';
    if (!keepMessage) {
      const message = $('#cfMessage');
      if (message && message.dataset.auto === '1') {
        message.value = '';
        delete message.dataset.auto;
      }
    }
  }

  function enquireAboutProduct(product, quantity = 1) {
    const { quantity: qty } = orderSummary(product, quantity);
    setEnquiryProduct(product, qty);
    setContactMessage(orderMessage(product, qty));
    scrollToContactAndFocus('#cfMessage');
  }

  function enquireAboutPicks() {
    const picks = state.picks.map(getProduct).filter(Boolean);
    if (!picks.length) return;
    closeDrawer(state.activeDrawer, { restoreFocus: false });
    clearEnquiryProduct({ keepMessage: true });
    const select = ensureProductInterestOption();
    if (select) select.value = 'Product enquiry';
    const lines = picks.map((product) => `• ${product.name} — ${formatPKR(product.price)}${product.sku ? ` (${product.sku})` : ''}`);
    setContactMessage(`I'm interested in these pieces from My Picks:\n${lines.join('\n')}\n\nPlease share availability, sizing and delivery details.`);
    el.contactSuccess.hidden = true;
    el.contactError.hidden = true;
    scrollToContactAndFocus('#cfMessage');
  }

  function showContactError(message) {
    el.contactError.textContent = message;
    el.contactError.hidden = false;
  }

  async function submitContactForm(event) {
    event.preventDefault();
    el.contactError.hidden = true;
    el.contactSuccess.hidden = true;

    const nameField = $('#cfName');
    const phoneField = $('#cfPhone');
    const emailField = $('#cfEmail');
    const messageField = $('#cfMessage');
    const interestField = $('#cfInterest');

    const name = nameField.value.trim();
    const phone = phoneField.value.trim();
    const email = emailField.value.trim();
    const message = messageField.value.trim();
    const interest = interestField.value;
    const invalid = [];

    [nameField, phoneField, emailField, messageField].forEach((field) => field.classList.remove('invalid'));

    if (name.length < 2) invalid.push([nameField, 'Please enter your full name.']);
    if (!phone && !email) invalid.push([phoneField, 'Please add a phone number or email so we can reply.']);
    if (phone && !/^[+0-9()\s-]{7,30}$/.test(phone)) invalid.push([phoneField, 'Please enter a valid phone number.']);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) invalid.push([emailField, 'Please enter a valid email address.']);
    if (message.length < 5) invalid.push([messageField, 'Please tell us a little about your enquiry.']);

    if (invalid.length) {
      invalid.forEach(([field]) => field.classList.add('invalid'));
      showContactError(invalid[0][1]);
      invalid[0][0].focus();
      return;
    }

    const payload = {
      name,
      phone,
      email,
      interest,
      message,
      productId: interest === 'Product enquiry' && state.enquiryProduct ? state.enquiryProduct.id : '',
    };

    if (STATIC_MODE) {
      const lines = [
        'Hello Sang e Noor!',
        "I'd like to make an enquiry.",
        `Name: ${name}`,
        phone ? `Phone: ${phone}` : '',
        email ? `Email: ${email}` : '',
        interest ? `Interested in: ${interest}` : '',
        state.enquiryProduct ? `Piece: ${state.enquiryProduct.name} (${formatPKR(state.enquiryProduct.price)})` : '',
        `Message: ${message}`,
      ].filter(Boolean);
      if (!openWhatsAppDraft(lines.join('\n'))) {
        showContactError('We could not open WhatsApp. Please allow pop-ups for this page, or message us directly on WhatsApp.');
        return;
      }
      el.contactForm.reset();
      state.enquiryProduct = null;
      el.productInterest.hidden = true;
      delete messageField.dataset.auto;
      setFormSuccess(el.contactSuccess, 'WhatsApp is opening with your enquiry.', 'Tap Send in the WhatsApp chat to reach our studio. If the chat did not open, message us directly on WhatsApp or Instagram.');
      el.contactSuccess.hidden = false;
      showToast('Opening WhatsApp with your enquiry…');
      el.contactSuccess.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    const label = $('.btn-label', el.contactSubmit);
    const originalLabel = label.textContent;
    label.textContent = 'Sending…';
    el.contactSubmit.classList.add('is-loading');
    el.contactSubmit.disabled = true;

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');

      el.contactForm.reset();
      state.enquiryProduct = null;
      el.productInterest.hidden = true;
      delete messageField.dataset.auto;
      el.contactSuccess.hidden = false;
      showToast('Enquiry sent — thank you!');
      el.contactSuccess.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (error) {
      showContactError(error.message || 'We could not send your enquiry. Please try again or reach us on WhatsApp.');
    } finally {
      label.textContent = originalLabel;
      el.contactSubmit.classList.remove('is-loading');
      el.contactSubmit.disabled = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Client reviews                                                      */
  /* ------------------------------------------------------------------ */

  const reviewDateFormatter = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const RATING_CAPTIONS = {
    1: '1 out of 5 — Needs improvement',
    2: '2 out of 5 — Could be better',
    3: '3 out of 5 — It is okay',
    4: '4 out of 5 — Really good',
    5: '5 out of 5 — Loved it',
  };

  function formatReviewDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : reviewDateFormatter.format(date);
  }

  function starsHTML(rating) {
    const rounded = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    let out = '';
    for (let star = 1; star <= 5; star += 1) {
      out += `<span class="${star <= rounded ? 'is-on' : ''}">★</span>`;
    }
    return out;
  }

  function reviewCardHTML(review) {
    const rating = Math.max(1, Math.min(5, Math.round(Number(review.rating) || 5)));
    const name = String(review.name || 'Sang e Noor client');
    const initial = name.trim().charAt(0).toUpperCase() || 'S';
    const city = String(review.city || '').trim();
    const date = formatReviewDate(review.createdAt);
    const image = safeImageUrl(review.image);
    const meta = [city, date].filter(Boolean).join(' · ');

    return `
      <article class="review-card${image ? ' has-photo' : ''}">
        <div class="review-card-body">
          <div class="review-card-top">
            <span class="review-stars" role="img" aria-label="Rated ${rating} out of 5 stars">${starsHTML(rating)}</span>
            <span class="review-rating-label">${rating}.0</span>
          </div>
          <p class="review-text">${esc(review.text || '')}</p>
          <footer class="review-author">
            <span class="review-avatar" aria-hidden="true">${esc(initial)}</span>
            <span class="review-author-meta">
              <strong>${esc(name)}</strong>
              ${meta ? `<small>${esc(meta)}</small>` : ''}
            </span>
          </footer>
        </div>
        ${image ? `<figure class="review-photo"><img src="${esc(image)}" alt="Photo shared by ${esc(name)}" width="220" height="260" loading="lazy"></figure>` : ''}
      </article>`;
  }

  function renderReviews() {
    if (!el.reviewsList) return;
    const reviews = state.reviews;
    const total = reviews.length;

    el.reviewsEmpty.hidden = total > 0;
    el.reviewsSummary.hidden = total === 0;

    if (!total) {
      el.reviewsSummary.innerHTML = '';
      el.reviewsList.innerHTML = '';
      el.reviewsMore.hidden = true;
      return;
    }

    const average = reviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / total;
    const averageLabel = average.toFixed(1);
    const bars = [5, 4, 3, 2, 1]
      .map((star) => {
        const count = reviews.filter((review) => Math.round(Number(review.rating) || 0) === star).length;
        const width = Math.round((count / total) * 100);
        return `
          <div class="review-bar-row">
            <span class="review-bar-star">${star} ★</span>
            <span class="review-bar"><i style="width:${width}%"></i></span>
            <small>${count}</small>
          </div>`;
      })
      .join('');

    el.reviewsSummary.innerHTML = `
      <div class="reviews-score">
        <strong>${esc(averageLabel)}</strong>
        <div class="reviews-score-meta">
          <span class="review-stars" role="img" aria-label="Average rating ${esc(averageLabel)} out of 5 stars">${starsHTML(average)}</span>
          <p>Based on ${total} client ${total === 1 ? 'review' : 'reviews'}</p>
        </div>
      </div>
      <div class="reviews-bars" aria-hidden="true">${bars}</div>`;

    el.reviewsList.innerHTML = reviews.slice(0, state.reviewsShown).map(reviewCardHTML).join('');
    const remaining = total - state.reviewsShown;
    el.reviewsMore.hidden = remaining <= 0;
    el.reviewsMore.textContent = `Show more reviews (${Math.max(0, remaining)})`;
  }

  function updateRatingUI() {
    const rating = Math.max(1, Math.min(5, Math.round(Number(state.reviewRating) || 5)));
    state.reviewRating = rating;
    if (!el.ratingPicker) return;
    $$('.rating-star', el.ratingPicker).forEach((star) => {
      const value = Number(star.dataset.rating);
      const active = value <= rating;
      star.classList.toggle('is-active', active);
      star.setAttribute('aria-checked', value === rating ? 'true' : 'false');
      star.tabIndex = value === rating ? 0 : -1;
    });
    if (el.ratingCaption) el.ratingCaption.textContent = RATING_CAPTIONS[rating];
  }

  function showReviewError(message) {
    el.reviewError.textContent = message;
    el.reviewError.hidden = false;
    el.reviewSuccess.hidden = true;
  }

  async function submitReviewForm(event) {
    event.preventDefault();
    el.reviewError.hidden = true;
    el.reviewSuccess.hidden = true;

    const nameField = $('#rvName');
    const cityField = $('#rvCity');
    const textField = $('#rvText');
    const name = nameField.value.trim();
    const city = cityField.value.trim();
    const text = textField.value.trim();
    const rating = Math.max(1, Math.min(5, Math.round(Number(state.reviewRating) || 5)));
    const picker = state.reviewPicker;
    const invalid = [];

    [nameField, cityField, textField].forEach((field) => field.classList.remove('invalid'));

    if (name.length < 2) invalid.push([nameField, 'Please enter your name (at least 2 characters).']);
    if (text.length < 10) invalid.push([textField, 'Please write a few words about your experience (at least 10 characters).']);

    if (invalid.length) {
      invalid.forEach(([field]) => field.classList.add('invalid'));
      showReviewError(invalid[0][1]);
      invalid[0][0].focus();
      return;
    }

    if (picker && picker.isBusy()) {
      showReviewError('Your photo is still being prepared — please wait a moment, then post your review.');
      return;
    }

    if (STATIC_MODE) {
      const photoData = picker ? picker.get() : '';
      const lines = [
        'Hello Sang e Noor!',
        "I'd like to share a review.",
        `Rating: ${rating} / 5`,
        `Name: ${name}`,
        city ? `City: ${city}` : '',
        `Review: ${text}`,
        photoData ? 'I will attach my photo in this chat.' : '',
      ].filter(Boolean);
      if (!openWhatsAppDraft(lines.join('\n'))) {
        showReviewError('We could not open WhatsApp. Please allow pop-ups for this page, or message us directly on WhatsApp.');
        return;
      }
      const savedPhoto = photoData ? saveDataUrlPhoto(photoData, `Sang-e-Noor-Review-${name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'Client'}`) : false;
      el.reviewForm.reset();
      state.reviewRating = 5;
      updateRatingUI();
      if (picker) picker.clear();
      el.reviewError.hidden = true;
      setFormSuccess(
        el.reviewSuccess,
        'WhatsApp is opening with your review.',
        savedPhoto
          ? 'Your photo was saved to Downloads — attach it in the WhatsApp chat, then tap Send to share your review with our studio.'
          : 'Tap Send in the WhatsApp chat to share your review with our studio.'
      );
      el.reviewSuccess.hidden = false;
      showToast('Opening WhatsApp to share your review…');
      el.reviewSuccess.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    const label = $('.btn-label', el.reviewSubmit);
    const originalLabel = label.textContent;
    label.textContent = 'Posting…';
    el.reviewSubmit.classList.add('is-loading');
    el.reviewSubmit.disabled = true;

    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name, city, rating, text, image: picker ? picker.get() : '' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');

      el.reviewForm.reset();
      state.reviewRating = 5;
      updateRatingUI();
      if (picker) picker.clear();

      if (data.review && data.review.id) {
        state.reviews = [data.review, ...state.reviews.filter((review) => review.id !== data.review.id)];
        state.reviewsShown = Math.max(3, Math.min(state.reviews.length, state.reviewsShown + 1));
        renderReviews();
      }

      el.reviewError.hidden = true;
      el.reviewSuccess.hidden = false;
      showToast('Review posted — thank you!');
      el.reviewSuccess.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (error) {
      showReviewError(error.message || 'We could not post your review. Please try again.');
    } finally {
      label.textContent = originalLabel;
      el.reviewSubmit.classList.remove('is-loading');
      el.reviewSubmit.disabled = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Image upload helpers (reviews + custom requests)                    */
  /* ------------------------------------------------------------------ */

  const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  const IMAGE_EXT_RE = /\.(jpe?g|png|webp|avif)$/i;
  const MAX_IMAGE_INPUT_BYTES = 8 * 1024 * 1024;
  const MAX_CUSTOM_PHOTOS = 6;

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('We could not read that photo. Please try again.'));
      reader.readAsDataURL(file);
    });
  }

  function loadImageFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('That file does not seem to be a readable photo. Please choose a JPG, PNG, WebP or AVIF image.'));
      };
      image.src = url;
    });
  }

  async function prepareImageUpload(file) {
    if (!file) throw new Error('Please choose a photo to upload.');
    const typeOk = IMAGE_TYPES.includes(file.type);
    const extOk = IMAGE_EXT_RE.test(file.name || '');
    if (!typeOk && !extOk) throw new Error('Only JPG, PNG, WebP or AVIF photos can be uploaded.');
    if (file.size > MAX_IMAGE_INPUT_BYTES) throw new Error('The photo must be smaller than 8 MB. Please choose a smaller image.');

    if (file.size <= 450 * 1024) {
      const direct = await readFileAsDataURL(file);
      if (/^data:image\/(jpeg|png|webp|avif);base64,/i.test(direct)) return direct;
    }

    // Resize and compress larger photos in the browser so uploads stay quick and well within limits.
    const image = await loadImageFile(file);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error('That file does not seem to be a readable photo. Please choose another image.');

    const maxSide = 1500;
    const scale = Math.min(1, maxSide / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not prepare that photo. Please try another one.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const output = canvas.toDataURL('image/jpeg', 0.84);
    if (output.length > 6.4 * 1024 * 1024) throw new Error('That photo is still too large. Please choose a smaller image.');
    return output;
  }

  function createImagePicker(options) {
    const input = $(options.input);
    const box = $(options.box);
    const preview = $(options.preview);
    const previewImg = $(options.previewImg);
    const fileName = $(options.fileName);
    const removeBtn = $(options.remove);
    const label = $(options.label);
    const defaultLabel = label ? label.textContent : '';
    const holder = { data: '', name: '', busy: false };

    const sync = () => {
      const hasImage = Boolean(holder.data);
      preview.hidden = !hasImage;
      box.classList.toggle('has-image', hasImage);
      if (hasImage) {
        previewImg.src = holder.data;
        fileName.textContent = holder.name;
      } else {
        previewImg.removeAttribute('src');
        fileName.textContent = '';
      }
    };

    const handle = async (file) => {
      if (!file) return;
      holder.busy = true;
      box.classList.add('is-loading');
      if (label) label.textContent = 'Preparing photo…';
      try {
        const data = await prepareImageUpload(file);
        holder.data = data;
        holder.name = file.name || 'photo.jpg';
        sync();
        if (options.onReady) options.onReady();
      } catch (error) {
        if (options.onError) options.onError(error && error.message ? error.message : 'We could not prepare that photo. Please try another one.');
      } finally {
        holder.busy = false;
        box.classList.remove('is-loading');
        if (label) label.textContent = defaultLabel;
        input.value = '';
      }
    };

    const clear = () => {
      holder.data = '';
      holder.name = '';
      sync();
    };

    input.addEventListener('change', () => handle(input.files && input.files[0]));
    removeBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      clear();
      if (options.onRemove) options.onRemove();
    });
    ['dragenter', 'dragover'].forEach((type) => {
      box.addEventListener(type, (event) => {
        event.preventDefault();
        box.classList.add('is-dragging');
      });
    });
    ['dragleave', 'dragend'].forEach((type) => {
      box.addEventListener(type, () => box.classList.remove('is-dragging'));
    });
    box.addEventListener('drop', (event) => {
      event.preventDefault();
      box.classList.remove('is-dragging');
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) handle(file);
    });

    sync();
    return { get: () => holder.data, getName: () => holder.name, clear, isBusy: () => holder.busy };
  }

  function createMultiImagePicker(options) {
    const input = $(options.input);
    const box = $(options.box);
    const previews = $(options.previews);
    const label = $(options.label);
    const hint = $(options.hint);
    const maxFiles = options.maxFiles || MAX_CUSTOM_PHOTOS;
    const defaultLabel = label ? label.textContent : '';
    const defaultHint = hint ? hint.textContent : '';
    const items = [];
    let busy = false;

    const sync = () => {
      const count = items.length;
      previews.hidden = count === 0;
      box.classList.toggle('has-image', count > 0);
      previews.innerHTML = items
        .map(
          (item, index) => `
            <div class="upload-preview">
              <img src="${item.data}" alt="Reference photo ${index + 1} preview" width="62" height="62">
              <div class="upload-preview-info">
                <strong>Reference photo ${index + 1}</strong>
                <span title="${esc(item.name)}">${esc(item.name)}</span>
              </div>
              <button class="upload-remove" type="button" data-remove-photo="${index}" aria-label="Remove reference photo ${index + 1}">×</button>
            </div>`
        )
        .join('');
      if (label) {
        if (count === 0) label.textContent = defaultLabel;
        else if (count >= maxFiles) label.textContent = `All ${maxFiles} photos added`;
        else label.textContent = 'Add more photos';
      }
      if (hint) {
        if (count === 0) hint.textContent = defaultHint;
        else if (count >= maxFiles) hint.textContent = `Maximum ${maxFiles} photos selected — remove one to add another`;
        else hint.textContent = `${count} of ${maxFiles} photos selected — choose more or drag & drop`;
      }
    };

    const handle = async (fileList) => {
      const incoming = Array.from(fileList || []);
      if (!incoming.length) return;
      const room = maxFiles - items.length;
      if (room <= 0) {
        input.value = '';
        if (options.onError) options.onError(`You can add up to ${maxFiles} photos. Remove one first to add another.`);
        return;
      }
      const accepted = incoming.slice(0, room);
      const skipped = incoming.length - accepted.length;
      busy = true;
      box.classList.add('is-loading');
      if (label) label.textContent = accepted.length > 1 ? 'Preparing photos…' : 'Preparing photo…';
      let added = 0;
      let problem = '';
      try {
        for (const file of accepted) {
          try {
            const data = await prepareImageUpload(file);
            items.push({ data, name: file.name || `photo-${items.length + 1}.jpg` });
            added += 1;
          } catch (error) {
            if (!problem) problem = error && error.message ? error.message : 'We could not prepare that photo. Please try another one.';
          }
        }
      } finally {
        busy = false;
        box.classList.remove('is-loading');
        input.value = '';
        sync();
        if (added > 0 && options.onReady) options.onReady();
        if (!problem && skipped > 0) {
          problem = `You can add up to ${maxFiles} photos — ${skipped} extra ${skipped === 1 ? 'file was' : 'files were'} skipped.`;
        }
        if (problem && options.onError) options.onError(problem);
      }
    };

    const clear = () => {
      items.length = 0;
      sync();
    };

    input.addEventListener('change', () => handle(input.files));
    previews.addEventListener('click', (event) => {
      const button = event.target instanceof Element ? event.target.closest('[data-remove-photo]') : null;
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      const index = Number(button.getAttribute('data-remove-photo'));
      if (!Number.isInteger(index) || index < 0 || index >= items.length) return;
      items.splice(index, 1);
      sync();
      if (options.onRemove) options.onRemove();
    });
    ['dragenter', 'dragover'].forEach((type) => {
      box.addEventListener(type, (event) => {
        event.preventDefault();
        box.classList.add('is-dragging');
      });
    });
    ['dragleave', 'dragend'].forEach((type) => {
      box.addEventListener(type, () => box.classList.remove('is-dragging'));
    });
    box.addEventListener('drop', (event) => {
      event.preventDefault();
      box.classList.remove('is-dragging');
      if (busy) return;
      const files = event.dataTransfer && event.dataTransfer.files;
      if (files && files.length) handle(files);
    });

    sync();
    return {
      get: () => items.map((item) => item.data),
      count: () => items.length,
      clear,
      isBusy: () => busy,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Custom piece request                                                */
  /* ------------------------------------------------------------------ */

  const CUSTOM_OTHER_SELECTS = [
    { select: '#crPieceType', box: '#crPieceTypeOtherBox', input: '#crPieceTypeOther' },
    { select: '#crStyle', box: '#crStyleOtherBox', input: '#crStyleOther' },
    { select: '#crOccasion', box: '#crOccasionOtherBox', input: '#crOccasionOther' },
  ];

  const isOtherChoice = (value) => {
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === 'other' || normalized === 'something else';
  };

  function syncCustomOther(selectSelector, { focus = false } = {}) {
    const meta = CUSTOM_OTHER_SELECTS.find((item) => item.select === selectSelector);
    if (!meta) return false;
    const select = $(meta.select);
    const box = $(meta.box);
    const input = $(meta.input);
    if (!select || !box || !input) return false;
    const show = isOtherChoice(select.value);
    box.hidden = !show;
    input.disabled = !show;
    if (!show) {
      input.value = '';
      input.classList.remove('invalid');
    } else if (focus) {
      input.focus();
    }
    return show;
  }

  function resetCustomOtherFields() {
    CUSTOM_OTHER_SELECTS.forEach((meta) => syncCustomOther(meta.select));
  }

  function showCustomError(message) {
    el.customError.textContent = message;
    el.customError.hidden = false;
    el.customSuccess.hidden = true;
  }

  async function submitCustomForm(event) {
    event.preventDefault();
    el.customError.hidden = true;
    el.customSuccess.hidden = true;
    CUSTOM_OTHER_SELECTS.forEach((meta) => syncCustomOther(meta.select));

    const nameField = $('#crName');
    const phoneField = $('#crPhone');
    const emailField = $('#crEmail');
    const typeField = $('#crPieceType');
    const styleField = $('#crStyle');
    const occasionField = $('#crOccasion');
    const typeOtherField = $('#crPieceTypeOther');
    const styleOtherField = $('#crStyleOther');
    const occasionOtherField = $('#crOccasionOther');
    const detailsField = $('#crDetails');
    const fields = [
      nameField, phoneField, emailField, typeField, styleField, occasionField,
      typeOtherField, styleOtherField, occasionOtherField, detailsField,
      $('#crNeededBy'), $('#crSize'), $('#crEngraving'),
    ];

    const name = nameField.value.trim();
    const phone = phoneField.value.trim();
    const email = emailField.value.trim();
    const rawType = typeField.value;
    const rawStyle = styleField.value;
    const rawOccasion = occasionField.value;
    const typeIsOther = isOtherChoice(rawType);
    const styleIsOther = isOtherChoice(rawStyle);
    const occasionIsOther = isOtherChoice(rawOccasion);
    const pieceTypeOther = typeIsOther ? typeOtherField.value.trim() : '';
    const styleOther = styleIsOther ? styleOtherField.value.trim() : '';
    const occasionOther = occasionIsOther ? occasionOtherField.value.trim() : '';
    const pieceType = typeIsOther ? pieceTypeOther : rawType;
    const style = styleIsOther ? styleOther : rawStyle;
    const occasion = occasionIsOther ? occasionOther : rawOccasion;
    const details = detailsField.value.trim();
    const picker = state.customPicker;
    const invalid = [];

    fields.forEach((field) => field.classList.remove('invalid'));

    if (name.length < 2) invalid.push([nameField, 'Please enter your full name.']);
    if (!phone && !email) invalid.push([phoneField, 'Please add a phone number or email so the studio can reply.']);
    if (phone && !/^[+0-9()\s-]{7,30}$/.test(phone)) invalid.push([phoneField, 'Please enter a valid phone number.']);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) invalid.push([emailField, 'Please enter a valid email address.']);
    if (rawType.length < 2) invalid.push([typeField, 'Please choose the type of jewellery you want made.']);
    else if (typeIsOther && pieceTypeOther.length < 2) invalid.push([typeOtherField, 'Please type the jewellery type you want (at least 2 characters).']);
    if (styleIsOther && styleOther.length < 2) invalid.push([styleOtherField, 'Please type the design style you want (at least 2 characters).']);
    if (occasionIsOther && occasionOther.length < 2) invalid.push([occasionOtherField, 'Please type the occasion you have in mind (at least 2 characters).']);
    if (details.length < 10) invalid.push([detailsField, 'Please describe the piece you have in mind (at least 10 characters).']);

    if (invalid.length) {
      invalid.forEach(([field]) => field.classList.add('invalid'));
      showCustomError(invalid[0][1]);
      invalid[0][0].focus();
      return;
    }

    if (picker && picker.isBusy()) {
      showCustomError('Your photos are still being prepared — please wait a moment, then send your request.');
      return;
    }
    const photos = picker ? picker.get() : [];
    if (!photos.length) {
      $('#crUploadBox').classList.add('is-missing');
      showCustomError('Please upload a photo of the jewellery you want made — you can add more than one. It helps our studio understand your idea.');
      $('#crUploadTrigger').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    $('#crUploadBox').classList.remove('is-missing');

    const payload = {
      name,
      phone,
      email,
      pieceType,
      style,
      occasion,
      neededBy: $('#crNeededBy').value.trim(),
      size: $('#crSize').value.trim(),
      engraving: $('#crEngraving').value.trim(),
      details,
      images: photos,
    };

    if (STATIC_MODE) {
      const lines = [
        'Hello Sang e Noor!',
        "I'd like a custom piece made.",
        `Name: ${name}`,
        phone ? `Phone: ${phone}` : '',
        email ? `Email: ${email}` : '',
        `Jewellery type: ${pieceType}`,
        style ? `Design style: ${style}` : '',
        occasion ? `Occasion: ${occasion}` : '',
        payload.neededBy ? `Needed by: ${payload.neededBy}` : '',
        payload.size ? `Size / measurements: ${payload.size}` : '',
        payload.engraving ? `Engraving: ${payload.engraving}` : '',
        `Details: ${details}`,
        `Reference photos: ${photos.length} (I will attach them in this chat)`,
      ].filter(Boolean);
      if (!openWhatsAppDraft(lines.join('\n'))) {
        showCustomError('We could not open WhatsApp. Please allow pop-ups for this page, or message us directly on WhatsApp.');
        return;
      }
      let savedPhotos = 0;
      photos.forEach((photo, index) => {
        if (saveDataUrlPhoto(photo, `Sang-e-Noor-Custom-Reference-${index + 1}`)) savedPhotos += 1;
      });
      el.customForm.reset();
      $$('.invalid', el.customForm).forEach((node) => node.classList.remove('invalid'));
      resetCustomOtherFields();
      picker.clear();
      el.customError.hidden = true;
      setFormSuccess(
        el.customSuccess,
        'WhatsApp is opening with your custom piece request.',
        savedPhotos
          ? 'Your reference photo(s) were saved to Downloads. Attach them in the WhatsApp chat, then tap Send to reach our studio.'
          : 'Tap Send in the WhatsApp chat, and attach your reference photo(s) with the paperclip icon before sending.'
      );
      el.customSuccess.hidden = false;
      showToast('Opening WhatsApp with your custom piece request…');
      el.customSuccess.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    const label = $('.btn-label', el.customSubmit);
    const originalLabel = label.textContent;
    label.textContent = 'Sending request…';
    el.customSubmit.classList.add('is-loading');
    el.customSubmit.disabled = true;

    try {
      const response = await fetch('/api/custom-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');

      el.customForm.reset();
      $$('.invalid', el.customForm).forEach((node) => node.classList.remove('invalid'));
      resetCustomOtherFields();
      picker.clear();
      el.customError.hidden = true;
      el.customSuccess.hidden = false;
      showToast('Custom piece request sent — thank you!');
      el.customSuccess.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (error) {
      showCustomError(error.message || 'We could not send your request. Please try again.');
    } finally {
      label.textContent = originalLabel;
      el.customSubmit.classList.remove('is-loading');
      el.customSubmit.disabled = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Product modal                                                       */
  /* ------------------------------------------------------------------ */

  function renderProductModal(product) {
    const images = (product.images && product.images.length ? product.images : [{ url: '', alt: product.name }]).map((image) => ({
      url: safeImageUrl(image && image.url),
      alt: (image && image.alt) || product.name,
    }));
    const index = Math.min(Math.max(state.modalImageIndex, 0), images.length - 1);
    state.modalImageIndex = index;
    const activeImage = images[index];

    const mainImage = $('#pmImage');
    mainImage.src = activeImage.url;
    mainImage.alt = activeImage.alt || product.name;

    const badge = $('#pmBadge');
    if (product.badge) {
      badge.hidden = false;
      badge.className = `badge ${badgeClass(product.badge)}`;
      badge.textContent = product.badge;
    } else {
      badge.hidden = true;
    }

    $('#pmCategory').textContent = product.category;
    $('#pmTitle').textContent = product.name;
    $('#pmPrice').textContent = formatPKR(product.price);
    const compare = $('#pmCompare');
    if (product.compareAtPrice) {
      compare.hidden = false;
      compare.textContent = formatPKR(product.compareAtPrice);
    } else {
      compare.hidden = true;
    }
    $('#pmDesc').textContent = product.description || '';

    const details = String(product.details || '').split('\n').map((item) => item.trim()).filter(Boolean);
    const detailsWrap = $('.pm-details-wrap');
    if (details.length) {
      detailsWrap.hidden = false;
      $('#pmDetails').innerHTML = details.map((item) => `<li>${esc(item)}</li>`).join('');
    } else {
      detailsWrap.hidden = true;
    }

    const status = $('#pmStatus');
    status.textContent = STATUS_LABELS[product.status] || 'In stock';
    status.className = `pm-status${product.status === 'made-to-order' ? ' is-made' : product.status === 'sold-out' ? ' is-sold' : ''}`;

    const sku = $('#pmSku');
    sku.textContent = product.sku ? `SKU: ${product.sku}` : '';
    sku.hidden = !product.sku;

    const thumbs = $('#pmThumbs');
    if (images.length > 1) {
      thumbs.hidden = false;
      thumbs.innerHTML = images
        .map(
          (image, i) => `
          <button class="pm-thumb ${i === index ? 'is-active' : ''}" type="button" data-pm-image="${i}" aria-label="Show photo ${i + 1} of ${images.length}" aria-pressed="${i === index}">
            <img src="${esc(safeImageUrl(image.url))}" alt="" width="56" height="70">
          </button>`
        )
        .join('');
    } else {
      thumbs.hidden = true;
      thumbs.innerHTML = '';
    }

    syncModalPickButton();
    updateModalOrder();
  }

  function updateModalOrder() {
    const product = getProduct(state.modalProductId);
    if (!product) return;
    const { unit, quantity, total } = orderSummary(product, state.modalQty);
    state.modalQty = quantity;
    const soldOut = product.status === 'sold-out';

    const priceNode = $('#pmPrice');
    if (priceNode) priceNode.textContent = formatPKR(unit);
    const totalNode = $('#pmTotal');
    if (totalNode) totalNode.textContent = formatPKR(total);

    const minus = $('#pmQtyMinus');
    const plus = $('#pmQtyPlus');
    const qtyInput = $('#pmQty');
    if (minus) minus.disabled = soldOut || quantity <= QTY_MIN;
    if (plus) plus.disabled = soldOut || quantity >= QTY_MAX;
    if (qtyInput) {
      qtyInput.disabled = soldOut;
      qtyInput.setAttribute('aria-label', `Quantity, ${quantity} selected`);
    }

    const order = $('#pmOrder');
    if (order) order.classList.toggle('is-sold-out', soldOut);

    const enquire = $('#pmEnquire');
    const enquireLabel = $('#pmEnquireLabel');
    if (enquire) enquire.disabled = soldOut;
    if (enquireLabel) enquireLabel.textContent = soldOut ? 'Sold out' : 'Order this piece';

    const whatsapp = $('#pmWhatsapp');
    if (whatsapp) {
      const waText = `Hello! I'd like to order "${product.name}"${product.sku ? ` (${product.sku})` : ''} — Quantity: ${quantity}, Price per piece: ${formatPKR(unit)}, Total price: ${formatPKR(total)}. Is it available?`;
      const waHref = soldOut ? '' : waLink(waText);
      if (waHref) {
        whatsapp.href = waHref;
        whatsapp.hidden = false;
      } else {
        whatsapp.hidden = true;
      }
    }
  }

  function setModalQty(value) {
    const product = getProduct(state.modalProductId);
    if (!product || product.status === 'sold-out') return;
    const next = clampQty(value);
    state.modalQty = next;
    const qtyInput = $('#pmQty');
    if (qtyInput && qtyInput.value !== String(next)) qtyInput.value = String(next);
    updateModalOrder();
  }

  function readQtyInput() {
    const qtyInput = $('#pmQty');
    if (!qtyInput) return state.modalQty;
    const raw = String(qtyInput.value || '').trim();
    if (!raw) return null;
    const number = Number(raw);
    return Number.isFinite(number) ? number : null;
  }

  function handleQtyTyping() {
    const product = getProduct(state.modalProductId);
    if (!product || product.status === 'sold-out') return;
    const value = readQtyInput();
    if (value === null || !Number.isInteger(value)) return;
    if (value > QTY_MAX) {
      setModalQty(QTY_MAX);
      return;
    }
    if (value < QTY_MIN) return;
    state.modalQty = value;
    updateModalOrder();
  }

  function normalizeQtyInput() {
    const product = getProduct(state.modalProductId);
    if (!product) return;
    const value = readQtyInput();
    setModalQty(value === null ? state.modalQty : value);
  }

  function syncModalPickButton() {
    const button = $('#pmPick');
    const label = $('#pmPickLabel');
    if (!button || !label || !state.modalProductId) return;
    const picked = isPicked(state.modalProductId);
    button.classList.toggle('is-picked', picked);
    button.setAttribute('aria-pressed', String(picked));
    label.textContent = picked ? 'Added to My Picks' : 'Add to My Picks';
  }

  function changeModalImage(index) {
    const product = getProduct(state.modalProductId);
    if (!product) return;
    const images = product.images || [];
    if (index < 0 || index >= images.length) return;
    state.modalImageIndex = index;
    renderProductModal(product);
  }

  /* ------------------------------------------------------------------ */
  /* Layers: drawers + product modal                                     */
  /* ------------------------------------------------------------------ */

  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function anyLayerOpen() {
    return Boolean(state.activeDrawer || state.activeModal || state.activePreview);
  }

  function openMobilePreview() {
    if (state.activePreview) return;
    if (state.activeDrawer) closeDrawer(state.activeDrawer, { restoreFocus: false, instant: true });
    if (state.activeModal) closeModal({ restoreFocus: false, instant: true });

    state.lastPreviewFocus = document.activeElement instanceof HTMLElement ? document.activeElement : el.mobileViewBtn;
    state.activePreview = true;
    if (el.mpFrame.getAttribute('src') === 'about:blank') el.mpFrame.src = STATIC_MODE ? window.location.href.split('#')[0] : '/';
    el.mobilePreview.hidden = false;
    document.body.classList.add('no-scroll', 'mp-open');
    setTimeout(() => el.mpClose.focus({ preventScroll: true }), 60);
  }

  function closeMobilePreview({ restoreFocus = true } = {}) {
    if (!state.activePreview) return;
    state.activePreview = false;
    el.mobilePreview.hidden = true;
    document.body.classList.remove('mp-open');
    if (!anyLayerOpen()) document.body.classList.remove('no-scroll');
    if (restoreFocus && state.lastPreviewFocus && document.contains(state.lastPreviewFocus)) {
      state.lastPreviewFocus.focus({ preventScroll: true });
    }
  }

  function openDrawer(drawer) {
    if (!drawer || state.activeDrawer === drawer) return;
    if (state.activeDrawer) closeDrawer(state.activeDrawer, { restoreFocus: false, instant: true });
    closeModal({ restoreFocus: false, instant: true });

    state.lastDrawerFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    state.activeDrawer = drawer;

    el.overlay.hidden = false;
    drawer.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    void drawer.offsetWidth;
    el.overlay.classList.add('is-open');
    drawer.classList.add('is-open');
    document.body.classList.add('no-scroll');

    const focusTarget = drawer.querySelector('.drawer-close') || drawer;
    setTimeout(() => focusTarget.focus({ preventScroll: true }), 80);
    if (drawer === el.mobileMenu) $('#navToggle').setAttribute('aria-expanded', 'true');
  }

  function closeDrawer(drawer = state.activeDrawer, { restoreFocus = true, instant = false } = {}) {
    if (!drawer) return;
    if (state.activeDrawer === drawer) state.activeDrawer = null;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    if (drawer === el.mobileMenu) $('#navToggle').setAttribute('aria-expanded', 'false');

    if (instant) {
      drawer.hidden = true;
    } else {
      setTimeout(() => {
        if (!drawer.classList.contains('is-open')) drawer.hidden = true;
      }, 430);
    }
    if (!state.activeDrawer) {
      el.overlay.classList.remove('is-open');
      setTimeout(() => {
        if (!state.activeDrawer) el.overlay.hidden = true;
      }, 350);
    }
    if (!anyLayerOpen()) document.body.classList.remove('no-scroll');

    if (restoreFocus && state.lastDrawerFocus && document.contains(state.lastDrawerFocus)) {
      state.lastDrawerFocus.focus({ preventScroll: true });
    }
  }

  function openProduct(id, { fromDrawer = false } = {}) {
    const product = getProduct(id);
    if (!product) return;
    if (fromDrawer) {
      // Keep the drawer trigger as fallback focus when the modal closes.
      state.lastDrawerFocus = $('#openPicks');
    }
    if (state.activeDrawer) closeDrawer(state.activeDrawer, { restoreFocus: false });
    if (!fromDrawer) state.lastDrawerFocus = null;

    state.modalProductId = product.id;
    state.modalImageIndex = 0;
    state.modalQty = 1;
    resetWhatsAppNote();
    const qtyInput = $('#pmQty');
    if (qtyInput) qtyInput.value = '1';
    renderProductModal(product);

    state.lastModalFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    state.activeModal = el.productModal;
    el.productModal.hidden = false;
    el.productModal.setAttribute('aria-hidden', 'false');
    void el.productModal.offsetWidth;
    el.productModal.classList.add('is-open');
    document.body.classList.add('no-scroll');

    setTimeout(() => {
      const closeButton = el.productModal.querySelector('.modal-close');
      if (closeButton) closeButton.focus({ preventScroll: true });
    }, 60);
  }

  function closeModal({ restoreFocus = true, instant = false } = {}) {
    const modal = el.productModal;
    if (!state.activeModal) {
      if (instant) modal.hidden = true;
      return;
    }
    state.activeModal = null;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    if (instant) {
      modal.hidden = true;
    } else {
      setTimeout(() => {
        if (!state.activeModal) modal.hidden = true;
      }, 320);
    }
    if (!anyLayerOpen()) document.body.classList.remove('no-scroll');
    resetWhatsAppNote();

    if (restoreFocus) {
      let target = state.lastModalFocus;
      if (!target || !document.contains(target) || target.offsetParent === null) {
        target = state.lastDrawerFocus || $('#openPicks');
      }
      if (target && document.contains(target) && target.offsetParent !== null) target.focus({ preventScroll: true });
    }
    state.modalProductId = null;
    state.lastDrawerFocus = null;
  }

  function trapFocus(event) {
    const container = state.activePreview ? el.mobilePreview : (state.activeModal || state.activeDrawer);
    if (!container) return;
    const focusable = $$(FOCUSABLE, container).filter((node) => node.offsetParent !== null && !node.hidden);
    if (!focusable.length) {
      event.preventDefault();
      container.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !container.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !container.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Filtering + navigation                                              */
  /* ------------------------------------------------------------------ */

  function resetFilters({ scroll = false } = {}) {
    state.activeCategory = 'All';
    state.search = '';
    state.sort = 'curated';
    el.searchInput.value = '';
    el.sortSelect.value = 'curated';
    el.searchClear.hidden = true;
    renderFilters();
    renderProducts();
    if (scroll) $('#shop').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function jumpToCategory(categoryName) {
    const exists = state.categories.some((category) => category.name === categoryName && category.count > 0);
    state.activeCategory = exists ? categoryName : 'All';
    state.search = '';
    el.searchInput.value = '';
    el.searchClear.hidden = true;
    renderFilters();
    renderProducts();
    const shop = $('#shop');
    const top = shop.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 80) - 10;
    window.scrollTo({ top, behavior: 'smooth' });
    if (!exists) showToast('That category is not available right now.');
  }

  /* ------------------------------------------------------------------ */
  /* Event wiring                                                        */
  /* ------------------------------------------------------------------ */

  function bindEvents() {
    // Header
    const header = $('#siteHeader');
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 14);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    $('#navToggle').addEventListener('click', () => {
      if (state.activeDrawer === el.mobileMenu) closeDrawer(el.mobileMenu);
      else openDrawer(el.mobileMenu);
    });
    $('#openPicks').addEventListener('click', () => openDrawer(el.picksDrawer));
    $('#closeMenu').addEventListener('click', () => closeDrawer(el.mobileMenu));
    $('#closePicks').addEventListener('click', () => closeDrawer(el.picksDrawer));
    el.overlay.addEventListener('click', () => closeDrawer(state.activeDrawer));

    $('#searchJump').addEventListener('click', () => {
      $('#shop').scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => el.searchInput.focus({ preventScroll: true }), 520);
    });

    // Search + sort + chips
    let searchTimer = null;
    el.searchInput.addEventListener('input', () => {
      state.search = el.searchInput.value.trim();
      el.searchClear.hidden = el.searchInput.value.length === 0;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(renderProducts, 110);
    });
    el.searchClear.addEventListener('click', () => {
      el.searchInput.value = '';
      state.search = '';
      el.searchClear.hidden = true;
      el.searchInput.focus();
      renderProducts();
    });
    el.sortSelect.addEventListener('change', () => {
      state.sort = el.sortSelect.value;
      renderProducts();
    });
    $('#resetFilters').addEventListener('click', () => resetFilters());
    el.clearFilters.addEventListener('click', () => resetFilters());

    // Global click delegation for dynamic content
    document.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      const retry = target.closest('[data-retry]');
      if (retry) {
        loadCatalog();
        return;
      }

      const filterChip = target.closest('[data-filter]');
      if (filterChip) {
        state.activeCategory = filterChip.dataset.filter;
        renderFilters();
        renderProducts();
        return;
      }

      const categoryCard = target.closest('[data-category]');
      if (categoryCard) {
        jumpToCategory(categoryCard.dataset.category);
        return;
      }

      const jumpCategory = target.closest('[data-jump-category]');
      if (jumpCategory) {
        jumpToCategory(jumpCategory.dataset.jumpCategory);
        return;
      }

      const prefill = target.closest('[data-prefill-interest]');
      if (prefill) {
        prefillInterest(prefill.dataset.prefillInterest);
        return;
      }

      const removePick = target.closest('[data-remove-pick]');
      if (removePick) {
        togglePick(removePick.dataset.removePick);
        return;
      }

      if (target.closest('[data-explore-from-picks]')) {
        closeDrawer(state.activeDrawer, { restoreFocus: false });
        setTimeout(() => {
          jumpToCategory('All');
          $('#shop').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 360);
        return;
      }

      const toggle = target.closest('[data-toggle-pick]');
      if (toggle) {
        togglePick(toggle.dataset.togglePick);
        return;
      }

      const openBtn = target.closest('[data-open-product]');
      if (openBtn) {
        openProduct(openBtn.dataset.openProduct, { fromDrawer: Boolean(openBtn.closest('#picksDrawer')) });
        return;
      }

      const thumb = target.closest('[data-pm-image]');
      if (thumb) {
        changeModalImage(Number(thumb.dataset.pmImage));
        return;
      }

      if (target.closest('[data-close-modal]')) {
        closeModal();
        return;
      }

      const menuLink = target.closest('[data-menu-link]');
      if (menuLink && state.activeDrawer === el.mobileMenu) {
        closeDrawer(el.mobileMenu, { restoreFocus: false });
      }
    });

    // Hero floating pick
    $('#heroFloatCard').addEventListener('click', (event) => {
      const id = event.currentTarget.dataset.productId;
      if (id) openProduct(id);
    });

    // Picks drawer buttons
    $('#enquirePicks').addEventListener('click', enquireAboutPicks);
    $('#clearPicks').addEventListener('click', () => {
      if (!state.picks.length) return;
      state.picks = [];
      savePicks();
      syncPicksUI();
      showToast('My Picks cleared');
    });

    // Modal buttons
    $('#pmPick').addEventListener('click', () => {
      if (state.modalProductId) togglePick(state.modalProductId);
    });
    $('#pmWhatsapp').addEventListener('click', handleWhatsAppOrderClick);
    $('#pmEnquire').addEventListener('click', () => {
      const product = getProduct(state.modalProductId);
      if (!product || product.status === 'sold-out') return;
      const qty = state.modalQty;
      closeModal({ restoreFocus: false });
      setTimeout(() => enquireAboutProduct(product, qty), 80);
    });

    // Quantity stepper inside the product modal
    const pmQtyInput = $('#pmQty');
    $('#pmQtyMinus').addEventListener('click', () => {
      const value = readQtyInput();
      setModalQty((value === null ? state.modalQty : value) - 1);
    });
    $('#pmQtyPlus').addEventListener('click', () => {
      const value = readQtyInput();
      setModalQty((value === null ? state.modalQty : value) + 1);
    });
    pmQtyInput.addEventListener('input', handleQtyTyping);
    pmQtyInput.addEventListener('blur', normalizeQtyInput);
    pmQtyInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        normalizeQtyInput();
      }
    });

    // Contact form
    el.contactForm.addEventListener('submit', submitContactForm);
    ['#cfName', '#cfPhone', '#cfEmail', '#cfMessage'].forEach((selector) => {
      const field = $(selector);
      field.addEventListener('input', () => {
        field.classList.remove('invalid');
        el.contactSuccess.hidden = true;
        if (selector === '#cfMessage') delete field.dataset.auto;
      });
    });
    $('#cfInterest').addEventListener('change', () => {
      if ($('#cfInterest').value !== 'Product enquiry') {
        clearEnquiryProduct();
      }
      el.contactSuccess.hidden = true;
    });
    $('#clearProductInterest').addEventListener('click', () => {
      clearEnquiryProduct();
    });

    // Client reviews
    const ratingPicker = el.ratingPicker;
    ratingPicker.addEventListener('click', (event) => {
      const star = event.target instanceof Element ? event.target.closest('[data-rating]') : null;
      if (!star) return;
      state.reviewRating = Number(star.dataset.rating) || 5;
      updateRatingUI();
      el.reviewSuccess.hidden = true;
    });
    ratingPicker.addEventListener('keydown', (event) => {
      const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      const delta = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 1;
      state.reviewRating = Math.max(1, Math.min(5, (Number(state.reviewRating) || 5) + delta));
      updateRatingUI();
      const active = $('.rating-star[aria-checked="true"]', ratingPicker);
      if (active) active.focus();
    });
    updateRatingUI();

    state.reviewPicker = createImagePicker({
      input: '#rvImageInput',
      box: '#rvUploadBox',
      preview: '#rvPreview',
      previewImg: '#rvPreviewImg',
      fileName: '#rvFileName',
      remove: '#rvRemoveImage',
      label: '#rvUploadText',
      onError: (message) => showReviewError(message),
      onReady: () => {
        el.reviewError.hidden = true;
      },
      onRemove: () => {
        el.reviewError.hidden = true;
      },
    });
    el.reviewForm.addEventListener('submit', submitReviewForm);
    ['#rvName', '#rvCity', '#rvText'].forEach((selector) => {
      const field = $(selector);
      field.addEventListener('input', () => {
        field.classList.remove('invalid');
        el.reviewSuccess.hidden = true;
        if (!el.reviewError.hidden) el.reviewError.hidden = true;
      });
    });
    el.reviewsMore.addEventListener('click', () => {
      state.reviewsShown += 3;
      renderReviews();
    });

    // Custom piece request
    state.customPicker = createMultiImagePicker({
      input: '#crImageInput',
      box: '#crUploadBox',
      previews: '#crPreviews',
      label: '#crUploadText',
      hint: '#crUploadHint',
      maxFiles: MAX_CUSTOM_PHOTOS,
      onError: (message) => showCustomError(message),
      onReady: () => {
        $('#crUploadBox').classList.remove('is-missing');
        el.customError.hidden = true;
      },
      onRemove: () => {
        el.customError.hidden = true;
      },
    });
    el.customForm.addEventListener('submit', submitCustomForm);
    ['#crName', '#crPhone', '#crEmail', '#crPieceType', '#crStyle', '#crOccasion', '#crPieceTypeOther', '#crStyleOther', '#crOccasionOther', '#crNeededBy', '#crSize', '#crEngraving', '#crDetails'].forEach((selector) => {
      const field = $(selector);
      if (!field) return;
      const clearState = () => {
        field.classList.remove('invalid');
        el.customSuccess.hidden = true;
        if (!el.customError.hidden) el.customError.hidden = true;
      };
      field.addEventListener('input', clearState);
      field.addEventListener('change', clearState);
    });
    CUSTOM_OTHER_SELECTS.forEach((meta) => {
      const select = $(meta.select);
      if (!select) return;
      select.addEventListener('change', () => syncCustomOther(meta.select, { focus: true }));
    });
    resetCustomOtherFields();

    // Keyboard: Escape closes layers, Tab stays inside the open layer.
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (state.activePreview) {
          closeMobilePreview();
          event.preventDefault();
        } else if (state.activeModal) {
          closeModal();
          event.preventDefault();
        } else if (state.activeDrawer) {
          closeDrawer(state.activeDrawer);
          event.preventDefault();
        }
      } else if (event.key === 'Tab' && anyLayerOpen()) {
        trapFocus(event);
      }
    });

    // Mobile view preview
    el.mobileViewBtn.addEventListener('click', openMobilePreview);
    el.mpClose.addEventListener('click', () => closeMobilePreview());
    el.mobilePreview.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target && target.closest('[data-close-mobile-preview]')) closeMobilePreview();
    });

    // If a product disappears while its modal is open after data reload, close it.
    window.addEventListener('resize', () => {
      if (state.activeModal) {
        // Nothing to reposition; hook kept for future layout needs.
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Reveal on scroll                                                    */
  /* ------------------------------------------------------------------ */

  function initReveal() {
    const nodes = $$('[data-reveal]');
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
    );
    nodes.forEach((node) => observer.observe(node));
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  function init() {
    state.picks = loadPicks();
    bindEvents();
    initReveal();
    syncPicksUI();
    loadCatalog();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
