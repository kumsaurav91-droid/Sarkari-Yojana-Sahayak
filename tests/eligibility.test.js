const test = require('node:test'), assert = require('node:assert');
const { evaluateScheme, ageFromDob, compare, checkScheme, recommend, rankSchemes, isOverdue } = require('../src/services/eligibility');
const { rule, scheme, dobForAge } = require('./helpers');

const A = { dateOfBirth: dobForAge(21), annualFamilyIncome: 250000, educationLevel: 'Undergraduate' };
test('case A: all criteria matched', () => assert.equal(evaluateScheme(scheme(), A).overall, 'MATCHED'));
test('case B: known failure gives NOT_MET', () => assert.equal(evaluateScheme(scheme(), { ...A, annualFamilyIncome: 500000 }).overall, 'NOT_MET'));
test('case C: missing income is MORE_INFO, never a failure', () => {
  const r = evaluateScheme(scheme(), { ...A, annualFamilyIncome: undefined });
  assert.equal(r.overall, 'MORE_INFO'); assert.deepEqual(r.missing, ['annualFamilyIncome']);
});
test('case D: unverified scheme is UNABLE', () => assert.equal(evaluateScheme(scheme({ verificationStatus: 'needs_verification' }), A).overall, 'UNABLE'));
test('rules not complete is UNABLE', () => assert.equal(evaluateScheme(scheme({ rulesComplete: false }), A).overall, 'UNABLE'));
test('no rules is UNABLE', () => assert.equal(evaluateScheme(scheme({ eligibilityRules: [] }), A).overall, 'UNABLE'));
test('NOT_MET wins over UNKNOWN (precedence)', () => assert.equal(evaluateScheme(scheme(), { educationLevel: 'Class 12' }).overall, 'NOT_MET'));
test('zero income is a real value, not missing', () => assert.equal(evaluateScheme(scheme(), { ...A, annualFamilyIncome: 0 }).overall, 'MATCHED'));
test('boundary ages 17, 18, 25, 26 (inclusive)', () => {
  const s = scheme({ eligibilityRules: [rule('age', 'BETWEEN', { valueMin: 18, valueMax: 25 })] });
  const o = a => evaluateScheme(s, { dateOfBirth: dobForAge(a) }).overall;
  assert.deepEqual([17, 18, 25, 26].map(o), ['NOT_MET', 'MATCHED', 'MATCHED', 'NOT_MET']);
});
test('age is exact on the birthday', () => {
  const today = new Date('2026-10-31T00:00:00Z');
  assert.equal(ageFromDob('2008-10-31', today), 18); assert.equal(ageFromDob('2008-11-01', today), 17); assert.equal(ageFromDob(undefined, today), undefined);
});
test('NOTE rules are always UNKNOWN', () => {
  const s = scheme({ eligibilityRules: [rule('note', 'NOTE')] }), r = evaluateScheme(s, A);
  assert.equal(r.items[0].status, 'UNKNOWN'); assert.equal(r.overall, 'MORE_INFO'); assert.deepEqual(r.missing, []);
});
test('optional criteria do not block MATCHED', () => {
  const s = scheme({ eligibilityRules: [rule('state', 'IN', { valueList: ['Haryana'], isMandatory: false }), rule('gender', 'EQ', { valueText: 'Female' })] });
  assert.equal(evaluateScheme(s, { gender: 'Female' }).overall, 'MATCHED');
});
test('every operator', () => {
  assert.ok(compare(rule('x', 'EQ', { valueText: 'a' }), 'a')); assert.ok(!compare(rule('x', 'EQ', { valueText: 'a' }), 'b'));
  assert.ok(compare(rule('x', 'IN', { valueList: ['a', 'b'] }), 'b')); assert.ok(compare(rule('x', 'NOT_IN', { valueList: ['a'] }), 'z'));
  assert.ok(compare(rule('x', 'LTE', { valueMax: 5 }), 5)); assert.ok(!compare(rule('x', 'LTE', { valueMax: 5 }), 6));
  assert.ok(compare(rule('x', 'GTE', { valueMin: 5 }), 5)); assert.ok(!compare(rule('x', 'GTE', { valueMin: 5 }), 4));
});
test('checkScheme explains each criterion and hides nothing', () => {
  const r = checkScheme(scheme(), { ...A, annualFamilyIncome: undefined }, [scheme({ name: 'Other' })]);
  assert.equal(r.overall, 'MORE_INFO'); assert.equal(r.items.length, 3);
  assert.equal(r.items.find(i => i.criterionKey === 'age').userValue, 21);
  assert.equal(r.items.find(i => i.criterionKey === 'annualFamilyIncome').status, 'UNKNOWN');
  assert.ok(r.source.url); assert.match(r.disclaimer, /not an official decision/);
});

// ---- ranking and labels
test('verified, current, fully matched is a Strong potential match', () => assert.equal(rankSchemes(A, { category: 'Education and scholarships' }, [scheme()])[0].label, 'Strong potential match'));
test('unknown criterion is never Strong', () => assert.notEqual(rankSchemes({ ...A, annualFamilyIncome: undefined }, { category: 'Education and scholarships' }, [scheme()])[0].label, 'Strong potential match'));
test('under-review record is never Strong', () => assert.notEqual(rankSchemes(A, { category: 'Education and scholarships' }, [scheme({ verificationStatus: 'under_review' })])[0].label, 'Strong potential match'));
test('overdue record is never Strong', () => {
  const old = new Date(Date.now() - 400 * 864e5);
  assert.ok(isOverdue(scheme({ lastVerifiedDate: old })));
  assert.notEqual(rankSchemes(A, { category: 'Education and scholarships' }, [scheme({ lastVerifiedDate: old })])[0].label, 'Strong potential match');
});
test('NOT_MET schemes are never recommended', () => {
  const r = recommend({ ...A, annualFamilyIncome: 900000 }, { category: 'Education and scholarships' }, [scheme()]);
  assert.equal(r.main.length + r.other.length, 0);
});
test('other category becomes lower-priority', () => {
  const r = recommend(A, { category: 'Women and health' }, [scheme()]);
  assert.equal(r.other.length, 1);
});
test('results are sorted by score and unpublished schemes are excluded', () => {
  const list = rankSchemes(A, {}, [scheme({ name: 'B', verificationStatus: 'under_review' }), scheme({ name: 'A' }), scheme({ name: 'Hidden', isPublished: false })]);
  assert.equal(list.length, 2); assert.equal(list[0].scheme.name, 'A');
});
