import express from 'express';
import {
  createProduct,
  getAllProducts,
  getBrands,
  getNewArrivalsProducts,
  getProductById,
  getUpcomingProducts,
} from '../controller/product.controller.js';

const productRouter = express.Router();

productRouter.post('/', createProduct);
productRouter.get('/', getAllProducts);
productRouter.get('/upcoming', getUpcomingProducts);
productRouter.get('/new-arrivals', getNewArrivalsProducts);
productRouter.get('/brands', getBrands);
productRouter.get('/:id', getProductById);

export default productRouter;
