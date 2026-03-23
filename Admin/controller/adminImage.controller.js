import mongoose from 'mongoose';
import AdminImage from '../../model/adminImage.model.js';
import Product from '../../model/product.model.js';

const toString = (value) => (value === undefined || value === null ? '' : String(value).trim());

const toStringArray = (value) => {
  if (value === undefined || value === null) {
    return [];
  }
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

export const createAdminImage = async (req, res) => {
  try {
    const { productId = null, url, alt = '', kind = 'other', tags = [] } = req.body;

    const normalizedUrl = toString(url);
    if (!normalizedUrl) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'url is required',
      });
    }

    let resolvedProductId = null;
    if (productId) {
      if (!mongoose.Types.ObjectId.isValid(productId)) {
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

      resolvedProductId = product._id;
    }

    const image = await AdminImage.create({
      productId: resolvedProductId,
      url: normalizedUrl,
      alt: toString(alt),
      kind: ['main', 'detail', 'gallery', 'other'].includes(String(kind)) ? String(kind) : 'other',
      tags: toStringArray(tags),
      createdBy: req.admin?.adminId || null,
    });

    return res.status(201).json({
      success: true,
      data: image,
      message: 'Image saved successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to save image',
    });
  }
};

export const getAdminImages = async (req, res) => {
  try {
    const { productId, kind } = req.query;
    const filter = {};

    if (productId) {
      if (!mongoose.Types.ObjectId.isValid(productId)) {
        return res.status(400).json({
          success: false,
          data: {},
          message: 'Invalid productId',
        });
      }
      filter.productId = productId;
    }

    if (kind) {
      filter.kind = String(kind);
    }

    const images = await AdminImage.find(filter).sort({ createdAt: -1 }).lean();

    return res.status(200).json({
      success: true,
      data: images,
      message: 'Images fetched successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch images',
    });
  }
};

export const deleteAdminImage = async (req, res) => {
  try {
    const { imageId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(imageId)) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'Invalid imageId',
      });
    }

    const deleted = await AdminImage.findByIdAndDelete(imageId).lean();
    if (!deleted) {
      return res.status(404).json({
        success: false,
        data: {},
        message: 'Image not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: deleted,
      message: 'Image deleted successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to delete image',
    });
  }
};
