import mongoose from 'mongoose';
const cartItemSchema = new mongoose.Schema(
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
    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
  },
  { timestamps: true }
);
cartItemSchema.index({ userId: 1, productId: 1 }, { unique: true });
cartItemSchema.index({ userId: 1, createdAt: -1 });
const CartItem = mongoose.model('CartItem', cartItemSchema);
export default CartItem;
