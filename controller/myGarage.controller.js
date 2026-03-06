import mongoose from 'mongoose';
import Order from '../model/order.model.js';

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

const toObjectId = (value) => {
  if (!mongoose.isValidObjectId(value)) {
    return null;
  }
  return new mongoose.Types.ObjectId(String(value));
};

export const getMyGarage = async (req, res) => {
  try {
    const userId = req.user?.userId || req.user?.sub;
    const objectUserId = toObjectId(userId);

    if (!objectUserId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user session',
      });
    }

    const { page, limit, skip } = parsePagination(req.query);
    const match = {
      userId: objectUserId,
      status: 'delivered',
    };

    const [deliveredOrders, totalDelivered, aggregate] = await Promise.all([
      Order.find(match)
        .sort({ deliveredAt: -1, purchasedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(match),
      Order.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            totalSpent: { $sum: '$price' },
            lastDeliveredAt: { $max: { $ifNull: ['$deliveredAt', '$updatedAt'] } },
          },
        },
      ]),
    ]);

    const totals = aggregate[0] || { totalSpent: 0, lastDeliveredAt: null };

    return res.status(200).json({
      success: true,
      message: 'My garage fetched successfully',
      data: {
        screen: 'my_garage',
        summary: {
          receivedProductsCount: totalDelivered,
          totalSpent: Number(totals.totalSpent || 0),
          totalSpentLabel: formatCurrency(totals.totalSpent || 0, 'INR'),
          lastReceivedAt: totals.lastDeliveredAt || null,
        },
        products: deliveredOrders.map((item) => ({
          id: item._id,
          orderId: item.orderId,
          productId: item.productId || null,
          name: item.modelName,
          imageUrl: item.imageUrl || '',
          sku: item.sku || '',
          scale: item.scale || '1:64 Scale',
          colorway: item.colorway || '',
          price: {
            amount: Number(item.price || 0),
            currency: item.currency || 'INR',
            label: formatCurrency(item.price, item.currency || 'INR'),
          },
          receivedAt: item.deliveredAt || item.updatedAt || item.createdAt,
          status: item.status,
          action: {
            type: 'navigate',
            endpoint: `/api/orders/${encodeURIComponent(item.orderId)}/status`,
            label: 'View Order',
          },
        })),
        pagination: {
          page,
          limit,
          total: totalDelivered,
          totalPages: Math.ceil(totalDelivered / limit) || 1,
          hasMore: page * limit < totalDelivered,
          nextPage: page * limit < totalDelivered ? page + 1 : null,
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
