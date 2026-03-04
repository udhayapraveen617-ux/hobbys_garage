import Product from '../model/product.model.js';

const formatPrice = (amount, currency = 'INR') => {
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  });
  return formatter.format(Number(amount || 0));
};

export const createProduct = async (req, res) => {
  try {
    const {
      name,
      brand = 'Unknown',
      scale = '1:64',
      description = '',
      imageUrl = '',
      detailImageUrl = '',
      galleryImages = [],
      heroTag = 'HERO STATS',
      editionLabel = 'EDITION: 01/500',
      ctaLabel = 'Pre-Order Now',
      status = 'upcoming',
      price = 0,
      currency = 'INR',
      stockLabel = 'In Stock',
      stockTone = 'green',
      stockQuantity = 0,
      cardBadge = '',
      isUpcoming = true,
      isNewArrival = false,
      isFeatured = false,
      releaseDate = null,
    } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'name is required',
      });
    }

    const product = await Product.create({
      name,
      brand,
      scale,
      description,
      imageUrl,
      detailImageUrl,
      galleryImages,
      heroTag,
      editionLabel,
      ctaLabel,
      status,
      price,
      currency,
      stockLabel,
      stockTone,
      stockQuantity,
      cardBadge,
      isUpcoming,
      isNewArrival,
      isFeatured,
      releaseDate,
    });

    return res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to create product',
      error: error.message,
    });
  }
};

export const getUpcomingProducts = async (_req, res) => {
  try {
    const products = await Product.find({ isUpcoming: true })
      .sort({ isFeatured: -1, releaseDate: 1, createdAt: -1 })
      .limit(20);

    return res.status(200).json({
      success: true,
      products,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch upcoming products',
      error: error.message,
    });
  }
};

export const getNewArrivalsProducts = async (_req, res) => {
  try {
    const products = await Product.find({ isNewArrival: true })
      .sort({ createdAt: -1, isFeatured: -1 })
      .limit(20);

    return res.status(200).json({
      success: true,
      products,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch new arrivals',
      error: error.message,
    });
  }
};

export const getAllProducts = async (req, res) => {
  try {
    const parsedPage = Number.parseInt(req.query.page, 10);
    const parsedLimit = Number.parseInt(req.query.limit, 10);

    const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;
    const limit = Number.isNaN(parsedLimit) || parsedLimit < 1 ? 12 : Math.min(parsedLimit, 50);
    const skip = (page - 1) * limit;

    const [products, totalProducts] = await Promise.all([
      Product.aggregate([
        {
          $addFields: {
            sortDate: { $ifNull: ['$releaseDate', '$createdAt'] },
          },
        },
        {
          $sort: {
            sortDate: -1,
            createdAt: -1,
            _id: -1,
          },
        },
        {
          $skip: skip,
        },
        {
          $limit: limit,
        },
      ]),
      Product.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        products,
        pagination: {
          page,
          limit,
          total: totalProducts,
          totalPages: Math.ceil(totalProducts / limit),
          hasMore: skip + products.length < totalProducts,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch products',
      error: error.message,
    });
  }
};

export const getBrands = async (_req, res) => {
  try {
    const brands = await Product.distinct('brand', {
      brand: { $exists: true, $ne: '' },
    });

    const normalized = brands
      .map((item) => String(item).trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    const uniqueByCaseInsensitive = [];
    const seen = new Set();
    for (const brand of normalized) {
      const key = brand.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        uniqueByCaseInsensitive.push(brand);
      }
    }

    return res.status(200).json({
      success: true,
      brands: ['All', ...uniqueByCaseInsensitive],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch brands',
      error: error.message,
    });
  }
};

export const getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findById(id).lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    const relatedCars = await Product.find({
      _id: { $ne: product._id },
      brand: product.brand,
    })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Product details fetched successfully',
      data: {
        id: product._id,
        name: product.name,
        brand: product.brand,
        scale: product.scale,
        description: product.description,
        badge: product.cardBadge,
        status: product.status,
        price: formatPrice(product.price, product.currency),
        rawPrice: product.price,
        currency: product.currency,
        stockLabel: product.stockLabel,
        stockTone: product.stockTone,
        imageUrl: product.imageUrl,
        detailImageUrl: product.detailImageUrl,
        galleryImages: product.galleryImages,
        preorderAction: {
          type: 'preorder_checkout',
          method: 'POST',
          endpoint: '/api/checkout/preorder',
          payload: {
            productId: product._id,
            quantity: 1,
          },
        },
        relatedCars: relatedCars.map((item) => ({
          id: item._id,
          name: item.name,
          brand: item.brand,
          imageUrl: item.imageUrl,
          price: formatPrice(item.price, item.currency),
        })),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch product details',
      error: error.message,
    });
  }
};
