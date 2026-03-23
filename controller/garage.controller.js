import Product from '../model/product.model.js';

const parsePagination = (query = {}) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 12));
  return { page, limit, skip: (page - 1) * limit };
};

const formatCurrency = (value, currency = 'INR') => {
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  });
  return formatter.format(Number(value || 0));
};

const buildSkuFromId = (id) => `HG-${String(id).slice(-6).toUpperCase()}`;

const buildGarageFilter = (query = {}) => {
  const filter = {};

  if (query.isNewArrival !== undefined) {
    const normalized = String(query.isNewArrival).trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') {
      filter.isNewArrival = true;
      const windowDays = Number.isFinite(Number(query.newArrivalDays))
        ? Math.max(1, Number(query.newArrivalDays))
        : 30;
      const since = new Date();
      since.setDate(since.getDate() - windowDays);
      filter.createdAt = { $gte: since };
    } else if (normalized === 'false' || normalized === '0') {
      filter.isNewArrival = false;
    }
  }

  return filter;
};

export const getMyGarage = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = buildGarageFilter(req.query);
    const now = new Date();
    const sinceCurrent = new Date(now);
    sinceCurrent.setDate(sinceCurrent.getDate() - 30);
    const sincePrevious = new Date(now);
    sincePrevious.setDate(sincePrevious.getDate() - 60);

    const [products, totalProducts, aggregate, currentCount, previousCount, currentValueAgg, previousValueAgg] =
        await Promise.all([
      Product.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
      Product.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalSpent: { $sum: '$price' },
            lastAddedAt: { $max: { $ifNull: ['$updatedAt', '$createdAt'] } },
          },
        },
      ]),
      Product.countDocuments({ ...filter, createdAt: { $gte: sinceCurrent } }),
      Product.countDocuments({ ...filter, createdAt: { $gte: sincePrevious, $lt: sinceCurrent } }),
      Product.aggregate([
        { $match: { ...filter, createdAt: { $gte: sinceCurrent } } },
        { $group: { _id: null, totalSpent: { $sum: '$price' } } },
      ]),
      Product.aggregate([
        { $match: { ...filter, createdAt: { $gte: sincePrevious, $lt: sinceCurrent } } },
        { $group: { _id: null, totalSpent: { $sum: '$price' } } },
      ]),
    ]);

    const totals = aggregate[0] || { totalSpent: 0, lastAddedAt: null };
    const currentValue = Number(currentValueAgg[0]?.totalSpent || 0);
    const previousValue = Number(previousValueAgg[0]?.totalSpent || 0);
    const carsGrowthPct =
      previousCount > 0 ? ((currentCount - previousCount) / previousCount) * 100 : (currentCount > 0 ? 100 : 0);
    const valueGrowthPct =
      previousValue > 0 ? ((currentValue - previousValue) / previousValue) * 100 : (currentValue > 0 ? 100 : 0);

    return res.status(200).json({
      success: true,
      message: 'My garage fetched successfully',
      data: {
        screen: 'my_garage',
        summary: {
          totalProductsCount: totalProducts,
          receivedProductsCount: totalProducts,
          totalSpent: Number(totals.totalSpent || 0),
          totalSpentLabel: formatCurrency(totals.totalSpent || 0, 'INR'),
          lastAddedAt: totals.lastAddedAt || null,
          lastReceivedAt: totals.lastAddedAt || null,
          currentWindowCount: currentCount,
          previousWindowCount: previousCount,
          carsGrowthPct,
          currentWindowValue: currentValue,
          previousWindowValue: previousValue,
          valueGrowthPct,
        },
        products: products.map((item) => ({
          id: item._id,
          orderId: null,
          productId: item._id,
          name: item.name || '',
          modelName: item.name || '',
          brand: item.brand || 'Unknown',
          imageUrl: item.imageUrl || item.images?.[0] || '',
          sku: buildSkuFromId(item._id),
          scale: `${item.scale || '1:64'} Scale`,
          colorway: item.specialty || item.themeCollection || '',
          status: item.status || '',
          badge: item.cardBadge || item.editionLabel || '',
          stock: Number(item.stockQuantity ?? item.stock ?? 0),
          price: {
            amount: Number(item.price || 0),
            currency: item.currency || 'INR',
            label: formatCurrency(item.price, item.currency || 'INR'),
          },
          createdAt: item.createdAt || null,
          receivedAt: item.createdAt || null,
          action: {
            type: 'navigate',
            endpoint: `/api/product-dashboard/${encodeURIComponent(String(item._id))}`,
            label: 'View Details',
          },
        })),
        pagination: {
          page,
          limit,
          total: totalProducts,
          totalPages: Math.ceil(totalProducts / limit) || 1,
          hasMore: page * limit < totalProducts,
          nextPage: page * limit < totalProducts ? page + 1 : null,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch my garage',
      error: error.message,
    });
  }
};

