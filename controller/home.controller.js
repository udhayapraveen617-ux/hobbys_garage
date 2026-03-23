import Product from '../model/product.model.js';

const CURRENCY_LOCALE = 'en-IN';

const formatPrice = (amount, currency = 'INR') => {
  const formatter = new Intl.NumberFormat(CURRENCY_LOCALE, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  });

  return formatter.format(Number(amount || 0));
};

const mapProductCard = (item) => ({
  id: item._id,
  title: `${item.scale} ${item.name}`.trim(),
  brand: item.brand,
  subtitle: item.specialty || item.themeCollection || '',
  description: item.description || '',
  imageUrl: item.imageUrl || item.images?.[0] || '',
  badge: item.cardBadge || (item.isLimited ? 'Limited' : item.isNewArrival ? 'New' : ''),
  price: {
    amount: Number(item.price || 0),
    currency: item.currency || 'INR',
    label: formatPrice(item.price, item.currency || 'INR'),
  },
  inventory: {
    quantity: Number(item.stockQuantity ?? item.stock ?? 0),
    status: item.status,
    label: item.stockLabel || (Number(item.stockQuantity ?? item.stock ?? 0) > 0 ? 'In Stock' : 'Sold Out'),
    tone: item.stockTone || (Number(item.stockQuantity ?? item.stock ?? 0) > 0 ? 'green' : 'red'),
  },
  tapAction: {
    type: 'navigate',
    endpoint: `/api/product-dashboard/${item._id}`,
    label: 'View Details',
  },
  actions: {
    primary:
      item.status === 'soldout'
        ? {
            type: 'notify',
            endpoint: `/api/products/${item._id}/notify`,
            method: 'POST',
            label: 'Notify Me',
          }
        : {
            type: 'preorder_checkout',
            endpoint: '/api/checkout/preorder',
            method: 'POST',
            payload: {
              productId: item._id,
              quantity: 1,
            },
            label: item.ctaLabel || 'Buy Now',
          },
  },
});

const buildBrandPills = (brandRows = []) => {
  const allCount = brandRows.reduce((sum, row) => sum + Number(row.count || 0), 0);

  return [
    {
      label: 'All',
      value: 'all',
      count: allCount,
      action: {
        type: 'navigate',
        endpoint: '/api/brand-gallery?page=1&limit=12',
        label: 'All Brands',
      },
    },
    ...brandRows.map((row) => ({
      label: row._id,
      value: String(row._id).toLowerCase().replace(/\s+/g, '-'),
      count: Number(row.count || 0),
      action: {
        type: 'navigate',
        endpoint: `/api/products?brand=${encodeURIComponent(String(row._id))}&page=1&limit=12`,
        label: 'View Products',
      },
    })),
  ];
};

export const getHomeScreen = async (_req, res) => {
  try {
    const [heroDrops, collectorPicks, upcomingLaunches, brandRows] = await Promise.all([
      Product.find({ isFeatured: true })
        .sort({ releaseDate: 1, createdAt: -1 })
        .limit(5)
        .lean(),
      Product.find({ isGaragePick: true })
        .sort({ createdAt: -1, isLimited: -1 })
        .limit(10)
        .lean(),
      Product.find({ isUpcoming: true })
        .sort({ releaseDate: 1, createdAt: -1 })
        .limit(10)
        .lean(),
      Product.aggregate([
        {
          $match: {
            brand: { $exists: true, $ne: '' },
          },
        },
        {
          $group: {
            _id: '$brand',
            count: { $sum: 1 },
          },
        },
        {
          $sort: { count: -1, _id: 1 },
        },
        {
          $limit: 12,
        },
      ]),
    ]);

    const latestProduct = await Product.findOne({ status: { $ne: 'preorder' } })
      .sort({ createdAt: -1 })
      .select('createdAt')
      .lean();

    let freshDrops = await Product.find({ isNewArrival: true, status: { $ne: 'preorder' } })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    if (latestProduct?.createdAt) {
      const batchDate = new Date(latestProduct.createdAt);
      const startOfDay = new Date(batchDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(batchDate);
      endOfDay.setHours(23, 59, 59, 999);
      const batchProducts = await Product.find({
        createdAt: { $gte: startOfDay, $lte: endOfDay },
        status: { $ne: 'preorder' },
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();
      if (batchProducts.length > 0) {
        freshDrops = batchProducts;
      }
    }

    const fallbackFreshDrops =
      freshDrops.length > 0
        ? freshDrops
        : await Product.find({ status: { $ne: 'preorder' } }).sort({ createdAt: -1 }).limit(10).lean();

    const heroSlides = heroDrops.map((item) => ({
      id: item._id,
      headline: item.heroTag || 'Collector Spotlight',
      title: `${item.scale} ${item.name}`.trim(),
      description: item.description || 'Exclusive die-cast drop',
      media: {
        imageUrl: item.detailImageUrl || item.imageUrl || item.images?.[0] || '',
      },
      meta: {
        editionLabel: item.editionLabel || '',
        priceLabel: formatPrice(item.price, item.currency || 'INR'),
        releaseDate: item.releaseDate || null,
        status: item.status,
      },
      actions: [
        {
          type: 'preorder_checkout',
          endpoint: '/api/checkout/preorder',
          method: 'POST',
          payload: {
            productId: item._id,
            quantity: 1,
          },
          label: item.ctaLabel || 'Pre-Order',
        },
      ],
    }));

    const featuredNow = heroDrops[0]
      ? {
          id: heroDrops[0]._id,
          title: `${heroDrops[0].scale} ${heroDrops[0].name}`.trim(),
          status: heroDrops[0].status,
          price: formatPrice(heroDrops[0].price, heroDrops[0].currency || 'INR'),
          releaseDate: heroDrops[0].releaseDate || null,
        }
      : null;

    return res.status(200).json({
      success: true,
      message: 'Home screen payload generated',
      data: {
        version: '2.0',
        screen: 'home',
        layout: 'video-style',
        sections: {
          heroCarousel: {
            title: 'Featured Drops',
            autoScrollMs: 4000,
            slides: heroSlides,
          },
          topPills: {
            title: 'Browse by Brand',
            viewAll: {
              type: 'navigate',
              endpoint: '/api/brand-gallery?page=1&limit=12',
              label: 'See All Brands',
            },
            items: buildBrandPills(brandRows),
          },
          featuredNow,
          freshDrops: {
            title: 'New Arrivals',
            subtitle: 'Latest arrival products',
            viewAll: {
              type: 'navigate',
              endpoint: '/api/products?page=1&limit=20&isNewArrival=true&sort=launch_date_desc',
              label: 'View All',
            },
            cards: fallbackFreshDrops.map(mapProductCard),
          },
          collectorPicks: {
            title: 'Collector Picks',
            subtitle: 'Curated garage selections',
            viewAll: {
              type: 'navigate',
              endpoint: '/api/products?page=1&limit=20&tag=garage-pick',
              label: 'Explore Picks',
            },
            cards: collectorPicks.map(mapProductCard),
          },
          upcomingLaunches: {
            title: 'Upcoming Launches',
            subtitle: 'Reserve before they go live',
            viewAll: {
              type: 'navigate',
              endpoint: '/api/products?page=1&limit=20&status=upcoming',
              label: 'See Schedule',
            },
            cards: upcomingLaunches.map(mapProductCard),
          },
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to generate home screen payload',
      error: error.message,
    });
  }
};
