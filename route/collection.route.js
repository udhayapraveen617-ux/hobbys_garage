import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  createCollectionItem,
  createWishlistItem,
  deleteCollectionItem,
  deleteWishlistItem,
  getCollection,
  getCollectionFilters,
  getWishlist,
  searchCollection,
  updateCollectionItem,
} from '../controller/collection.controller.js';

const collectionRouter = express.Router();

const addToCollectionRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many add-to-collection requests. Please try again in a minute.',
});

collectionRouter.get('/collection/filters', requireAuth, getCollectionFilters);
collectionRouter.get('/collection/search', requireAuth, searchCollection);
collectionRouter.post('/collection', requireAuth, addToCollectionRateLimiter, createCollectionItem);
collectionRouter.get('/collection', requireAuth, getCollection);
collectionRouter.patch('/collection/:id', requireAuth, updateCollectionItem);
collectionRouter.delete('/collection/:id', requireAuth, deleteCollectionItem);

collectionRouter.post('/wishlist', requireAuth, createWishlistItem);
collectionRouter.get('/wishlist', requireAuth, getWishlist);
collectionRouter.delete('/wishlist/:id', requireAuth, deleteWishlistItem);

export default collectionRouter;

