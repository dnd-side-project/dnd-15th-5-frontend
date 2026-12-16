const { configureFirebase } = require('./config/firebase.cjs');

module.exports = ({ config }) => configureFirebase(config);
