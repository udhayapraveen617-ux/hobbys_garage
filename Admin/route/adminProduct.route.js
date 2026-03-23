import express from 'express';
import { requireAdminAuth } from '../../middleware/adminAuth.middleware.js';
import { createProduct, getNewArrivalCount, updateProduct } from '../controller/adminProduct.controller.js';

const adminProductRouter = express.Router();

adminProductRouter.post('/', requireAdminAuth, createProduct);
adminProductRouter.patch('/:productId', requireAdminAuth, updateProduct);
adminProductRouter.get('/new-arrivals/count', requireAdminAuth, getNewArrivalCount);

export default adminProductRouter;
