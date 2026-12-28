const { app, initDb } = require('../backend/server');

module.exports = async (req, res) => {
  await initDb();
  return app(req, res);
};
