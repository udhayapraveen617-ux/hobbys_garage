import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { getOrderHistory, getOrderStatus } from '../controller/order.controller.js';

const orderRouter = express.Router();

orderRouter.get('/history', requireAuth, getOrderHistory);
orderRouter.get('/:orderId/status', requireAuth, getOrderStatus);

export default orderRouter;
