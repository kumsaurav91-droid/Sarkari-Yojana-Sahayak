// db.js: MongoDB connection and server-side sessions (stored in MongoDB; the browser only holds an opaque HttpOnly cookie).
const mongoose = require('mongoose');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');

async function connect(uri) {
  mongoose.set('strictQuery', true);
  mongoose.set('sanitizeFilter', true); // wraps $-operators in user-supplied filters (NoSQL injection defence)
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
}
const makeSession = cfg => session({
  name: 'sys.sid',
  secret: cfg.sessionSecret,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ client: mongoose.connection.getClient(), ttl: 7 * 24 * 3600 }), // reuses the one MongoDB connection (call after connect())
  cookie: { httpOnly: true, sameSite: 'lax', secure: cfg.isProd, maxAge: 7 * 24 * 3600 * 1000 }
});
module.exports = { connect, makeSession };
