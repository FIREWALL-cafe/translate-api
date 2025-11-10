// Query normalization utilities
function getNormalizedQuery(search) {
  if (search && search.query) {
    let normalized = search.query.toLowerCase().trim();
    normalized = normalized.replace(/\s+/g, ' ');
    return normalized;
  }
  return '';
}

function isChinese(language) {
  return language === 'zh-CN' || language === 'zh-TW';
}

function isEnglish(language) {
  return language === 'en';
}

function getDialect(language) {
  return language === 'zh-CN' ? 'simplified' : 'traditional';
}

module.exports = {
  getNormalizedQuery,
  isChinese,
  isEnglish,
  getDialect
};
