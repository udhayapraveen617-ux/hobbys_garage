import mongoose from 'mongoose';
import Product from '../model/product.model.js';
import ProductVariant from '../model/productVariant.model.js';
import GarageItem from '../model/garageItem.model.js';
import WishlistItem from '../model/wishlistItem.model.js';
import User from '../model/user.model.js';
import Inventory from '../model/inventory.model.js';
import PricingHistory from '../model/pricingHistory.model.js';
import PreorderCampaign from '../model/preorderCampaign.model.js';
import PreOrder from '../model/preOrder.model.js';
import Notification from '../model/notification.model.js';
import Order from '../model/order.model.js';

const FILTER_BRANDS = ['POP RACE', 'GCD', 'INNO64', 'TARMAC', 'MINI GT'];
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

const validateProductAndVariant = async (productId, variantId) => {
  if (!validateIds(productId, variantId)) {
    return { ok: false, status: 400, message: 'Invalid productId or variantId' };
  }

  const [product, variant] = await Promise.all([
    Product.findById(productId).select('_id').lean(),
    ProductVariant.findById(variantId).select('productId').lean(),
  ]);

  if (!product) {
    return { ok: false, status: 404, message: 'Product not found' };
  }

  if (!variant) {
    return { ok: false, status: 404, message: 'Variant not found' };
  }

  if (String(variant.productId) !== String(product._id)) {
    return { ok: false, status: 422, message: 'Variant does not belong to product' };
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

const buildCheckoutAction = (productId) => {
  if (!productId) {
    return null;
  }

  return {
    label: '+',
    type: 'preorder_checkout',
    method: 'POST',
    endpoint: '/api/checkout/preorder',
    payload: {
      productId,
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

const parseGarageFilters = (query = {}) => {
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
      $or: filters.scales.map((scale) => ({
        'variant.scale': { $regex: `^${escapeRegex(scale)}$`, $options: 'i' },
      })),
    });
  }

  if (filters.materials.length) {
    andConditions.push({
      $or: filters.materials.map((material) => ({
        'variant.material': { $regex: `^${escapeRegex(material)}$`, $options: 'i' },
      })),
    });
  }

  andConditions.push({
    effectivePrice: {
      $gte: filters.minPrice,
      $lte: filters.maxPrice,
    },
  });

  if (!andConditions.length) {
    return null;
  }

  return andConditions.length === 1 ? andConditions[0] : { $and: andConditions };
};

const buildGarageAggregate = (userId, { skip, limit, search = '', filters, paginate = true }) => {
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
        from: 'inventories',
        localField: 'variantId',
        foreignField: 'variantId',
        as: 'inventory',
      },
    },
    { $unwind: { path: '$inventory', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'preordercampaigns',
        let: { variantId: '$variantId' },
        pipeline: [
          { $match: { $expr: { $eq: ['$variantId', '$$variantId'] } } },
          { $sort: { endsAt: 1 } },
          { $limit: 1 },
        ],
        as: 'campaign',
      },
    },
    { $unwind: { path: '$campaign', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'pricinghistories',
        let: { variantId: '$variantId' },
        pipeline: [
          { $match: { $expr: { $eq: ['$variantId', '$$variantId'] } } },
          { $sort: { effectiveFrom: -1, createdAt: -1 } },
          { $limit: 1 },
        ],
        as: 'pricing',
      },
    },
    { $unwind: { path: '$pricing', preserveNullAndEmptyArrays: true } },
    {
      $addFields: {
        effectivePrice: {
          $ifNull: ['$pricing.salePrice', { $ifNull: ['$pricing.originalPrice', '$product.price'] }],
        },
      },
    },
  ];

  if (filterConditions) {
    pipeline.push({ $match: filterConditions });
  }

  if (paginate) {
    pipeline.push({ $skip: skip }, { $limit: limit });
  }

  return pipeline;
};

const mapGarageItem = (item) => {
  const inventory = enrichInventory(item.inventory, item.campaign);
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
    inventory,
    campaign: buildCampaign(item.campaign),
    addAction: buildCheckoutAction(item.product?._id),
    pricing: item.pricing
      ? {
          originalPrice: item.pricing.originalPrice,
          salePrice: item.pricing.salePrice,
          discountPct: item.pricing.discountPct,
        }
      : null,
  };
};

