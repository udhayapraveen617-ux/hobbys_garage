import Brand from '../model/brand.model.js';
import Product from '../model/product.model.js';
import {
  applyBrandGalleryFilters,
  BRAND_GALLERY_FILTER_CHIPS,
  buildBrandGalleryLoadMoreEndpoint,
  parseBrandGalleryQuery,
} from '../filters/brandGallery/brandGallery.filters.js';

const normalizeName = (value = '') => String(value || '').trim();

const buildEmptyMetrics = () => ({
  totalModels: 0,
  inStockCount: 0,
  upcomingCount: 0,
  featuredCount: 0,
});

export const getBrandGalleryScreen = async (req, res) => {
  try {
    const queryState = parseBrandGalleryQuery(req.query);

    const [brands, productStatsByBrandId, productStatsByBrandName] = await Promise.all([
      Brand.find().select('name logo description totalModels galleryImages createdAt').lean(),
      Product.aggregate([
        { $match: { brandId: { $ne: null } } },
        {
          $group: {
            _id: '$brandId',
            totalModels: { $sum: 1 },
            inStockCount: {
              $sum: {
                $cond: [{ $gt: [{ $ifNull: ['$stockQuantity', '$stock'] }, 0] }, 1, 0],
              },
            },
            upcomingCount: { $sum: { $cond: ['$isUpcoming', 1, 0] } },
            featuredCount: { $sum: { $cond: ['$isFeatured', 1, 0] } },
          },
        },
      ]),
      Product.aggregate([
        {
          $match: {
            brand: { $exists: true, $ne: '' },
          },
        },
        {
          $group: {
            _id: '$brand',
            totalModels: { $sum: 1 },
            inStockCount: {
              $sum: {
                $cond: [{ $gt: [{ $ifNull: ['$stockQuantity', '$stock'] }, 0] }, 1, 0],
              },
            },
            upcomingCount: { $sum: { $cond: ['$isUpcoming', 1, 0] } },
            featuredCount: { $sum: { $cond: ['$isFeatured', 1, 0] } },
          },
        },
      ]),
    ]);

    const byId = new Map(productStatsByBrandId.map((row) => [String(row._id), row]));
    const byName = new Map(
      productStatsByBrandName.map((row) => [normalizeName(row._id).toLowerCase(), row])
    );

    const knownNames = new Set();
    const cards = [];

    for (const brand of brands) {
      const name = normalizeName(brand.name);
      if (!name) {
        continue;
      }

      const rowById = byId.get(String(brand._id));
      const rowByName = byName.get(name.toLowerCase());
      const metrics = rowById || rowByName || buildEmptyMetrics();
      knownNames.add(name.toLowerCase());

      cards.push({
        id: brand._id,
        slug: name.toLowerCase().replace(/\s+/g, '-'),
        name,
        logoUrl: brand.logo || '',
        coverImageUrl: brand.galleryImages?.[0] || '',
        description: brand.description || '',
        metrics: {
          totalModels: Number(metrics.totalModels || brand.totalModels || 0),
          inStockCount: Number(metrics.inStockCount || 0),
          upcomingCount: Number(metrics.upcomingCount || 0),
          featuredCount: Number(metrics.featuredCount || 0),
        },
        actions: {
          viewBrand: {
            type: 'navigate',
            endpoint: `/api/brands/${brand._id}/products?page=1&limit=12`,
            label: 'View Models',
          },
        },
      });
    }

    for (const row of productStatsByBrandName) {
      const name = normalizeName(row._id);

      if (!name || knownNames.has(name.toLowerCase())) {
        continue;
      }

      cards.push({
        id: null,
        slug: name.toLowerCase().replace(/\s+/g, '-'),
        name,
        logoUrl: '',
        coverImageUrl: '',
        description: '',
        metrics: {
          totalModels: Number(row.totalModels || 0),
          inStockCount: Number(row.inStockCount || 0),
          upcomingCount: Number(row.upcomingCount || 0),
          featuredCount: Number(row.featuredCount || 0),
        },
        actions: {
          viewBrand: {
            type: 'navigate',
            endpoint: `/api/products?brand=${encodeURIComponent(name)}&page=1&limit=12`,
            label: 'View Models',
          },
        },
      });
    }

    const filteredCards = applyBrandGalleryFilters(cards, queryState);
    const spotlight = filteredCards[0] || null;
    const totalBrands = filteredCards.length;
    const paginatedItems = filteredCards.slice(queryState.skip, queryState.skip + queryState.limit);
    const hasMore = queryState.skip + paginatedItems.length < totalBrands;

    return res.status(200).json({
      success: true,
      message: 'Brand gallery screen payload generated',
      data: {
        screen: 'brand_gallery',
        layout: 'video-style',
        filters: {
          searchPlaceholder: 'Search brands',
          chips: BRAND_GALLERY_FILTER_CHIPS,
          selectedFilter: queryState.filter,
          sortOptions: [
            { label: 'Trending', value: 'trending' },
            { label: 'Name', value: 'name' },
            { label: 'Most Models', value: 'models' },
          ],
          selectedSort: queryState.sort,
        },
        spotlight: spotlight
          ? {
              name: spotlight.name,
              totalModels: spotlight.metrics.totalModels,
              action: spotlight.actions.viewBrand,
            }
          : null,
        gallery: {
          totalBrands,
          items: paginatedItems,
          pagination: {
            page: queryState.page,
            limit: queryState.limit,
            totalPages: Math.ceil(totalBrands / queryState.limit) || 1,
            hasMore,
            nextPage: hasMore ? queryState.page + 1 : null,
          },
          loadMoreAction: hasMore
            ? {
                type: 'paginate',
                endpoint: buildBrandGalleryLoadMoreEndpoint({
                  ...queryState,
                  page: queryState.page + 1,
                }),
                label: 'Load More Brands',
              }
            : null,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to generate brand gallery screen',
      error: error.message,
    });
  }
};
