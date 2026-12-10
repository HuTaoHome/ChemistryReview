module.exports.hooks = `function qo(){return window.HuTaoStudy.normalize()}
function p3(){try{return window.HuTaoStudy.normalize(JSON.parse(localStorage.getItem(Ud)||"{}"))}catch{return qo()}}
function v3(i){localStorage.setItem(Ud,JSON.stringify(i))}
function g3(){
  const [state,setState]=Ae.useState(p3);
  Ae.useEffect(()=>{v3(state)},[state]);
  function record(id,rating,importance,mode,correct,origin="review"){
    setState(previous=>window.HuTaoStudy.record(previous,{ts:Date.now(),id,rating,mode,correct,origin},f3(previous.progress[id]??h3(),rating,importance)));
  }
  return {state,record,reset:()=>setState(qo()),replace:value=>setState(window.HuTaoStudy.normalize(value))};
}
`;

module.exports.components = `
/* HuTao study components */
function HuTaoWrongbookEntry({cards,state}){
  const wrong=new Set(state.wrongIds||[]),total=cards.filter(card=>wrong.has(card.id)).length;
  return C.jsxs("button",{className:"part-row wrongbook-entry",type:"button",onClick:()=>{location.hash="#wrongbook"},children:[
    C.jsxs("div",{className:"part-main",children:[C.jsx("span",{className:"part-name",children:"错题本"}),C.jsx("span",{className:"part-hint",children:total?total+" 个知识点待巩固":"还没有错题，继续保持"})]}),
    C.jsx("span",{className:"wrongbook-count",children:total||"›"})
  ]});
}
function HuTaoStudyPanel({state,total,patches}){
  const data=window.HuTaoStudy.normalize(state),learned=Object.keys(data.progress).length;
  const percentage=data.scored.attempts?Math.round(data.scored.correct/data.scored.attempts*100)+"%":"—";
  const completion=total?Math.min(100,Math.round(learned/total*100)):0;
  return C.jsxs("section",{className:"panel study-panel","aria-label":"学习进度",children:[
    C.jsx("div",{className:"panel-title",children:"学习进度"}),
    C.jsx("div",{className:"study-metrics",children:[[learned,"已学知识点"],[data.answerCount,"作答次数"],[percentage,"答题正确率"]].map(([value,label])=>C.jsxs("div",{children:[C.jsx("strong",{children:value}),C.jsx("span",{children:label})]},label))}),
    C.jsx("div",{className:"study-completion",role:"progressbar","aria-label":"知识点学习覆盖率","aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":completion,children:C.jsx("span",{style:{width:completion+"%"}})}),
    C.jsx("p",{className:"muted",children:"题库 "+(total||"未加载")+" · 错题本 "+data.wrongIds.length+" 张 · 本地修正 "+patches+" 条"}),
    C.jsx("p",{className:"study-help",children:"正确率仅统计填空、选择题的实际判题结果；卡片自评不计入。"})
  ]});
}
function HuTaoWrongbook({cards,state,record,loading,error}){
  const [hash,setHash]=Ae.useState(()=>location.hash);
  Ae.useEffect(()=>{const update=()=>setHash(location.hash);window.addEventListener("hashchange",update);return()=>window.removeEventListener("hashchange",update)},[]);
  const wrong=new Set(state.wrongIds||[]),items=cards.filter(card=>wrong.has(card.id));
  const reviewing=hash.startsWith("#wrongbook/review/");
  const startId=reviewing?hash.split("/")[2]:null;
  if(loading||error)return C.jsxs(C.Fragment,{children:[C.jsx("h1",{children:"错题本"}),C.jsx("p",{className:"muted",role:error?"alert":"status",children:error||"正在加载错题…"}),error&&C.jsx("button",{className:"btn btn-ghost",onClick:()=>location.reload(),children:"重新加载"}),C.jsx("button",{className:"btn btn-ghost",onClick:()=>{location.hash="#"},children:"返回主页"})]});
  if(reviewing)return C.jsx(HuTaoWrongbookReview,{cards:items,startId,record,onBack:()=>{location.hash="#wrongbook"}});
  const unavailable=(state.wrongIds||[]).length-items.length;
  return C.jsxs(C.Fragment,{children:[
    C.jsxs("header",{className:"page-head",children:[C.jsx("button",{className:"icon-btn","aria-label":"返回主页",onClick:()=>{location.hash="#"},children:"←"}),C.jsx("h1",{children:"错题本"}),C.jsx("span",{className:"counter",children:items.length+" 张"})]}),
    C.jsx("p",{className:"muted wrongbook-help",children:"点「忘了」「模糊」自动收录；在这里重答并点「记得」即可移除。"}),
    unavailable>0&&C.jsx("p",{className:"muted",children:unavailable+" 张卡片在当前题库中不可用，记录仍保留。"}),
    items.length?C.jsxs(C.Fragment,{children:[
      C.jsx("button",{className:"btn btn-primary btn-block",onClick:()=>{location.hash="#wrongbook/review/all"},children:"重答错题"}),
      C.jsx("ul",{className:"topic-list",children:items.map(card=>C.jsx("li",{className:"topic-entry",children:C.jsxs("button",{className:"topic-item topic-open",onClick:()=>{location.hash="#wrongbook/review/"+card.id},"aria-label":"重答知识点："+card.topic,children:[C.jsx("div",{className:"topic-name",children:card.topic}),C.jsx("p",{className:"topic-preview",children:card.preview+"…"})]})},card.id))})
    ]}):C.jsxs("div",{className:"panel wrongbook-empty",children:[C.jsx("div",{className:"wrongbook-empty-icon","aria-hidden":true,children:"✓"}),C.jsx("h2",{children:"错题本是空的"}),C.jsx("p",{className:"muted",children:"继续练习，把模糊的知识点变成记得。"})]})
  ]});
}
function HuTaoWrongbookReview({cards,startId,record,onBack}){
  const [session]=Ae.useState(()=>startId&&startId!=="all"?cards.filter(card=>card.id===startId):[...cards]);
  const [position,setPosition]=Ae.useState(0),[mode,setMode]=Ae.useState("card"),[card,setCard]=Ae.useState(null),[error,setError]=Ae.useState(null),[retry,setRetry]=Ae.useState(0),[notice,setNotice]=Ae.useState("");
  const checked=Ae.useRef(null),rated=Ae.useRef(-1);
  const summary=session[position];
  Ae.useEffect(()=>{
    let active=true;setCard(null);setError(null);checked.current=null;
    if(summary)w3([summary.id]).then(values=>{if(!active)return;if(!values[0])throw new Error("这张卡暂时不可用");setCard(z3(values[0],fo(a3(),summary.id)))}).catch(reason=>{if(active)setError(reason.message||"读取失败")});
    return()=>{active=false};
  },[position,retry]);
  async function check(input){
    const id=summary.id,patch=fo(a3(),id),groups=Gd(patch);
    const result=groups?{answers:groups,note:patch.fields.note||null,ok:typeof input.pick==="string"?[groups[0].includes(input.pick)]:input.inputs?groups.map((values,index)=>Zm(input.inputs[index]||"",values[0],values.slice(1))):null}:await S3(id,input);
    checked.current={id,mode,correct:mode!=="card"&&Array.isArray(result.ok)?result.ok.every(Boolean):null};
    return result;
  }
  function rate(rating){
    if(!summary||rated.current===position)return;
    rated.current=position;
    const result=checked.current,correct=result&&result.id===summary.id&&result.mode===mode?result.correct:null;
    record(summary.id,rating,summary.importance||1,mode,correct,"wrongbook");
    setNotice(rating==="good"?"已移出错题本":"已保留在错题本");setPosition(value=>value+1);
  }
  return C.jsxs("div",{className:"review",children:[
    C.jsxs("header",{className:"review-head",children:[C.jsx("button",{className:"icon-btn","aria-label":"返回错题本",onClick:onBack,children:"←"}),C.jsx("strong",{children:"错题重答"}),C.jsx("span",{className:"counter",children:Math.min(position+1,session.length)+" / "+session.length})]}),
    C.jsx("p",{className:"wrongbook-notice",role:"status",children:notice}),
    !summary?C.jsxs("div",{className:"done",children:[C.jsx("h2",{children:"本组错题重答完成"}),C.jsx("p",{className:"muted",children:"记得的已移除，忘了或模糊的仍保留在错题本。"}),C.jsx("button",{className:"btn btn-primary",onClick:onBack,children:"返回错题本"})]}):error?C.jsxs("div",{className:"panel",children:[C.jsx("p",{role:"alert",children:error}),C.jsx("button",{className:"btn btn-ghost",onClick:()=>setRetry(value=>value+1),children:"重试"})]}):card?C.jsxs(C.Fragment,{children:[
      C.jsx(r3,{card,mode,onModeChange:value=>{checked.current=null;setMode(value)},onRate:rate,onCheck:check},card.id+"-"+mode),
      C.jsx("button",{className:"skip-btn",onClick:()=>{setNotice("已跳过，仍保留在错题本");setPosition(value=>value+1)},children:"跳过这张"})
    ]}):C.jsx("p",{className:"muted",role:"status",children:"正在加载错题…"})
  ]});
}
/* end HuTao study components */
`;

