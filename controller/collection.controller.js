import mongoose from 'mongoose';
import Product from '../model/product.model.js';
import ProductVariant from '../model/productVariant.model.js';
import CollectionItem from '../model/collectionItem.model.js';
import WishlistItem from '../model/wishlistItem.model.js';

const FILTER_BRANDS = ['POP RACE', 'GCD', 'INNO64', 'MINI GT'];
const FILTER_SCALES = ['1:64', '1:43'];
const FILTER_MATERIALS = ['Die-cast Metal', 'Resin'];
const FILTER_MIN_PRICE = 500;
const FILTER_MAX_PRICE = 12000;

const toObjectId = (value) => new mongoose.Types.ObjectId(String(value));

const isValidObjectId = (value) => mongoose.isValidObjectId(value);

const getDemandStatus = (securedUnits = 0, totalUnits = 0) => {
  if (totalUnits <= 0) {
    return 'SOLD_OUT';
  }

  const ratio = securedUnits / totalUnits;
  if (ratio >= 1) {
    return 'SOLD_OUT';
  }
  if (ratio >= 0.75) {
    return 'SLOTS_FILLING_FAST';
  }
  if (ratio >= 0.5) {
    return 'HIGH_DEMAND';
  }
  return 'NORMAL';
};

const getScarcityMessage = (demandStatus) => {
  if (demandStatus === 'SOLD_OUT') {
    return 'SOLD OUT';
  }
  if (demandStatus === 'SLOTS_FILLING_FAST') {
    return 'SLOTS FILLING FAST';
  }
  if (demandStatus === 'HIGH_DEMAND') {
    return 'HIGH DEMAND';
  }
  return 'AVAILABLE';
};

const validateIds = (...ids) => ids.every((id) => isValidObjectId(id));

const validateProduct = async (productId) => {
  if (!validateIds(productId)) {
    return { ok: false, status: 400, message: 'Invalid productId' };
  }

  const product = await Product.findById(productId).select('_id').lean();
  if (!product) {
    return { ok: false, status: 404, message: 'Product not found' };
  }

  return { ok: true, product };
};

const validateVariant = async (productId, variantId) => {
  if (!validateIds(productId, variantId)) {
    return { ok: false, status: 400, message: 'Invalid productId or variantId' };
  }

  const [product, variant] = await Promise.all([
    Product.findById(productId).select('_id').lean(),
    ProductVariant.findById(variantId).select('_id productId scale color era material').lean(),
  ]);

  if (!product) {
    return { ok: false, status: 404, message: 'Product not found' };
  }

  if (!variant) {
    return { ok: false, status: 404, message: 'Product variant not found' };
  }

  if (String(variant.productId) !== String(product._id)) {
    return { ok: false, status: 409, message: 'Variant does not belong to product' };
  }

  return { ok: true, product, variant };
};

const enrichInventory = (inventoryDoc, campaignDoc) => {
  const totalUnits = Number(inventoryDoc?.totalUnits || campaignDoc?.slotLimit || 0);
  const securedUnits = Number(inventoryDoc?.securedUnits || campaignDoc?.slotsSecured || 0);
  const demandStatus = getDemandStatus(securedUnits, totalUnits);
  return {
    totalUnits,
    securedUnits,
    availableUnits: Math.max(0, totalUnits - securedUnits),
    indicator: `${securedUnits} / ${totalUnits} secured`,
    demandStatus,
    scarcityMessage: getScarcityMessage(demandStatus),
  };
};

const buildCampaign = (campaign) => {
  if (!campaign) {
    return null;
  }

  const endsAt = new Date(campaign.endsAt);
  const endsInSeconds = Math.max(0, Math.floor((endsAt.getTime() - Date.now()) / 1000));

  return {
    id: campaign._id,
    campaignName: campaign.campaignName,
    status: campaign.status,
    startsAt: campaign.startsAt,
    endsAt: campaign.endsAt,
    endsInSeconds,
    slotLimit: campaign.slotLimit,
    slotsSecured: campaign.slotsSecured,
  };
};

const buildCheckoutAction = (productId, variantId) => {
  if (!productId || !variantId) {
    return null;
  }

  return {
    label: '+',
    type: 'preorder_checkout',
    method: 'POST',
    endpoint: '/api/checkout/preorder',
    payload: {
      productId,
      variantId,
      quantity: 1,
    },
  };
};

