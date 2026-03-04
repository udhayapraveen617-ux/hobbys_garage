const store = new Map();

export const createRateLimiter = ({ windowMs, max, message }) => {
  return (req, res, next) => {
    const now = Date.now();
    const userKey = String(req.user?.sub || req.ip || 'anonymous');
    const routeKey = `${req.method}:${req.baseUrl}${req.path}`;
    const key = `${userKey}:${routeKey}`;
    const item = store.get(key);

    if (!item || item.expiresAt <= now) {
      store.set(key, { count: 1, expiresAt: now + windowMs });
      return next();
    }

    if (item.count >= max) {
      return res.status(429).json({
        success: false,
        message,
      });
    }

    item.count += 1;
    store.set(key, item);
    return next();
  };
};
