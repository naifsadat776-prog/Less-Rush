const mongoose = require('mongoose');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');

async function start() {
  await connectDB();
  // Make sure unique indexes (token, transaction IDs, usernames) exist before taking traffic.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));

  const server = app.listen(env.PORT, () => {
    console.log(`🚀 Less Rush running → http://localhost:${env.PORT}`);
    console.log(`   API base         → http://localhost:${env.PORT}/api/v1`);
  });

  const shutdown = async (signal) => {
    console.log(`\n${signal} received — shutting down…`);
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});
