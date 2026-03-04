import express from 'express';
import userRouter from './user.route.js';
import productRouter from './product.route.js';
import homeRouter from './home.route.js';
import checkoutRouter from './checkout.route.js';
import garageRouter from './garage.route.js';
import orderRouter from './order.route.js';

const route = express.Router();

route.use('/users', userRouter);
route.use('/products', productRouter);
route.use('/home', homeRouter);
route.use('/checkout', checkoutRouter);
route.use('/orders', orderRouter);
route.use('/', garageRouter);

export default route;