module.exports.css = `
.wrongbook-entry{margin:0 0 22px}
.wrongbook-count{color:var(--accent);font-size:18px;font-weight:650}
.wrongbook-help{font-size:13px;line-height:1.8;margin:0 0 18px}
.wrongbook-empty{text-align:center;padding:28px 18px}
.wrongbook-empty h2{font-size:18px}
.wrongbook-empty-icon{margin:0 auto 12px;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:var(--accent-soft);color:var(--accent);font-size:23px}
.wrongbook-notice{min-height:20px;font-size:12px;line-height:20px;color:var(--accent);margin:0 0 8px}
.study-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:18px 0}
.study-metrics>div{text-align:center;display:grid;gap:8px}
.study-metrics strong{font-size:24px;color:var(--accent);font-variant-numeric:tabular-nums}
.study-metrics span{font-size:11px;color:var(--muted)}
.study-completion{height:5px;border-radius:8px;background:#e8efed;overflow:hidden}
.study-completion span{display:block;height:100%;background:var(--accent);border-radius:inherit}
.study-panel .muted{font-size:12px;margin:12px 0 0}
.study-help{font-size:11px;line-height:1.7;color:var(--muted);margin:7px 0 0}
`;

module.exports.applyImportGuard = function (js) {
  const original = "if(!Q||typeof Q!=\"object\"||!Q.progress)throw new Error(\"格式不对\");p(Q),alert(\"导入成功\")";
  const guarded = "if(!Q||!Q.progress||typeof Q.progress!==\"object\"||Array.isArray(Q.progress))throw new Error(\"格式不对\");if((Object.keys(i.progress).length||i.answerCount||i.wrongIds.length||i.scored.attempts)&&!confirm(\"导入会覆盖当前设备的复习进度、错题本和作答统计。建议先导出当前进度。继续导入？\"))return;p(Q),alert(\"导入成功\")";
  if (js.includes(guarded)) return js;
  if (js.split(original).length !== 2) throw new Error("Study progress import changed.");
  return js.replace(original, guarded);
};

