import express from 'express';
import { getBrandGalleryScreen } from '../controller/brandGallery.controller.js';

const brandGalleryRouter = express.Router();

brandGalleryRouter.get('/', getBrandGalleryScreen);

export default brandGalleryRouter;
