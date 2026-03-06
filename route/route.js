import express from 'express';
import authRouter from './auth.route.js';
import brandRouter from './brand.route.js';
import brandGalleryRouter from './brandGallery.route.js';
import productRouter from './product.route.js';
import checkoutRouter from './checkout.route.js';
import orderRouter from './order.route.js';
import searchRouter from './search.route.js';
import wishlistRouter from './wishlist.route.js';
import preorderRouter from './preorder.route.js';
import myGarageRouter from './myGarage.route.js';
import productDashboardRouter from './productDashboard.route.js';

const route = express.Router();

route.use('/auth', authRouter);
route.use('/brands', brandRouter);
route.use('/brand-gallery', brandGalleryRouter);
route.use('/products', productRouter);
route.use('/search', searchRouter);
route.use('/wishlist', wishlistRouter);
route.use('/user', myGarageRouter);
route.use('/product-dashboard', productDashboardRouter);
route.use('/checkout', checkoutRouter);
route.use('/preorders', preorderRouter);
route.use('/orders', orderRouter);

export default route;
