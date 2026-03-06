import mongoose from 'mongoose';
import User from '../model/user.model.js';
import Order from '../model/order.model.js';
import GarageItem from '../model/garageItem.model.js';
import WishlistItem from '../model/wishlistItem.model.js';

const toObjectId = (value) => {
  if (!mongoose.isValidObjectId(value)) {
    return null;
  }
  return new mongoose.Types.ObjectId(String(value));
};

const toDateString = (value) => {
  if (!value) {
    return null;
  }
  return new Date(value).toISOString().slice(0, 10);
};

const getCollectionBadge = (product = {}) => {
  if (product.cardBadge) {
    return String(product.cardBadge).toUpperCase();
  }
  if (product.editionLabel) {
    return String(product.editionLabel).toUpperCase();
  }
  return null;
};

const formatCurrencyCompact = (amount, currency = 'USD') =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(Number(amount || 0));

const buildMemberTier = ({ totalOrders = 0, wishlistCount = 0, totalValue = 0 }) => {
  const isElite = totalOrders >= 25 || totalValue >= 10000;
  const collectorTag = wishlistCount >= 20 ? 'PRO COLLECTOR' : 'COLLECTOR';
  return {
    collectorTag,
    memberTag: isElite ? 'ELITE MEMBER' : 'TURBO MEMBER',
  };
};

const getProfileIdFromRequest = (req) => req.user?.userId || req.user?.sub || null;

const fetchCollection = async (userObjectId, limit = 10) =>
  GarageItem.aggregate([
    { $match: { userId: userObjectId } },
    { $sort: { purchaseDate: -1, createdAt: -1, _id: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'products',
        localField: 'productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'productvariants',
        localField: 'variantId',
        foreignField: '_id',
        as: 'variant',
      },
    },
    { $unwind: { path: '$variant', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        purchaseDate: 1,
        createdAt: 1,
        pricePaid: 1,
        'product.name': 1,
        'product.imageUrl': 1,
        'product.scale': 1,
        'product.cardBadge': 1,
        'product.editionLabel': 1,
        'variant.scale': 1,
      },
    },
  ]);

export const getProfileDashboard = async (req, res) => {
  try {
    const userId = getProfileIdFromRequest(req);
    const userObjectId = toObjectId(userId);

    if (!userObjectId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user token payload',
      });
    }

    const [user, ordersCount, wishlistCount, orderValueData, collectionItems] = await Promise.all([
      User.findById(userObjectId).select('name email').lean(),
      Order.countDocuments({ userId: userObjectId }),
      WishlistItem.countDocuments({ userId: userObjectId }),
      Order.aggregate([
        { $match: { userId: userObjectId, status: { $ne: 'cancelled' } } },
        { $group: { _id: null, totalValue: { $sum: '$price' } } },
      ]),
      fetchCollection(userObjectId, 6),
    ]);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const totalValue = Number(orderValueData?.[0]?.totalValue || 0);
    const tier = buildMemberTier({ totalOrders: ordersCount, wishlistCount, totalValue });

    return res.status(200).json({
      success: true,
      data: {
        header: {
          title: 'PROFILE',
          fullName: user.name,
          email: user.email,
          avatarUrl: '',
          badges: [tier.collectorTag, tier.memberTag],
        },
        stats: {
          orders: ordersCount,
          wishlist: wishlistCount,
          collectionValue: {
            amount: totalValue,
            currency: 'USD',
            displayValue: formatCurrencyCompact(totalValue, 'USD'),
          },
        },
        collection: {
          title: 'MY COLLECTION',
          viewAllLabel: 'VIEW ALL',
          viewAllAction: {
            type: 'navigate',
            endpoint: '/api/profile/collection',
            method: 'GET',
          },
          cards: collectionItems.map((item) => ({
            productName: item.product?.name || '',
            scale: item.variant?.scale || item.product?.scale || '1:64',
            imageUrl: item.product?.imageUrl || '',
            badge: getCollectionBadge(item.product),
            purchaseDate: toDateString(item.purchaseDate || item.createdAt),
          })),
        },
        accountManagement: {
          title: 'ACCOUNT MANAGEMENT',
          items: [
            {
              key: 'edit_profile',
              label: 'Edit Profile',
              action: { endpoint: '/api/profile', method: 'PATCH' },
            },
            {
              key: 'shipping_addresses',
              label: 'Shipping Addresses',
              action: { endpoint: '/api/checkout/address', method: 'GET' },
            },
            {
              key: 'payment_methods',
              label: 'Payment Methods',
              action: { endpoint: '/api/checkout/payment-methods', method: 'GET' },
            },
          ],
        },
        support: {
          title: 'SUPPORT',
          items: [
            {
              key: 'help_support',
              label: 'Help & Support',
              action: { type: 'external_link', url: 'mailto:support@hotwheels.com' },
            },
          ],
        },
        logout: {
          label: 'LOGOUT',
          action: { endpoint: '/api/auth/logout', method: 'POST' },
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch profile dashboard',
      error: error.message,
    });
  }
};

export const getProfileCollection = async (req, res) => {
  try {
    const userId = getProfileIdFromRequest(req);
    const userObjectId = toObjectId(userId);

    if (!userObjectId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user token payload',
      });
    }

    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isNaN(parsedLimit) ? 30 : Math.min(Math.max(parsedLimit, 1), 100);

    const items = await fetchCollection(userObjectId, limit);

    return res.status(200).json({
      success: true,
      data: {
        total: items.length,
        items: items.map((item) => ({
          productName: item.product?.name || '',
          scale: item.variant?.scale || item.product?.scale || '1:64',
          imageUrl: item.product?.imageUrl || '',
          badge: getCollectionBadge(item.product),
          purchasePrice: Number(item.pricePaid || 0),
          purchaseDate: toDateString(item.purchaseDate || item.createdAt),
        })),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch profile collection',
      error: error.message,
    });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const userId = getProfileIdFromRequest(req);
    const userObjectId = toObjectId(userId);

    if (!userObjectId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user token payload',
      });
    }

    const { fullName = '' } = req.body;
    const trimmedName = String(fullName).trim();

    if (!trimmedName || trimmedName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'fullName must be at least 2 characters',
      });
    }

    const updated = await User.findByIdAndUpdate(
      userObjectId,
      { name: trimmedName },
      { new: true, runValidators: true }
    )
      .select('name email')
      .lean();

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Profile updated',
      data: {
        id: updated._id,
        fullName: updated.name,
        email: updated.email,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to update profile',
      error: error.message,
    });
  }
};