const toDateString = (value) => {
  if (!value) {
    return null;
  }
  return new Date(value).toISOString().slice(0, 10);
};

const getCollectionRarity = (product = {}) => {
  if (product.cardBadge) {
    return product.cardBadge;
  }
  if (product.editionLabel) {
    return product.editionLabel;
  }
  return 'Standard Edition';
};

export const getGarageProfileSummary = async (req, res) => {
  try {
    const userId = req.user?.sub;

    const [user, carsCollected, wishlistCount, inTransit] = await Promise.all([
      User.findById(userId).select('fullName').lean(),
      GarageItem.countDocuments({ userId }),
      WishlistItem.countDocuments({ userId }),
      Order.countDocuments({ userId, status: 'in_transit' }),
    ]);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    return res.status(200).json({
      username: user.fullName,
      carsCollected,
      wishlistCount,
      inTransit,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch profile summary',
      error: error.message,
    });
  }
};

export const getMyCollection = async (req, res) => {
  try {
    const userId = req.user?.sub;

    const items = await GarageItem.aggregate([
      { $match: { userId: toObjectId(userId) } },
      { $sort: { purchaseDate: -1, createdAt: -1, _id: -1 } },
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
          pricePaid: 1,
          createdAt: 1,
          'product.name': 1,
          'product.brand': 1,
          'product.scale': 1,
          'product.imageUrl': 1,
          'product.cardBadge': 1,
          'product.editionLabel': 1,
          'variant.scale': 1,
        },
      },
    ]);

    return res.status(200).json({
      collection: items.map((item) => ({
        productName: item.product?.name || '',
        brand: item.product?.brand || 'Unknown',
        scale: item.variant?.scale || item.product?.scale || '1:64',
        image: item.product?.imageUrl || '',
        rarity: getCollectionRarity(item.product),
        purchasePrice: Number(item.pricePaid || 0),
        purchaseDate: toDateString(item.purchaseDate || item.createdAt),
      })),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch collection',
      error: error.message,
    });
  }
};

export const getGarageOverview = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const filters = parseGarageFilters(req.query);
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isNaN(parsedLimit) || parsedLimit < 1 ? 10 : Math.min(parsedLimit, 50);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const skip = (page - 1) * limit;

    const [garageRaw, garageTotalData, wishlistRaw] = await Promise.all([
      GarageItem.aggregate(buildGarageAggregate(userId, { skip, limit, filters })),
      GarageItem.aggregate([...buildGarageAggregate(userId, { skip: 0, limit: 0, filters, paginate: false }), { $count: 'total' }]),
      WishlistItem.aggregate([
        { $match: { userId: toObjectId(userId) } },
        { $sort: { createdAt: -1, _id: -1 } },
        { $limit: 20 },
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
            from: 'inventories',
            localField: 'variantId',
            foreignField: 'variantId',
            as: 'inventory',
          },
        },
        { $unwind: { path: '$inventory', preserveNullAndEmptyArrays: true } },
      ]),
    ]);
    const garageTotal = garageTotalData[0]?.total || 0;

    const garageItems = garageRaw.map(mapGarageItem);
    const wishlistItems = wishlistRaw.map((item) => {
      const inventory = enrichInventory(item.inventory);
      return {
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
            }
          : null,
        availability: {
          availableUnits: inventory.availableUnits,
          demandStatus: inventory.demandStatus,
          scarcityMessage: inventory.scarcityMessage,
        },
        addAction: buildCheckoutAction(item.product?._id),
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        serverTime: new Date().toISOString(),
        garage: {
          items: garageItems,
          pagination: {
            page,
            limit,
            total: garageTotal,
            totalPages: Math.ceil(garageTotal / limit),
            hasMore: page * limit < garageTotal,
          },
        },
        wishlist: wishlistItems,
        appliedFilters: filters,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch garage overview',
      error: error.message,
    });
  }
};

