import mongoose from 'mongoose';
import Product from '../model/product.model.js';
import WishlistItem from '../model/wishlistItem.model.js';

const isValidObjectId = (value) => mongoose.isValidObjectId(value);

const buildWishlistItems = async (userId) =>
  WishlistItem.find({ userId })
    .sort({ createdAt: -1, _id: -1 })
    .populate('productId', '_id name brand imageUrl price currency')
    .lean();

const serializeWishlistItem = (item) => ({
  id: String(item._id || ''),
  priority: Number(item.priority || 3),
  product: item.productId
      ? {
        id: String(item.productId._id || ''),
        name: item.productId.name || '',
        brand: item.productId.brand || '',
        imageUrl: item.productId.imageUrl || '',
        price: Number(item.productId.price || 0),
        currency: item.productId.currency || 'INR',
      }
    : null,
  variant: null,
});

const buildWishlistResponse = (items) => ({
  items: items.map(serializeWishlistItem),
  total: items.length,
});

const removeOrphanWishlistItems = async (items) => {
  const orphanIds = items
    .filter((item) => !item.productId)
    .map((item) => item._id)
    .filter(Boolean);
  if (orphanIds.length === 0) return;
  await WishlistItem.deleteMany({ _id: { $in: orphanIds } });
};

const ensureAuthenticatedUserId = (req, res) => {
  const userId = req.user?.userId;
  if (isValidObjectId(userId)) {
    return userId;
  }

  res.status(401).json({
    success: false,
    data: {},
    message: 'Authenticated user is required',
  });
  return null;
};

export const addToWishlist = async (req, res) => {
  try {
    const userId = ensureAuthenticatedUserId(req, res);
    if (!userId) {
      return;
    }
    const maxWishlistItems = 15;
    const { productId } = req.body;

    if (!isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'Invalid productId',
      });
    }

    const product = await Product.findById(productId).select('_id').lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        data: {},
        message: 'Product not found',
      });
    }

    const query = { userId, productId };

    const existing = await WishlistItem.findOne(query).select('_id').lean();
    if (!existing) {
      const currentCount = await WishlistItem.countDocuments({ userId });
      if (currentCount >= maxWishlistItems) {
        return res.status(409).json({
          success: false,
          data: {},
          message: `Wishlist limit reached. Maximum ${maxWishlistItems} items allowed.`,
        });
      }
    }

    const update = {
      $setOnInsert: {
        userId,
        productId,
        priority: 3,
      },
    };

    await WishlistItem.updateOne(query, update, { upsert: true });

    const items = await buildWishlistItems(userId);
    await removeOrphanWishlistItems(items);
    const filteredItems = items.filter((item) => item.productId);

    return res.status(200).json({
      success: true,
      data: buildWishlistResponse(filteredItems),
      message: 'Product added to wishlist',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to add to wishlist',
    });
  }
};

export const removeFromWishlist = async (req, res) => {
  try {
    const userId = ensureAuthenticatedUserId(req, res);
    if (!userId) {
      return;
    }
    const { productId } = req.params;
    if (!isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'Invalid productId',
      });
    }

    await WishlistItem.deleteMany({ userId, productId });

    const items = await buildWishlistItems(userId);
    await removeOrphanWishlistItems(items);
    const filteredItems = items.filter((item) => item.productId);

    return res.status(200).json({
      success: true,
      data: buildWishlistResponse(filteredItems),
      message: 'Product removed from wishlist',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to remove from wishlist',
    });
  }
};

export const getWishlist = async (req, res) => {
  try {
    const userId = ensureAuthenticatedUserId(req, res);
    if (!userId) {
      return;
    }

    const items = await buildWishlistItems(userId);
    await removeOrphanWishlistItems(items);
    const filteredItems = items.filter((item) => item.productId);

    return res.status(200).json({
      success: true,
      data: buildWishlistResponse(filteredItems),
      message: 'Wishlist fetched successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch wishlist',
    });
  }
};