const escapeRegex = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseCsvParam = (value) => {
  if (!value) {
    return [];
  }

  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const parseCollectionFilters = (query = {}) => {
  const brands = parseCsvParam(query.brands || query.brand);
  const scales = parseCsvParam(query.scales || query.scale);
  const materials = parseCsvParam(query.materials || query.material);
  const priceMin = Number.parseInt(query.priceMin, 10);
  const priceMax = Number.parseInt(query.priceMax, 10);

  const minPrice = Number.isNaN(priceMin) ? FILTER_MIN_PRICE : Math.max(FILTER_MIN_PRICE, priceMin);
  const maxPrice = Number.isNaN(priceMax) ? FILTER_MAX_PRICE : Math.min(FILTER_MAX_PRICE, priceMax);

  return {
    brands,
    scales,
    materials,
    minPrice: Math.min(minPrice, maxPrice),
    maxPrice: Math.max(minPrice, maxPrice),
  };
};

const buildFilterConditions = ({ search = '', filters }) => {
  const andConditions = [];

  if (search) {
    andConditions.push({
      $or: [
        { notes: { $regex: search, $options: 'i' } },
        { 'product.name': { $regex: search, $options: 'i' } },
        { 'product.brand': { $regex: search, $options: 'i' } },
      ],
    });
  }

  if (filters.brands.length) {
    andConditions.push({
      $or: filters.brands.map((brand) => ({
        'product.brand': { $regex: `^${escapeRegex(brand)}$`, $options: 'i' },
      })),
    });
  }

  if (filters.scales.length) {
    andConditions.push({
      $or: filters.scales.flatMap((scale) => [
        { 'variant.scale': { $regex: `^${escapeRegex(scale)}$`, $options: 'i' } },
        { 'product.scale': { $regex: `^${escapeRegex(scale)}$`, $options: 'i' } },
      ]),
    });
  }

    if (filters.materials.length) {
      andConditions.push({
        $or: filters.materials.flatMap((material) => [
          { 'variant.material': { $regex: `^${escapeRegex(material)}$`, $options: 'i' } },
          { 'product.material': { $regex: `^${escapeRegex(material)}$`, $options: 'i' } },
        ]),
      });
    }

  andConditions.push({
    'product.price': {
      $gte: filters.minPrice,
      $lte: filters.maxPrice,
    },
  });

  if (!andConditions.length) {
    return null;
  }

  return andConditions.length === 1 ? andConditions[0] : { $and: andConditions };
};

const buildCollectionAggregate = (userId, { skip, limit, search = '', filters, paginate = true }) => {
  const match = {
    userId: toObjectId(userId),
  };

  const filterConditions = buildFilterConditions({ search, filters });

  const pipeline = [
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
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
      $lookup: {
        from: 'pricinghistories',
        localField: 'variantId',
        foreignField: 'variantId',
        as: 'pricing',
      },
    },
    { $unwind: { path: '$pricing', preserveNullAndEmptyArrays: true } },
  ];

  if (filterConditions) {
    pipeline.push({ $match: filterConditions });
  }

  if (paginate) {
    pipeline.push({ $skip: skip }, { $limit: limit });
  }

  return pipeline;
};

const mapCollectionItem = (item) => {
  return {
    id: item._id,
    purchaseDate: item.purchaseDate,
    pricePaid: item.pricePaid,
    notes: item.notes,
    product: item.product
      ? {
          id: item.product._id,
          name: item.product.name,
          brand: item.product.brand,
          imageUrl: item.product.imageUrl,
          status: item.product.status,
        }
      : null,
    variant: item.variant
      ? {
          id: item.variant._id,
          scale: item.variant.scale,
          color: item.variant.color,
          era: item.variant.era,
          material: item.variant.material || null,
        }
      : null,
    inventory: null,
    campaign: null,
    addAction: buildCheckoutAction(item.product?._id, item.variant?._id),
    pricing: item.pricing
      ? {
          originalPrice: item.pricing.originalPrice,
          salePrice: item.pricing.salePrice,
          discountPct: item.pricing.discountPct,
        }
      : null,
  };
};


export const createCollectionItem = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { productId, variantId, purchaseDate = null, pricePaid = 0, notes = '' } = req.body;

    const validation = await validateVariant(productId, variantId);
    if (!validation.ok) {
      return res.status(validation.status).json({ success: false, message: validation.message });
    }

    const created = await CollectionItem.create({
      userId,
      productId,
      variantId,
      purchaseDate,
      pricePaid,
      notes,
    });

    return res.status(201).json({
      success: true,
      message: 'Model added to collection',
      data: created,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'This model already exists in your collection',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to add model to collection',
      error: error.message,
    });
  }
};

export const getCollection = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const filters = parseCollectionFilters(req.query);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isNaN(parsedLimit) || parsedLimit < 1 ? 10 : Math.min(parsedLimit, 50);
    const skip = (page - 1) * limit;

    const [itemsRaw, totalData] = await Promise.all([
      CollectionItem.aggregate(buildCollectionAggregate(userId, { skip, limit, filters })),
      CollectionItem.aggregate([...buildCollectionAggregate(userId, { skip: 0, limit: 0, filters, paginate: false }), { $count: 'total' }]),
    ]);
    const total = totalData[0]?.total || 0;

    return res.status(200).json({
      success: true,
      data: {
        items: itemsRaw.map(mapCollectionItem),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          hasMore: page * limit < total,
        },
        appliedFilters: filters,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch collection',
      error: error.message,
    });
  }
};

export const updateCollectionItem = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid collection item id',
      });
    }

    const allowedUpdates = ['purchaseDate', 'pricePaid', 'notes'];
    const updates = {};
    for (const field of allowedUpdates) {
      if (field in req.body) {
        updates[field] = req.body[field];
      }
    }

    const updated = await CollectionItem.findOneAndUpdate({ _id: id, userId }, updates, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Collection item not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Collection item updated',
      data: updated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to update collection item',
      error: error.message,
    });
  }
};

