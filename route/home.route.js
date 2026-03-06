import express from 'express';
import { getHomeScreen } from '../controller/home.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const homeRouter = express.Router();

homeRouter.get('/', requireAuth, getHomeScreen);

export default homeRouter;
