// Translation endpoint with caching
const { allowCors } = require('../lib/cors');
const { validateSharedSecret } = require('../lib/auth');
const { translateText } = require('../lib/google-translate');
const { getCachedTranslation, saveTranslation } = require('../lib/spreadsheet');
const { getNormalizedQuery, isChinese } = require('../lib/normalize');

/**
 * Parse request body for form-urlencoded or JSON
 */
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';

    req.on('data', (chunk) => {
      body += chunk.toString();
    });

    req.on('end', () => {
      try {
        // Try JSON first
        if (req.headers['content-type']?.includes('application/json')) {
          resolve(JSON.parse(body));
        } else {
          // Parse form-urlencoded
          const params = new URLSearchParams(body);
          const data = {};
          for (const [key, value] of params.entries()) {
            data[key] = value;
          }
          resolve(data);
        }
      } catch (error) {
        reject(error);
      }
    });

    req.on('error', reject);
  });
}

async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      ok: 0,
      error: 'Method not allowed. Use POST.'
    });
  }

  try {
    const data = await parseBody(req);
    const { query, langFrom, langTo, secret } = data;

    // Validate authentication
    if (!validateSharedSecret(secret)) {
      return res.status(401).json({
        ok: 0,
        error: 'Shared secret did not match.'
      });
    }

    // Validate required parameters
    if (!query || !langFrom || !langTo) {
      return res.status(400).json({
        ok: 0,
        error: 'Missing required parameters: query, langFrom, langTo'
      });
    }

    const normalizedQuery = getNormalizedQuery({ query });
    console.log(`Translate: "${normalizedQuery}" from ${langFrom} to ${langTo}`);

    // Check for cached translation
    const cached = await getCachedTranslation(normalizedQuery);

    if (cached) {
      console.log(`Found ${cached.source} translation: ${cached.value}`);

      return res.status(200).json({
        ok: 1,
        query: query,
        langFrom: langFrom === 'zh-Latn' ? 'zh-CN' : langFrom,
        langTo: langTo,
        translated: cached.value,
        sensitive: cached.sensitive,
        saved: false,
        source: cached.source
      });
    }

    // No cache - get fresh translation from Google
    const translation = await translateText(normalizedQuery, langFrom, langTo);

    // Save to spreadsheet cache
    const saved = await saveTranslation(
      {
        query: normalizedQuery,
        langFrom,
        langTo,
        langConfidence: data.langConfidence,
        langAlternate: data.langAlternate,
        langName: data.langName
      },
      translation
    );

    return res.status(200).json({
      ok: 1,
      query: query,
      langFrom: langFrom === 'zh-Latn' ? 'zh-CN' : langFrom,
      langTo: langTo,
      translated: translation,
      sensitive: false,
      saved: saved,
      source: 'google'
    });
  } catch (error) {
    console.error('Translation error:', error);

    return res.status(500).json({
      ok: 0,
      error: 'Error translating query.',
      details: error.message
    });
  }
}

module.exports = allowCors(handler);
