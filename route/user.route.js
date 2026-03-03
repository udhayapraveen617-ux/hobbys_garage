import express from 'express';
import { getUserById, loginUser, signupUser } from '../controller/user.controller.js';

const userRouter = express.Router();

userRouter.post('/signup', signupUser);
userRouter.post('/register', signupUser);
userRouter.post('/login', loginUser);
userRouter.get('/:id', getUserById);

export default userRouter;



