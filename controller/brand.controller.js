import mongoose from 'mongoose';
import Brand from '../model/brand.model.js';
import Product from '../model/product.model.js';

const parsePagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

export const getBrands = async (_req, res) => {
  try {
    const [brands, legacyNames] = await Promise.all([
      Brand.find().sort({ name: 1 }).lean(),
      Product.distinct('brand', { brand: { $exists: true, $ne: '' } }),
    ]);

    const known = new Set(brands.map((b) => String(b.name).toLowerCase()));
    const merged = [...brands];

    for (const legacyName of legacyNames) {
      const normalized = String(legacyName || '').trim();
      if (!normalized || known.has(normalized.toLowerCase())) {
        continue;
      }

      merged.push({
        _id: null,
        name: normalized,
        logo: '',
        description: '',
        totalModels: 0,
      });
    }

    return res.status(200).json({
      success: true,
      data: merged,
      message: 'Brands fetched successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch brands',
    });
  }
};

export const getBrandGallery = async (_req, res) => {
  try {
    const brands = await Brand.find()
      .select('name logo description totalModels galleryImages createdAt')
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: brands,
      message: 'Brand gallery fetched successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch brand gallery',
    });
  }
};

export const getBrandProducts = async (req, res) => {
  try {
    const { brandId } = req.params;
    const { page, limit, skip } = parsePagination(req.query);

    if (!mongoose.Types.ObjectId.isValid(brandId)) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'Invalid brandId',
      });
    }

    const brand = await Brand.findById(brandId).lean();
    if (!brand) {
      return res.status(404).json({
        success: false,
        data: {},
        message: 'Brand not found',
      });
    }

    const [products, total] = await Promise.all([
      Product.find({ brandId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments({ brandId }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        brand,
        products,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      },
      message: 'Brand products fetched successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch brand products',
    });
  }
};
