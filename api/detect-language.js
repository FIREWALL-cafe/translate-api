// Language detection endpoint
const { allowCors } = require('../lib/cors');
const { detectLanguage } = require('../lib/google-translate');
const { getNormalizedQuery } = require('../lib/normalize');

async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      ok: 0,
      error: 'Method not allowed. Use GET.'
    });
  }

  const { query } = req.query;

  if (!query) {
    return res.status(400).json({
      ok: 0,
      error: 'Missing required parameter: query'
    });
  }

  try {
    const normalizedQuery = getNormalizedQuery({ query });
    console.log('Detect language request for:', normalizedQuery);

    const detections = await detectLanguage(normalizedQuery);

    return res.status(200).json({
      ok: 1,
      language: detections.language,
      confidence: detections.confidence,
      alternate: detections.alternate,
      name: detections.languageName
    });
  } catch (error) {
    console.error('Language detection error:', error);

    return res.status(500).json({
      ok: 0,
      error: 'Error detecting language.',
      details: error.message
    });
  }
}

module.exports = allowCors(handler);
