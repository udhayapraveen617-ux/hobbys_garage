import mongoose from 'mongoose';
import Brand from '../../model/brand.model.js';
import Product from '../../model/product.model.js';
import ProductVariant from '../../model/productVariant.model.js';
import PreorderCampaign from '../../model/preorderCampaign.model.js';

const toString = (value) => (value === undefined || value === null ? '' : String(value).trim());

const toNumber = (value) => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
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
  }

  return { update };
};

const resolveStatus = ({ startsAt, endsAt }) => {
  if (!startsAt || !endsAt) return 'upcoming';
  const now = Date.now();
  if (now < startsAt.getTime()) return 'upcoming';
  if (now >= endsAt.getTime()) return 'ended';
  return 'live';
};

export const createPreorderCampaign = async (req, res) => {
  try {
    const { productId, variantId } = req.body;
    const campaignName = toString(req.body.campaignName);
    const slotLimit = toNumber(req.body.slotLimit);
    const startsAt = toDate(req.body.startsAt);
    const endsAt = toDate(req.body.endsAt);

    if (!mongoose.Types.ObjectId.isValid(productId) || !mongoose.Types.ObjectId.isValid(variantId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid productId or variantId',
      });
    }

    if (!startsAt || !endsAt) {
      return res.status(400).json({
        success: false,
        message: 'startsAt and endsAt are required and must be valid dates',
      });
    }

    if (startsAt >= endsAt) {
      return res.status(400).json({
        success: false,
        message: 'endsAt must be after startsAt',
      });
    }

    if (!slotLimit || slotLimit < 1) {
      return res.status(400).json({
        success: false,
        message: 'slotLimit must be a number greater than 0',
      });
    }

    const product = await Product.findById(productId).lean();
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const variant = await ProductVariant.findOne({ _id: variantId, productId }).lean();
    if (!variant) {
      return res.status(404).json({ success: false, message: 'Product variant not found for product' });
    }

    const status = toString(req.body.status) || resolveStatus({ startsAt, endsAt });

    const campaign = await PreorderCampaign.create({
      productId,
      variantId,
      campaignName: campaignName || product.name || '',
      startsAt,
      endsAt,
      slotLimit,
      status,
      slotsSecured: 0,
    });

    await Product.updateOne({ _id: productId }, { $set: { status: 'preorder' } });

    return res.status(201).json({
      success: true,
      message: 'Preorder campaign created successfully',
      data: campaign,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to create preorder campaign',
    });
  }
};

export const createPreorderBundle = async (req, res) => {
  try {
    const productBody = req.body?.product ?? {};
    const variantBody = req.body?.variant ?? {};
    const campaignBody = req.body?.campaign ?? {};

    const name = toString(productBody.name);
    if (!name) {
      return res.status(400).json({ success: false, message: 'product.name is required' });
    }

    const price = toNumber(productBody.price);
    const currency = toString(productBody.currency) || 'INR';
    const imageUrl = toString(productBody.imageUrl);
    const detailImageUrl = toString(productBody.detailImageUrl);

    const brandResolution = await resolveBrand({ brandId: productBody.brandId, brand: productBody.brand });
    if (brandResolution.error) {
      return res.status(400).json({ success: false, message: brandResolution.error });
    }

    const adminId = req.admin?.adminId || null;
    const uploadBatchId = new mongoose.Types.ObjectId().toString();

    const productPayload = {
      name,
      price: price ?? 0,
      currency,
      imageUrl,
      detailImageUrl,
      description: toString(productBody.description),
      scale: toString(productBody.scale),
      themeCollection: toString(productBody.themeCollection),
      specialty: toString(productBody.specialty),
      material: toString(productBody.material),
      era: toString(productBody.era),
      heroTag: toString(productBody.heroTag),
      editionLabel: toString(productBody.editionLabel),
      ctaLabel: toString(productBody.ctaLabel),
      stockLabel: toString(productBody.stockLabel),
      stockTone: toString(productBody.stockTone),
      cardBadge: toString(productBody.cardBadge),
      isNewDrop: toBoolean(productBody.isNewDrop),
      isLimited: toBoolean(productBody.isLimited),
      isGaragePick: toBoolean(productBody.isGaragePick),
      isUpcoming: toBoolean(productBody.isUpcoming),
      isNewArrival: toBoolean(productBody.isNewArrival),
      isFeatured: toBoolean(productBody.isFeatured),
      status: 'preorder',
      createdByAdmin: adminId,
      uploadBatchId,
      ...brandResolution.update,
    };

    const product = new Product(productPayload);
    await product.save();

    const variantPayload = {
      productId: product._id,
      sku: toString(variantBody.sku),
      scale: toString(variantBody.scale) || product.scale || '1:64',
      color: toString(variantBody.color),
      era: toString(variantBody.era) || product.era || '',
      material: toString(variantBody.material) || product.material || '',
      price: toNumber(variantBody.price) ?? product.price ?? null,
      imageUrl: toString(variantBody.imageUrl) || product.imageUrl || '',
      status: toString(variantBody.status) || 'active',
    };

    const variant = new ProductVariant(variantPayload);
    await variant.save();

    const startsAt = toDate(campaignBody.startsAt);
    const endsAt = toDate(campaignBody.endsAt);
    const slotLimit = toNumber(campaignBody.slotLimit);

    if (!startsAt || !endsAt) {
      return res.status(400).json({
        success: false,
        message: 'campaign.startsAt and campaign.endsAt are required and must be valid dates',
      });
    }

    if (startsAt >= endsAt) {
      return res.status(400).json({
        success: false,
        message: 'campaign.endsAt must be after campaign.startsAt',
      });
    }

    if (!slotLimit || slotLimit < 1) {
      return res.status(400).json({
        success: false,
        message: 'campaign.slotLimit must be a number greater than 0',
      });
    }

    const status = toString(campaignBody.status) || resolveStatus({ startsAt, endsAt });

    const campaign = await PreorderCampaign.create({
      productId: product._id,
      variantId: variant._id,
      campaignName: toString(campaignBody.campaignName) || product.name || '',
      startsAt,
      endsAt,
      slotLimit,
      status,
      slotsSecured: 0,
    });

    return res.status(201).json({
      success: true,
      message: 'Preorder product created successfully',
      data: {
        product,
        variant,
        campaign,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to create preorder product',
    });
  }
};
