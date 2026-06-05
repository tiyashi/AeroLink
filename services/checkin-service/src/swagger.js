const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Check-in Service API',
      version: '1.0.0',
      description: 'Handles online check-in, seat selection and boarding pass generation for AeroLink passengers.'
    },
    servers: [{ url: 'http://localhost:3003', description: 'Local development' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
      }
    }
  },
  apis: ['./src/routes/*.js']
};

module.exports = swaggerJsdoc(options);
