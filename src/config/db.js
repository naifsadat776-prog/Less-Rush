const mongoose = require('mongoose');
const env = require('./env');

mongoose.set('strictQuery', true);

async function connectDB() {
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    console.log(`🍃 MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  } catch (err) {
    console.error('❌ Could not connect to MongoDB. Is it running? Check MONGODB_URI in .env');
    console.error(`   ${err.message}`);
    process.exit(1);
  }
}

module.exports = { connectDB };
