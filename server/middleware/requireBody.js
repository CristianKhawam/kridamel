// Write requests (POST, PUT, PATCH) must send a JSON object as the body.
// Rejects things like a plain string, a number or a list, so controllers can safely read req.body.name.
module.exports = function requireBody(req, res, next) {
  if (!['POST', 'PUT', 'PATCH'].includes(req.method)) return next();
  const body = req.body;
  if (body !== undefined && (body === null || typeof body !== 'object' || Array.isArray(body))) {
    return res.status(400).json({ error: 'The request body must be a JSON object' });
  }
  next();
};
