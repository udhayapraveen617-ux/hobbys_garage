import ExclusiveLaunch from '../model/exclusiveLaunch.model.js';
import Product from '../model/product.model.js';

const pickProduct = (product) => ({
  id: product?._id || '',
  title: `${product?.scale || ''} ${product?.name || ''}`.trim(),
  subtitle: product?.specialty || product?.themeCollection || '',
  imageUrl: product?.detailImageUrl || product?.imageUrl || product?.images?.[0] || '',
  priceAmount: Number(product?.price || 0),
  currency: product?.currency || 'INR',
});

const resolveActiveLaunch = async () => {
  const now = new Date();
  const launch = await ExclusiveLaunch.findOne({
    active: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
    ],
  })
    .sort({ createdAt: -1 })
    .lean();

  if (!launch) {
    return null;
  }

  let product = null;
  if (launch.productId) {
    product = await Product.findById(launch.productId).lean();
  }

  return {
    id: launch._id,
    badge: launch.badge || 'EXCLUSIVE LAUNCH',
    headline: launch.headline || 'THE 1:12 SCALE',
    title: launch.title || 'BEAST IS HERE',
    ctaLabel: launch.ctaLabel || 'SECURE YOURS',
    ctaSubtitle: launch.ctaSubtitle || 'Limited to 500 units worldwide',
    imageUrl: launch.imageUrl || '',
    product: product ? pickProduct(product) : null,
    productId: launch.productId || '',
    variantId: launch.variantId || '',
  };
};

const resolveFallbackLaunch = async () => {
  const product =
    (await Product.findOne({ isFeatured: true }).sort({ releaseDate: 1, createdAt: -1 }).lean()) ||
    (await Product.findOne({ isNewArrival: true }).sort({ createdAt: -1 }).lean()) ||
    (await Product.findOne().sort({ createdAt: -1 }).lean());

  if (!product) {
    return null;
  }

  return {
    id: 'fallback',
    badge: 'EXCLUSIVE LAUNCH',
    headline: 'THE 1:12 SCALE',
    title: 'BEAST IS HERE',
    ctaLabel: 'SECURE YOURS',
    ctaSubtitle: 'Limited to 500 units worldwide',
    imageUrl: product.detailImageUrl || product.imageUrl || product.images?.[0] || '',
    product: pickProduct(product),
    productId: product._id,
    variantId: '',
  };
};

export const getExclusiveLaunch = async (_req, res) => {
  try {
    const active = await resolveActiveLaunch();
    if (active) {
      return res.status(200).json({ success: true, data: active });
    }

    const fallback = await resolveFallbackLaunch();
    if (!fallback) {
      return res.status(200).json({ success: true, data: null });
    }

    return res.status(200).json({ success: true, data: fallback });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch exclusive launch',
      error: error.message,
    });
  }
};
