const path = require('path');
const dotenv = require('dotenv');

// Load root .env before starting the server
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = require('./app');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Sweety server running on http://localhost:${PORT}`);
});
