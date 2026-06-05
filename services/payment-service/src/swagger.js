const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Payment Service API',
      version: '1.0.0',
      description: 'Handles secure payment processing, refunds and transaction history for the AeroLink platform. Implements PCI DSS compliance — card numbers are never stored in full, only masked last 4 digits are retained.'
    },
    servers: [{ url: 'http://localhost:3006', description: 'Local development' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
      }
    }
  },
  apis: ['./src/routes/*.js']
};

module.exports = swaggerJsdoc(options);
