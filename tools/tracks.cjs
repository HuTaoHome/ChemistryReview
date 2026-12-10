// Track selection is applied before routing and scheduling, so sessions never mix tracks.
const basicParts = [
  ['concept', '物质的分类与化学用语', '概念辨析、物质分类与常用术语'],
  ['element', '元素及其化合物', '常见元素、性质与用途'],
  ['periodic', '元素周期律', '周期表、元素性质递变'],
  ['reaction', '化学反应', '氧化还原、离子反应与反应规律'],
  ['structure', '物质结构', '原子、化学键与晶体结构'],
  ['organic', '有机化学基础', '官能团、性质与基本反应']
].map(([id, name, hint]) => ({ id: 'basic-' + id, name, hint }));
const component = `
function HuTaoTracks({track,onChange}){
  return C.jsx("div",{className:"track-switch",role:"group","aria-label":"题库层级",children:[["basic","基础"],["adv","进阶"]].map(([id,name])=>C.jsx("button",{type:"button","aria-pressed":track===id,onClick:()=>onChange(id),children:name},id))});
}
`;
exports.apply = js => {
  if (js.includes('/* HuTao tracks */')) return js;
  function replace(from, to) {
    if (!js.includes(from)) throw new Error('Track integration marker changed: ' + from.slice(0, 70));
    js = js.replace(from, to);
  }
  replace('Zi.map(i=>i.id);', 'Zi.push(...' + JSON.stringify(basicParts) + ');Zi.map(i=>i.id);');
  replace('function C3(){', '/* HuTao tracks */\n' + component + 'function C3(){const [HuTaoTrack,HuTaoSetTrack]=Ae.useState(()=>localStorage.getItem("chemistry-track")==="basic"?"basic":"adv");');
  replace('return o.filter(ze=>!oe.has(ze.id))},[o,S])', 'const hasBasic=o.some(card=>card.track==="basic"),track=hasBasic?HuTaoTrack:"adv";return o.filter(ze=>!oe.has(ze.id)&&(ze.track||"adv")===track)},[o,S,HuTaoTrack])');
  replace('P.name==="home"&&C.jsx(T3,{cards:Ne', 'P.name==="home"&&C.jsxs(C.Fragment,{children:[o.some(card=>card.track==="basic")&&C.jsx(HuTaoTracks,{track:HuTaoTrack,onChange:value=>{localStorage.setItem("chemistry-track",value);HuTaoSetTrack(value);Y([]);F(0);pe({done:0,right:0});J({name:"home"})}}),C.jsx(T3,{cards:Ne');
  replace('onSettings:()=>J({name:"settings"})}),P.name==="topic"', 'onSettings:()=>J({name:"settings"})})]}),P.name==="topic"');
  replace('p=Object.keys(t.progress).length', 'p=i.filter(card=>t.progress[card.id]).length');
  replace('children:Zi.map(w=>{const S=ru(i,w.id)', 'children:Zi.filter(part=>i.some(card=>card.part.includes(part.id))).map(w=>{const S=ru(i,w.id)');
  // Settings describe the whole loaded bank; home describes the selected track.
  js = js.replaceAll('cardCount:Ne.length', 'cardCount:o?o.length:0');
  return js;
};
exports.css = `
.track-switch{display:flex;gap:4px;padding:4px;background:#e6eeec;border-radius:14px;margin:0 0 16px}
.track-switch button{flex:1;border:0;background:transparent;color:var(--muted);padding:12px;border-radius:10px;font:inherit;cursor:pointer}
.track-switch button[aria-pressed="true"]{background:var(--panel,#fff);color:var(--accent);font-weight:650;box-shadow:0 2px 7px #183b3510}
.track-switch button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
`;
