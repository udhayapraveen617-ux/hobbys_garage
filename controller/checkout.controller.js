import Checkout from '../model/checkout.model.js';
import Product from '../model/product.model.js';
import ProductVariant from '../model/productVariant.model.js';
import Order from '../model/order.model.js';
import PreorderCampaign from '../model/preorderCampaign.model.js';
import Inventory from '../model/inventory.model.js';
import ShippingAddress from '../model/shippingAddress.model.js';

const GST_RATE = 0.18;
const INSURED_SHIPPING_FEE = 0;
const FREE_SHIPPING_THRESHOLD = 18000;

const toObjectIdString = (idValue) => String(idValue || '');

const formatCurrency = (value, currency = 'INR') => {
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  });
  return formatter.format(Number(value || 0));
};

const generateOrderId = () => {
  const stamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `HG-${stamp}${random}`;
};

const buildPaymentMethods = () => {
  return {
    upiApps: ['G-PAY', 'PHONEPE', 'PAYTM', 'OTHER UPI'],
    cards: {
      title: 'Cards (Visa, Mastercard, Amex)',
      subtitle: 'Save cards for future checkout',
    },
    emi: {
      title: 'EMI / Pay Later',
      subtitle: 'Starting at Rs.3,250/mo',
    },
    netbanking: {
      title: 'Netbanking',
      subtitle: 'All major Indian banks',
    },
    cod: {
      title: 'Cash on Delivery',
      subtitle: 'Pay when the order arrives',
    },
  };
};

