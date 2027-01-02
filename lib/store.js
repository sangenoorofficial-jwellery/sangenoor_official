'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
const CATALOG_FILE = path.join(DATA_DIR, 'catalog.json');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');

/* Automatic safety copies of the catalog live next to it (never inside public/). */
const CATALOG_LATEST_BACKUP = 'catalog-latest.json';
const CATALOG_BACKUP_INTERVAL_MS = 60 * 60 * 1000; // timestamped snapshot at most once an hour
const CATALOG_BACKUP_KEEP = 96; // four days of hourly snapshots
let lastCatalogSnapshotAt = 0;

/**
 * Every protection is ON by default. Each switch can be turned off from
 * Owner Studio -> Settings -> Security (stored in catalog.settings.security)
 * and the server reads the live values on every request.
 */
const DEFAULT_SECURITY = {
  securityHeaders: true, // CSP, X-Frame-Options, nosniff, referrer + permissions policy
  strictOrigin: true, // same-origin verification on every state-changing request
  blockAttackPatterns: true, // reject obvious hacking probes in the URL / headers
  loginThrottle: true, // lock sign-in for 10 minutes after 5 wrong passwords
  publicRateLimit: true, // per-address limits on contact, review and custom forms
  honeypot: true, // silently discard bot submissions that fill the hidden field
  uploadValidation: true, // check that uploaded files really are images
  strongPasswords: true, // new admin passwords need a letter and a number
  revokeSessionsOnPasswordChange: true, // sign out every other device on password change
};

function normalizeSecurity(input, base = DEFAULT_SECURITY) {
  const next = { ...DEFAULT_SECURITY, ...(base || {}) };
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    for (const key of Object.keys(DEFAULT_SECURITY)) {
      if (typeof input[key] === 'boolean') next[key] = input[key];
    }
  }
  return next;
}

const DEFAULT_SETTINGS = {
  brandName: 'Sang e Noor',
  tagline: 'Fine Jewellery',
  announcement: 'Complimentary insured delivery on orders above PKR 25,000  ·  Handcrafted in Lahore',
  heroEyebrow: 'The Bridal Edit · 2026',
  heroTitle: 'Heirlooms,',
  heroTitleItalic: 'reimagined for now.',
  heroText:
    'Quietly luxurious jewellery, handcrafted for the moments you will remember — from everyday rituals to the walk down the aisle.',
  heroImage: '/images/editorial/hero.jpg',
  heroImageAlt: 'Model wearing delicate layered gold necklaces',
  bridalImage: '/images/editorial/bridal.jpg',
  bridalImageAlt: 'Model wearing a traditional gold necklace set',
  storyImage: '/images/editorial/story.jpg',
  storyImageAlt: 'Hands adorned with delicate gold rings and bracelets',
  email: '',
  phone: '',
  whatsapp: '923357934203',
  whatsappGroup: 'https://chat.whatsapp.com/GoAJW0PISZd0vzbFrXGpyD?s=cl&p=a&mlu=4',
  instagram: 'sangenoorofficial',
  facebook: 'https://www.facebook.com/share/1DCsw4dmVC/',
  tiktok: 'https://www.tiktok.com/@sangenoorofficial?_r=1&_t=ZS-98D3qJAe2Ik',
  address: 'Karachi, Pakistan',
  hours: 'to connect with me',
  security: { ...DEFAULT_SECURITY },
};

const CATEGORY_SEED = [
  { name: 'Bridal Sets', description: 'Heirloom-worthy sets for your big day.' },
  { name: 'Necklaces', description: 'Layered chains, pendants and timeless chokers.' },
  { name: 'Earrings', description: 'Studs, hoops and statement drops.' },
  { name: 'Rings', description: 'Solitaires, signets and stackable bands.' },
  { name: 'Bracelets', description: 'Tennis bracelets and delicate wrist candy.' },
];

