import mongoose from 'mongoose';
import Product from '../model/product.model.js';
import ProductVariant from '../model/productVariant.model.js';
import PricingHistory from '../model/pricingHistory.model.js';
import CartItem from '../model/cartItem.model.js';

const formatCurrency = (value, currency = 'INR') => {
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  });
  return formatter.format(Number(value || 0));
};

const buildDeliveryEstimate = (pincode = '') => {
  const normalized = String(pincode || '').trim();
  const isValid = /^\d{6}$/.test(normalized);

  if (!isValid) {
    return {
      isServiceable: false,
      etaText: 'Enter a valid 6-digit pincode',
      businessDays: null,
      standardOnly: true,
    };
  }

  const firstDigit = Number(normalized[0]);
  const businessDays = firstDigit <= 4 ? 3 : firstDigit <= 7 ? 4 : 5;

  return {
    isServiceable: true,
    etaText: `Standard delivery takes ${businessDays}-${businessDays + 2} business days.`,
    businessDays: {
      min: businessDays,
      max: businessDays + 2,
    },
    standardOnly: true,
  };
};

const mapSpecification = (product, variant) => {
  return [
    {
      key: 'scale',
      label: 'Scale',
      value: variant?.scale || product.scale || '1:64',
    },
    {
      key: 'material',
      label: 'Material',
      value: variant?.material || 'Die-cast',
    },
    {
      key: 'brand',
      label: 'Brand',
      value: product.brand || 'Unknown',
    },
  ];
};

export const getProductDashboard = async (req, res) => {
  try {
    const { productId } = req.params;
    const variantId = String(req.query.variantId || '').trim();

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid productId',
      });
    }

    const [product, variant] = await Promise.all([
      Product.findById(productId).populate('brandId', 'name logo').lean(),
      mongoose.Types.ObjectId.isValid(variantId)
        ? ProductVariant.findById(variantId).lean()
        : null,
    ]);

    const latestPricing = variant?._id
      ? await PricingHistory.findOne({ variantId: variant._id }).sort({ effectiveFrom: -1, createdAt: -1 }).lean()
      : null;

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    const salePrice = Number(variant?.price ?? product.price ?? 0);
    const originalPrice = Number(latestPricing?.originalPrice || salePrice);
    const discountPct =
      latestPricing?.discountPct ??
      (originalPrice > salePrice && originalPrice > 0
        ? Math.round(((originalPrice - salePrice) / originalPrice) * 100)
        : 0);

    const firstGalleryImage = product.galleryImages?.[0] || '';
    const fallbackImage = variant?.imageUrl || product.detailImageUrl || product.imageUrl || '';
    const default360Url = firstGalleryImage || fallbackImage || '';

    return res.status(200).json({
      success: true,
      message: 'Product dashboard fetched successfully',
      data: {
        screen: 'product_dashboard',
        hero: {
          id: product._id,
          title: product.name,
          subtitle: product.specialty || '',
          badges: [
            product.isLimited ? 'LIMITED EDITION' : null,
            product.stockQuantity > 0 || product.stock > 0 ? 'IN STOCK' : 'SOLD OUT',
          ].filter(Boolean),
          media: {
            imageUrl: fallbackImage || product.images?.[0] || '',
            gallery: product.galleryImages || [],
            view360: {
              enabled: Boolean(default360Url),
              label: '360 VIEW',
              endpoint: default360Url ? `/api/product-dashboard/${product._id}/view-360` : null,
              url: default360Url || null,
            },
          },
        },
        variant: variant
          ? {
              id: variant._id,
              scale: variant.scale,
              color: variant.color,
              era: variant.era,
              material: variant.material || null,
            }
          : null,
        pricing: {
          currency: product.currency || 'INR',
          salePrice,
          salePriceLabel: formatCurrency(salePrice, product.currency || 'INR'),
          originalPrice,
          originalPriceLabel: formatCurrency(originalPrice, product.currency || 'INR'),
          discountPct: Number(discountPct || 0),
          discountLabel: discountPct > 0 ? `${discountPct}% OFF` : '',
        },
        specifications: mapSpecification(product, variant),
        deliveryEstimator: {
          inputLabel: 'Enter Pincode',
          ctaLabel: 'Check',
          endpoint: `/api/product-dashboard/${product._id}/delivery-estimate`,
          helperText: 'Standard delivery takes 3-5 business days.',
        },
        collectorNote: {
          heading: "Collector's Note",
          text:
            product.description ||
            'Premium die-cast collectible crafted for detail-focused collectors.',
        },
        actions: {
          addToCart: {
            type: 'add_to_cart',
            method: 'POST',
            endpoint: `/api/product-dashboard/${product._id}/cart`,
            payload: {
              quantity: 1,
            },
            label: 'ADD TO CART',
          },
          buyNow: {
            type: 'preorder_checkout',
            method: 'POST',
            endpoint: '/api/checkout/preorder',
            payload: {
              productId: product._id,
              variantId: variant?._id || null,
              quantity: 1,
            },
            label: 'BUY NOW',
          },
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch product dashboard',
      error: error.message,
    });
  }
};

export const estimateProductDelivery = async (req, res) => {
  try {
    const { productId } = req.params;
    const { pincode = '' } = req.body;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid productId',
      });
    }

    const product = await Product.findById(productId).select('_id name').lean();
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    const estimate = buildDeliveryEstimate(pincode);

    return res.status(200).json({
      success: true,
      message: 'Delivery estimate calculated',
      data: {
        productId: product._id,
        pincode: String(pincode || '').trim(),
        ...estimate,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to estimate delivery',
      error: error.message,
    });
  }
};

export const getProduct360View = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid productId',
      });
    }

    const product = await Product.findById(productId)
      .select('_id name imageUrl detailImageUrl galleryImages')
      .lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    const frames =
      product.galleryImages?.length > 0
        ? product.galleryImages
        : [product.detailImageUrl || product.imageUrl].filter(Boolean);

    return res.status(200).json({
      success: true,
      message: '360 view payload fetched successfully',
      data: {
        productId: product._id,
        title: product.name,
        enabled: frames.length > 0,
        spinMode: 'drag-horizontal',
        totalFrames: frames.length,
        frames,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch 360 view payload',
      error: error.message,
    });
  }
};

export const addProductToCart = async (req, res) => {
  try {
    const { productId } = req.params;
    const quantity = Math.max(1, Number(req.body?.quantity || 1));

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid productId',
      });
    }

    const product = await Product.findById(productId).select('_id name price currency').lean();
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    const userId = req.user?.userId || req.user?.sub;
    const updated = await CartItem.findOneAndUpdate(
      { userId, productId },
      {
        $inc: { quantity },
        $setOnInsert: { userId, productId },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    ).lean();

    return res.status(200).json({
      success: true,
      message: 'Product added to cart',
      data: {
        cartItemId: updated._id,
        productId: product._id,
        productName: product.name,
        quantity: updated.quantity,
        unitPrice: formatCurrency(product.price, product.currency || 'INR'),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to add product to cart',
      error: error.message,
    });
  }
};
