import express from 'express';
import {
  getGaragePicks,
  getLimitedProducts,
  getNewDrops,
  getProductById,
  getProducts,
} from '../controller/product.controller.js';

const productRouter = express.Router();

productRouter.get('/product', getProducts);
productRouter.get('/new-drops', getNewDrops);
productRouter.get('/limited', getLimitedProducts);
productRouter.get('/garage-picks', getGaragePicks);
productRouter.get('/:productId', getProductById);

export default productRouter;
