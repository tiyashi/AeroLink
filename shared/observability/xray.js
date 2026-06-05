const AWSXRay = require('aws-xray-sdk');

// Configure X-Ray
AWSXRay.config([AWSXRay.plugins.EC2Plugin]);
AWSXRay.setLogger(console);

// In development, use a local daemon or log segments locally
if (process.env.NODE_ENV !== 'production') {
  AWSXRay.setDaemonAddress('localhost:2000');
  // Don't crash if daemon isn't running
  process.env.AWS_XRAY_CONTEXT_MISSING = 'LOG_ERROR';
}

// Express middleware for X-Ray tracing
function xrayMiddleware(serviceName) {
  return [
    AWSXRay.express.openSegment(serviceName),
  ];
}

function xrayClose() {
  return AWSXRay.express.closeSegment();
}

// Capture outgoing HTTP calls (axios-based)
function captureAxios(axiosInstance) {
  // Adds X-Ray trace headers to outgoing requests
  axiosInstance.interceptors.request.use(config => {
    try {
      const segment = AWSXRay.resolveSegment();
      if (segment) {
        const subsegment = segment.addNewSubsegment(`HTTP ${config.method?.toUpperCase()} ${config.url}`);
        config.headers['X-Amzn-Trace-Id'] = AWSXRay.middleware.processHeaders({ headers: config.headers }).trace_id;
        config.__xraySubsegment = subsegment;
      }
    } catch {
      // X-Ray not available — continue normally
    }
    return config;
  });

  axiosInstance.interceptors.response.use(
    response => {
      if (response.config.__xraySubsegment) {
        response.config.__xraySubsegment.close();
      }
      return response;
    },
    error => {
      if (error.config?.__xraySubsegment) {
        error.config.__xraySubsegment.addError(error);
        error.config.__xraySubsegment.close();
      }
      return Promise.reject(error);
    }
  );
}

module.exports = { xrayMiddleware, xrayClose, captureAxios, AWSXRay };
