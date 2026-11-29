const fs = require('node:fs');
const { parseWebsiteData, websiteSnapshot } = require('../app/src/main/assets/web/offline/provider.js');
const [sourceFile, destination, site] = process.argv.slice(2);
if (!sourceFile || !destination || !site) throw new Error('Expected source file, snapshot destination and website URL.');
const data = parseWebsiteData(fs.readFileSync(sourceFile, 'utf8'));
fs.writeFileSync(destination, JSON.stringify({ source: site, capturedAt: new Date().toISOString(), ...websiteSnapshot(data) }));
console.log('Static website snapshot: ' + data.cards.length + ' cards.');
