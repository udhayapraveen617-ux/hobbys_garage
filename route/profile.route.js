import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import {
  getProfileCollection,
  getProfileDashboard,
  updateProfile,
} from '../controller/profile.controller.js';

const profileRouter = express.Router();

profileRouter.get('/', requireAuth, getProfileDashboard);
profileRouter.get('/collection', requireAuth, getProfileCollection);
profileRouter.patch('/', requireAuth, updateProfile);

export default profileRouter;
