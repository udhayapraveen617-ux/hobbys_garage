import express from 'express';
import { getBrandGallery, getBrandProducts, getBrands } from '../controller/brand.controller.js';

const brandRouter = express.Router();

brandRouter.get('/', getBrands);
brandRouter.get('/gallery', getBrandGallery);
brandRouter.get('/:brandId/products', getBrandProducts);

export default brandRouter;
