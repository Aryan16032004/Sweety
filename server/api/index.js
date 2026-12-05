// Vercel Serverless Function entrypoint: forwards all requests to our Express app.
const app = require('../src/app');

module.exports = app;
