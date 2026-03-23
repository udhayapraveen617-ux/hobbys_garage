import mongoose from 'mongoose';

const checkoutSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      default: null,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    sku: {
      type: String,
      trim: true,
      default: '',
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    quantity: {
      type: Number,
      default: 1,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    shippingFee: {
      type: Number,
      required: true,
      min: 0,
    },
    taxAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    totalPayable: {
      type: Number,
      required: true,
      min: 0,
    },

  currency: {
    type: String,
    trim: true,
    default: 'INR',
  },
  shippingAddressId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ShippingAddress',
    default: null,
  },
  status: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'expired'],
    default: 'pending',
  },
    paymentMethod: {
      type: String,
      enum: ['upi', 'card', 'emi', 'netbanking', 'cod', 'unknown'],
      default: 'unknown',
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

checkoutSchema.index({ userId: 1, createdAt: -1 });
checkoutSchema.index({ userId: 1, status: 1 });

const Checkout = mongoose.model('Checkout', checkoutSchema);

export default Checkout;
