// https://docs.expo.dev/guides/customizing-metro/
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// budget/ has its own packages for building its page. The app imports only budget/core
// and budget/shared, which must use the app's packages, so hide the budget's from Metro.
const hidden = new RegExp(`^${path.join(__dirname, 'budget', 'node_modules').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/.*`);
config.resolver.blockList = [config.resolver.blockList ?? []].flat().concat(hidden);

module.exports = config;
