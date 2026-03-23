const allowedHosts = new Set([
  'images.unsplash.com',
  'plus.unsplash.com',
  'source.unsplash.com',
]);

const isAllowed = (url) => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return false;
    }
    return allowedHosts.has(parsed.hostname);
  } catch {
    return false;
  }
};

export const proxyImage = async (req, res) => {
  const url = String(req.query.url || '').trim();
  if (!isAllowed(url)) {
    return res.status(400).json({ success: false, message: 'Invalid image url' });
  }

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'image/*',
      },
    });

    if (!response.ok) {
      return res.status(response.status).json({ success: false, message: 'Image fetch failed' });
    }

    const contentType = response.headers.get('content-type') || 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');

    const arrayBuffer = await response.arrayBuffer();
    return res.send(Buffer.from(arrayBuffer));
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Image proxy failed' });
  }
};
