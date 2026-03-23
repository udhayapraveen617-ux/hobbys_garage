import Order from '../model/order.model.js';
import Checkout from '../model/checkout.model.js';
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

const normalizeStatus = (status) => {
  switch (status) {
    case 'placed':
      return 'processing';
    case 'in_transit':
      return 'out_for_delivery';
    case 'processing':
    case 'shipped':
    case 'out_for_delivery':
    case 'delivered':
    case 'cancelled':
      return status;
    default:
      return 'processing';
  }
};

const statusMeta = {
  processing: {
    heroTitle: 'Order Confirmed!',
    heroSubtitle: 'Your high-end die-cast is being prepped for the track.',
    summary: 'Order is processing',
  },
  shipped: {
    heroTitle: 'Shipped',
    heroSubtitle: 'Your model is leaving the garage.',
    summary: 'Package has shipped',
  },
  out_for_delivery: {
    heroTitle: 'Out for Delivery',
    heroSubtitle: 'Your collectible is almost there.',
    summary: 'Package is out for delivery',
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

const allowedStatusUpdates = new Set(['processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled']);

const timelineTemplate = [
  { key: 'processing', label: 'Processing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

const statusRank = {
  cancelled: -1,
  processing: 0,
  shipped: 1,
  out_for_delivery: 2,
  delivered: 3,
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
  const normalizedStatus = normalizeStatus(order.status);
  const purchasedAt = order.purchasedAt || order.createdAt || new Date();
  const shippedAt =
    order.shippedAt ||
    (['shipped', 'out_for_delivery', 'delivered'].includes(normalizedStatus)
      ? new Date(purchasedAt.getTime() + 24 * 60 * 60 * 1000)
      : null);
  const deliveredAt =
    order.deliveredAt ||
    (normalizedStatus === 'delivered' ? new Date(purchasedAt.getTime() + 72 * 60 * 60 * 1000) : null);
  const estimatedDelivery =
    order.estimatedDelivery ||
    (normalizedStatus !== 'delivered' ? new Date(purchasedAt.getTime() + 72 * 60 * 60 * 1000) : null);

  const statusLookup = {
    processing: purchasedAt,
    shipped: shippedAt,
    out_for_delivery: shippedAt,
    delivered: deliveredAt,
  };

  if (normalizedStatus === 'cancelled') {
    return timelineTemplate.map((step) => ({
      key: step.key,
      label: step.label,
      state: step.key === 'processing' ? 'completed' : 'cancelled',
      subtitle: step.key === 'processing' ? formatDateTime(statusLookup.processing) : 'Not available',
      timestamp: statusLookup[step.key] || null,
    }));
  }

  const currentRank = statusRank[normalizedStatus] ?? 0;

  return timelineTemplate.map((step) => {
    const stepRank = statusRank[step.key];
    const stepTimestamp = statusLookup[step.key] || null;
    const state = stepRank < currentRank ? 'completed' : stepRank === currentRank ? 'current' : 'upcoming';

    let subtitle = 'Awaiting update';
    if (step.key === 'processing' && stepTimestamp) {
      subtitle = formatDateTime(stepTimestamp);
    } else if (step.key === 'shipped') {
      subtitle = stepTimestamp
        ? `Estimated Delivery: ${formatDate(estimatedDelivery)}`
        : 'Awaiting shipment';
    } else if (step.key === 'out_for_delivery') {
      subtitle = stepTimestamp ? 'Courier out for delivery' : 'Awaiting dispatch';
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

const buildTrackingSteps = (order) => {
  const normalizedStatus = normalizeStatus(order.status);
  const purchasedAt = order.purchasedAt || order.createdAt || new Date();
  const shippedAt =
    order.shippedAt ||
    (['shipped', 'out_for_delivery', 'delivered'].includes(normalizedStatus)
      ? new Date(purchasedAt.getTime() + 24 * 60 * 60 * 1000)
      : null);
  const deliveredAt =
    order.deliveredAt ||
    (normalizedStatus === 'delivered' ? new Date(purchasedAt.getTime() + 72 * 60 * 60 * 1000) : null);
  const estimatedDelivery =
    order.estimatedDelivery ||
    (normalizedStatus !== 'delivered' ? new Date(purchasedAt.getTime() + 72 * 60 * 60 * 1000) : null);

  const steps = [
    {
      key: 'processing',
      title: 'PROCESSING',
      subtitle: formatDateTime(purchasedAt),
    },
    {
      key: 'shipped',
      title: 'SHIPPED',
      subtitle: shippedAt ? formatDateTime(shippedAt) : 'Awaiting shipment',
    },
    {
      key: 'out_for_delivery',
      title: 'OUT FOR DELIVERY',
      subtitle: normalizedStatus === 'out_for_delivery' ? 'Courier out for delivery' : 'Awaiting dispatch',
    },
    {
      key: 'delivered',
      title: 'DELIVERED',
      subtitle: deliveredAt
        ? formatDateTime(deliveredAt)
        : estimatedDelivery
        ? `Estimated: ${formatDate(estimatedDelivery)}`
        : 'Awaiting arrival',
    },
  ];

  if (normalizedStatus === 'cancelled') {
    return steps.map((step) => ({
      ...step,
      state: step.key === 'processing' ? 'completed' : 'cancelled',
    }));
  }

  const rank = {
    processing: 0,
    shipped: 1,
    out_for_delivery: 2,
    delivered: 3,
  };
  const currentRank =
    normalizedStatus === 'delivered'
      ? rank.delivered
      : normalizedStatus === 'out_for_delivery'
      ? rank.out_for_delivery
      : normalizedStatus === 'shipped'
      ? rank.shipped
      : rank.processing;

  return steps.map((step) => {
    const stepRank = rank[step.key] ?? 0;
    return {
      ...step,
      state: stepRank < currentRank ? 'completed' : stepRank === currentRank ? 'current' : 'upcoming',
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

const requireUserId = (req, res) => {
  const userId = req.user?.userId || req.user?.sub || null;
  if (!userId) {
    res.status(401).json({
      success: false,
      message: 'Authorization token is required',
    });
    return null;
  }
  return userId;
};

const normalizeIncomingStatus = (status) => {
  const normalized = String(status || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
  if (normalized === 'in_transit') {
    return 'out_for_delivery';
  }
  if (normalized === 'placed') {
    return 'processing';
  }
  return normalized;
};

export const getOrderHistory = async (req, res) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) {
      return;
    }

    const history = await Order.find({ userId })
      .sort({ purchasedAt: -1, createdAt: -1 })
      .select('orderId productId modelName quantity price currency status purchasedAt imageUrl sku')
      .lean();

    return res.status(200).json({
      history: history.map((item) => ({
        status: normalizeStatus(item.status),
        orderId: item.orderId,
        productId: item.productId,
        modelName: item.modelName,
        quantity: item.quantity ?? 1,
        price: item.price,
        displayPrice: formatPrice(item.price, item.currency),
        imageUrl: item.imageUrl || '',
        sku: item.sku || '',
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
    const userId = requireUserId(req, res);
    if (!userId) {
      return;
    }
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

    const normalizedStatus = normalizeStatus(order.status);
    const meta = statusMeta[normalizedStatus] || statusMeta.processing;
    const timeline = buildTimeline(order);
    let shippingAddress = order.shippingAddress || {};
    if (!shippingAddress.line1 && order.checkoutId) {
      const checkout = await Checkout.findById(order.checkoutId)
        .populate('shippingAddressId')
        .lean();
      const address = checkout?.shippingAddressId || null;
      if (address) {
        shippingAddress = {
          recipientName: address.fullName || '',
          line1: address.addressLine || '',
          line2: '',
          city: address.city || '',
          state: address.state || '',
          postalCode: address.pincode || '',
          country: address.country || 'India',
        };
      }
    }
    const hasShippingAddress =
      Boolean(shippingAddress.line1 || shippingAddress.line2) &&
      Boolean(shippingAddress.city || shippingAddress.state || shippingAddress.postalCode);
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
          status: normalizedStatus,
          summary: meta.summary,
          purchasedAt: order.purchasedAt,
          estimatedDelivery: order.estimatedDelivery || null,
        },
        hero: {
          title: meta.heroTitle,
          subtitle: meta.heroSubtitle,
          icon: normalizedStatus === 'cancelled' ? 'cancelled' : 'confirmed',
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

export const getOrderTracking = async (req, res) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) {
      return;
    }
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

    const normalizedStatus = normalizeStatus(order.status);
    let shippingAddress = order.shippingAddress || {};
    if (!shippingAddress.line1 && order.checkoutId) {
      const checkout = await Checkout.findById(order.checkoutId)
        .populate('shippingAddressId')
        .lean();
      const address = checkout?.shippingAddressId || null;
      if (address) {
        shippingAddress = {
          recipientName: address.fullName || '',
          line1: address.addressLine || '',
          line2: '',
          city: address.city || '',
          state: address.state || '',
          postalCode: address.pincode || '',
          country: address.country || 'India',
        };
      }
    }
    const hasShippingAddress =
      Boolean(shippingAddress.line1 || shippingAddress.line2) &&
      Boolean(shippingAddress.city || shippingAddress.state || shippingAddress.postalCode);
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
          status: normalizedStatus,
          purchasedAt: order.purchasedAt,
          estimatedDelivery: order.estimatedDelivery || null,
        },
        tracking: {
          steps: buildTrackingSteps(order),
        },
        packageDetails: {
          productId: order.productId,
          modelName: order.modelName,
          editionLabel: 'LIMITED EDITION',
          colorway: coalesce(order.colorway, 'Midnight Purple'),
          scale: coalesce(order.scale, '1:64 Scale'),
          sku: coalesce(order.sku, `#${order.orderId}`),
          price: formatPrice(order.price, order.currency),
          priceAmount: Number(order.price || 0),
          quantity: order.quantity ?? 1,
          imageUrl: order.imageUrl || '',
        },
        shipping: {
          recipientName,
          addressLine1: address.line1 || 'Address not provided',
          addressLine2: address.line2 || '',
          carrierName: coalesce(carrier.name, 'SpeedX Express'),
          trackingNumber: coalesce(carrier.trackingNumber, order.orderId),
          mapUrl,
        },
        requiresShippingAddress: !hasShippingAddress,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch order tracking',
      error: error.message,
    });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) {
      return;
    }
    const { orderId } = req.params;
    const { status, note } = req.body || {};

    const nextStatus = normalizeIncomingStatus(status);
    if (!allowedStatusUpdates.has(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order status',
      });
    }

    const order = await Order.findOne({
      userId,
      ...resolveOrderQuery(orderId),
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      });
    }

    const now = new Date();
    order.status = nextStatus;
    if (nextStatus === 'processing' && !order.purchasedAt) {
      order.purchasedAt = now;
    }
    if (nextStatus === 'shipped') {
      order.shippedAt = now;
    }
    if (nextStatus === 'delivered') {
      order.deliveredAt = now;
    }

    const entry = {
      status: nextStatus,
      at: now,
      note: String(note || '').trim(),
    };

    order.statusEvents.push(entry);
    order.trackingLogs.push(entry);
    await order.save();

    return res.status(200).json({
      success: true,
      message: 'Order status updated',
      data: {
        orderId: order.orderId,
        status: normalizeStatus(order.status),
        updatedAt: now,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to update order status',
      error: error.message,
    });
  }
};
