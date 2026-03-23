import express from 'express';
import { requireAdminAuth } from '../../middleware/adminAuth.middleware.js';
import { createPreorderBundle, createPreorderCampaign } from '../controller/adminPreorder.controller.js';

const adminPreorderRouter = express.Router();

adminPreorderRouter.post('/', requireAdminAuth, createPreorderCampaign);
adminPreorderRouter.post('/bundle', requireAdminAuth, createPreorderBundle);

export default adminPreorderRouter;
