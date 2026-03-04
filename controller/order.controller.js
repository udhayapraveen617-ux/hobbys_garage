import Order from '../model/order.model.js';
import mongoose from 'mongoose';

const formatDate = (value, locale = 'en-US') => {
  if (!value) {
    return null;
  }
  return new Date(value).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const formatTime = (value, locale = 'en-US') => {
  if (!value) {
    return null;
  }
  return new Date(value).toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
  });
};

const formatDateTime = (value, locale = 'en-US') => {
  if (!value) {
    return null;
  }
  return new Date(value).toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const formatPrice = (price, currency = 'INR') => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(price || 0));
};

const coalesce = (...values) => values.find((value) => String(value || '').trim()) || '';

const statusMeta = {
  placed: {
    heroTitle: 'Order Confirmed!',
    heroSubtitle: 'Your high-end die-cast is being prepped for the track.',
    summary: 'Order placed and confirmed',
  },
  in_transit: {
    heroTitle: 'Shipped & In Transit',
    heroSubtitle: 'Your model is en route and closing in fast.',
    summary: 'Package is in transit',
  },
  delivered: {
    heroTitle: 'Delivered',
    heroSubtitle: 'Your collectible has reached your garage.',
    summary: 'Package delivered',
  },
  cancelled: {
    heroTitle: 'Order Cancelled',
    heroSubtitle: 'This order was cancelled before delivery.',
    summary: 'Order cancelled',
  },
};

const timelineTemplate = [
  { key: 'placed', label: 'Order Placed' },
  { key: 'in_transit', label: 'Shipped & In Transit' },
  { key: 'delivered', label: 'Delivered' },
];

const statusRank = {
  cancelled: -1,
  placed: 0,
  in_transit: 1,
  delivered: 2,
};

const buildAddressLines = (shippingAddress = {}) => {
  const linePrimary = [shippingAddress.line1, shippingAddress.line2].filter(Boolean).join(', ');
  const lineSecondary = [shippingAddress.city, shippingAddress.state, shippingAddress.postalCode]
    .filter(Boolean)
    .join(', ');

  const parts = [linePrimary, lineSecondary, shippingAddress.country].filter(Boolean);
  return {
    line1: parts[0] || '',
    line2: parts.slice(1).join(', '),
  };
};

const buildTimeline = (order) => {
  const purchasedAt = order.purchasedAt || order.createdAt || new Date();
  const shippedAt = order.shippedAt || (order.status === 'in_transit' || order.status === 'delivered' ? new Date(purchasedAt.getTime() + 24 * 60 * 60 * 1000) : null);
  const deliveredAt = order.deliveredAt || (order.status === 'delivered' ? new Date(purchasedAt.getTime() + 72 * 60 * 60 * 1000) : null);
  const estimatedDelivery = order.estimatedDelivery || (order.status !== 'delivered' ? new Date(purchasedAt.getTime() + 72 * 60 * 60 * 1000) : null);

  const statusLookup = {
    placed: purchasedAt,
    in_transit: shippedAt,
    delivered: deliveredAt,
  };

  if (order.status === 'cancelled') {
    return timelineTemplate.map((step) => ({
      key: step.key,
      label: step.label,
      state: step.key === 'placed' ? 'completed' : 'cancelled',
      subtitle: step.key === 'placed' ? formatDateTime(statusLookup.placed) : 'Not available',
      timestamp: statusLookup[step.key] || null,
    }));
  }

  const currentRank = statusRank[order.status] ?? 0;

  return timelineTemplate.map((step) => {
    const stepRank = statusRank[step.key];
    const stepTimestamp = statusLookup[step.key] || null;
    const state = stepRank < currentRank ? 'completed' : stepRank === currentRank ? 'current' : 'upcoming';

    let subtitle = 'Awaiting update';
    if (step.key === 'placed' && stepTimestamp) {
      subtitle = formatDateTime(stepTimestamp);
    } else if (step.key === 'in_transit') {
      subtitle = stepTimestamp
        ? `Estimated Delivery: ${formatDate(estimatedDelivery)}`
        : 'Awaiting shipment';
    } else if (step.key === 'delivered') {
      subtitle = stepTimestamp ? formatDateTime(stepTimestamp) : 'Awaiting arrival';
    }

    return {
      key: step.key,
      label: step.label,
      state,
      subtitle,
      timestamp: stepTimestamp,
    };
  });
};

const resolveOrderQuery = (orderId) => {
  if (mongoose.Types.ObjectId.isValid(orderId)) {
    return {
      $or: [{ orderId }, { _id: new mongoose.Types.ObjectId(orderId) }],
    };
  }
  return { orderId };
};

export const getOrderHistory = async (req, res) => {
  try {
    const userId = req.user?.sub;

    const history = await Order.find({ userId })
      .sort({ purchasedAt: -1, createdAt: -1 })
      .select('orderId modelName price currency status purchasedAt imageUrl')
      .lean();

    return res.status(200).json({
      history: history.map((item) => ({
        orderId: item.orderId,
        modelName: item.modelName,
        price: item.price,
        displayPrice: formatPrice(item.price, item.currency),
        status: item.status,
        imageUrl: item.imageUrl || '',
        purchaseDate: formatDate(item.purchasedAt, 'en-IN'),
        purchaseTime: formatTime(item.purchasedAt, 'en-IN'),
      })),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch order history',
      error: error.message,
    });
  }
};

export const getOrderStatus = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { orderId } = req.params;

    const order = await Order.findOne({
      userId,
      ...resolveOrderQuery(orderId),
    }).lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      });
    }

    const meta = statusMeta[order.status] || statusMeta.placed;
    const timeline = buildTimeline(order);
    const shippingAddress = order.shippingAddress || {};
    const carrier = order.carrier || {};
    const recipientName = coalesce(shippingAddress.recipientName, 'Alex Rodriguez');
    const address = buildAddressLines(shippingAddress);
    const addressForMap = [address.line1, address.line2].filter(Boolean).join(', ');
    const mapUrl =
      carrier.mapUrl ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        addressForMap || 'India'
      )}`;

    return res.status(200).json({
      success: true,
      data: {
        order: {
          id: order._id,
          orderId: order.orderId,
          status: order.status,
          summary: meta.summary,
          purchasedAt: order.purchasedAt,
          estimatedDelivery: order.estimatedDelivery || null,
        },
        hero: {
          title: meta.heroTitle,
          subtitle: meta.heroSubtitle,
          icon: order.status === 'cancelled' ? 'cancelled' : 'confirmed',
        },
        timeline,
        packageDetails: {
          heading: 'PACKAGE DETAILS',
          item: {
            modelName: order.modelName,
            editionLabel: 'LIMITED EDITION',
            colorway: coalesce(order.colorway, 'Midnight Purple'),
            scale: coalesce(order.scale, '1:64 Scale'),
            sku: coalesce(order.sku, `#${order.orderId}`),
            price: formatPrice(order.price, order.currency),
            imageUrl: order.imageUrl || '',
          },
        },
        shipping: {
          heading: 'SHIPPING TO',
          recipientName,
          addressLine1: address.line1 || 'Address not provided',
          addressLine2: address.line2 || '',
          carrierHeading: 'CARRIER',
          carrierName: coalesce(carrier.name, 'SpeedX Express'),
          trackingNumber: coalesce(carrier.trackingNumber, order.orderId),
          mapLabel: 'View Map',
          mapUrl,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch order status',
      error: error.message,
    });
  }
};