export const createGarageItem = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { productId, variantId, purchaseDate = null, pricePaid = 0, notes = '' } = req.body;

    const validation = await validateProductAndVariant(productId, variantId);
    if (!validation.ok) {
      return res.status(validation.status).json({ success: false, message: validation.message });
    }

    const created = await GarageItem.create({
      userId,
      productId,
      variantId,
      purchaseDate,
      pricePaid,
      notes,
    });

    return res.status(201).json({
      success: true,
      message: 'Model added to garage',
      data: created,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'This model variant already exists in your garage',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to add model to garage',
      error: error.message,
    });
  }
};

export const getGarage = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const filters = parseGarageFilters(req.query);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isNaN(parsedLimit) || parsedLimit < 1 ? 10 : Math.min(parsedLimit, 50);
    const skip = (page - 1) * limit;

    const [itemsRaw, totalData] = await Promise.all([
      GarageItem.aggregate(buildGarageAggregate(userId, { skip, limit, filters })),
      GarageItem.aggregate([...buildGarageAggregate(userId, { skip: 0, limit: 0, filters, paginate: false }), { $count: 'total' }]),
    ]);
    const total = totalData[0]?.total || 0;

    return res.status(200).json({
      success: true,
      data: {
        items: itemsRaw.map(mapGarageItem),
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
      message: 'Unable to fetch garage',
      error: error.message,
    });
  }
};

export const updateGarageItem = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid garage item id',
      });
    }

    const allowedUpdates = ['purchaseDate', 'pricePaid', 'notes'];
    const updates = {};
    for (const field of allowedUpdates) {
      if (field in req.body) {
        updates[field] = req.body[field];
      }
    }

    const updated = await GarageItem.findOneAndUpdate({ _id: id, userId }, updates, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Garage item not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Garage item updated',
      data: updated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to update garage item',
      error: error.message,
    });
  }
};

export const deleteGarageItem = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid garage item id',
      });
    }

    const removed = await GarageItem.findOneAndDelete({ _id: id, userId });
    if (!removed) {
      return res.status(404).json({
        success: false,
        message: 'Garage item not found',
      });
    }

    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to delete garage item',
      error: error.message,
    });
  }
};

export const searchGarage = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const q = String(req.query.q || '').trim();
    const filters = parseGarageFilters(req.query);
    const color = String(req.query.color || '').trim();
    const era = String(req.query.era || '').trim().toUpperCase();
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));

    const pipeline = buildGarageAggregate(userId, { skip: 0, limit, search: q, filters });

    const dynamicMatch = {};
    if (color) {
      dynamicMatch['variant.color'] = { $regex: color, $options: 'i' };
    }
    if (era) {
      dynamicMatch['variant.era'] = era;
    }
    if (Object.keys(dynamicMatch).length) {
      pipeline.push({ $match: dynamicMatch });
    }

    const results = await GarageItem.aggregate(pipeline);

    return res.status(200).json({
      success: true,
      data: {
        total: results.length,
        items: results.map(mapGarageItem),
        appliedFilters: filters,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to search garage',
      error: error.message,
    });
  }
};

