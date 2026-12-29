// models.js: all Mongoose models. Users and schemes embed what they own; history and logs grow, so they are separate collections.
const { Schema, model } = require('mongoose');
const L = require('./lists');

// ---- User: account + embedded profile + saved scheme ids
const profile = new Schema({
  dateOfBirth: Date,
  state: { type: String, enum: L.STATES },
  educationLevel: { type: String, enum: L.EDUCATION },
  occupation: { type: String, enum: L.OCCUPATION },
  annualFamilyIncome: { type: Number, min: 0 },
  gender: { type: String, enum: L.GENDER },
  areaType: { type: String, enum: L.AREA_TYPES },
  rationCard: { type: String, enum: L.RATION_CARD },
  socialCategory: { type: String, enum: L.SOCIAL_CATEGORIES },
  disabilityStatus: { type: String, enum: L.DISABILITY_STATUS }
}, { _id: false });
const User = model('User', new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, select: false }, // optional for Firebase accounts; never returned unless asked for explicitly
  authProvider: { type: String, enum: ['local', 'google', 'firebase'], default: 'local' },
  firebaseUid: { type: String, unique: true, sparse: true, select: false },
  fullName: { type: String, trim: true, maxlength: 100 },
  avatarUrl: { type: String, default: '', maxlength: 500 },
  role: { type: String, enum: ['user', 'admin'], default: 'user' }, // set only on the server
  preferredLanguage: { type: String, enum: ['en', 'hi'], default: 'en' },
  isActive: { type: Boolean, default: true },
  profile: { type: profile, default: () => ({}) },
  savedSchemes: [{ _id: false, schemeId: { type: Schema.Types.ObjectId, ref: 'Scheme' }, savedAt: { type: Date, default: Date.now } }],
  lastLoginAt: Date
}, { timestamps: true }));

// ---- Scheme: record + embedded eligibility rules + verification metadata
const rule = new Schema({
  criterionKey: { type: String, enum: L.CRITERION_KEYS, required: true },
  operator: { type: String, enum: L.OPERATORS, required: true },
  valueText: String, valueList: [String], valueMin: Number, valueMax: Number,
  isMandatory: { type: Boolean, default: true },
  description: { type: String, required: true, maxlength: 400 },
  sourceReference: String
}, { _id: false });
const schemeSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 200 },
  slug: { type: String, required: true, unique: true },
  ministry: String, launched: String,
  overview: String, whoFor: [String], keyPoints: [String], // long description, plain-language 'who can apply', and 'good to know' notes shown on the detail page
  category: { type: String, enum: L.CATEGORIES, required: true, index: true },
  description: String,
  amount: { type: String, default: '' },
  deadline: Date,
  targetGroups: [{ type: String, enum: L.TARGETS }],
  availableIn: { type: String, default: 'All India' },
  benefits: [String], documentsRequired: [String], applicationSteps: [String],
  faq: [{ _id: false, question: String, answer: String }],
  officialUrl: { type: String, default: '' }, // never invented
  bannerUrl: { type: String, default: '', maxlength: 500 }, // optional custom hero slider image (falls back to category/default image)
  keywords: [String],
  helpline: { type: String, default: '' },
  references: [{ _id: false, label: String, url: String }], // extra official links: guidelines PDF, status check, grievance portal
  eligibilityRules: [rule],
  rulesComplete: { type: Boolean, default: false },
  verificationStatus: { type: String, enum: L.STATUSES, default: 'needs_verification', index: true },
  lastVerifiedDate: Date,
  reviewIntervalDays: { type: Number, default: 180, min: 1 },
  nextReviewDate: { type: Date, index: true },
  isPublished: { type: Boolean, default: false },
  isFeatured: { type: Boolean, default: false },
  notes: String
}, { timestamps: true });
// "Needs review" is derived from this date, so it cannot go stale in a stored flag.
// Synchronous pre-save hook (compatible with Mongoose 8 and Mongoose 9, which removed the next() callback).
schemeSchema.pre('save', function () {
  this.nextReviewDate = this.lastVerifiedDate ? new Date(this.lastVerifiedDate.getTime() + this.reviewIntervalDays * 864e5) : undefined;
});
const Scheme = model('Scheme', schemeSchema);

// ---- User history (private to the user) and the admin audit trail
const checkSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  schemeId: { type: Schema.Types.ObjectId, ref: 'Scheme', required: true },
  schemeName: String,
  overallStatus: { type: String, enum: ['MATCHED', 'NOT_MET', 'MORE_INFO', 'UNABLE'], required: true },
  resultDetail: { type: Array, required: true },
  profileUsed: Object, // only the values used in this check
  schemeVerifiedOn: Date, // the scheme's verification date at check time; old checks keep it
  checkedAt: { type: Date, default: Date.now }
});
checkSchema.index({ userId: 1, checkedAt: -1 });
const EligibilityCheck = model('EligibilityCheck', checkSchema);

const recSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  intentSummary: String, // short category, never full chat text
  results: [{ _id: false, schemeId: Schema.Types.ObjectId, name: String, label: String }],
  createdAt: { type: Date, default: Date.now }
});
recSchema.index({ userId: 1, createdAt: -1 });
const RecommendationHistory = model('RecommendationHistory', recSchema);

const logSchema = new Schema({ // append-only
  schemeId: { type: Schema.Types.ObjectId, ref: 'Scheme', required: true },
  schemeName: String,
  adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  adminName: String,
  action: { type: String, enum: ['created', 'edited', 'verified', 'marked_outdated'], required: true },
  oldStatus: String, newStatus: String, sourceUrlChecked: String, note: String,
  createdAt: { type: Date, default: Date.now }
});
logSchema.index({ schemeId: 1, createdAt: -1 });
const VerificationLog = model('VerificationLog', logSchema);

// ---- Contact messages
const Message = model('Message', new Schema({
  name: { type: String, required: true, maxlength: 100 },
  email: { type: String, required: true, maxlength: 254 },
  topic: { type: String, enum: L.TOPICS, default: 'general' },
  schemeId: { type: Schema.Types.ObjectId, ref: 'Scheme' },
  text: { type: String, required: true, maxlength: 3000 },
  isRead: { type: Boolean, default: false, index: true },
  createdAt: { type: Date, default: Date.now }
}));

// ---- Site-wide visual settings (category card & hero banner image overrides editable from Admin > Slider & images)
const SiteSettings = model('SiteSettings', new Schema({
  key: { type: String, default: 'default', unique: true },
  categoryImages: { type: Map, of: String, default: () => ({}) },
  bannerImages: { type: Map, of: String, default: () => ({}) }
}, { timestamps: true }));

module.exports = { User, Scheme, EligibilityCheck, RecommendationHistory, VerificationLog, Message, SiteSettings };
