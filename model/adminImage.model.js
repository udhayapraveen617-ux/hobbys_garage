import mongoose from 'mongoose';

const adminImageSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
      index: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    alt: {
      type: String,
      trim: true,
      default: '',
    },
    kind: {
      type: String,
      enum: ['main', 'detail', 'gallery', 'other'],
      default: 'other',
    },
    tags: {
      type: [String],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  { timestamps: true }
);

adminImageSchema.index({ url: 1 });

const AdminImage = mongoose.model('AdminImage', adminImageSchema);

export default AdminImage;