export const createWishlistItem = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { productId, variantId, priority = 3 } = req.body;

    const validation = await validateProductAndVariant(productId, variantId);
    if (!validation.ok) {
      return res.status(validation.status).json({ success: false, message: validation.message });
    }

    const created = await WishlistItem.create({
      userId,
      productId,
      variantId,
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
        message: 'This model variant already exists in your wishlist',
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
            from: 'productvariants',
            localField: 'variantId',
            foreignField: '_id',
            as: 'variant',
          },
        },
        { $unwind: { path: '$variant', preserveNullAndEmptyArrays: true } },
        {
          $lookup: {
            from: 'inventories',
            localField: 'variantId',
            foreignField: 'variantId',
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
          addAction: buildCheckoutAction(item.product?._id),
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

export const getPreorderCampaigns = async (req, res) => {
  try {
    const status = String(req.query.status || 'live').toLowerCase();
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));

    const campaigns = await PreorderCampaign.aggregate([
      { $match: { status } },
      { $sort: { endsAt: 1, createdAt: -1 } },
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
        $lookup: {
          from: 'inventories',
          localField: 'variantId',
          foreignField: 'variantId',
          as: 'inventory',
        },
      },
      { $unwind: { path: '$inventory', preserveNullAndEmptyArrays: true } },
    ]);

    return res.status(200).json({
      success: true,
      data: campaigns.map((campaign) => {
        const inventory = enrichInventory(campaign.inventory, campaign);
        return {
          id: campaign._id,
          campaignName: campaign.campaignName,
          status: campaign.status,
          startsAt: campaign.startsAt,
          endsAt: campaign.endsAt,
          endsInSeconds: Math.max(0, Math.floor((new Date(campaign.endsAt).getTime() - Date.now()) / 1000)),
          slotLimit: campaign.slotLimit,
          slotsSecured: campaign.slotsSecured,
          product: campaign.product
            ? {
                id: campaign.product._id,
                name: campaign.product.name,
                brand: campaign.product.brand,
                imageUrl: campaign.product.imageUrl,
              }
            : null,
          variant: campaign.variant
            ? {
                id: campaign.variant._id,
                scale: campaign.variant.scale,
                color: campaign.variant.color,
                era: campaign.variant.era,
                material: campaign.variant.material || null,
              }
            : null,
          demandStatus: inventory.demandStatus,
          scarcityMessage: inventory.scarcityMessage,
          indicator: inventory.indicator,
          addAction: buildCheckoutAction(campaign.product?._id),
        };
      }),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch preorder campaigns',
      error: error.message,
    });
  }
};

export const createPreorder = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { campaignId, variantId, quantity = 1 } = req.body;
    const qty = Math.max(1, Number.parseInt(quantity, 10) || 1);

    if (!validateIds(campaignId, variantId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid campaignId or variantId',
      });
    }

    const now = new Date();
    const campaign = await PreorderCampaign.findOneAndUpdate(
      {
        _id: campaignId,
        variantId,
        status: 'live',
        startsAt: { $lte: now },
        endsAt: { $gt: now },
        $expr: { $lte: [{ $add: ['$slotsSecured', qty] }, '$slotLimit'] },
      },
      {
        $inc: { slotsSecured: qty, version: 1 },
      },
      { new: true }
    );

    if (!campaign) {
      return res.status(409).json({
        success: false,
        message: 'Slots unavailable or campaign ended',
      });
    }

    const inventory = await Inventory.findOneAndUpdate(
      {
        variantId,
        $expr: { $lte: [{ $add: ['$securedUnits', qty] }, '$totalUnits'] },
      },
      {
        $inc: { securedUnits: qty, version: 1 },
      },
      { new: true }
    );

    if (!inventory) {
      await PreorderCampaign.updateOne({ _id: campaignId }, { $inc: { slotsSecured: -qty, version: 1 } });
      return res.status(409).json({
        success: false,
        message: 'Inventory unavailable for this variant',
      });
    }

    const preorder = await PreOrder.create({
      userId,
      campaignId,
      variantId,
      quantity: qty,
      status: 'secured',
    });

    const demandStatus = getDemandStatus(inventory.securedUnits, inventory.totalUnits);
    if (demandStatus === 'HIGH_DEMAND' || demandStatus === 'SLOTS_FILLING_FAST') {
      await Notification.create({
        userId,
        type: 'DEMAND_SPIKE',
        title: 'Demand is rising',
        message: `${inventory.securedUnits} / ${inventory.totalUnits} secured`,
        payload: {
          variantId,
          campaignId,
          demandStatus,
        },
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Preorder slot secured',
      data: {
        preorderId: preorder._id,
        campaignId,
        variantId,
        quantity: qty,
        inventory: enrichInventory(inventory, campaign),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to create preorder',
      error: error.message,
    });
  }
};

export const getGarageFilters = async (_req, res) => {
  try {
    const dynamicBrands = await Product.distinct('brand', { brand: { $exists: true, $ne: '' } });
    const normalizedDynamicBrands = dynamicBrands
      .map((brand) => String(brand).trim())
      .filter(Boolean);

    const brands = Array.from(new Set([...FILTER_BRANDS, ...normalizedDynamicBrands]));

    return res.status(200).json({
      success: true,
      data: {
        brands,
        scales: FILTER_SCALES,
        materials: FILTER_MATERIALS,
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
      message: 'Unable to fetch garage filters',
      error: error.message,
    });
  }
};
