import express from 'express';
import { getExclusiveLaunch } from '../controller/exclusiveLaunch.controller.js';

const exclusiveLaunchRouter = express.Router();

exclusiveLaunchRouter.get('/', getExclusiveLaunch);

export default exclusiveLaunchRouter;
