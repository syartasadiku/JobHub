const mysql = require('mysql2/promise');
const { db } = require('./config');

// dateStrings: true avoids "Invalid Date" crashes on '0000-00-00 00:00:00' values
module.exports = mysql.createPool({
  ...db,
  waitForConnections: true,
  connectionLimit: 5,
  dateStrings: true,
});