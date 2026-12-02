const { createDb } = require('./db/pool');
const { createApp } = require('./app');

const db = createDb();
const app = createApp({ db });

module.exports = app;
