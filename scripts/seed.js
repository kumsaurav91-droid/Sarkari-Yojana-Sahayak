// seed.js: loads data/schemes.seed.json. Existing records are kept (so admin edits are not lost) unless you pass --force.
// Usage: npm run seed            (insert missing schemes)
//        npm run seed -- --force (overwrite seeded schemes with the file)
//        npm run seed -- --demo  (also create a fake demo user: demo@example.com / Demo@1234)
require('dotenv').config();
const fs = require('fs'), path = require('path'), bcrypt = require('bcryptjs');
const cfg = require('../src/config'), { connect } = require('../src/db');
const { Scheme, User } = require('../src/models');
(async () => {
  await connect(cfg.mongoUri);
  const force = process.argv.includes('--force'), demo = process.argv.includes('--demo');
  const rows = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'schemes.seed.json'), 'utf8'));
  let added = 0, updated = 0;
  for (const r of rows) {
    const doc = await Scheme.findOne({ slug: r.slug });
    if (!doc) { await new Scheme(r).save(); added++; }
    else if (force) { doc.set(r); await doc.save(); updated++; }
  }
  if (demo && !(await User.exists({ email: 'demo@example.com' })))
    await User.create({ email: 'demo@example.com', fullName: 'Demo User', passwordHash: await bcrypt.hash('Demo@1234', 12), profile: { state: 'Haryana', educationLevel: 'Undergraduate', occupation: 'Student', gender: 'Male', dateOfBirth: new Date('2005-05-10') } });
  console.log(`Seed done. Added ${added}, updated ${updated}, total ${await Scheme.countDocuments()}.`);
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
