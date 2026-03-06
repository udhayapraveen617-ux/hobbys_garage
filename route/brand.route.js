import express from 'express';
import { getBrandProducts, getBrands } from '../controller/brand.controller.js';

const brandRouter = express.Router();

brandRouter.get('/', getBrands);
brandRouter.get('/:brandId/products', getBrandProducts);

export default brandRouter;
