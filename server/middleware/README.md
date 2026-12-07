# server/middleware/

Functions with the shape `(req, res, next)` that run **before** a controller. They either stop the request with an error or call `next()` to continue.

**Files**

| File | Does | Responds with |
|---|---|---|
| `notFound.js` ✔ | Runs when no `/api` route matched. (Unknown **pages** get `public/404.html` instead, see `server.js`) | `404 { "error": "Not found" }` |
| `errorHandler.js` ✔ | Catches errors thrown or passed to `next(err)`. Registered last in `server.js`. Safety nets: Mongoose validation → `400` with details, bad id → `400`, duplicate → `409`, too large → `413` | `500 { "error": "Internal server error" }` with no stack trace; the error's own status for expected errors |
| `requireBody.js` ✔ | POST/PUT/PATCH to `/api` must send a JSON object (not a list or a string) | `400` |
| `requireAuth.js` ✔ | Reads the login cookie, checks the JWT and sets `req.user` | `401 { "error": "Not logged in" }` |
| `requireRole.js` ✔ | `requireRole('admin')` checks `req.user.role`; `isOwnerOrAdmin(user, ownerId)` checks ownership of a record | `403 { "error": "You do not have permission to do this" }` |

To send an expected error from a controller, pass it to the error handler with a status:

```js
return next(Object.assign(new Error('Product not found'), { status: 404 }));
```

Tests live next to the file (`errorHandler.test.js`) and run with `npm test`.

Protecting a whole router (see `routes/admin.routes.js`):

```js
router.use(requireAuth, requireRole('admin')); // every route below is admin-only
```

**Rules**
- Permissions are always checked here on the server. Hiding a button in the page is not security.
- Ownership checks ("is this your order?") go in the controller, because they need the record.
