import mongoose from 'mongoose';

const collectionItemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      index: true,
    },
    purchaseDate: {
      type: Date,
      default: null,
    },
    pricePaid: {
      type: Number,
      min: 0,
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1200,
    },
  },
  { timestamps: true }
);

collectionItemSchema.index({ userId: 1, productId: 1, variantId: 1 }, { unique: true });
collectionItemSchema.index({ userId: 1, productId: 1, variantId: 1, createdAt: -1 });

const CollectionItem = mongoose.model('CollectionItem', collectionItemSchema);

export default CollectionItem;

