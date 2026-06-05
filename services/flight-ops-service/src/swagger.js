const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Flight Operations Service API',
      version: '1.0.0',
      description: 'Manages live flight status, gate assignments, delays, departure/arrival boards and operational history for the AeroLink platform.'
    },
    servers: [{ url: 'http://localhost:3005', description: 'Local development' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
      }
    }
  },
  apis: ['./src/routes/*.js']
};

module.exports = swaggerJsdoc(options);