module.exports.apply = function (js) {
  js = module.exports.applyImportGuard(js);
  js = js.replace(/\/\* HuTao study components \*\/[\s\S]*?\/\* end HuTao study components \*\//, '');
  const hookStart = js.indexOf('function qo('), hookEnd = js.indexOf('function q4(', hookStart);
  if (hookStart < 0 || hookEnd < 0) throw new Error('Study state hook changed.');
  js = js.slice(0, hookStart) + module.exports.hooks + js.slice(hookEnd);
  if (!js.includes('if(t==="wrongbook")')) js = js.replace('if(t==="settings")', 'if(t==="wrongbook")return{route:{name:"wrongbook"},mode:"card"};if(t==="settings")');
  const homeMarker = 'C.jsx("h2",{className:"section-title",children:"按板块"})';
  if (!js.includes('C.jsx(HuTaoWrongbookEntry,')) js = js.replace(homeMarker, 'C.jsx(HuTaoWrongbookEntry,{cards:i,state:t}),' + homeMarker);
  const settingsHeader = 'C.jsx("h1",{children:"设置"})]}),';
  if (!js.includes('C.jsx(HuTaoStudyPanel,')) js = js.replace(settingsHeader, settingsHeader + 'C.jsx(HuTaoStudyPanel,{state:i,total:l,patches:t.length}),');
  const settingsReturn = 'return P.name==="settings"?';
  if (!js.includes('return P.name==="wrongbook"?')) js = js.replace(settingsReturn,
    'return P.name==="wrongbook"?C.jsxs("div",{className:"app",children:[C.jsx(mo,{}),C.jsx(HuTaoWrongbook,{cards:Ne,state:i,record:t,loading:!o&&!m,error:m})]}):P.name==="settings"?');
  js = js.replace('C.jsx(HuTaoWrongbook,{cards:Ne,state:i,record:t})', 'C.jsx(HuTaoWrongbook,{cards:Ne,state:i,record:t,loading:!o&&!m,error:m})');
  const originalRating = 't(ze,oe,$e.importance??1,U,oe==="good")';
  if (js.includes(originalRating)) {
    js = js.replace('function E(oe){', 'const HuTaoCheckResult=Ae.useRef(null);async function HuTaoCheck(input){const id=I[te],mode=U,result=await L(input);HuTaoCheckResult.current={id,mode,correct:mode!=="card"&&Array.isArray(result.ok)?result.ok.every(Boolean):null};return result}function E(oe){');
    js = js.replace(originalRating, 't(ze,oe,$e.importance??1,U,HuTaoCheckResult.current?.id===ze&&HuTaoCheckResult.current?.mode===U?HuTaoCheckResult.current.correct:null)');
    js = js.replace('onCheck:L}', 'onCheck:HuTaoCheck}');
  }
  return js.replace('function HuTaoNavigation(){', module.exports.components + '\nfunction HuTaoNavigation(){');
};
