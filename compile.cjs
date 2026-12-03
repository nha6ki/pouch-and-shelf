// Regenerate the checked-in static bundle with the dependencies from Pouch & Shelf 0.12.
const fs=require('node:fs');
const root=process.env.PS_MODULES||'./node_modules';
const ts=require(root+'/typescript');
const read=p=>fs.readFileSync(p,'utf8');
const deps={'react':'react/cjs/react.production.js','react/jsx-runtime':'react/cjs/react-jsx-runtime.production.js','react-dom':'react-dom/cjs/react-dom.production.js','react-dom/client':'react-dom/cjs/react-dom-client.production.js','scheduler':'scheduler/cjs/scheduler.production.js'};
const parts=Object.entries(deps).map(([id,p])=>make(id,read(root+'/'+p)));
function make(id,js){return JSON.stringify(id)+':function(module,exports,require){\n'+js+'\n}'}
for(const file of fs.readdirSync('.').sort().filter(f=>/\.tsx?$/.test(f))){
 const raw=read(file);
 const result=ts.transpileModule(raw,{fileName:file,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}});
 if(result.diagnostics.length)throw new Error(result.diagnostics.map(d=>d.messageText).join('\n'));
 parts.push(make('./'+file.split('.')[0],result.outputText));
}
const app='/*! React, React DOM and Scheduler license information in NOTICE.txt */\n(()=>{const modules={'+parts.join(',\n')+'},cache={};function require(key){if(!cache[key]){const m=cache[key]={exports:{}};modules[key](m,m.exports,require)}return cache[key].exports}\nrequire("react-dom/client").createRoot(document.getElementById("root")).render(require("react").createElement(require("./page").default))})();';
fs.writeFileSync('docs/store.js',app);
fs.writeFileSync('docs/NOTICE.txt',['react','react-dom','scheduler'].map(dep=>dep+' '+require(root+'/'+dep+'/package.json').version+'\n'+read(root+'/'+dep+'/LICENSE')).join('\n'));
