import express from 'express';
import { addToWishlist, getWishlist, removeFromWishlist } from '../controller/wishlist.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const wishlistRouter = express.Router();

wishlistRouter.post('/add', requireAuth, addToWishlist);
wishlistRouter.delete('/remove/:productId', requireAuth, removeFromWishlist);
wishlistRouter.get('/', requireAuth, getWishlist);

export default wishlistRouter;
