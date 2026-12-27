// helpers.js: builds scheme/profile fixtures. All values are FICTIONAL test data.
const rule = (criterionKey, operator, o = {}) => ({ criterionKey, operator, isMandatory: true, description: criterionKey + ' ' + operator, ...o });
const scheme = (o = {}) => ({
  _id: 'S' + Math.random().toString(36).slice(2, 8), name: 'Demo Scheme Alpha', category: 'Education and scholarships', description: 'Sample', benefits: ['b'], documentsRequired: ['d'], applicationSteps: ['s'],
  officialUrl: 'https://example.gov.in/alpha', keywords: ['scholarship'], verificationStatus: 'verified', lastVerifiedDate: new Date(), reviewIntervalDays: 180, rulesComplete: true, isPublished: true,
  eligibilityRules: [rule('age', 'BETWEEN', { valueMin: 18, valueMax: 25 }), rule('annualFamilyIncome', 'LTE', { valueMax: 300000 }), rule('educationLevel', 'IN', { valueList: ['Undergraduate', 'Postgraduate'] })], ...o
});
const dobForAge = (age, today = new Date()) => new Date(Date.UTC(today.getUTCFullYear() - age, today.getUTCMonth(), today.getUTCDate() - 1));
module.exports = { rule, scheme, dobForAge };
