// create-admin.js: the only way to create an admin account (the website can never create one).
// Usage: npm run create-admin -- you@example.com "Your Name"      (asks for the password)
//        ADMIN_PASSWORD=... npm run create-admin -- you@example.com "Your Name"
require('dotenv').config();
const readline = require('readline'), bcrypt = require('bcryptjs');
const cfg = require('../src/config'), { connect } = require('../src/db'), { User } = require('../src/models'), { v } = require('../src/utils');
const ask = q => new Promise(r => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, a => { rl.close(); r(a); }); });
(async () => {
  const email = v.email(process.argv[2]), name = process.argv[3] || 'Admin';
  const password = v.password(process.env.ADMIN_PASSWORD || await ask('Password (8+ characters, letter and number): '));
  await connect(cfg.mongoUri);
  const hash = await bcrypt.hash(password, 12);
  const u = await User.findOne({ email });
  if (u) { u.role = 'admin'; u.passwordHash = hash; u.isActive = true; await u.save(); } else await User.create({ email, fullName: name, passwordHash: hash, role: 'admin' });
  console.log('Admin ready:', email); process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
