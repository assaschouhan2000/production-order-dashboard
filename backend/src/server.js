const { createApp } = require('./app');
const config = require('./config');
const { openDatabase } = require('./db/connection');

const db = openDatabase(config.databaseFile);
const server = createApp({ db, config }).listen(config.port, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${config.port}`);
});

function shutDown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  server.closeIdleConnections();
}

process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
