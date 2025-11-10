// Google Spreadsheet integration for translation caching
const { GoogleSpreadsheet } = require('google-spreadsheet');
const { getNormalizedQuery } = require('./normalize');

let spreadsheetCache = null;
let lastLoadTime = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache

/**
 * Get and cache the Google Spreadsheet data
 */
async function getSpreadsheet() {
  const now = Date.now();

  // Return cached spreadsheet if still fresh
  if (spreadsheetCache && (now - lastLoadTime) < CACHE_TTL) {
    return spreadsheetCache;
  }

  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  const serviceAccountKey = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;

  if (!spreadsheetId) {
    console.warn('GOOGLE_SPREADSHEET_ID not set - translations will not be cached');
    return null;
  }

  if (!serviceAccountKey) {
    console.warn('GOOGLE_SERVICE_ACCOUNT_KEY not set - translations will not be cached');
    return null;
  }

  try {
    const doc = new GoogleSpreadsheet(spreadsheetId);
    const credentials = JSON.parse(serviceAccountKey);

    await doc.useServiceAccountAuth(credentials);
    await doc.loadInfo();

    spreadsheetCache = doc;
    lastLoadTime = now;

    console.log('Loaded spreadsheet:', doc.title);
    return doc;
  } catch (error) {
    console.error('Error loading spreadsheet:', error.message);
    return null;
  }
}

/**
 * Get cached translation from spreadsheet
 */
async function getCachedTranslation(query) {
  const doc = await getSpreadsheet();
  if (!doc) return null;

  const normalizedQuery = getNormalizedQuery({ query });

  try {
    // Load the translations sheet
    const sheet = doc.sheetsByTitle['translations'];
    if (!sheet) {
      console.warn('No "translations" sheet found in spreadsheet');
      return null;
    }

    const rows = await sheet.getRows();

    // Search for matching query
    for (const row of rows) {
      const rowQuery = getNormalizedQuery({ query: row.query || row.Query });
      if (rowQuery === normalizedQuery) {
        // Check for override translation first
        if (row.override || row.Override) {
          return {
            value: row.override || row.Override,
            source: 'override',
            sensitive: false
          };
        }

        // Then check for cached Google translation
        if (row.google || row.Google) {
          return {
            value: row.google || row.Google,
            source: 'cached',
            sensitive: false
          };
        }
      }
    }

    // Check sensitive terms sheet
    const sensitiveSheet = doc.sheetsByTitle['sensitive'];
    if (sensitiveSheet) {
      const sensitiveRows = await sensitiveSheet.getRows();
      for (const row of sensitiveRows) {
        const rowQuery = getNormalizedQuery({ query: row.query || row.Query });
        if (rowQuery === normalizedQuery) {
          return {
            value: row.translated || row.Translated,
            source: 'sensitive',
            sensitive: true
          };
        }
      }
    }
  } catch (error) {
    console.error('Error reading from spreadsheet:', error.message);
  }

  return null;
}

/**
 * Save new translation to spreadsheet
 */
async function saveTranslation(search, translation) {
  const doc = await getSpreadsheet();
  if (!doc) {
    console.log('Spreadsheet not available - translation not cached');
    return false;
  }

  try {
    const sheet = doc.sheetsByTitle['translations'];
    if (!sheet) {
      console.warn('No "translations" sheet found - cannot save translation');
      return false;
    }

    const normalizedQuery = getNormalizedQuery(search);

    await sheet.addRow({
      query: normalizedQuery,
      google: translation,
      override: '',
      langFrom: search.langFrom,
      langTo: search.langTo,
      langConfidence: search.langConfidence,
      langAlternate: search.langAlternate || '',
      langName: search.langName || ''
    });

    console.log('Translation saved to spreadsheet');
    return true;
  } catch (error) {
    console.error('Error saving to spreadsheet:', error.message);
    return false;
  }
}

module.exports = {
  getCachedTranslation,
  saveTranslation
};
