import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import {
  addProductToCart,
  estimateProductDelivery,
  getProduct360View,
  getProductDashboard,
} from '../controller/productDashboard.controller.js';

const productDashboardRouter = express.Router();

productDashboardRouter.get('/:productId', getProductDashboard);
productDashboardRouter.get('/:productId/view-360', getProduct360View);
productDashboardRouter.post('/:productId/delivery-estimate', estimateProductDelivery);
productDashboardRouter.post('/:productId/cart', requireAuth, addProductToCart);

export default productDashboardRouter;
