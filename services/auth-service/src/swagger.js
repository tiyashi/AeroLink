const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AeroLink Auth Service API',
      version: '1.0.0',
      description: 'Authentication and authorisation service for the AeroLink platform. Handles user registration, login, JWT issuance, token refresh, and role-based access control (RBAC).'
    },
    servers: [{ url: 'http://localhost:3001', description: 'Local development' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      }
    }
  },
  apis: ['./src/routes/*.js']
};

module.exports = swaggerJsdoc(options);
