const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { bookingsRouter, tokensRouter } = require('./routes/bookings');
const ownerRouter = require('./routes/owner');
const paymentsRouter = require('./routes/payments');
const restaurantsRouter = require('./routes/restaurants');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '100kb' }));

/* -------------------------------- API -------------------------------- */
app.get('/api/v1/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api/v1/restaurants', restaurantsRouter);
app.use('/api/v1/bookings', bookingsRouter);
app.use('/api/v1/tokens', tokensRouter);
app.use('/api/v1/payments', paymentsRouter);
app.use('/api/v1/owner', ownerRouter);
app.use('/api', notFoundHandler);

/* ------------------- Frontend (HTML/CSS/JS in /public) ------------------- */
app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, '..', 'public', '404.html')));

app.use(errorHandler);

module.exports = app;
