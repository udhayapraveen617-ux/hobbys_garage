import mongoose from 'mongoose';
import Product from '../model/product.model.js';
import Brand from '../model/brand.model.js';

const withProductDetailAction = (product) => ({
  ...product,
  tapAction: {
    type: 'navigate',
    endpoint: `/api/product-dashboard/${product._id}`,
    label: 'View Details',
  },
});

const parsePagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

const parseSort = (sortValue = '') => {
  if (sortValue === 'price') {
    return { price: 1, createdAt: -1 };
  }

  if (sortValue === 'launch_date_desc') {
    return { releaseDate: -1, createdAt: -1 };
  }

  if (sortValue === 'newest') {
    return { createdAt: -1 };
  }

  return { createdAt: -1 };
};

const parsePriceRange = (query) => {
  const minPrice = Number(query.minPrice ?? query.priceMin);
  const maxPrice = Number(query.maxPrice ?? query.priceMax);
  const hasMin = Number.isFinite(minPrice);
  const hasMax = Number.isFinite(maxPrice);

  if (!hasMin && !hasMax) {
    return null;
  }

  return {
    ...(hasMin ? { $gte: minPrice } : {}),
    ...(hasMax ? { $lte: maxPrice } : {}),
  };
};

const buildProductFilter = async (query) => {
  const filter = {};

  if (query.brand) {
    const rawBrand = String(query.brand).trim();
    if (mongoose.Types.ObjectId.isValid(rawBrand)) {
      filter.$or = [{ brandId: rawBrand }, { brand: { $regex: `^${rawBrand}$`, $options: 'i' } }];
    } else {
      const brands = await Brand.find({
        name: { $regex: `^${rawBrand}$`, $options: 'i' },
      }).select('_id');
      filter.$or = [
        { brandId: { $in: brands.map((b) => b._id) } },
        { brand: { $regex: `^${rawBrand}$`, $options: 'i' } },
      ];
    }
  }

  if (query.scale) {
    filter.scale = String(query.scale).trim();
  }

  if (query.themeCollection) {
    filter.themeCollection = String(query.themeCollection).trim();
  }

  if (query.specialty) {
    filter.specialty = String(query.specialty).trim();
  }

  if (query.era) {
    filter.era = String(query.era).trim();
  }

  if (query.isNewArrival !== undefined) {
    const normalized = String(query.isNewArrival).trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') {
      filter.isNewArrival = true;
      const windowDays = Number.isFinite(Number(query.newArrivalDays))
        ? Math.max(1, Number(query.newArrivalDays))
        : 30;
      const since = new Date();
      since.setDate(since.getDate() - windowDays);
      filter.createdAt = { $gte: since };
    } else if (normalized === 'false' || normalized === '0') {
      filter.isNewArrival = false;
    }
  }

  const priceRange = parsePriceRange(query);
  if (priceRange) {
    filter.price = priceRange;
  }

  return filter;
};

export const getProducts = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = await buildProductFilter(req.query);
    const hasExplicitSort = typeof req.query.sort === 'string' && String(req.query.sort).trim().length > 0;
    const sort = hasExplicitSort
      ? parseSort(String(req.query.sort))
      : req.query.brand
        ? { releaseDate: -1, createdAt: -1 }
        : parseSort('');

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('brandId', 'name logo')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        products: products.map(withProductDetailAction),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      },
      message: 'Products fetched successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch products',
    });
  }
};

export const getProductById = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'Invalid productId',
      });
    }

    const product = await Product.findById(productId).populate('brandId', 'name logo description').lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        data: {},
        message: 'Product not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        ...withProductDetailAction(product),
        actions: {
          viewDetails: {
            type: 'navigate',
            endpoint: `/api/product-dashboard/${product._id}`,
            label: 'View Details',
          },
        },
      },
      message: 'Product details fetched successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch product',
    });
  }
};

const getSpecialCollection = async (res, flagField, label) => {
  const products = await Product.find({ [flagField]: true })
    .populate('brandId', 'name logo')
    .sort({ createdAt: -1 })
    .lean();

  return res.status(200).json({
    success: true,
    data: products.map(withProductDetailAction),
    message: `${label} fetched successfully`,
  });
};

export const getNewDrops = async (_req, res) => {
  try {
    return await getSpecialCollection(res, 'isNewDrop', 'New drops');
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch new drops',
    });
  }
};

export const getLimitedProducts = async (_req, res) => {
  try {
    return await getSpecialCollection(res, 'isLimited', 'Limited products');
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch limited products',
    });
  }
};

export const getGaragePicks = async (_req, res) => {
  try {
    return await getSpecialCollection(res, 'isGaragePick', 'Garage picks');
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch garage picks',
    });
  }
};
