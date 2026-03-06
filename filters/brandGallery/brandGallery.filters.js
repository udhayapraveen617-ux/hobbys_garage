const normalizeText = (value = '') => String(value || '').trim();

const toNumber = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

export const BRAND_GALLERY_FILTER_CHIPS = [
  { label: 'All Brands', value: 'all' },
  { label: 'Popular', value: 'popular' },
  { label: 'In Stock', value: 'in-stock' },
  { label: 'Upcoming', value: 'upcoming' },
  { label: 'Featured', value: 'featured' },
];

const VALID_FILTERS = new Set(BRAND_GALLERY_FILTER_CHIPS.map((chip) => chip.value));
const VALID_SORTS = new Set(['trending', 'name', 'models']);

export const parseBrandGalleryQuery = (query = {}) => {
  const q = normalizeText(query.q).toLowerCase();
  const filter = normalizeText(query.filter).toLowerCase() || 'all';
  const sort = normalizeText(query.sort).toLowerCase() || 'trending';
  const page = Math.max(1, toNumber(query.page, 1));
  const limit = Math.min(50, Math.max(1, toNumber(query.limit, 12)));

  return {
    q,
    filter: VALID_FILTERS.has(filter) ? filter : 'all',
    sort: VALID_SORTS.has(sort) ? sort : 'trending',
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

const matchesFilter = (card, filter) => {
  if (filter === 'popular') {
    return card.metrics.totalModels >= 5;
  }

  if (filter === 'in-stock') {
    return card.metrics.inStockCount > 0;
  }

  if (filter === 'upcoming') {
    return card.metrics.upcomingCount > 0;
  }

  if (filter === 'featured') {
    return card.metrics.featuredCount > 0;
  }

  return true;
};

const trendingScore = (card) =>
  card.metrics.totalModels + card.metrics.featuredCount * 3 + card.metrics.inStockCount;

const sortCards = (cards, sort) => {
  if (sort === 'name') {
    return cards.sort((a, b) => a.name.localeCompare(b.name));
  }

  if (sort === 'models') {
    return cards.sort((a, b) => b.metrics.totalModels - a.metrics.totalModels || a.name.localeCompare(b.name));
  }

  return cards.sort((a, b) => trendingScore(b) - trendingScore(a) || a.name.localeCompare(b.name));
};

export const applyBrandGalleryFilters = (cards, { q, filter, sort }) => {
  const filtered = cards.filter((card) => {
    const searchable = `${card.name} ${card.description || ''}`.toLowerCase();
    if (q && !searchable.includes(q)) {
      return false;
    }
    return matchesFilter(card, filter);
  });

  return sortCards(filtered, sort);
};

export const buildBrandGalleryLoadMoreEndpoint = ({ page, limit, q, filter, sort }) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    filter,
    sort,
  });

  if (q) {
    params.set('q', q);
  }

  return `/api/brand-gallery?${params.toString()}`;
};