export const deleteCollectionItem = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid collection item id',
      });
    }

    const removed = await CollectionItem.findOneAndDelete({ _id: id, userId });
    if (!removed) {
      return res.status(404).json({
        success: false,
        message: 'Collection item not found',
      });
    }

    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to delete collection item',
      error: error.message,
    });
  }
};

export const searchCollection = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const q = String(req.query.q || '').trim();
    const filters = parseCollectionFilters(req.query);
    const color = String(req.query.color || '').trim();
    const era = String(req.query.era || '').trim().toUpperCase();
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));

    const pipeline = buildCollectionAggregate(userId, { skip: 0, limit, search: q, filters });

    const dynamicMatch = {};
    if (era) {
      dynamicMatch.$or = [
        { 'variant.era': era },
        { 'product.era': era },
      ];
    }
    if (Object.keys(dynamicMatch).length) {
      pipeline.push({ $match: dynamicMatch });
    }

    const results = await CollectionItem.aggregate(pipeline);

    return res.status(200).json({
      success: true,
      data: {
        total: results.length,
        items: results.map(mapCollectionItem),
        appliedFilters: filters,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to search collection',
      error: error.message,
    });
  }
};

export const createWishlistItem = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { productId, priority = 3 } = req.body;

    const validation = await validateProduct(productId);
    if (!validation.ok) {
      return res.status(validation.status).json({ success: false, message: validation.message });
    }

    const created = await WishlistItem.create({
      userId,
      productId,
      priority,
    });

    return res.status(201).json({
      success: true,
      message: 'Added to wishlist',
      data: created,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'This model already exists in your wishlist',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to add to wishlist',
      error: error.message,
    });
  }
};

export const getWishlist = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      WishlistItem.aggregate([
        { $match: { userId: toObjectId(userId) } },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: skip },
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
            from: 'inventories',
            localField: 'productId',
            foreignField: 'productId',
            as: 'inventory',
          },
        },
        { $unwind: { path: '$inventory', preserveNullAndEmptyArrays: true } },
      ]),
      WishlistItem.countDocuments({ userId }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        items: items.map((item) => ({
          id: item._id,
          priority: item.priority,
          product: item.product
            ? {
                id: item.product._id,
                name: item.product.name,
                brand: item.product.brand,
                imageUrl: item.product.imageUrl,
              }
            : null,
          variant: item.variant
            ? {
                id: item.variant._id,
                scale: item.variant.scale,
                color: item.variant.color,
                era: item.variant.era,
                material: item.variant.material || null,
              }
            : null,
          availability: enrichInventory(item.inventory),
          addAction: buildCheckoutAction(item.product?._id, item.variant?._id),
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          hasMore: page * limit < total,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch wishlist',
      error: error.message,
    });
  }
};

export const deleteWishlistItem = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid wishlist item id',
      });
    }

    const removed = await WishlistItem.findOneAndDelete({ _id: id, userId });
    if (!removed) {
      return res.status(404).json({
        success: false,
        message: 'Wishlist item not found',
      });
    }

    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to delete wishlist item',
      error: error.message,
    });
  }
};

export const getCollectionFilters = async (_req, res) => {
  try {
    const normalizeList = (values = []) =>
      values
        .map((value) => String(value).trim())
        .filter(Boolean);

      const [dynamicBrands, productScales, variantScales, productMaterials, variantMaterials] = await Promise.all([
        Product.distinct('brand', { brand: { $exists: true, $ne: '' } }),
        Product.distinct('scale', { scale: { $exists: true, $ne: '' } }),
        ProductVariant.distinct('scale', { scale: { $exists: true, $ne: '' } }),
        Product.distinct('material', { material: { $exists: true, $ne: '' } }),
        ProductVariant.distinct('material', { material: { $exists: true, $ne: '' } }),
      ]);

    const brands = Array.from(
      new Set([...FILTER_BRANDS, ...normalizeList(dynamicBrands)]),
    ).sort((a, b) => a.localeCompare(b));

    const scaleKey = (value) => {
      const match = String(value).match(/(\d+)\s*:\s*(\d+)/);
      if (!match) return Number.MAX_VALUE;
      return Number(match[2]);
    };

    const scales = Array.from(
      new Set([...FILTER_SCALES, ...normalizeList(productScales), ...normalizeList(variantScales)]),
    ).sort((a, b) => {
      const diff = scaleKey(a) - scaleKey(b);
      if (diff != 0) return diff;
      return a.localeCompare(b);
    });

      const materials = Array.from(
        new Set([...FILTER_MATERIALS, ...normalizeList(productMaterials), ...normalizeList(variantMaterials)]),
      ).sort((a, b) => a.localeCompare(b));

    return res.status(200).json({
      success: true,
      data: {
        brands,
        scales,
        materials,
        priceRange: {
          min: FILTER_MIN_PRICE,
          max: FILTER_MAX_PRICE,
          currency: 'INR',
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch collection filters',
      error: error.message,
    });
  }
};

