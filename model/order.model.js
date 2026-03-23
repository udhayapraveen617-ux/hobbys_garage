import mongoose from 'mongoose';

const statusEventSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: [
        'processing',
        'shipped',
        'out_for_delivery',
        'delivered',
        'cancelled',
        'placed',
        'in_transit',
      ],
      required: true,
    },
    at: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    userSnapshot: {
      name: {
        type: String,
        trim: true,
        default: '',
      },
      email: {
        type: String,
        trim: true,
        lowercase: true,
        default: '',
      },
    },
    checkoutId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Checkout',
      default: null,
      unique: true,
      sparse: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
    },
    orderId: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    modelName: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      default: 1,
      min: 1,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      trim: true,
      default: 'INR',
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
    colorway: {
      type: String,
      trim: true,
      default: '',
    },
    scale: {
      type: String,
      trim: true,
      default: '1:64 Scale',
    },
    status: {
      type: String,
      enum: [
        'processing',
        'shipped',
        'out_for_delivery',
        'delivered',
        'cancelled',
        'placed',
        'in_transit',
      ],
      default: 'processing',
      index: true,
    },
    purchasedAt: {
      type: Date,
      default: Date.now,
    },
    shippedAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    estimatedDelivery: {
      type: Date,
      default: null,
    },
    statusEvents: {
      type: [statusEventSchema],
      default: [],
    },
    trackingLogs: {
      type: [statusEventSchema],
      default: [],
    },
    payment: {
      paymentId: {
        type: String,
        trim: true,
        default: '',
      },
      method: {
        type: String,
        trim: true,
        default: 'unknown',
      },
      status: {
        type: String,
        enum: ['paid', 'pending', 'failed'],
        default: 'paid',
      },
    },
    shippingAddress: {
      recipientName: {
        type: String,
        trim: true,
        default: '',
      },
      line1: {
        type: String,
        trim: true,
        default: '',
      },
      line2: {
        type: String,
        trim: true,
        default: '',
      },
      city: {
        type: String,
        trim: true,
        default: '',
      },
      state: {
        type: String,
        trim: true,
        default: '',
      },
      postalCode: {
        type: String,
        trim: true,
        default: '',
      },
      country: {
        type: String,
        trim: true,
        default: 'India',
      },
    },
    carrier: {
      name: {
        type: String,
        trim: true,
        default: 'SpeedX Express',
      },
      trackingNumber: {
        type: String,
        trim: true,
        default: '',
      },
      mapUrl: {
        type: String,
        trim: true,
        default: '',
      },
    },
  },
  { timestamps: true }
);

orderSchema.index({ userId: 1, purchasedAt: -1 });
orderSchema.index({ userId: 1, status: 1 });

const Order = mongoose.model('Order', orderSchema);

export default Order;
