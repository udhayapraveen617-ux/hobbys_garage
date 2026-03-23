import mongoose from 'mongoose';

const productVariantSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    sku: {
      type: String,
      trim: true,
      default: '',
    },
    scale: {
      type: String,
      trim: true,
      default: '1:64',
    },
    color: {
      type: String,
      trim: true,
      default: '',
    },
    era: {
      type: String,
      trim: true,
      default: '',
    },
    material: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      min: 0,
      default: null,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  { timestamps: true }
);

productVariantSchema.index({ productId: 1, sku: 1 });
productVariantSchema.index({ productId: 1, scale: 1, color: 1 }, { unique: false });

const ProductVariant = mongoose.model('ProductVariant', productVariantSchema);

export default ProductVariant;