const PRODUCT_SEED = [
  {
    id: 'p-noor-choker',
    name: 'Noor Choker',
    category: 'Bridal Sets',
    price: 58000,
    compareAtPrice: 68000,
    badge: 'Bestseller',
    status: 'in-stock',
    featured: true,
    published: true,
    sku: 'ZN-BR-001',
    images: [
      {
        url: '/images/products/noor-choker.jpg',
        alt: 'Noor Choker — pavé-set statement choker displayed on a black bust',
      },
    ],
    description:
      'A luminous pavé choker with a sculpted drop centre — the quiet showstopper your bridal trousseau has been waiting for. Wear it with a sleek sari or let it lead a full bridal look.',
    details:
      'Rhodium-finished 925 silver\nAAA-grade cubic zirconia pavé\nAdjustable lobster clasp with extender\nPresented in a signature Sang e Noor box',
    isDemo: true,
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
  },
  {
    id: 'p-zeenat-bridal-set',
    name: 'Zeenat Bridal Set',
    category: 'Bridal Sets',
    price: 86000,
    compareAtPrice: 96000,
    badge: 'Bridal',
    status: 'made-to-order',
    featured: false,
    published: true,
    sku: 'ZN-BR-002',
    images: [
      {
        url: '/images/products/zeenat-bridal-set.jpg',
        alt: 'Zeenat Bridal Set — traditional gold-tone necklace and jhumkas with ruby accents',
      },
    ],
    description:
      'A traditional gold-tone set of a statement necklace and matching jhumkas, finished with ruby-red and pearl accents. Made for mehndi nights, nikkah mornings and every celebration in between.',
    details:
      '22K gold-plated brass\nKundan-style stones with pearl drops\nNecklace: 16 in with adjustable dori\nSet includes necklace and matching jhumkas',
    isDemo: true,
    createdAt: '2026-12-18T10:00:00.000Z',
    updatedAt: '2026-12-18T10:00:00.000Z',
  },
  {
    id: 'p-meher-layered-necklace',
    name: 'Meher Layered Necklace',
    category: 'Necklaces',
    price: 18500,
    compareAtPrice: null,
    badge: 'New',
    status: 'in-stock',
    featured: true,
    published: true,
    sku: 'ZN-NK-001',
    images: [
      {
        url: '/images/products/meher-layered-necklace.jpg',
        alt: 'Meher Layered Necklace — three delicate gold chains with a coin pendant',
      },
    ],
    description:
      'Three delicate chains, one effortless look. Meher layers a paperclip chain, a fine bead chain and an engraved coin pendant in warm 18K gold plating — tuck it into a silk blouse or let it lead a bare neckline.',
    details:
      '18K gold-plated 925 silver\nThree-tier layered design\nEngraved coin pendant\nLobster clasp with 2 in extender',
    isDemo: true,
    createdAt: '2026-12-17T10:00:00.000Z',
    updatedAt: '2026-12-17T10:00:00.000Z',
  },
  {
    id: 'p-noor-solitaire-pendant',
    name: 'Noor Solitaire Pendant',
    category: 'Necklaces',
    price: 26000,
    compareAtPrice: null,
    badge: '',
    status: 'in-stock',
    featured: false,
    published: true,
    sku: 'ZN-NK-002',
    images: [
      {
        url: '/images/products/noor-solitaire-pendant.jpg',
        alt: 'Noor Solitaire Pendant — cushion-cut stone in a halo setting on a fine chain',
      },
    ],
    description:
      'A cushion-cut solitaire framed in a halo of micro-pavé stones, suspended from a fine box chain. Noor is understated from across the room and breathtaking up close.',
    details:
      'Rhodium-finished 925 silver\nBrilliant-cut cubic zirconia solitaire\n16 in chain with 2 in extender\nSecure spring-ring clasp',
    isDemo: true,
    createdAt: '2026-12-15T10:00:00.000Z',
    updatedAt: '2026-12-15T10:00:00.000Z',
  },
  {
    id: 'p-sadaf-pearl-necklace',
    name: 'Sadaf Pearl Necklace',
    category: 'Necklaces',
    price: 21000,
    compareAtPrice: null,
    badge: '',
    status: 'in-stock',
    featured: false,
    published: true,
    sku: 'ZN-NK-003',
    images: [
      {
        url: '/images/products/sadaf-pearl-necklace.jpg',
        alt: 'Sadaf Pearl Necklace — classic pearl strand resting in a keepsake box',
      },
    ],
    description:
      'Classic pearls, hand-knotted and finished with a crystal-set clasp. Sadaf is the heirloom you start today — beautiful with a white shirt, unforgettable with a bridal dupatta.',
    details:
      'Freshwater pearls, 6–7 mm\nGold-tone crystal clasp\n17 in length\nHand-knotted on silk thread',
    isDemo: true,
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt: '2026-12-14T10:00:00.000Z',
  },
  {
    id: 'p-gul-nauratan-studs',
    name: 'Gul-e-Nauratan Studs',
    category: 'Earrings',
    price: 14500,
    compareAtPrice: null,
    badge: 'Limited',
    status: 'in-stock',
    featured: false,
    published: true,
    sku: 'ZN-ER-001',
    images: [
      {
        url: '/images/products/gul-nauratan-studs.jpg',
        alt: 'Gul-e-Nauratan Studs — floral cluster earrings with purple, yellow and clear stones',
      },
    ],
    description:
      'Nine stones, one blooming flower. Deep amethyst, golden citrine and clear pavé stones come together in a vintage-inspired cluster that catches light from every angle.',
    details:
      'Rhodium-finished 925 silver\nMulti-colour cubic zirconia\n11 mm floral cluster\nPush-back closures',
    isDemo: true,
    createdAt: '2026-12-12T10:00:00.000Z',
    updatedAt: '2026-12-12T10:00:00.000Z',
  },
  {
    id: 'p-sitara-gold-hoops',
    name: 'Sitara Twisted Hoops',
    category: 'Earrings',
    price: 12000,
    compareAtPrice: null,
    badge: '',
    status: 'in-stock',
    featured: false,
    published: true,
    sku: 'ZN-ER-002',
    images: [
      {
        url: '/images/products/sitara-gold-hoops.jpg',
        alt: 'Sitara Twisted Hoops — sculptural gold rope hoops styled on white pebbles',
      },
    ],
    description:
      'Sculptural twisted hoops with a high-shine gold finish. Light enough for all-day wear, bold enough to finish an evening look on their own.',
    details:
      '18K gold-plated brass\n16 mm inner diameter\nTwisted rope silhouette\nSecure click-top closure',
    isDemo: true,
    createdAt: '2026-12-11T10:00:00.000Z',
    updatedAt: '2026-12-11T10:00:00.000Z',
  },
  {
    id: 'p-aab-rose-ring',
    name: 'Aab Rosé Ring',
    category: 'Rings',
    price: 22000,
    compareAtPrice: null,
    badge: 'Bestseller',
    status: 'in-stock',
    featured: true,
    published: true,
    sku: 'ZN-RG-001',
    images: [
      {
        url: '/images/products/aab-rose-ring.jpg',
        alt: 'Aab Rosé Ring — cushion-cut pink stone in a double halo rose gold setting',
      },
    ],
    description:
      'A blush-pink cushion stone framed by a double halo and set on a sculpted split shank. Aab is romantic, regal and made to be photographed.',
    details:
      '18K rose-gold plating\nPink cubic zirconia centre stone\nPavé-set split shank\nSizes 6–9 available — mention your size at enquiry',
    isDemo: true,
    createdAt: '2026-12-09T10:00:00.000Z',
    updatedAt: '2026-12-09T10:00:00.000Z',
  },
  {
    id: 'p-zar-oval-ring',
    name: 'Noor Oval Ring',
    category: 'Rings',
    price: 16500,
    compareAtPrice: null,
    badge: '',
    status: 'in-stock',
    featured: false,
    published: true,
    sku: 'ZN-RG-002',
    images: [
      {
        url: '/images/products/zar-oval-ring.jpg',
        alt: 'Noor Oval Ring — oval halo ring with pavé shoulders on a dark display',
      },
    ],
    description:
      'An oval brilliant centre stone with a halo and pavé shoulders, finished in soft rose gold. Wear it as an engagement ring or as your everyday dose of sparkle.',
    details:
      'Rose-gold plated 925 silver\nOval-cut cubic zirconia\nPavé shoulders\nSizes 6–9 available — mention your size at enquiry',
    isDemo: true,
    createdAt: '2026-12-07T10:00:00.000Z',
    updatedAt: '2026-12-07T10:00:00.000Z',
  },
  {
    id: 'p-mahtab-signet-ring',
    name: 'Mahtab Signet Ring',
    category: 'Rings',
    price: 13500,
    compareAtPrice: null,
    badge: '',
    status: 'in-stock',
    featured: false,
    published: true,
    sku: 'ZN-RG-003',
    images: [
      {
        url: '/images/products/mahtab-signet-ring.jpg',
        alt: 'Mahtab Signet Ring — champagne stone dome ring on a textured gold band',
      },
    ],
    description:
      'A bold dome of champagne stones on a hand-textured band. Mahtab is the kind of ring you inherit, then never take off.',
    details:
      '18K gold-plated brass\nChampagne cubic zirconia cluster\nTextured dome band\nSizes 6–9 available — mention your size at enquiry',
    isDemo: true,
    createdAt: '2026-12-05T10:00:00.000Z',
    updatedAt: '2026-12-05T10:00:00.000Z',
  },
  {
    id: 'p-mahtab-tennis-bracelet',
    name: 'Mahtab Tennis Bracelet',
    category: 'Bracelets',
    price: 19500,
    compareAtPrice: null,
    badge: '',
    status: 'in-stock',
    featured: false,
    published: true,
    sku: 'ZN-BL-001',
    images: [
      {
        url: '/images/products/mahtab-tennis-bracelet.jpg',
        alt: 'Mahtab Tennis Bracelet — square-cut stones set in a silver tennis line',
      },
    ],
    description:
      'A river of square-cut stones set in rhodium-finished silver. Mahtab sits flat on the wrist and catches the light with every gesture.',
    details:
      'Rhodium-finished 925 silver\nSquare-cut cubic zirconia\n7 in length\nDouble-lock box clasp',
    isDemo: true,
    createdAt: '2026-12-03T10:00:00.000Z',
    updatedAt: '2026-12-03T10:00:00.000Z',
  },
  {
    id: 'p-gul-rose-bracelet',
    name: 'Gul Rosé Bracelet',
    category: 'Bracelets',
    price: 11500,
    compareAtPrice: null,
    badge: 'New',
    status: 'in-stock',
    featured: false,
    published: true,
    sku: 'ZN-BL-002',
    images: [
      {
        url: '/images/products/gul-rose-bracelet.jpg',
        alt: 'Gul Rosé Bracelet — rose gold filigree link bracelet on a blush background',
      },
    ],
    description:
      'Rose-gold links with a delicate filigree pattern and a soft blush glow. Stack it with your watch or let it shine alone.',
    details:
      '18K rose-gold plating\nFiligree link design\n6.5 in with 1 in extender\nLobster clasp',
    isDemo: true,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
];

const REVIEW_SEED = [
  {
    id: 'rev-seed-ayesha',
    name: 'Ayesha K.',
    city: 'Lahore',
    rating: 5,
    text:
      'The Noor Choker was even more beautiful in person than on the screen. The stones catch the light with every turn, and the keepsake box made it feel like a proper heirloom. I wore it for my nikkah and received compliments all evening.',
    image: '/images/editorial/bridal.jpg',
    isDemo: true,
    createdAt: '2026-12-19T14:20:00.000Z',
  },
  {
    id: 'rev-seed-mahnoor',
    name: 'Mahnoor R.',
    city: 'Karachi',
    rating: 5,
    text:
      'Ordered the Meher Layered Necklace after messaging the studio on WhatsApp. They helped me pick the right length and the parcel arrived beautifully wrapped. The layers never tangle — I have barely taken it off since.',
    image: '/images/editorial/story.jpg',
    isDemo: true,
    createdAt: '2026-12-14T11:05:00.000Z',
  },
  {
    id: 'rev-seed-sana',
    name: 'Sana T.',
    city: 'Islamabad',
    rating: 4,
    text:
      'Loved the packaging and the Gul-e-Nauratan Studs are so delicate and sparkly. Delivery took a day longer than I expected, but the studio kept me updated the whole time. Will definitely order again.',
    image: '',
    isDemo: true,
    createdAt: '2026-12-08T17:40:00.000Z',
  },
];

function buildSeed() {
  const now = new Date().toISOString();
  return {
    version: 1,
    meta: { createdAt: now, updatedAt: now },
    settings: { ...DEFAULT_SETTINGS, security: { ...DEFAULT_SECURITY } },
    categories: CATEGORY_SEED.map((category, index) => ({
      id: `cat-${category.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: category.name,
      description: category.description,
      isDemo: true,
      order: index,
    })),
    products: PRODUCT_SEED.map((product) => ({ ...product })),
    inquiries: [],
    reviews: REVIEW_SEED.map((review) => ({ ...review })),
    customRequests: [],
  };
}

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

/**
 * Write a file so a crash or power cut can never leave a half-written file:
 * the data is flushed to a temporary file first, then swapped into place.
 */
function writeFileAtomic(file, content) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, content, 'utf8');
    try {
      fs.fsyncSync(fd);
    } catch {
      /* some file systems do not support fsync - the write itself still succeeded */
    }
  } finally {
    fs.closeSync(fd);
  }
  try {
    fs.renameSync(tmp, file);
  } catch {
    // Windows can refuse a rename while another process holds the file.
    fs.copyFileSync(tmp, file);
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* ignore */
    }
  }
}

function readJsonObject(file) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function backupStamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function pruneBackups(prefix, keep, latestName) {
  try {
    const files = fs
      .readdirSync(BACKUPS_DIR)
      .filter((name) => name.startsWith(prefix) && name.endsWith('.json') && name !== latestName)
      .sort();
    for (const name of files.slice(0, Math.max(0, files.length - keep))) {
      try {
        fs.unlinkSync(path.join(BACKUPS_DIR, name));
      } catch {
        /* ignore locked or missing files */
      }
    }
  } catch {
    /* best effort */
  }
}

/** Keep a copy of the last known-good catalog before overwriting it. */
function backupCatalogBeforeWrite() {
  if (!fs.existsSync(CATALOG_FILE)) return;
  const existing = readJsonObject(CATALOG_FILE);
  // Never replace good backups with a damaged file.
  if (!existing) return;
  try {
    ensureDirs();
    const serialized = JSON.stringify(existing);
    writeFileAtomic(path.join(BACKUPS_DIR, CATALOG_LATEST_BACKUP), serialized);
    const now = Date.now();
    if (now - lastCatalogSnapshotAt >= CATALOG_BACKUP_INTERVAL_MS) {
      lastCatalogSnapshotAt = now;
      writeFileAtomic(path.join(BACKUPS_DIR, `catalog-${backupStamp()}.json`), serialized);
      pruneBackups('catalog-', CATALOG_BACKUP_KEEP, CATALOG_LATEST_BACKUP);
    }
  } catch {
    /* a failed backup must never block saving the real catalog */
  }
}

/** Repair a catalog object so an older or partial file never crashes the storefront. */
function normalizeCatalogShape(catalog) {
  const storedSettings = catalog.settings && typeof catalog.settings === 'object' ? catalog.settings : {};
  catalog.settings = {
    ...DEFAULT_SETTINGS,
    ...storedSettings,
    security: normalizeSecurity(storedSettings.security),
  };
  catalog.categories = Array.isArray(catalog.categories) ? catalog.categories : [];
  catalog.products = Array.isArray(catalog.products) ? catalog.products : [];
  catalog.inquiries = Array.isArray(catalog.inquiries) ? catalog.inquiries : [];
  catalog.reviews = Array.isArray(catalog.reviews) ? catalog.reviews : [];
  catalog.customRequests = Array.isArray(catalog.customRequests) ? catalog.customRequests : [];
  return catalog;
}

/** Restore the newest valid safety copy when the main catalog file is damaged. */
function recoverCatalog() {
  const candidates = [CATALOG_LATEST_BACKUP];
  try {
    const snapshots = fs
      .readdirSync(BACKUPS_DIR)
      .filter((name) => /^catalog-\d{8}-\d{6}\.json$/.test(name))
      .sort()
      .reverse();
    candidates.push(...snapshots);
  } catch {
    /* no backups folder yet */
  }
  for (const name of candidates) {
    const parsed = readJsonObject(path.join(BACKUPS_DIR, name));
    if (!parsed) continue;
    const repaired = normalizeCatalogShape(parsed);
    try {
      writeFileAtomic(CATALOG_FILE, JSON.stringify(repaired, null, 2));
    } catch {
      /* still return the recovered data even if it cannot be written back */
    }
    return { catalog: repaired, source: name };
  }
  return null;
}

function ensureCatalog() {
  ensureDirs();
  if (!fs.existsSync(CATALOG_FILE)) {
    writeCatalog(buildSeed());
  }
}

function readCatalog() {
  ensureCatalog();
  let raw;
  try {
    raw = fs.readFileSync(CATALOG_FILE, 'utf8');
  } catch (error) {
    throw new Error('Catalog read failed: ' + error.message);
  }
  let catalog;
  try {
    catalog = JSON.parse(raw);
  } catch {
    catalog = null;
  }
  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) {
    const recovered = recoverCatalog();
    if (!recovered) {
      throw new Error('Catalog JSON is corrupted and no backup could be restored. Restore data/catalog.json from a copy in data/backups.');
    }
    console.warn(`Catalog file was damaged - restored the last good copy from data/backups/${recovered.source}`);
    return recovered.catalog;
  }
  return normalizeCatalogShape(catalog);
}

function writeCatalog(catalog) {
  ensureDirs();
  backupCatalogBeforeWrite();
  catalog.meta = { ...(catalog.meta || {}), updatedAt: new Date().toISOString() };
  writeFileAtomic(CATALOG_FILE, JSON.stringify(catalog, null, 2));
}

/** Remove uploaded files that are no longer referenced anywhere in the catalog. */
function cleanupUnusedUploads(catalog) {
  try {
    const referenced = new Set();
    const addUrl = (url) => {
      if (typeof url === 'string' && url.startsWith('/uploads/')) referenced.add(path.basename(url));
    };
    for (const product of catalog.products) {
      for (const image of product.images || []) addUrl(image.url);
    }
    for (const review of catalog.reviews || []) addUrl(review.image);
    for (const request of catalog.customRequests || []) {
      addUrl(request.image);
      for (const image of request.images || []) addUrl(image);
    }
    addUrl(catalog.settings.heroImage);
    addUrl(catalog.settings.bridalImage);
    addUrl(catalog.settings.storyImage);

    for (const file of fs.readdirSync(UPLOADS_DIR)) {
      if (file === '.gitkeep' || referenced.has(file)) continue;
      try {
        fs.unlinkSync(path.join(UPLOADS_DIR, file));
      } catch {
        /* ignore locked files */
      }
    }
  } catch {
    /* cleanup is best-effort */
  }
}

module.exports = {
  DATA_DIR,
  PUBLIC_DIR,
  UPLOADS_DIR,
  CATALOG_FILE,
  BACKUPS_DIR,
  DEFAULT_SETTINGS,
  DEFAULT_SECURITY,
  normalizeSecurity,
  writeFileAtomic,
  readJsonObject,
  ensureCatalog,
  readCatalog,
  writeCatalog,
  cleanupUnusedUploads,
};
