import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { getMyGarage } from '../controller/garage.controller.js';

const garageRouter = express.Router();

garageRouter.get('/my-garage', requireAuth, getMyGarage);

export default garageRouter;

