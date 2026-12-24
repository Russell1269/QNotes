const buckets = new Map();

module.exports.createRateLimiter = ({
  windowMs,
  max,
  keyPrefix,
  message = "Too many requests. Please try again later.",
}) => {
  return (req, res, next) => {
    const now = Date.now();
    const principal =
      req.user && req.user._id
        ? String(req.user._id)
        : req.ip || req.socket.remoteAddress || "unknown";
    const key = `${keyPrefix}:${principal}`;
    const entry = buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (entry.count >= max) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      req.flash && req.flash("error", message);
      return res.status(429).json({ success: false, message });
    }

    entry.count += 1;
    return next();
  };
};
