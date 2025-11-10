// Google Translate API wrapper
const axios = require('axios');
const ISO6391 = require('iso-639-1');
const BCP47 = require('bcp-47');
const { isChinese } = require('./normalize');

const GOOGLE_TRANSLATE_BASE_URL = 'https://www.googleapis.com/language/translate/v2';

/**
 * Detect the language of a query using Google Translate API
 */
async function detectLanguage(query) {
  const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;

  if (!apiKey) {
    throw new Error('GOOGLE_TRANSLATE_API_KEY environment variable is not set');
  }

  console.log('Detecting language for:', query);

  try {
    const response = await axios.get(`${GOOGLE_TRANSLATE_BASE_URL}/detect`, {
      params: {
        key: apiKey,
        q: query
      }
    });

    if (response.data && response.data.data && response.data.data.detections) {
      const detections = {
        language: response.data.data.detections[0][0].language,
        confidence: response.data.data.detections[0][0].confidence,
        alternate: null
      };

      // If there's another language possibility, note it for user review
      if (detections.confidence < 1 && response.data.data.detections.length > 1) {
        detections.alternate = response.data.data.detections[1][0].language;
      }

      detections.languageName = getLanguageName(detections.language);

      return detections;
    }

    throw new Error('Unexpected response format from Google Translate API');
  } catch (error) {
    if (error.response?.data?.error) {
      const apiError = error.response.data.error;
      throw new Error(`[${apiError.code}] ${apiError.message}`);
    }
    throw error;
  }
}

/**
 * Translate text using Google Translate API
 */
async function translateText(query, langFrom, langTo) {
  const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;

  if (!apiKey) {
    throw new Error('GOOGLE_TRANSLATE_API_KEY environment variable is not set');
  }

  console.log(`Translating "${query}" from ${langFrom} to ${langTo}...`);

  try {
    const response = await axios.get(`${GOOGLE_TRANSLATE_BASE_URL}`, {
      params: {
        key: apiKey,
        q: query,
        source: langFrom,
        target: langTo
      }
    });

    if (response.data && response.data.data && response.data.data.translations) {
      let translation = response.data.data.translations[0].translatedText;

      // Normalize non-Chinese translations to lowercase
      if (!isChinese(langTo)) {
        translation = translation.toLowerCase();
      }

      translation = translation.trim().replace(/\s+/g, ' ');

      console.log('Google says:', translation);
      return translation;
    }

    throw new Error('Unexpected response format from Google Translate API');
  } catch (error) {
    if (error.response?.data?.error) {
      const apiError = error.response.data.error;
      throw new Error(`[${apiError.code}] ${apiError.message}`);
    }
    throw error;
  }
}

/**
 * Get human-readable language name from language code
 */
function getLanguageName(langCode) {
  if (ISO6391.validate(langCode)) {
    return ISO6391.getName(langCode);
  }

  const langInfo = BCP47.parse(langCode);
  if (ISO6391.validate(langInfo.language)) {
    let name = ISO6391.getName(langInfo.language);

    if (name === 'Chinese') {
      if (langInfo.region === 'CN') {
        name += ' (Simplified)';
      } else if (langInfo.region === 'TW') {
        name += ' (Traditional)';
      }
    }

    return name;
  }

  return langCode;
}

module.exports = {
  detectLanguage,
  translateText,
  getLanguageName
};
