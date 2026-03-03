import express from 'express';
import { getHomeFeed } from '../controller/home.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const homeRouter = express.Router();

homeRouter.get('/', requireAuth, getHomeFeed);

export default homeRouter;
