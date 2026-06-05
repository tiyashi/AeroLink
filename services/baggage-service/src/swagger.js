const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Baggage Service API',
      version: '1.0.0',
      description: 'Handles baggage registration, real-time tracking, status updates and lost baggage reports for the AeroLink platform.'
    },
    servers: [{ url: 'http://localhost:3004', description: 'Local development' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
      }
    }
  },
  apis: ['./src/routes/*.js']
};

module.exports = swaggerJsdoc(options);
