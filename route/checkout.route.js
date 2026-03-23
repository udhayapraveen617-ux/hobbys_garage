import express from 'express';
import {
  completeCheckoutPayment,
  createPreorderCheckout,
  createStandardCheckout,
  getCheckoutPaymentPage,
  updateCheckoutShippingAddress,
} from '../controller/checkout.controller.js';
import {
  createShippingAddress,
  deleteShippingAddress,
  getShippingAddresses,
  updateShippingAddress,
} from '../controller/shippingAddress.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const checkoutRouter = express.Router();

checkoutRouter.get('/address', requireAuth, getShippingAddresses);
checkoutRouter.post('/address', requireAuth, createShippingAddress);
checkoutRouter.patch('/address/:addressId', requireAuth, updateShippingAddress);
checkoutRouter.delete('/address/:addressId', requireAuth, deleteShippingAddress);
checkoutRouter.post('/preorder', requireAuth, createPreorderCheckout);
checkoutRouter.post('/standard', requireAuth, createStandardCheckout);
checkoutRouter.get('/:checkoutId', requireAuth, getCheckoutPaymentPage);
checkoutRouter.patch('/:checkoutId/address', requireAuth, updateCheckoutShippingAddress);
checkoutRouter.post('/:checkoutId/pay', requireAuth, completeCheckoutPayment);

export default checkoutRouter;
