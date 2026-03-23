import express from 'express';
import { adminLogin, adminRegister } from '../controller/adminAuth.controller.js';

const adminAuthRouter = express.Router();

adminAuthRouter.post('/login', adminLogin);
adminAuthRouter.post('/register', adminRegister);

export default adminAuthRouter;
