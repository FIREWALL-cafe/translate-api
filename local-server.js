// Local development server for testing API endpoints
// Set NODE_ENV to development if not already set (for dotenv-flow to load .env.development.local)
if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'development';
}
require('dotenv-flow').config();
const http = require('http');
const url = require('url');

// Import API handlers
const detectLanguage = require('./api/detect-language');
const translate = require('./api/translate');

const PORT = process.env.PORT || 3002;

// Simple router
const routes = {
  '/api/detect-language': detectLanguage,
  '/api/translate': translate
};

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  console.log(`${req.method} ${pathname}`);

  // Attach query parameters to req object (Vercel-style)
  req.query = parsedUrl.query;

  // Add Express-compatible response methods for Vercel-style handlers
  let statusCode = 200;
  const originalEnd = res.end.bind(res);
  
  res.status = (code) => {
    statusCode = code;
    return res;
  };
  
  res.json = (data) => {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    originalEnd(JSON.stringify(data));
    return res;
  };
  
  res.end = (data) => {
    if (!res.headersSent) {
      res.writeHead(statusCode);
    }
    originalEnd(data);
    return res;
  };

  // Find matching route
  const handler = routes[pathname];

  if (handler) {
    try {
      await handler(req, res);
    } catch (error) {
      console.error('Handler error:', error);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        ok: 0,
        error: 'Internal server error',
        details: error.message
      }));
    }
  } else {
    // 404 Not Found
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      ok: 0,
      error: 'Not found',
      availableEndpoints: Object.keys(routes)
    }));
  }
});

server.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log(`Translation API server running on port ${PORT}`);
  console.log('='.repeat(50));
  console.log('Available endpoints:');
  console.log(`  GET  http://localhost:${PORT}/api/detect-language?query=<text>`);
  console.log(`  POST http://localhost:${PORT}/api/translate`);
  console.log('='.repeat(50));
  console.log('\nEnvironment check:');
  console.log('  GOOGLE_TRANSLATE_API_KEY:', process.env.GOOGLE_TRANSLATE_API_KEY ? '✓ Set' : '✗ Missing');
  console.log('  GOOGLE_SPREADSHEET_ID:', process.env.GOOGLE_SPREADSHEET_ID ? '✓ Set' : '✗ Missing (optional)');
  console.log('  GOOGLE_SERVICE_ACCOUNT_KEY:', process.env.GOOGLE_SERVICE_ACCOUNT_KEY ? '✓ Set' : '✗ Missing (optional)');
  console.log('  SHARED_SECRET:', process.env.SHARED_SECRET ? '✓ Set' : '✗ Missing');
  console.log('='.repeat(50));
  console.log('\nReady for requests!\n');
});
