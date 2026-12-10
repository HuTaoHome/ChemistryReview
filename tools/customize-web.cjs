const fs = require('node:fs');
const path = require('node:path');
const navigation = require('./liquid-navigation.cjs');
const topics = require('./topic-details.cjs');
const study = require('./study-features.cjs');
const tracks = require('./tracks.cjs');
const root = path.resolve(__dirname, '../app/src/main/assets/web');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const jsPath = html.match(/src="(\/assets\/[^\"]+\.js)"/)[1];
const cssPath = html.match(/href="(\/assets\/[^\"]+\.css)"/)[1];
let js = fs.readFileSync(path.join(root, jsPath), 'utf8');
// Settings (progress export/reset, patches and about) must work even without a loaded bank.
const settingsMarker = 'P.name==="settings"&&C.jsx(_3,';
const settingsViewStart = js.indexOf(settingsMarker);
const settingsViewEnd = js.indexOf(',P.name==="review"&&', settingsViewStart);
if (settingsViewStart < 0 || settingsViewEnd < 0) throw new Error('Website settings route changed.');
if (!js.includes('P.name==="settings"?C.jsxs')) {
  const settingsView = js.slice(settingsViewStart + 'P.name==="settings"&&'.length, settingsViewEnd);
  const errorReturn = 'return m?C.jsxs("div",{className:"app"';
  if (!js.includes(errorReturn)) throw new Error('Website error boundary changed.');
  js = js.replace(errorReturn, 'return P.name==="settings"?C.jsxs("div",{className:"app",children:[C.jsx(mo,{}),'
    + settingsView + ']}):m?C.jsxs("div",{className:"app"');
}
const start = js.indexOf('function mo(){');
const end = js.indexOf('const c3=', start);
if (start < 0 || end < 0) throw new Error('Website footer adapter changed.');
js = js.slice(0, start) + 'function mo(){return C.jsx(HuTaoNavigation,{})}' + js.slice(end);
const navStart = js.indexOf('function HuTaoNavigation(){');
if (navStart >= 0) js = js.slice(0, navStart) + js.slice(js.indexOf('K2.createRoot(', navStart));
js = js.replace('K2.createRoot(', navigation.component + 'K2.createRoot(');
js = js.replace('C.jsx("button",{className:"icon-btn",onClick:c,"aria-label":"设置",children:"⚙"})', 'null');
const settingsStart = js.indexOf('function _3(');
if (settingsStart < 0) throw new Error('Website settings adapter changed.');
const topicsStart = js.indexOf('function M3(');
if (topicsStart < 0) throw new Error('Website topic adapter changed.');
js = js.slice(0, topicsStart) + topics.component + js.slice(settingsStart).replace('C.jsx("button",{className:"icon-btn",onClick:c,"aria-label":"返回",children:"←"}),', '');
js = js.replace(' 多设备同步要等账号功能，目前未做。', '');
js = js.replace('C.jsxs("div",{className:"card-sign",children:["知识点整理 · ",Ji," / ",el]})', 'null');
const aboutStart = js.lastIndexOf('C.jsxs("div",{className:"owner-box"');
const aboutEnd = js.indexOf(']})', aboutStart);
if (aboutStart < 0 || aboutEnd < 0) throw new Error('Website about adapter changed.');
js = js.slice(0, aboutStart) + 'C.jsxs("div",{className:"owner-box",children:[C.jsx("p",{className:"muted",children:"数据提供：原作者B站 Lnt1c"}),C.jsx("a",{className:"project-link",href:"https://github.com/HuTaoHome/ChemistryReview",children:"GitHub · HuTaoHome/ChemistryReview"})]})' + js.slice(aboutEnd + 3);
// Remove unused original watermark labels from the bundled source as well.
const labelsStart = js.indexOf('const Ji=');
const labelsEnd = js.indexOf('function on(', labelsStart);
if (labelsStart >= 0 && labelsEnd >= 0) js = js.slice(0, labelsStart) + js.slice(labelsEnd);
// Remove the retired website API client from the bundled UI.
const apiStart = js.indexOf('async function Vd('), apiEnd = js.indexOf('let vo=null;', apiStart);
if (apiStart >= 0 && apiEnd > apiStart) js = js.slice(0, apiStart) + 'const y3={};' + js.slice(apiEnd);
js = study.apply(js);
js = tracks.apply(js);
fs.writeFileSync(path.join(root, jsPath), js);
let page = html;
if (!page.includes('/offline/study-state.js')) page = page.replace('<script src="/offline/provider.js">', '<script src="/offline/study-state.js"></script><script src="/offline/provider.js">');
if (!page.includes('/offline/data-cache.js')) page = page.replace('<script src="/offline/provider.js">', '<script src="/offline/data-cache.js"></script><script src="/offline/provider.js">');
fs.writeFileSync(path.join(root, 'index.html'), page);
let css = fs.readFileSync(path.join(root, cssPath), 'utf8');
css = css.replace(/[^{}]*\.watermark[^{}]*\{[^}]*\}/g, '');
css = css.replace(/\/\* HuTao branding \*\/[\s\S]*$/, '');
css += '\n/* HuTao branding */\n' + navigation.css + topics.css + study.css + tracks.css;
fs.writeFileSync(path.join(root, cssPath), css);
console.log('Applied HuTao footer and about page.');
