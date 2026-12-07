// Central error handler. Express calls it when a route throws or calls next(err).
// It must be registered LAST in server.js and must keep 4 parameters, so Express knows it handles errors.
// Every error leaves the API in the same shape: { "error": "message", "details": [{ field, message }] }.
module.exports = function errorHandler(err, req, res, next) {
  // If part of the response was already sent, let Express close the connection.
  if (res.headersSent) return next(err);

  // The request body was not valid JSON (thrown by express.json()).
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }

  // The request body is bigger than the limit set in server.js.
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large' });
  }

  // Safety net: a Mongoose schema rule failed (a controller missed a check).
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return res.status(400).json({ error: 'Invalid data', details });
  }

  // Safety net: a value could not be converted, e.g. "abc" used as an id.
  if (err.name === 'CastError') {
    return res.status(400).json({ error: `Invalid value for ${err.path}`, details: [{ field: err.path, message: 'has an invalid format' }] });
  }

  // Safety net: a unique index refused a duplicate (email, slug, SKU…).
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    return res.status(409).json({ error: `This ${field} already exists`, details: [{ field, message: 'already exists' }] });
  }

  const status = err.status || err.statusCode || 500;

  // Unexpected error: log the details on the server, but never send them to the browser.
  if (status >= 500) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  }

  // Expected error created on purpose by our code, for example: Object.assign(new Error('Product not found'), { status: 404 })
  res.status(status).json({ error: err.message, ...(err.details && { details: err.details }) });
};
