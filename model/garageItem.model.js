import mongoose from 'mongoose';

const garageItemSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
    index: true
  },
  variantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProductVariant',
    required: true,
    index: true
  },
  purchaseDate: {
    type: Date,
    default: Date.now
  },
  pricePaid: {
    type: Number,
    min: 0,
    default: 0
  },
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order'
  },
  status: {
    type: String,
    enum: ['received', 'pending', 'returned'],
    default: 'received'
  },
  notes: {
    type: String,
    trim: true,
    maxlength: 500
  }
}, {
  timestamps: true
});

garageItemSchema.index({ userId: 1, variantId: 1, purchaseDate: -1 });

export default mongoose.model('GarageItem', garageItemSchema);

