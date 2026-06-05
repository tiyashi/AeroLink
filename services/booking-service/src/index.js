require('dotenv').config();
const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');
const flightRoutes = require('./routes/flights.routes');
const bookingRoutes = require('./routes/bookings.routes');

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(require('../../../../shared/observability/cloudwatch').cloudWatchMiddleware('booking-service'));
app.use(express.json());

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get('/health', (req, res) => {
  res.json({ service: 'booking-service', status: 'healthy', timestamp: new Date().toISOString() });
});

app.use('/flights', flightRoutes);
app.use('/bookings', bookingRoutes);

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

app.use((err, req, res, next) => {
  console.error(JSON.stringify({ level: 'error', message: err.message, timestamp: new Date().toISOString() }));
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Booking Service running on http://localhost:${PORT}`);
    console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
  });
}

module.exports = app;
