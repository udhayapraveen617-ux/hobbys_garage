import jwt from 'jsonwebtoken';

export const requireAuth = (req, res, next) => {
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
    req.user = {
      ...payload,
      userId: payload.userId || payload.sub || null,
      name: payload.name || payload.fullName || '',
    };

    if (!req.user.userId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token payload',
      });
    }

    return next();
  } catch (_error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
    });
  }
};
