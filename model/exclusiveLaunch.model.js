import mongoose from 'mongoose';

const exclusiveLaunchSchema = new mongoose.Schema(
  {
    badge: { type: String, trim: true, default: 'EXCLUSIVE LAUNCH' },
    headline: { type: String, trim: true, default: 'THE 1:12 SCALE' },
    title: { type: String, trim: true, default: 'BEAST IS HERE' },
    ctaLabel: { type: String, trim: true, default: 'SECURE YOURS' },
    ctaSubtitle: { type: String, trim: true, default: 'Limited to 500 units worldwide' },
    imageUrl: { type: String, trim: true, default: '' },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    variantId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductVariant', default: null },
    active: { type: Boolean, default: true },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const ExclusiveLaunch = mongoose.model('ExclusiveLaunch', exclusiveLaunchSchema);

export default ExclusiveLaunch;