const buildCarrierMapLink = (shippingAddress) => {
  const addressQuery = [
    shippingAddress.line1,
    shippingAddress.line2,
    shippingAddress.city,
    shippingAddress.state,
    shippingAddress.postalCode,
    shippingAddress.country,
  ]
    .filter(Boolean)
    .join(', ');

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    addressQuery || 'India'
  )}`;
};

const requireUserId = (req, res) => {
  const userId = toObjectIdString(req.user?.userId || req.user?.sub);
  if (!userId) {
    res.status(401).json({
      success: false,
      message: 'Authorization token is required',
    });
    return null;
  }
  return userId;
};

const resolvePaymentId = ({ paymentId, paymentMethod }) => {
  if (paymentId) {
    return paymentId;
  }
  const stamp = Date.now().toString(36).toUpperCase();
  if (paymentMethod === 'cod') {
    return `COD-${stamp}`;
  }
  return `PAY-${stamp}`;
};

const ensureOrderFromCheckout = async ({ checkout, user, payment }) => {
  const existingOrder = await Order.findOne({ checkoutId: checkout._id });
  if (existingOrder) {
    return existingOrder;
  }

  const paidAt = checkout.paidAt || new Date();
  let shippingAddressData;

  const userId = checkout.userId;
  let address = null;

  if (checkout.shippingAddressId) {
    address = await ShippingAddress.findOne({
      _id: checkout.shippingAddressId,
      userId,
    }).lean();
  }

  if (!address) {
    address = await ShippingAddress.findOne({ userId })
      .sort({ isDefault: -1, createdAt: -1 })
      .lean();
  }

  if (address) {
    shippingAddressData = {
      recipientName: String(address.fullName || '').trim(),
      line1: String(address.addressLine || '').trim(),
      line2: '',
      city: String(address.city || '').trim(),
      state: String(address.state || '').trim(),
      postalCode: String(address.pincode || '').trim(),
      country: String(address.country || 'India').trim(),
    };
  } else {
    // Fallback hardcoded
    const recipientName = String(user?.fullName || '').trim() || 'Udhaya Praveen';
    shippingAddressData = {
      recipientName,
      line1: '123 Carbon Fiber Lane, Performance City',
      line2: '',
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '600028',
      country: 'India',
    };
  }

  const estimatedDelivery = new Date(paidAt.getTime() + 3 * 24 * 60 * 60 * 1000);
  const processingEvent = {
    status: 'processing',
    at: paidAt,
    note: 'Payment successful. Order is processing.',
  };

  return Order.create({
    userId: checkout.userId,
    userSnapshot: {
      name: String(user?.fullName || user?.name || '').trim(),
      email: String(user?.email || '').trim(),
    },
    checkoutId: checkout._id,
    productId: checkout.productId,
    orderId: generateOrderId(),
    modelName: checkout.productName,
    quantity: checkout.quantity,
    price: checkout.totalPayable,
    currency: checkout.currency,
    sku: checkout.sku,
    imageUrl: checkout.imageUrl,
    colorway: 'Midnight Purple',
    scale: '1:64 Scale',
    status: 'processing',
    purchasedAt: paidAt,
    estimatedDelivery,
    statusEvents: [processingEvent],
    trackingLogs: [processingEvent],
    payment: {
      paymentId: String(payment?.paymentId || '').trim(),
      method: String(payment?.method || 'unknown').trim(),
      status: 'paid',
    },
    shippingAddress: shippingAddressData,
    carrier: {
      name: 'SpeedX Express',
      trackingNumber: `SX-${String(checkout._id).slice(-8).toUpperCase()}`,
      mapUrl: buildCarrierMapLink(shippingAddressData),
    },
  });
};

const checkoutToPaymentPage = (checkout) => {
  const productLineTotal = checkout.unitPrice * checkout.quantity;

  return {
    checkoutId: checkout._id,
    screen: 'payment',
    orderSummary: {
      title: 'Order Summary',
      product: {
        id: checkout.productId,
        name: checkout.productName,
        sku: checkout.sku,
        imageUrl: checkout.imageUrl,
        quantity: checkout.quantity,
        unitPrice: formatCurrency(checkout.unitPrice, checkout.currency),
        lineTotal: formatCurrency(productLineTotal, checkout.currency),
      },
      priceBreakup: {
        subtotal: formatCurrency(checkout.subtotal, checkout.currency),
        shipping: checkout.shippingFee === 0 ? 'FREE' : formatCurrency(checkout.shippingFee, checkout.currency),
        tax: formatCurrency(checkout.taxAmount, checkout.currency),
      },
      totalPayable: formatCurrency(checkout.totalPayable, checkout.currency),
    },
    paymentMethods: buildPaymentMethods(),
    cta: {
      label: 'COMPLETE PAYMENT',
      action: 'complete_payment',
      endpoint: `/api/checkout/${checkout._id}/pay`,
    },
  };
};

const syncCheckoutWithProduct = async (checkout) => {
  const product = await Product.findById(checkout.productId).lean();
  const variant = checkout.variantId ? await ProductVariant.findById(checkout.variantId).lean() : null;

  if (!product) {
    return { checkout, product: null, variant: null };
  }

  const unitPrice = Number(variant?.price ?? product.price ?? 0);
  const subtotal = unitPrice * checkout.quantity;
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : INSURED_SHIPPING_FEE;
  const taxAmount = Math.round(subtotal * GST_RATE);
  const totalPayable = subtotal + shippingFee + taxAmount;

  const nextProductName = product.name;
  const nextImageUrl = variant?.imageUrl || product.imageUrl || '';
  const nextCurrency = product.currency || 'INR';

  const hasChanges =
    checkout.productName !== nextProductName ||
    checkout.imageUrl !== nextImageUrl ||
    checkout.currency !== nextCurrency ||
    checkout.unitPrice !== unitPrice ||
    checkout.subtotal !== subtotal ||
    checkout.shippingFee !== shippingFee ||
    checkout.taxAmount !== taxAmount ||
    checkout.totalPayable !== totalPayable;

  if (hasChanges) {
    checkout.productName = nextProductName;
    checkout.imageUrl = nextImageUrl;
    checkout.currency = nextCurrency;
    checkout.unitPrice = unitPrice;
    checkout.subtotal = subtotal;
    checkout.shippingFee = shippingFee;
    checkout.taxAmount = taxAmount;
    checkout.totalPayable = totalPayable;
    await checkout.save();
  }

  return { checkout, product, variant };
};

const getPreorderAvailability = ({ campaign, inventory }) => {
  const allocatedSlots = Number(campaign?.slotLimit ?? inventory?.totalUnits ?? 0);
  const bookedSlots = Number(campaign?.slotsSecured ?? inventory?.securedUnits ?? 0);
  const inventoryAllocated = Number(inventory?.totalUnits ?? allocatedSlots);
  const inventoryBooked = Number(inventory?.securedUnits ?? bookedSlots);

  const availableByCampaign = Math.max(0, allocatedSlots - bookedSlots);
  const availableByInventory = Math.max(0, inventoryAllocated - inventoryBooked);
  const availableSlots = Math.min(availableByCampaign, availableByInventory);

  return {
    allocatedSlots,
    bookedSlots,
    availableSlots,
  };
};

const resolveVariantForCheckout = async ({ productId, variantId }) => {
  if (variantId) {
    return ProductVariant.findById(variantId);
  }
  return ProductVariant.findOne({ productId, status: 'active' }).sort({ createdAt: -1 });
};

const createStandardCheckoutFromProduct = async ({ req, res, product, variantId, qty }) => {
  const userId = requireUserId(req, res);
  if (!userId) return res;

  if (product.status === 'soldout') {
    return res.status(409).json({
      success: false,
      message: 'Product is sold out',
    });
  }

  if (product.status === 'preorder') {
    return res.status(409).json({
      success: false,
      message: 'Product is available for pre-order only',
    });
  }

  const variant = await resolveVariantForCheckout({ productId: product._id, variantId });
  if (variantId && !variant) {
    return res.status(404).json({
      success: false,
      message: 'Product variant not found',
    });
  }

  if (variant && String(variant.productId) !== String(product._id)) {
    return res.status(409).json({
      success: false,
      message: 'Variant does not belong to product',
    });
  }

  const unitPrice = Number(variant?.price ?? product.price ?? 0);
  if (unitPrice <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Product price is not configured for checkout',
    });
  }

  const availableStock = Number(product.stockQuantity ?? product.stock ?? 0);
  if (availableStock > 0 && qty > availableStock) {
    return res.status(409).json({
      success: false,
      message: 'Insufficient stock for this product',
      availableStock,
    });
  }

  const subtotal = unitPrice * qty;
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : INSURED_SHIPPING_FEE;
  const taxAmount = Math.round(subtotal * GST_RATE);
  const totalPayable = subtotal + shippingFee + taxAmount;

  const checkout = await Checkout.create({
    userId,
    productId: product._id,
    variantId: variant?._id ?? null,
    productName: product.name,
    sku: variant?.sku || `HG-${String(product._id).slice(-6).toUpperCase()}`,
    imageUrl: variant?.imageUrl || product.imageUrl || '',
    quantity: qty,
    unitPrice,
    subtotal,
    shippingFee,
    taxAmount,
    totalPayable,
    currency: product.currency || 'INR',
    status: 'pending',
  });

  return res.status(201).json({
    success: true,
    message: 'Checkout created',
    redirectTo: `/payment/${checkout._id}`,
    data: checkoutToPaymentPage(checkout),
  });
};

export const createPreorderCheckout = async (req, res) => {
  try {
    const { productId, variantId, quantity = 1 } = req.body;
    const qty = Math.max(1, Number(quantity || 1));

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'productId is required',
      });
    }

    const userId = requireUserId(req, res);
    if (!userId) {
      return;
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    if (product.status !== 'preorder') {
      return createStandardCheckoutFromProduct({ req, res, product, variantId, qty });
    }

    const now = new Date();
    const campaignMatch = {
      productId: product._id,
      status: 'live',
      startsAt: { $lte: now },
      endsAt: { $gt: now },
      ...(variantId ? { variantId } : {}),
    };

    const campaign = await PreorderCampaign.findOne(campaignMatch)
      .sort({ endsAt: 1, createdAt: -1 })
      .lean();

    if (!campaign) {
      return res.status(409).json({
        success: false,
        code: 'PREORDER_NOT_AVAILABLE',
        message: 'Pre-order is not available for this product right now',
      });
    }

    const resolvedVariantId = campaign.variantId || variantId;
    const variant = resolvedVariantId ? await ProductVariant.findById(resolvedVariantId) : null;

    if (!variant) {
      return res.status(404).json({
        success: false,
        message: 'Product variant not found',
      });
    }

    if (String(variant.productId) !== String(product._id)) {
      return res.status(409).json({
        success: false,
        message: 'Variant does not belong to product',
      });
    }

    const inventory = await Inventory.findOne({ variantId: campaign.variantId }).lean();
    const slotStatus = getPreorderAvailability({ campaign, inventory });

    if (slotStatus.availableSlots < qty) {
      return res.status(409).json({
        success: false,
        code: 'ALL_SLOTS_BOOKED',
        message: 'All slots are booked',
        popup: {
          title: 'Slots Full',
          message: 'All slots are booked',
        },
        data: {
          campaignId: campaign._id,
          productId: campaign.productId,
          variantId: campaign.variantId,
          slotStatus,
        },
      });
    }

    const unitPrice = Number(variant.price ?? product.price ?? 0);
    if (unitPrice <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Product price is not configured for checkout',
      });
    }

    const subtotal = unitPrice * qty;
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : INSURED_SHIPPING_FEE;
    const taxAmount = Math.round(subtotal * GST_RATE);
    const totalPayable = subtotal + shippingFee + taxAmount;

    const checkout = await Checkout.create({
      userId,
      productId: product._id,
      variantId: variant._id,
      productName: product.name,
      sku: variant.sku || `HG-${String(product._id).slice(-6).toUpperCase()}`,
      imageUrl: variant.imageUrl || product.imageUrl || '',
      quantity: qty,
      unitPrice,
      subtotal,
      shippingFee,
      taxAmount,
      totalPayable,
      currency: product.currency || 'INR',
      status: 'pending',
    });

    return res.status(201).json({
      success: true,
      message: 'Pre-order checkout created',
      redirectTo: `/payment/${checkout._id}`,
      data: {
        ...checkoutToPaymentPage(checkout),
        preorder: {
          campaignId: campaign._id,
          productId: campaign.productId,
          variantId: campaign.variantId,
          slotStatus,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to create pre-order checkout',
      error: error.message,
    });
  }
};

export const getCheckoutPaymentPage = async (req, res) => {
  try {
    const { checkoutId } = req.params;
    const checkout = await Checkout.findById(checkoutId);

    if (!checkout) {
      return res.status(404).json({
        success: false,
        message: 'Checkout not found',
      });
    }

    const { checkout: syncedCheckout, product, variant } = await syncCheckoutWithProduct(checkout);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product linked to checkout not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Checkout fetched successfully',
      data: checkoutToPaymentPage(syncedCheckout),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch checkout',
      error: error.message,
    });
  }
};

export const completeCheckoutPayment = async (req, res) => {
  try {
    const { checkoutId } = req.params;
    const { paymentMethod = 'unknown', paymentId } = req.body;
    const checkout = await Checkout.findById(checkoutId);

    if (!checkout) {
      return res.status(404).json({
        success: false,
        message: 'Checkout not found',
      });
    }

    if (checkout.status === 'paid') {
      const order = await Order.findOne({ checkoutId: checkout._id }).lean();
      return res.status(200).json({
        success: true,
        message: 'Payment already completed',
        data: {
          checkoutId: checkout._id,
          status: checkout.status,
          paidAt: checkout.paidAt,
          orderId: order?.orderId || null,
          redirectTo: `/orders/success/${checkout._id}`,
        },
      });
    }

    checkout.status = 'paid';
    checkout.paymentMethod = ['upi', 'card', 'emi', 'netbanking', 'cod'].includes(paymentMethod)
      ? paymentMethod
      : 'unknown';
    checkout.paidAt = new Date();
    await checkout.save();

    const order = await ensureOrderFromCheckout({
      checkout,
      user: {
        fullName: req.user?.name || '',
        email: req.user?.email || '',
      },
      payment: {
        paymentId: resolvePaymentId({ paymentId, paymentMethod: checkout.paymentMethod || paymentMethod }),
        method: checkout.paymentMethod || paymentMethod,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Payment completed successfully',
      data: {
        checkoutId: checkout._id,
        orderId: order.orderId,
        status: checkout.status,
        paidAt: checkout.paidAt,
        totalPayable: formatCurrency(checkout.totalPayable, checkout.currency),
        statusEndpoint: `/api/orders/${order.orderId}/status`,
        redirectTo: `/orders/success/${checkout._id}`,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to complete payment',
      error: error.message,
    });
  }
};

export const updateCheckoutShippingAddress = async (req, res) => {
  try {
    const { checkoutId } = req.params;
    const { addressId } = req.body || {};

    if (!addressId) {
      return res.status(400).json({
        success: false,
        message: 'addressId is required',
      });
    }

    const checkout = await Checkout.findById(checkoutId);
    if (!checkout) {
      return res.status(404).json({
        success: false,
        message: 'Checkout not found',
      });
    }

    checkout.shippingAddressId = addressId;
    await checkout.save();

    return res.status(200).json({
      success: true,
      message: 'Checkout shipping address updated',
      data: {
        checkoutId: checkout._id,
        shippingAddressId: checkout.shippingAddressId,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to update checkout shipping address',
      error: error.message,
    });
  }
};

export const createStandardCheckout = async (req, res) => {
  try {
    const { productId, variantId, quantity = 1 } = req.body;
    const qty = Math.max(1, Number(quantity || 1));

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'productId is required',
      });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    return createStandardCheckoutFromProduct({ req, res, product, variantId, qty });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to create checkout',
      error: error.message,
    });
  }
};

