import mongoose from 'mongoose';
import Brand from '../../model/brand.model.js';
import Product from '../../model/product.model.js';

const toString = (value) => (value === undefined || value === null ? '' : String(value).trim());

const toNumber = (value) => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const toBoolean = (value) => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'y'].includes(normalized)) {
    return true;
  }
  if (['false', '0', 'no', 'n'].includes(normalized)) {
    return false;
  }
  return undefined;
};

const toStringArray = (value) => {
  if (value === undefined || value === null) {
    return undefined;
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
  return undefined;
};

const resolveBrand = async ({ brandId, brand }) => {
  const update = {};
  const normalizedBrand = toString(brand);

  if (brandId !== undefined && brandId !== null && brandId !== '') {
    if (!mongoose.Types.ObjectId.isValid(brandId)) {
      return { error: 'Invalid brandId' };
    }
    const found = await Brand.findById(brandId).lean();
    if (!found) {
      return { error: 'Brand not found' };
    }
    update.brandId = found._id;
    update.brand = normalizedBrand || found.name || 'Unknown';
    return { update };
  }

  if (normalizedBrand) {
    const found = await Brand.findOne({ name: { $regex: `^${normalizedBrand}$`, $options: 'i' } }).lean();
    if (found) {
      update.brandId = found._id;
      update.brand = found.name;
    } else {
      update.brand = normalizedBrand;
    }
    return { update };
  }

  return { update };
};

const buildProductPayload = async (body, { allowRequired = true } = {}) => {
  const payload = {};

  const name = toString(body.name);
  if (allowRequired && !name) {
    return { error: 'name is required' };
  }
  if (name) {
    payload.name = name;
  }

  const price = toNumber(body.price ?? body.salePrice ?? body.prize);
  if (price !== undefined) {
    payload.price = price;
  }

  const stock = toNumber(body.stock);
  if (stock !== undefined) {
    payload.stock = stock;
  }

  const stockQuantity = toNumber(body.stockQuantity);
  if (stockQuantity !== undefined) {
    payload.stockQuantity = stockQuantity;
  }

  const images = toStringArray(body.images);
  if (images !== undefined) {
    payload.images = images;
  }

  const galleryImages = toStringArray(body.galleryImages);
  if (galleryImages !== undefined) {
    payload.galleryImages = galleryImages;
  }

  const imageUrl = toString(body.imageUrl);
  if (imageUrl) {
    payload.imageUrl = imageUrl;
  }

  const detailImageUrl = toString(body.detailImageUrl);
  if (detailImageUrl) {
    payload.detailImageUrl = detailImageUrl;
  }

  const description = toString(body.description);
  if (description) {
    payload.description = description;
  }

  const scale = toString(body.scale);
  if (scale) {
    payload.scale = scale;
  }

  const themeCollection = toString(body.themeCollection);
  if (themeCollection) {
    payload.themeCollection = themeCollection;
  }

    const specialty = toString(body.specialty);
    if (specialty) {
      payload.specialty = specialty;
    }

    const material = toString(body.material);
    if (material) {
      payload.material = material;
    }

    const era = toString(body.era);
    if (era) {
      payload.era = era;
    }

  const status = toString(body.status);
  if (status) {
    payload.status = status;
  }

  const currency = toString(body.currency);
  if (currency) {
    payload.currency = currency;
  }

  const heroTag = toString(body.heroTag);
  if (heroTag) {
    payload.heroTag = heroTag;
  }

  const editionLabel = toString(body.editionLabel);
  if (editionLabel) {
    payload.editionLabel = editionLabel;
  }

  const ctaLabel = toString(body.ctaLabel);
  if (ctaLabel) {
    payload.ctaLabel = ctaLabel;
  }

  const stockLabel = toString(body.stockLabel);
  if (stockLabel) {
    payload.stockLabel = stockLabel;
  }

  const stockTone = toString(body.stockTone);
  if (stockTone) {
    payload.stockTone = stockTone;
  }

  const cardBadge = toString(body.cardBadge);
  if (cardBadge) {
    payload.cardBadge = cardBadge;
  }

  const releaseDateRaw = body.releaseDate;
  if (releaseDateRaw) {
    const releaseDate = new Date(releaseDateRaw);
    if (!Number.isNaN(releaseDate.getTime())) {
      payload.releaseDate = releaseDate;
    }
  }

  const boolFields = [
    'isNewDrop',
    'isLimited',
    'isGaragePick',
    'isUpcoming',
    'isNewArrival',
    'isFeatured',
  ];

  for (const field of boolFields) {
    const value = toBoolean(body[field]);
    if (value !== undefined) {
      payload[field] = value;
    }
  }

  const brandResolution = await resolveBrand({ brandId: body.brandId, brand: body.brand });
  if (brandResolution.error) {
    return { error: brandResolution.error };
  }
  Object.assign(payload, brandResolution.update);

  return { payload };
};

export const createProduct = async (req, res) => {
  try {
    const { payload, error } = await buildProductPayload(req.body, { allowRequired: true });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const adminId = req.admin?.adminId || null;
    const providedBatchId = toString(req.body?.uploadBatchId || req.body?.batchId);
    const batchWindowMs = 30 * 60 * 1000;
    let uploadBatchId = providedBatchId;

    if (!uploadBatchId && adminId) {
      const lastProduct = await Product.findOne({
        createdByAdmin: adminId,
        uploadBatchId: { $exists: true, $ne: '' },
      })
        .sort({ createdAt: -1 })
        .select('uploadBatchId createdAt')
        .lean();
      if (
        lastProduct?.uploadBatchId &&
        lastProduct.createdAt &&
        Date.now() - new Date(lastProduct.createdAt).getTime() <= batchWindowMs
      ) {
        uploadBatchId = lastProduct.uploadBatchId;
      }
    }

    if (!uploadBatchId) {
      uploadBatchId = new mongoose.Types.ObjectId().toString();
    }

    if (payload.isNewArrival === undefined) {
      payload.isNewArrival = true;
    }
    if (payload.isNewDrop === undefined) {
      payload.isNewDrop = true;
    }
    if (!payload.releaseDate) {
      payload.releaseDate = new Date();
    }
    payload.createdByAdmin = adminId;
    payload.uploadBatchId = uploadBatchId;

    if (payload.isNewArrival) {
      await Product.updateMany(
        { isNewArrival: true },
        {
          $set: {
            isNewArrival: false,
          },
        },
      );
    }

    const product = new Product(payload);
    await product.save();

    return res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to create product',
    });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({ success: false, message: 'Invalid productId' });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const { payload, error } = await buildProductPayload(req.body, { allowRequired: false });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    Object.entries(payload).forEach(([key, value]) => {
      product.set(key, value);
    });

    await product.save();

    return res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: product,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to update product',
    });
  }
};

export const getNewArrivalCount = async (req, res) => {
  try {
    const days = Number.parseInt(req.query.days, 10);
    const windowDays = Number.isFinite(days) && days > 0 ? days : 30;

    const since = new Date();
    since.setDate(since.getDate() - windowDays);

    const count = await Product.countDocuments({
      isNewArrival: true,
      createdAt: { $gte: since },
    });

    return res.status(200).json({
      success: true,
      data: {
        windowDays,
        since,
        count,
      },
      message: 'New arrivals count fetched successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to fetch new arrivals count',
    });
  }
};
