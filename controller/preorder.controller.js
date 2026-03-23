import mongoose from 'mongoose';
import Inventory from '../model/inventory.model.js';
import PreorderCampaign from '../model/preorderCampaign.model.js';
import PreOrder from '../model/preOrder.model.js';
import Notification from '../model/notification.model.js';

const CURRENCY_LOCALE = 'en-IN';

const formatPrice = (amount, currency = 'INR') => {
  const formatter = new Intl.NumberFormat(CURRENCY_LOCALE, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  });
  return formatter.format(Number(amount || 0));
};

const getDemandStatus = (securedUnits = 0, totalUnits = 0) => {
  if (totalUnits <= 0) {
    return 'SOLD_OUT';
  }

  const ratio = securedUnits / totalUnits;
  if (ratio >= 1) {
    return 'SOLD_OUT';
  }
  if (ratio >= 0.75) {
    return 'SLOTS_FILLING_FAST';
  }
  if (ratio >= 0.5) {
    return 'HIGH_DEMAND';
  }
  return 'NORMAL';
};

const getScarcityMessage = (demandStatus) => {
  if (demandStatus === 'SOLD_OUT') {
    return 'SOLD OUT';
  }
  if (demandStatus === 'SLOTS_FILLING_FAST') {
    return 'SLOTS FILLING FAST';
  }
  if (demandStatus === 'HIGH_DEMAND') {
    return 'HIGH DEMAND';
  }
  return 'AVAILABLE';
};

const enrichInventory = (inventoryDoc, campaignDoc) => {
  const totalUnits = Number(inventoryDoc?.totalUnits || campaignDoc?.slotLimit || 0);
  const securedUnits = Number(inventoryDoc?.securedUnits || campaignDoc?.slotsSecured || 0);
  const demandStatus = getDemandStatus(securedUnits, totalUnits);
  return {
    totalUnits,
    securedUnits,
    availableUnits: Math.max(0, totalUnits - securedUnits),
    indicator: `${securedUnits} / ${totalUnits} secured`,
    demandStatus,
    scarcityMessage: getScarcityMessage(demandStatus),
  };
};

const isValidObjectId = (value) => mongoose.isValidObjectId(value);

export const getPreorderCampaigns = async (req, res) => {
  try {
    const status = String(req.query.status || 'live').toLowerCase();
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));

    const matchStage = (() => {
      if (status === 'all') {
        return {};
      }
      if (status === 'active') {
        return { status: { $in: ['live', 'upcoming'] } };
      }
      return { status };
    })();

    const campaigns = await PreorderCampaign.aggregate([
      { $match: matchStage },
      { $sort: { endsAt: 1, createdAt: -1 } },
      { $limit: limit },
      {
        $lookup: {
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'productvariants',
          localField: 'variantId',
          foreignField: '_id',
          as: 'variant',
        },
      },
      { $unwind: { path: '$variant', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'inventories',
          localField: 'variantId',
          foreignField: 'variantId',
          as: 'inventory',
        },
      },
      { $unwind: { path: '$inventory', preserveNullAndEmptyArrays: true } },
    ]);

    return res.status(200).json({
      success: true,
      message: 'Preorder campaigns fetched successfully',
      data: campaigns.map((campaign) => {
        const inventory = enrichInventory(campaign.inventory, campaign);
        const unitPrice = Number(campaign?.variant?.price ?? campaign?.product?.price ?? 0);
        const currency = campaign?.product?.currency || 'INR';
        return {
          id: campaign._id,
          campaignName: campaign.campaignName,
          status: campaign.status,
          startsAt: campaign.startsAt,
          endsAt: campaign.endsAt,
          endsInSeconds: Math.max(0, Math.floor((new Date(campaign.endsAt).getTime() - Date.now()) / 1000)),
          slotLimit: campaign.slotLimit,
          slotsSecured: campaign.slotsSecured,
          product: campaign.product
            ? {
                id: campaign.product._id,
                name: campaign.product.name,
                brand: campaign.product.brand,
                imageUrl: campaign.product.imageUrl,
              }
            : null,
          variant: campaign.variant
            ? {
                id: campaign.variant._id,
                scale: campaign.variant.scale,
                color: campaign.variant.color,
                era: campaign.variant.era,
                material: campaign.variant.material || null,
              }
            : null,
          price: {
            amount: unitPrice,
            currency,
            label: formatPrice(unitPrice, currency),
          },
          demandStatus: inventory.demandStatus,
          scarcityMessage: inventory.scarcityMessage,
          indicator: inventory.indicator,
          actions: {
            reserveSlot: {
              type: 'preorder_reserve',
              method: 'POST',
              endpoint: '/api/preorders',
              payload: {
                campaignId: campaign._id,
                variantId: campaign.variant?._id || campaign.variantId,
                quantity: 1,
              },
              label: 'Reserve Slot',
            },
          },
        };
      }),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch preorder campaigns',
      error: error.message,
    });
  }
};

