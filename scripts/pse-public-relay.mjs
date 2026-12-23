import {mkdir,writeFile} from 'node:fs/promises';
const response=await fetch('https://www.pse.com/api/sitecore/OutageMap/GetOutagesForAnonymousUser?_='+Date.now(),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(25000)});
if(!response.ok)throw Error('PSE public report HTTP '+response.status);
const data=await response.json();if(data?.type!=='FeatureCollection'||!Array.isArray(data.features)||!/^\d{1,2}\/\d{1,2} \d{1,2}:\d{2} (AM|PM)$/.test(data.LastUpdated??''))throw Error('Invalid PSE public publication');
const ids=new Set();let customers=0;
const features=data.features.map(f=>{const p=f.properties;if(f.type!=='Feature'||typeof p?.OutageEventId!=='string'||!p.OutageEventId||ids.has(p.OutageEventId)||!Number.isSafeInteger(p.CustomersAffected)||p.CustomersAffected<0||typeof p.Planned!=='boolean')throw Error('Invalid/duplicate PSE public event');ids.add(p.OutageEventId);customers+=p.CustomersAffected;return {type:'Feature',properties:Object.fromEntries(['OutageEventId','CustomersAffected','StartDateTime','LastUpdated','Planned','MapCategory','Status'].map(k=>[k,p[k]]))};});
if(customers>1500000)throw Error('Invalid PSE total');
await mkdir('public',{recursive:true});await writeFile('public/pse-wa.json',JSON.stringify({schemaVersion:1,source:'pse-wa',collectedAt:new Date().toISOString(),reports:{type:'FeatureCollection',LastUpdated:data.LastUpdated,features}}));
console.log('PSE public publication saved:',features.length,'events;',customers,'customers including planned work. Gridwatch independently validates publication freshness and active-event scope.');
