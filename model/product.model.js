import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    brand: {
      type: String,
      trim: true,
      default: 'Unknown',
    },
    scale: {
      type: String,
      trim: true,
      default: '1:64',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    detailImageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    galleryImages: {
      type: [String],
      default: [],
    },
    heroTag: {
      type: String,
      trim: true,
      default: 'HERO STATS',
    },
    editionLabel: {
      type: String,
      trim: true,
      default: 'EDITION: 01/500',
    },
    ctaLabel: {
      type: String,
      trim: true,
      default: 'Pre-Order Now',
    },
    status: {
      type: String,
      enum: ['upcoming', 'preorder', 'live', 'soldout'],
      default: 'upcoming',
    },
    price: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      trim: true,
      default: 'INR',
    },
    stockLabel: {
      type: String,
      trim: true,
      default: 'In Stock',
    },
    stockTone: {
      type: String,
      enum: ['green', 'orange', 'blue', 'red'],
      default: 'green',
    },
    stockQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    cardBadge: {
      type: String,
      trim: true,
      default: '',
    },
    isUpcoming: {
      type: Boolean,
      default: true,
    },
    isNewArrival: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    releaseDate: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const Product = mongoose.model('Product', productSchema);

export default Product;
