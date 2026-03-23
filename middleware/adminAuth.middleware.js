import jwt from 'jsonwebtoken';

export const requireAdminAuth = (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({
        success: false,
        message: 'Authorization token is required',
      });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({
        success: false,
        message: 'JWT_SECRET is not configured',
      });
    }

    const payload = jwt.verify(token, secret);
    const adminId = payload.adminId || payload.sub || null;

    if (!adminId || payload.role !== 'admin' && payload.role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'Admin access required',
      });
    }

    req.admin = {
      ...payload,
      adminId,
      name: payload.name || '',
      role: payload.role || 'admin',
    };

    return next();
  } catch (_error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
    });
  }
};
