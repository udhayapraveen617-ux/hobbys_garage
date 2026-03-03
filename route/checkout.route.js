import express from 'express';
import {
  completeCheckoutPayment,
  createPreorderCheckout,
  getCheckoutPaymentPage,
} from '../controller/checkout.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const checkoutRouter = express.Router();

checkoutRouter.post('/preorder', requireAuth, createPreorderCheckout);
checkoutRouter.get('/:checkoutId', requireAuth, getCheckoutPaymentPage);
checkoutRouter.post('/:checkoutId/pay', requireAuth, completeCheckoutPayment);

export default checkoutRouter;
