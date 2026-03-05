import express from 'express';
import authRouter from './auth.route.js';
import brandRouter from './brand.route.js';
import productRouter from './product.route.js';
import homeRouter from './home.route.js';
import checkoutRouter from './checkout.route.js';
import garageRouter from './garage.route.js';
import orderRouter from './order.route.js';
import searchRouter from './search.route.js';
import wishlistRouter from './wishlist.route.js';

const route = express.Router();

route.use('/auth', authRouter);
route.use('/brands', brandRouter);
route.use('/products', productRouter);
route.use('/search', searchRouter);
route.use('/wishlist', wishlistRouter);
route.use('/home', homeRouter);
route.use('/checkout', checkoutRouter);
route.use('/orders', orderRouter);
route.use('/', garageRouter);

export default route;
