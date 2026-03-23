import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { getOrderHistory, getOrderStatus, getOrderTracking, updateOrderStatus } from '../controller/order.controller.js';

const orderRouter = express.Router();

orderRouter.get('/history', requireAuth, getOrderHistory);
orderRouter.get('/:orderId/status', requireAuth, getOrderStatus);
orderRouter.get('/:orderId/tracking', requireAuth, getOrderTracking);
orderRouter.patch('/:orderId/status', requireAuth, updateOrderStatus);

export default orderRouter;
