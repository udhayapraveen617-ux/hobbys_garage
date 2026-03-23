import { requireAuth } from './auth.middleware.js';

export const requireAdmin = (req, res, next) => {
  return requireAuth(req, res, () => {
    if (!req.user?.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Admin access required',
      });
    }

    return next();
  });
};
