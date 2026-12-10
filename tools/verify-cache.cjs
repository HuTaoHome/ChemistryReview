const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const data=JSON.parse(fs.readFileSync('app/src/main/assets/web/offline/miniprogram-bank.json'));
const source=fs.readFileSync('app/src/main/assets/web/offline/provider.js','utf8');
async function scenario(cached,failSave=false,search='?dataSource=local'){
 let stored=cached,reads=0,saves=0,requests=[],statuses=[];
 const sandbox={URLSearchParams,AbortController,setTimeout,clearTimeout,location:{search},ChemCache:{load:async()=>{reads++;return stored},save:async bank=>{saves++;if(failSave)throw Error('full');stored=bank}},NativeFiles:{setDataStatus:(status)=>statuses.push(status)},fetch:async url=>{requests.push(url);assert.equal(url,'/offline/miniprogram-bank.json');return{ok:true,json:async()=>data}}};
 vm.runInNewContext(source,sandbox);return{provider:sandbox.ChemData.createProvider({},(a,b,other)=>[b,...other].includes(a)),state:()=>({stored,reads,saves,requests,statuses})};
}
(async()=>{
 let fresh=await scenario(null);assert.equal((await fresh.provider.index()).cards.length,375);assert.equal(fresh.state().stored.source,'wechat:wx2424e342686e1ba3');
 const saved=fresh.state().stored;let reload=await scenario(saved);assert.equal((await reload.provider.index()).cards.length,375);assert.equal(reload.state().requests.length,0);assert.equal(reload.state().saves,0);
 const old={...saved,source:'https://chem-review-hh57.pages.dev/'};let migration=await scenario(old);assert.equal((await migration.provider.index()).cards.length,375);assert.equal(migration.state().saves,1);assert.equal(migration.state().stored.source,'wechat:wx2424e342686e1ba3');
 let failure=await scenario(old,true);await assert.rejects(failure.provider.index(),/保存/);assert.equal(failure.state().stored,old);assert(!failure.state().statuses.includes('ready'));
 let mini=await scenario(null,true,'?dataSource=mini');assert.equal((await mini.provider.index()).cards.length,375);assert.equal(mini.state().reads,0);assert.equal(mini.state().saves,0);
 let legacy=await scenario(null,false,'?dataSource=website');assert.equal((await legacy.provider.index()).cards.length,375);assert.equal(legacy.state().saves,0);
 console.log('PASS: mini initialization, cache-only local reload, migration from website data, atomic save failure, independent mini source and legacy URL migration.');
})().catch(error=>{console.error(error);process.exitCode=1});
