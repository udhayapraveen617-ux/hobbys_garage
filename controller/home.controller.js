import Product from '../model/product.model.js';

const fallbackHero = {
  name: 'Nissan GT-R Nismo',
  brand: 'POP RACE',
  scale: '1:64',
  description:
    'High-detail die-cast collectible featuring authentic racing livery and rubber tires.',
  imageUrl:
    'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1200&q=80',
  heroTag: 'HERO STATS',
  editionLabel: 'EDITION: 01/500',
  ctaLabel: 'Pre-Order Now',
  status: 'upcoming',
  isUpcoming: true,
  isFeatured: true,
};

const fallbackNewArrivals = [
  {
    _id: null,
    brand: 'POP RACE',
    name: 'Toyota GR Supra (White)',
    imageUrl:
      'https://images.unsplash.com/photo-1542282088-fe8426682b8f?auto=format&fit=crop&w=1200&q=80',
    cardBadge: 'LIMITED',
    price: 1499,
    currency: 'INR',
    stockLabel: 'Only 2 Left',
    stockTone: 'orange',
  },
  {
    _id: null,
    brand: 'MINI GT',
    name: 'Lamborghini Huracan STO',
    imageUrl:
      'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1200&q=80',
    cardBadge: 'NEW',
    price: 1299,
    currency: 'INR',
    stockLabel: 'In Stock',
    stockTone: 'green',
  },
  {
    _id: null,
    brand: 'INNO64',
    name: 'Nissan Skyline GT-R R34',
    imageUrl:
      'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=80',
    cardBadge: '',
    price: 2199,
    currency: 'INR',
    stockLabel: 'Coming Soon',
    stockTone: 'blue',
  },
  {
    _id: null,
    brand: 'GCD',
    name: 'Porsche 911 GT3 RS',
    imageUrl:
      'https://images.unsplash.com/photo-1525609004556-c46c7d6cf023?auto=format&fit=crop&w=1200&q=80',
    cardBadge: 'EXCLUSIVE',
    price: 1899,
    currency: 'INR',
    stockLabel: 'Low Stock',
    stockTone: 'orange',
  },
];

const fallbackBrands = ['All', 'POP RACE', 'GCD', 'MASDI', 'Mini GT', 'Inno64'];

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

  return brands.length > 1 ? brands : fallbackBrands;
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
    const newArrivalProducts = await Product.find({ isNewArrival: true })
      .sort({ createdAt: -1, isFeatured: -1 })
      .limit(8)
      .lean();

    const chips = buildBrandList([...upcomingProducts, ...newArrivalProducts]);

    const heroSource = featured || fallbackHero;
    const heroCard = {
      id: heroSource._id || null,
      heroTag: heroSource.heroTag,
      editionLabel: heroSource.editionLabel,
      title: `${heroSource.scale} ${heroSource.name}`,
      description: heroSource.description,
      imageUrl: heroSource.imageUrl,
      ctaLabel: heroSource.ctaLabel,
      ctaAction: {
        type: 'preorder_checkout',
        method: 'POST',
        endpoint: '/api/checkout/preorder',
        payload: {
          productId: heroSource._id || null,
          quantity: 1,
        },
      },
      status: heroSource.status,
      brand: heroSource.brand,
    };

    const mappedNewArrivals = (newArrivalProducts.length ? newArrivalProducts : fallbackNewArrivals).map(
      (item) => ({
        id: item._id || null,
        brand: item.brand || 'Unknown',
        title: item.name || '',
        imageUrl: item.imageUrl || '',
        badge: item.cardBadge || '',
        price: formatPrice(item.price, item.currency || 'INR'),
        stockLabel: item.stockLabel || 'In Stock',
        stockTone: item.stockTone || 'green',
        action: {
          type: 'preorder_checkout',
          method: 'POST',
          endpoint: '/api/checkout/preorder',
          payload: {
            productId: item._id || null,
            quantity: 1,
          },
          label: '+',
        },
      })
    );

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
