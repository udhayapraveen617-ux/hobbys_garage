import Product from '../model/product.model.js';

const withProductDetailAction = (product) => ({
  ...product,
  tapAction: {
    type: 'navigate',
    endpoint: `/api/product-dashboard/${product._id}`,
    label: 'View Details',
  },
});

export const searchProducts = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();

    if (!q) {
      return res.status(200).json({
        success: true,
        data: [],
        message: 'Search query is empty',
      });
    }

    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');

    const products = await Product.aggregate([
      {
        $lookup: {
          from: 'brands',
          localField: 'brandId',
          foreignField: '_id',
          as: 'brand',
        },
      },
      {
        $unwind: {
          path: '$brand',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $match: {
          $or: [{ name: regex }, { 'brand.name': regex }, { brand: regex }],
        },
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $limit: 50,
      },
    ]);

    return res.status(200).json({
      success: true,
      data: products.map(withProductDetailAction),
      message: 'Search results fetched successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to search products',
    });
  }
};
