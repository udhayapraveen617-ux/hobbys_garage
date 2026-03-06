import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { getMyGarage } from '../controller/myGarage.controller.js';

const myGarageRouter = express.Router();

myGarageRouter.get('/my-garage', requireAuth, getMyGarage);

export default myGarageRouter;
