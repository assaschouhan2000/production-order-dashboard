const config = require('../config');
const { todayIn } = require('../shared/dates');
const { openDatabase } = require('./connection');
const { seedIfEmpty } = require('./seedData');

const db = openDatabase(config.databaseFile);
const added = seedIfEmpty(db, todayIn(config.timeZone));
db.close();
console.log(added ? `Added ${added} sample orders.` : 'Orders already exist, nothing added.');
