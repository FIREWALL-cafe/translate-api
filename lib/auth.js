// Authentication middleware for shared secret validation
function validateSharedSecret(secret) {
  const expectedSecret = process.env.SHARED_SECRET;

  if (!expectedSecret) {
    console.error('SHARED_SECRET environment variable is not set');
    return false;
  }

  return secret === expectedSecret;
}

function requireAuth(handler) {
  return async (req, res) => {
    const secret = req.body?.secret || req.query?.secret;

    if (!validateSharedSecret(secret)) {
      console.log('Authentication failed: invalid shared secret');
      return res.status(401).json({
        ok: 0,
        error: 'Shared secret did not match.'
      });
    }

    return handler(req, res);
  };
}

module.exports = { validateSharedSecret, requireAuth };
