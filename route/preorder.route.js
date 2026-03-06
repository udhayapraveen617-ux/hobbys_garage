import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/rateLimit.middleware.js';
import { createPreorder, getPreorderCampaigns } from '../controller/preorder.controller.js';

const preorderRouter = express.Router();

const preorderRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Too many preorder requests. Please try again in a minute.',
});

preorderRouter.get('/campaigns', getPreorderCampaigns);
preorderRouter.post('/', requireAuth, preorderRateLimiter, createPreorder);

export default preorderRouter;
