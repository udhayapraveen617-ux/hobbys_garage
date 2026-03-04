import Product from '../model/product.model.js';

const buildBrandList = (products = []) => {
  const seen = new Set();
  const brands = ['All'];

  for (const item of products) {
    const rawBrand = String(item?.brand || '').trim();
    if (!rawBrand) {
      continue;
    }

    const key = rawBrand.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      brands.push(rawBrand);
    }
  }

  return brands;
};

const formatPrice = (amount, currency = 'INR') => {
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  });

  return formatter.format(Number(amount || 0));
};

export const getHomeFeed = async (_req, res) => {
  try {
    const featured = await Product.findOne({ isUpcoming: true })
      .sort({ isFeatured: -1, releaseDate: 1, createdAt: -1 })
      .lean();

    const upcomingProducts = await Product.find({ isUpcoming: true })
      .sort({ isFeatured: -1, releaseDate: 1, createdAt: -1 })
      .limit(10)
      .lean();
    const newArrivalProducts = await Product.aggregate([
      {
        $match: { isNewArrival: true },
      },
      {
        $addFields: {
          sortDate: { $ifNull: ['$releaseDate', '$createdAt'] },
        },
      },
      {
        $sort: {
          sortDate: -1,
          createdAt: -1,
          isFeatured: -1,
          _id: -1,
        },
      },
      {
        $limit: 8,
      },
    ]);

    const chips = buildBrandList([...upcomingProducts, ...newArrivalProducts]);

    const heroCard = featured
      ? {
          id: featured._id,
          heroTag: featured.heroTag,
          editionLabel: featured.editionLabel,
          title: `${featured.scale} ${featured.name}`,
          description: featured.description,
          imageUrl: featured.imageUrl,
          ctaLabel: featured.ctaLabel,
          ctaAction: {
            type: 'preorder_checkout',
            method: 'POST',
            endpoint: '/api/checkout/preorder',
            payload: {
              productId: featured._id,
              quantity: 1,
            },
          },
          status: featured.status,
          brand: featured.brand,
        }
      : null;

    const mappedNewArrivals = newArrivalProducts.map((item) => ({
        id: item._id,
        brand: item.brand,
        title: item.name,
        imageUrl: item.imageUrl,
        badge: item.cardBadge,
        price: formatPrice(item.price, item.currency),
        stockLabel: item.stockLabel,
        stockTone: item.stockTone,
        action: {
          type: 'preorder_checkout',
          method: 'POST',
          endpoint: '/api/checkout/preorder',
          payload: {
            productId: item._id,
            quantity: 1,
          },
          label: '+',
        },
      }));

    return res.status(200).json({
      success: true,
      message: 'Home feed fetched successfully',
      data: {
        chips,
        brandCarousel: {
          title: 'Brands',
          scrollDirection: 'horizontal',
          items: chips.map((brandName) => ({
            label: brandName,
            value: brandName,
          })),
        },
        heroCard,
        upcomingProducts,
        newArrivals: {
          title: 'New Arrivals',
          subtitle: 'Curated for serious collectors',
          viewAllLabel: 'View All',
          viewAllAction: {
            type: 'navigate',
            screen: 'all_products',
            endpoint: '/api/products?page=1&limit=12',
          },
          cards: mappedNewArrivals,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch home feed',
      error: error.message,
    });
  }
};
