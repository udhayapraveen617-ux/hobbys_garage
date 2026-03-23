import mongoose from 'mongoose';
import ShippingAddress from '../model/shippingAddress.model.js';

const toObjectId = (value) => {
  if (!mongoose.isValidObjectId(value)) {
    return null;
  }
  return new mongoose.Types.ObjectId(String(value));
};

const getUserId = (req) => req.user?.userId || req.user?.sub || null;

const normalizeText = (value) => (value == null ? '' : String(value).trim());

const buildAddressPayload = (body) => {
  return {
    label: normalizeText(body.label),
    fullName: normalizeText(body.fullName),
    phoneNumber: normalizeText(body.phoneNumber),
    pincode: normalizeText(body.pincode),
    city: normalizeText(body.city),
    state: normalizeText(body.state),
    addressLine: normalizeText(body.addressLine),
    country: normalizeText(body.country) || 'India',
    mapImageUrl: normalizeText(body.mapImageUrl),
    isDefault: Boolean(body.isDefault),
  };
};

const validatePayload = (payload) => {
  const required = ['label', 'fullName', 'phoneNumber', 'pincode', 'city', 'state', 'addressLine'];
  for (const key of required) {
    if (!payload[key]) {
      return `${key} is required`;
    }
  }
  return null;
};

const ensureSingleDefault = async (userId, addressId) => {
  await ShippingAddress.updateMany(
    { userId, _id: { $ne: addressId }, isDefault: true },
    { $set: { isDefault: false } }
  );
};

const ensureDefaultExists = async (userId) => {
  const hasDefault = await ShippingAddress.exists({ userId, isDefault: true });
  if (hasDefault) {
    return;
  }
  const latest = await ShippingAddress.findOne({ userId }).sort({ createdAt: -1 }).lean();
  if (latest) {
    await ShippingAddress.updateOne({ _id: latest._id }, { $set: { isDefault: true } });
  }
};

export const getShippingAddresses = async (req, res) => {
  try {
    const userId = getUserId(req);
    const userObjectId = toObjectId(userId);
    if (!userObjectId) {
      return res.status(401).json({ success: false, message: 'Invalid user token payload' });
    }

    const items = await ShippingAddress.find({ userId: userObjectId })
      .sort({ isDefault: -1, createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: items.map((item) => ({
        id: item._id,
        label: item.label,
        fullName: item.fullName,
        phoneNumber: item.phoneNumber,
        pincode: item.pincode,
        city: item.city,
        state: item.state,
        addressLine: item.addressLine,
        mapImageUrl: item.mapImageUrl || '',
        isDefault: Boolean(item.isDefault),
      })),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to fetch shipping addresses',
    });
  }
};

export const createShippingAddress = async (req, res) => {
  try {
    const userId = getUserId(req);
    const userObjectId = toObjectId(userId);
    if (!userObjectId) {
      return res.status(401).json({ success: false, message: 'Invalid user token payload' });
    }

    const payload = buildAddressPayload(req.body);
    const validationError = validatePayload(payload);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const created = await ShippingAddress.create({
      ...payload,
      userId: userObjectId,
    });

    if (created.isDefault) {
      await ensureSingleDefault(userObjectId, created._id);
    } else {
      await ensureDefaultExists(userObjectId);
    }

    return res.status(201).json({
      success: true,
      message: 'Shipping address created',
      data: {
        id: created._id,
        label: created.label,
        fullName: created.fullName,
        phoneNumber: created.phoneNumber,
        pincode: created.pincode,
        city: created.city,
        state: created.state,
        addressLine: created.addressLine,
        mapImageUrl: created.mapImageUrl || '',
        isDefault: Boolean(created.isDefault),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to create shipping address',
    });
  }
};

export const updateShippingAddress = async (req, res) => {
  try {
    const userId = getUserId(req);
    const userObjectId = toObjectId(userId);
    if (!userObjectId) {
      return res.status(401).json({ success: false, message: 'Invalid user token payload' });
    }

    const { addressId } = req.params;
    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({ success: false, message: 'Invalid addressId' });
    }

    const payload = buildAddressPayload(req.body);
    const validationError = validatePayload(payload);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const updated = await ShippingAddress.findOneAndUpdate(
      { _id: addressId, userId: userObjectId },
      payload,
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Shipping address not found' });
    }

    if (updated.isDefault) {
      await ensureSingleDefault(userObjectId, updated._id);
    } else {
      await ensureDefaultExists(userObjectId);
    }

    return res.status(200).json({
      success: true,
      message: 'Shipping address updated',
      data: {
        id: updated._id,
        label: updated.label,
        fullName: updated.fullName,
        phoneNumber: updated.phoneNumber,
        pincode: updated.pincode,
        city: updated.city,
        state: updated.state,
        addressLine: updated.addressLine,
        mapImageUrl: updated.mapImageUrl || '',
        isDefault: Boolean(updated.isDefault),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to update shipping address',
    });
  }
};

export const deleteShippingAddress = async (req, res) => {
  try {
    const userId = getUserId(req);
    const userObjectId = toObjectId(userId);
    if (!userObjectId) {
      return res.status(401).json({ success: false, message: 'Invalid user token payload' });
    }

    const { addressId } = req.params;
    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({ success: false, message: 'Invalid addressId' });
    }

    const deleted = await ShippingAddress.findOneAndDelete({
      _id: addressId,
      userId: userObjectId,
    }).lean();

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Shipping address not found' });
    }

    await ensureDefaultExists(userObjectId);

    return res.status(200).json({
      success: true,
      message: 'Shipping address deleted',
      data: { id: addressId },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to delete shipping address',
    });
  }
};
