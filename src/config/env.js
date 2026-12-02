require('dotenv').config();

function required(name, minLength) {
  const value = process.env[name];
  if (!value || value.length < minLength) {
    console.error(`❌ ${name} is missing or shorter than ${minLength} characters. Copy .env.example to .env and set it.`);
    process.exit(1);
  }
  return value;
}

module.exports = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 4000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/less_rush',
  JWT_SECRET: required('JWT_SECRET', 32),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '8h',
  GATEWAY_WEBHOOK_SECRET: required('GATEWAY_WEBHOOK_SECRET', 16),
};
