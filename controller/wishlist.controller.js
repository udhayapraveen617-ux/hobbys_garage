import mongoose from 'mongoose';
import User from '../model/user.model.js';
import Product from '../model/product.model.js';

const loadWishlist = (userId) =>
  User.findById(userId)
    .populate({
      path: 'wishlist',
      populate: {
        path: 'brandId',
        select: 'name logo',
      },
    })
    .select('wishlist')
    .lean();

export const addToWishlist = async (req, res) => {
  try {
    const { productId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'Invalid productId',
      });
    }

    const product = await Product.findById(productId).select('_id');
    if (!product) {
      return res.status(404).json({
        success: false,
        data: {},
        message: 'Product not found',
      });
    }

    await User.findByIdAndUpdate(req.user.userId, {
      $addToSet: { wishlist: productId },
    });

    const user = await loadWishlist(req.user.userId);

    return res.status(200).json({
      success: true,
      data: user?.wishlist || [],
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
    const { productId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'Invalid productId',
      });
    }

    await User.findByIdAndUpdate(req.user.userId, {
      $pull: { wishlist: productId },
    });

    const user = await loadWishlist(req.user.userId);

    return res.status(200).json({
      success: true,
      data: user?.wishlist || [],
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
    const user = await loadWishlist(req.user.userId);

    return res.status(200).json({
      success: true,
      data: user?.wishlist || [],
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
