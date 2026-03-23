import express from 'express';
import { proxyImage } from '../controller/media.controller.js';

const mediaRouter = express.Router();

mediaRouter.get('/', proxyImage);

export default mediaRouter;
