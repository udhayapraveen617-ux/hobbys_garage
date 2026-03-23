import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import {
  clearCart,
  deleteCartItem,
  getCart,
  updateCartItem,
} from '../controller/cart.controller.js';

const cartRouter = express.Router();

cartRouter.get('/', requireAuth, getCart);
cartRouter.patch('/:cartItemId', requireAuth, updateCartItem);
cartRouter.delete('/:cartItemId', requireAuth, deleteCartItem);
cartRouter.delete('/', requireAuth, clearCart);

export default cartRouter;
