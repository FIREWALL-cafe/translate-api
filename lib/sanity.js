// Sanity CMS integration for translation caching
const { createClient } = require('@sanity/client');
const { getNormalizedQuery } = require('./normalize');

let sanityClient = null;

function getSanityClient() {
  if (sanityClient) {
    return sanityClient;
  }

  const projectId = process.env.SANITY_PROJECT_ID;
  const dataset = process.env.SANITY_DATASET;
  const token = process.env.SANITY_API_TOKEN;
  const useCdn = process.env.SANITY_USE_CDN === 'true';

  if (!projectId || !dataset) {
    console.warn('SANITY_PROJECT_ID or SANITY_DATASET not set - translations will not be cached');
    return null;
  }

  if (!token) {
    console.warn('SANITY_API_TOKEN not set - translations will be read-only');
  }

  sanityClient = createClient({
    projectId,
    dataset,
    apiVersion: '2024-01-01',
    token,
    useCdn,
  });

  console.log(`Initialized Sanity client: ${projectId}/${dataset}`);
  return sanityClient;
}

async function getCachedTranslation(query) {
  const client = getSanityClient();
  if (!client) return null;

  const normalizedQuery = getNormalizedQuery({ query });

  try {
    // Query for all matches, prioritizing sensitive translations
    const result = await client.fetch(
      `*[_type == "translation" && query == $query] | order(sensitive desc)[0]{
        translation,
        source,
        sensitive
      }`,
      { query: normalizedQuery }
    );

    if (!result) {
      return null;
    }

    return {
      value: result.translation,
      source: result.source,
      sensitive: result.sensitive || false
    };
  } catch (error) {
    console.error('Error reading from Sanity:', error.message);
    return null;
  }
}

async function saveTranslation(search, translation) {
  const client = getSanityClient();
  if (!client) {
    console.log('Sanity not available - translation not cached');
    return false;
  }

  const normalizedQuery = getNormalizedQuery(search);

  try {
    const existing = await client.fetch(
      `*[_type == "translation" && query == $query][0]`,
      { query: normalizedQuery }
    );

    if (existing) {
      console.log('Translation already exists in cache');
      return false;
    }

    await client.create({
      _type: 'translation',
      query: normalizedQuery,
      translation: translation,
      source: 'google',
      sensitive: false,
      langFrom: search.langFrom || 'en',
      langTo: search.langTo || 'zh',
      langConfidence: search.langConfidence || 0,
      langAlternate: search.langAlternate || '',
      langName: search.langName || ''
    });

    console.log('Translation saved to Sanity');
    return true;
  } catch (error) {
    console.error('Error saving to Sanity:', error.message);
    return false;
  }
}

module.exports = {
  getCachedTranslation,
  saveTranslation
};
