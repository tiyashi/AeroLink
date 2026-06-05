require('dotenv').config();
const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');
const checkinRoutes = require('./routes/checkin.routes');
const { startCheckinConsumer } = require('./events/consumer');

const app = express();
const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(require('../../../../shared/observability/cloudwatch').cloudWatchMiddleware('checkin-service'));
app.use(express.json());

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get('/health', (req, res) => {
  res.json({ service: 'checkin-service', status: 'healthy', timestamp: new Date().toISOString() });
});

app.use('/checkin', checkinRoutes);

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

app.use((err, req, res, next) => {
  console.error(JSON.stringify({ level: 'error', message: err.message, timestamp: new Date().toISOString() }));
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Check-in Service running on http://localhost:${PORT}`);
    console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
    startCheckinConsumer();
  });
}

module.exports = app;
