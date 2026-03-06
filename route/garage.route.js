import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  createGarageItem,
  createWishlistItem,
  deleteGarageItem,
  deleteWishlistItem,
  getGarage,
  getGarageFilters,
  getWishlist,
  searchGarage,
  updateGarageItem,
} from '../controller/garage.controller.js';

const garageRouter = express.Router();

const addToGarageRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many add-to-garage requests. Please try again in a minute.',
});

garageRouter.get('/garage/filters', requireAuth, getGarageFilters);
garageRouter.get('/garage/search', requireAuth, searchGarage);
garageRouter.post('/garage', requireAuth, addToGarageRateLimiter, createGarageItem);
garageRouter.get('/garage', requireAuth, getGarage);
garageRouter.patch('/garage/:id', requireAuth, updateGarageItem);
garageRouter.delete('/garage/:id', requireAuth, deleteGarageItem);

garageRouter.post('/wishlist', requireAuth, createWishlistItem);
garageRouter.get('/wishlist', requireAuth, getWishlist);
garageRouter.delete('/wishlist/:id', requireAuth, deleteWishlistItem);

export default garageRouter;
