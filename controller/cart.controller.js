import mongoose from 'mongoose';
import CartItem from '../model/cartItem.model.js';
import Product from '../model/product.model.js';

const toObjectId = (value) => {
  if (!mongoose.isValidObjectId(value)) {
    return null;
  }
  return new mongoose.Types.ObjectId(String(value));
};

const getUserId = (req) => req.user?.userId || req.user?.sub || null;

const buildDetails = (product) => {
  const scale = product.scale || '1:64';
  const series = product.specialty || product.themeCollection || product.brand || '';
  return series ? `Scale ${scale} · ${series}` : `Scale ${scale}`;
};

const mapCartItem = (item, product) => ({
  id: item._id,
  productId: product?._id || item.productId,
  name: product?.name || '',
  details: product ? buildDetails(product) : '',
  price: Number(product?.price || 0),
  currency: product?.currency || 'INR',
  quantity: Number(item.quantity || 0),
  imageUrl: product?.imageUrl || product?.images?.[0] || '',
});

const removeOrphanCartItems = async (items, productMap) => {
  const orphanIds = items
    .filter((item) => !productMap.has(String(item.productId)))
    .map((item) => item._id)
    .filter(Boolean);
  if (orphanIds.length === 0) return;
  await CartItem.deleteMany({ _id: { $in: orphanIds } });
};

export const getCart = async (req, res) => {
  try {
    const userId = getUserId(req);
    const userObjectId = toObjectId(userId);
    if (!userObjectId) {
      return res.status(401).json({ success: false, message: 'Invalid user token payload' });
    }

    const items = await CartItem.find({ userId: userObjectId }).sort({ createdAt: -1 }).lean();
    const productIds = items.map((item) => item.productId);
    const products = await Product.find({ _id: { $in: productIds } })
      .select('name price currency imageUrl images scale specialty themeCollection brand')
      .lean();
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    await removeOrphanCartItems(items, productMap);
    const filteredItems = items.filter((item) => productMap.has(String(item.productId)));

    return res.status(200).json({
      success: true,
      data: {
        items: filteredItems.map((item) => mapCartItem(item, productMap.get(String(item.productId)))),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to fetch cart',
    });
  }
};

export const updateCartItem = async (req, res) => {
  try {
    const userId = getUserId(req);
    const userObjectId = toObjectId(userId);
    if (!userObjectId) {
      return res.status(401).json({ success: false, message: 'Invalid user token payload' });
    }

    const { cartItemId } = req.params;
    if (!mongoose.isValidObjectId(cartItemId)) {
      return res.status(400).json({ success: false, message: 'Invalid cartItemId' });
    }

    const quantity = Math.max(1, Number(req.body?.quantity || 1));
    const updated = await CartItem.findOneAndUpdate(
      { _id: cartItemId, userId: userObjectId },
      { $set: { quantity } },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Cart item not found' });
    }

    const product = await Product.findById(updated.productId)
      .select('name price currency imageUrl images scale specialty themeCollection brand')
      .lean();

    if (!product) {
      await CartItem.deleteMany({ _id: updated._id, userId: userObjectId });
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Cart item updated',
      data: mapCartItem(updated, product),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to update cart item',
    });
  }
};

export const deleteCartItem = async (req, res) => {
  try {
    const userId = getUserId(req);
    const userObjectId = toObjectId(userId);
    if (!userObjectId) {
      return res.status(401).json({ success: false, message: 'Invalid user token payload' });
    }

    const { cartItemId } = req.params;
    if (!mongoose.isValidObjectId(cartItemId)) {
      return res.status(400).json({ success: false, message: 'Invalid cartItemId' });
    }

    const deleted = await CartItem.findOneAndDelete({
      _id: cartItemId,
      userId: userObjectId,
    }).lean();

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Cart item not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Cart item removed',
      data: { id: cartItemId },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to delete cart item',
    });
  }
};

export const clearCart = async (req, res) => {
  try {
    const userId = getUserId(req);
    const userObjectId = toObjectId(userId);
    if (!userObjectId) {
      return res.status(401).json({ success: false, message: 'Invalid user token payload' });
    }

    await CartItem.deleteMany({ userId: userObjectId });

    return res.status(200).json({
      success: true,
      message: 'Cart cleared',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to clear cart',
    });
  }
};
