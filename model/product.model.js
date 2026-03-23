import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
    },
    brand: {
      type: String,
      trim: true,
      default: 'Unknown',
    },
    scale: {
      type: String,
      enum: ['1:64', '1:43', '1:18'],
      default: '1:64',
    },
    themeCollection: {
      type: String,
      trim: true,
      default: '',
    },
    specialty: {
      type: String,
      trim: true,
      default: '',
    },
    material: {
      type: String,
      trim: true,
      default: '',
    },
    era: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      default: 0,
      min: 0,
    },
    images: {
      type: [String],
      default: [],
    },
    stock: {
      type: Number,
      default: 0,
      min: 0,
    },
    isNewDrop: {
      type: Boolean,
      default: false,
    },
    isLimited: {
      type: Boolean,
      default: false,
    },
    isGaragePick: {
      type: Boolean,
      default: false,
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
    uploadBatchId: {
      type: String,
      trim: true,
      default: '',
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    createdByAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    releaseDate: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

productSchema.pre('save', function syncCompatibilityFields(next) {
  if (this.images.length === 0 && this.imageUrl) {
    this.images = [this.imageUrl];
  }

  if (!this.imageUrl && this.images.length > 0) {
    this.imageUrl = this.images[0];
  }

  if (this.isModified('stock') && !this.isModified('stockQuantity')) {
    this.stockQuantity = this.stock;
  } else if (this.isModified('stockQuantity') && !this.isModified('stock')) {
    this.stock = this.stockQuantity;
  }

  if (this.isModified('isNewDrop') && !this.isModified('isNewArrival')) {
    this.isNewArrival = this.isNewDrop;
  } else if (this.isModified('isNewArrival') && !this.isModified('isNewDrop')) {
    this.isNewDrop = this.isNewArrival;
  }

  return next();
});

const Product = mongoose.model('Product', productSchema);

export default Product;