export const createPreorder = async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { campaignId, variantId, quantity = 1 } = req.body;
    const qty = Math.max(1, Number.parseInt(quantity, 10) || 1);

    if (!isValidObjectId(campaignId) || !isValidObjectId(variantId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid campaignId or variantId',
      });
    }

    const now = new Date();
    const campaign = await PreorderCampaign.findOneAndUpdate(
      {
        _id: campaignId,
        variantId,
        status: 'live',
        startsAt: { $lte: now },
        endsAt: { $gt: now },
        $expr: { $lte: [{ $add: ['$slotsSecured', qty] }, '$slotLimit'] },
      },
      {
        $inc: { slotsSecured: qty, version: 1 },
      },
      { new: true }
    );

    if (!campaign) {
      const activeCampaign = await PreorderCampaign.findOne({
        _id: campaignId,
        variantId,
        status: 'live',
      })
        .select('slotLimit slotsSecured')
        .lean();

      if (activeCampaign && Number(activeCampaign.slotsSecured || 0) >= Number(activeCampaign.slotLimit || 0)) {
        return res.status(409).json({
          success: false,
          code: 'ALL_SLOTS_BOOKED',
          message: 'All slots are booked',
          popup: {
            title: 'Slots Full',
            message: 'All slots are booked',
          },
          data: {
            campaignId,
            variantId,
            slotStatus: {
              allocatedSlots: Number(activeCampaign.slotLimit || 0),
              bookedSlots: Number(activeCampaign.slotsSecured || 0),
              availableSlots: 0,
            },
          },
        });
      }

      return res.status(409).json({
        success: false,
        message: 'Slots unavailable or campaign ended',
      });
    }

    const inventory = await Inventory.findOneAndUpdate(
      {
        variantId,
        $expr: { $lte: [{ $add: ['$securedUnits', qty] }, '$totalUnits'] },
      },
      {
        $inc: { securedUnits: qty, version: 1 },
      },
      { new: true }
    );

    if (!inventory) {
      await PreorderCampaign.updateOne({ _id: campaignId }, { $inc: { slotsSecured: -qty, version: 1 } });
      return res.status(409).json({
        success: false,
        message: 'Inventory unavailable for this variant',
      });
    }

    const preorder = await PreOrder.create({
      userId,
      campaignId,
      variantId,
      quantity: qty,
      status: 'secured',
    });

    const demandStatus = getDemandStatus(inventory.securedUnits, inventory.totalUnits);
    if (demandStatus === 'HIGH_DEMAND' || demandStatus === 'SLOTS_FILLING_FAST') {
      await Notification.create({
        userId,
        type: 'DEMAND_SPIKE',
        title: 'Demand is rising',
        message: `${inventory.securedUnits} / ${inventory.totalUnits} secured`,
        payload: {
          variantId,
          campaignId,
          demandStatus,
        },
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Preorder slot secured',
      data: {
        preorderId: preorder._id,
        campaignId,
        variantId,
        quantity: qty,
        inventory: enrichInventory(inventory, campaign),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to create preorder',
      error: error.message,
    });
  }
};
