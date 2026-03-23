import express from 'express';
import { requireAdminAuth } from '../../middleware/adminAuth.middleware.js';
import {
  createAdminImage,
  deleteAdminImage,
  getAdminImages,
} from '../controller/adminImage.controller.js';

const adminImageRouter = express.Router();

adminImageRouter.post('/', requireAdminAuth, createAdminImage);
adminImageRouter.get('/', requireAdminAuth, getAdminImages);
adminImageRouter.delete('/:imageId', requireAdminAuth, deleteAdminImage);

export default adminImageRouter;
