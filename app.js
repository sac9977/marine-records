/* Marine Passport - single-file offline app. Data in localStorage. */
const STORE_KEY = 'marine_records_v1';
// RELEASE RITUAL: bump APP_VERSION here, version.json (repo root),
// native/Info.plist CFBundleShortVersionString, and the zip name in
// native/build_win.sh — all together, in the same commit.
const APP_VERSION = '1.1.0';
// Internationally accepted (STCW-style) rank & vessel-type vocabularies
const STANDARD_RANKS=['Master','Chief Officer','2nd Officer','3rd Officer','Deck Cadet','Chief Engineer','2nd Engineer','3rd Engineer','4th Engineer','5th Engineer','Junior Engineer','Engine Cadet','Trainee Marine Engineer','Electro-Technical Officer (ETO)','Bosun','Able Seafarer Deck (AB)','Ordinary Seafarer (OS)','Able Seafarer Engine (ATE)','Oiler','Wiper','Fitter','Pumpman','Chief Cook','Steward / 2nd Cook','Messman'];
const STANDARD_SHIP_TYPES=['Crude Oil Tanker','Oil Tanker','Products Tanker','Chemical Tanker','Oil/Chem Tanker','LPG Tanker','LNG Tanker','Bulk Carrier','Container Ship','General Cargo','Multipurpose (MPP)','Reefer (Refrigerated Cargo)','Cement Carrier','Ro-Ro','Car Carrier (PCC)','Heavy Lift','Offshore Supply Vessel (OSV)','Platform Supply Vessel','Dive Support Vessel','Anchor Handling Tug Supply (AHTS)','Firefighting Vessel (FFV)','Crew Boat','Tugboat','Dredger','Cable Layer','Drillship','FPSO','Floating Crane','Research Vessel','Passenger Ferry / Cruise'];
const RANK_ALIAS={'2e':'2nd Engineer','3e':'3rd Engineer','4e':'4th Engineer','5e':'5th Engineer','ce':'Chief Engineer','c/e':'Chief Engineer','c/o':'Chief Officer','2/o':'2nd Officer','3/o':'3rd Officer','master':'Master','capt':'Master','captain':'Master','bosun':'Bosun','boatswain':'Bosun','ab':'Able Seafarer Deck (AB)','os':'Ordinary Seafarer (OS)','ate':'Able Seafarer Engine (ATE)','eto':'Electro-Technical Officer (ETO)','tme':'Trainee Marine Engineer'};
const TYPE_ALIAS={'bulk':'Bulk Carrier','bulker':'Bulk Carrier','container':'Container Ship','containership':'Container Ship','containervessel':'Container Ship','oil':'Oil Tanker','oiltanker':'Oil Tanker','crude':'Crude Oil Tanker','crudeoil':'Crude Oil Tanker','product':'Products Tanker','products':'Products Tanker','producttanker':'Products Tanker','chemical':'Chemical Tanker','chem':'Chemical Tanker','chemicaltanker':'Chemical Tanker','oil/chem':'Oil/Chem Tanker','oilchem':'Oil/Chem Tanker','oiltanker/chemical':'Oil/Chem Tanker','lpg':'LPG Tanker','lpgtanker':'LPG Tanker','lng':'LNG Tanker','lngtanker':'LNG Tanker','generalcargo':'General Cargo','gecargo':'General Cargo','multipurpose':'Multipurpose (MPP)','mpp':'Multipurpose (MPP)','reefer':'Reefer (Refrigerated Cargo)','refrigeratedcargo':'Reefer (Refrigerated Cargo)','cement':'Cement Carrier','cementcarrier':'Cement Carrier','roro':'Ro-Ro','carcarrier':'Car Carrier (PCC)','pcc':'Car Carrier (PCC)','osv':'Offshore Supply Vessel (OSV)','offshore':'Offshore Supply Vessel (OSV)','offshipsupply':'Offshore Supply Vessel (OSV)','tug':'Tugboat','tugboat':'Tugboat','fpso':'FPSO','dredger':'Dredger','drillship':'Drillship','cablelayer':'Cable Layer','heavylift':'Heavy Lift','hlv':'Heavy Lift','ferry':'Passenger Ferry / Cruise','cruise':'Passenger Ferry / Cruise','passengervessel':'Passenger Ferry / Cruise','researchvessel':'Research Vessel'};
const enumKey=s=>String(s??'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
function normalizeEnum(value, standard, alias){
  const v=String(value??'').trim(); if(!v) return v;
  if(standard.includes(v)) return v;
  const kv=enumKey(v);
  for(const a in alias) if(enumKey(a)===kv) return alias[a];
  return v; // unknown value: keep as-is (still selectable as a data-specific option)
}
function normalizeVoyageNames(st){
  for(const v of (st.voyages||[])){
    v.rank=normalizeEnum(v.rank,STANDARD_RANKS,RANK_ALIAS);
    v.type=normalizeEnum(v.type,STANDARD_SHIP_TYPES,TYPE_ALIAS);
  }
}

let state = load();

function uid(){ return (crypto.randomUUID ? crypto.randomUUID() : 'id-'+Math.random().toString(36).slice(2)+Date.now()); }
function todayISO(){ const d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10); }
function parseISO(s){ if(!s) return null; const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s); if(!m) return null; return new Date(Date.UTC(+m[1], +m[2]-1, +m[3])); }
function fmtDate(s){ const d=parseISO(s); if(!d) return s||''; return d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).replace(/ /g,'-'); }
function daysBetweenInclusive(a,b){ const da=parseISO(a), db=parseISO(b); if(!da||!db) return null; return Math.round((db-da)/86400000)+1; }
function daysOutside(dep, arr){ const da=parseISO(dep), db=parseISO(arr); if(!da||!db) return null; const v=Math.round((db-da)/86400000)-1; return v<0?0:v; }
function esc(s){ return String(s??'').replace(/[&<>"']/g,c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }
function num(v){ if(v===null||v===undefined||v==='') return null; const n=Number(v); return Number.isFinite(n)?n:null; }

function defaultState(){
  const seed = window.SEED_DATA ? structuredClone(window.SEED_DATA) : {profile:{name:'',rank:'',nationality:'',country:''},taxRule:{country:'India',name:'NRE (India)',requiredDaysOutside:184,yearType:'FY-APR-MAR',entryExitCountAs:'inside',enabled:true,notes:''},companies:[],documents:[],voyages:[],travels:[]};
  seed.version=1;
  normalizeVoyageNames(seed);
  return seed;
}
function load(){
  try{ const raw=localStorage.getItem(STORE_KEY); if(raw){ const s=JSON.parse(raw); return migrate(s); } }catch(e){ console.warn(e); }
  const s=defaultState();
  try{ localStorage.setItem(STORE_KEY, JSON.stringify(s)); }catch(e){}
  return s;
}
function migrate(s){
  s.version=s.version||1;
  s.profile=s.profile||{name:'',rank:'',nationality:'',country:''};
  s.taxRule=s.taxRule||{country:s.profile.country||'India',name:'NRE (India)',requiredDaysOutside:184,yearType:'FY-APR-MAR',entryExitCountAs:'inside',enabled:true,notes:''};
  s.companies=s.companies||['Other'];
  s.documents=s.documents||[]; s.voyages=s.voyages||[]; s.travels=s.travels||[];
  normalizeVoyageNames(s);
  return s;
}
function save(){ try{ localStorage.setItem(STORE_KEY, JSON.stringify(state)); }catch(e){ console.warn('Storage unavailable (offline file mode?):', e.message); } }
function resetToSeed(){ if(!window.SEED_DATA){ alert('This is a clean install — no seed data bundled.'); return; } if(!confirm('Replace current local data with the original seed data? Export a backup first if needed.')) return; state=defaultState(); save(); clearFileDB(); renderAll(); }
function blankState(){
  return {version:1,profile:{name:'',rank:'',nationality:'',country:''},
    taxRule:{country:'',name:'Tax residency / NRE rule',requiredDaysOutside:183,yearType:'FY-APR-MAR',entryExitCountAs:'inside',enabled:false,notes:''},
    companies:['Other'],documents:[],voyages:[],travels:[]};
}
function clearAll(){ if(!confirm('Clear all local data and start fresh for a new user? Export a backup first if needed.')) return; localStorage.removeItem(STORE_KEY); state=blankState(); save(); clearFileDB(); renderAll(); showTab('settings'); }
function blobToDataURL(blob){
  return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=()=>rej(r.error); r.readAsDataURL(blob); });
}
function dataURLToBlob(u){
  const [h,b]=u.split(','); const mime=(h.match(/:(.*?);/)||[])[1]||'application/octet-stream';
  const bin=atob(b), arr=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) arr[i]=bin.charCodeAt(i);
  return new Blob([arr],{type:mime});
}
function collectFileIds(){
  const ids=new Set();
  for(const d of state.documents){
    if(d.file?.id) ids.add(d.file.id);
    for(const h of (d.history||[])) if(h.file?.id) ids.add(h.file.id);
  }
  return [...ids];
}
async function exportData(){
  const files={};
  for(const id of collectFileIds()){
    try{ const b=await getFile(id); if(b) files[id]=await blobToDataURL(b); }catch(e){}
  }
  const blob=new Blob([JSON.stringify({...state,files},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='marine-passport-backup.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function importData(ev){
  const f=ev.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=async()=>{
    try{
      const data=JSON.parse(r.result);
      await clearFileDB();
      for(const [id,u] of Object.entries(data.files||{})){
        try{ await putFile(id,dataURLToBlob(u)); }catch(e){}
      }
      delete data.files;
      state=migrate(data); save(); renderAll(); alert('Backup imported.');
    }catch(e){ alert('Could not import: '+e.message); }
    ev.target.value='';
  };
  r.readAsText(f);
}

function updateNavIndicator(){
  const ind=document.getElementById('navIndicator');
  const active=document.querySelector('nav button[data-tab].active');
  if(!ind||!active) return;
  ind.style.width=active.offsetWidth+'px';
  ind.style.transform=`translateX(${active.offsetLeft}px)`;
}

function openModal(id){
  document.querySelectorAll('.form-modal.open').forEach(m=>m.classList.remove('open'));
  const panel=document.getElementById(id);
  document.body.appendChild(panel); // above the scrim's stacking context
  panel.classList.add('open');
  document.getElementById('modalScrim').classList.add('open');
  document.body.classList.add('modal-open');
  const first=document.getElementById(id).querySelector('input:not([type="hidden"]),select');
  if(first) setTimeout(()=>first.focus(),40);
}
function closeModal(id){
  document.getElementById(id).classList.remove('open');
  if(!document.querySelector('.form-modal.open')){
    document.getElementById('modalScrim').classList.remove('open');
    document.body.classList.remove('modal-open');
  }
}
function closeAllForms(){
  document.querySelectorAll('.form-modal.open').forEach(m=>m.classList.remove('open'));
  document.getElementById('modalScrim').classList.remove('open');
  document.body.classList.remove('modal-open');
}

const FILE_DB='marine_records_files', FILE_STORE='files';
function openFileDB(){
  return new Promise((res,rej)=>{
    const req=indexedDB.open(FILE_DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(FILE_STORE);
    req.onsuccess=()=>res(req.result);
    req.onerror=()=>rej(req.error);
  });
}
async function putFile(id,blob){
  const db=await openFileDB();
  return new Promise((res,rej)=>{
    const tx=db.transaction(FILE_STORE,'readwrite');
    tx.objectStore(FILE_STORE).put(blob,id);
    tx.oncomplete=()=>{db.close();res();};
    tx.onerror=()=>rej(tx.error);
  });
}
async function getFile(id){
  const db=await openFileDB();
  return new Promise((res,rej)=>{
    const tx=db.transaction(FILE_STORE,'readonly');
    const req=tx.objectStore(FILE_STORE).get(id);
    req.onsuccess=()=>{db.close();res(req.result);};
    req.onerror=()=>rej(req.error);
  });
}
async function clearFileDB(){
  try{
    const db=await openFileDB();
    await new Promise((res,rej)=>{ const tx=db.transaction(FILE_STORE,'readwrite'); tx.objectStore(FILE_STORE).clear(); tx.oncomplete=()=>{db.close();res();}; tx.onerror=()=>rej(tx.error); });
  }catch(e){}
}
function fileButton(f){
  return f ? `<button class="small secondary" onclick="downloadFile('${f.id}','${esc(f.name).replace(/'/g,"%27")}')" title="${esc(f.name)}">File</button> ` : '';
}
async function downloadFile(id,name){
  try{
    const blob=await getFile(id);
    if(!blob){ alert('This file is not stored in this browser.'); return; }
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download=name; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(e){ alert('Could not open attached file: '+e.message); }
}

function showTab(name){
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('nav button[data-tab]').forEach(b=>b.classList.toggle('active', b.dataset.tab===name));
  updateNavIndicator();
  const panel=document.getElementById('tab-'+name);
  panel.classList.remove('active');
  void panel.offsetWidth;
  panel.classList.add('active');
  if(name==='dashboard') renderDashboard();
  if(name==='documents') renderDocuments();
  if(name==='sailing') { renderVoyageCompanyFilters(); renderVoyages(); renderSummary(); }
  if(name==='travel') { renderTravel(); renderNre(); }
  if(name==='settings') renderSettings();
}

function docStatus(doc){
  if(doc.unlimited || (!doc.expiry && !doc.validityYears)) return {key:'unlimited',label:'Unlimited / NA',cls:'na',days:null};
  if(!doc.expiry) return {key:'unlimited',label:'No expiry set',cls:'na',days:null};
  const days=Math.round((parseISO(doc.expiry)-parseISO(todayISO()))/86400000);
  if(days < 0) return {key:'expired',label:'Expired',cls:'bad',days};
  if(days <= 30) return {key:'1m',label:'≤ 1 month',cls:'bad',days};
  if(days <= 90) return {key:'3m',label:'≤ 3 months',cls:'soon',days};
  if(days <= 180) return {key:'6m',label:'≤ 6 months',cls:'warn',days};
  return {key:'ok',label:'OK',cls:'ok',days};
}
function docSort(a,b){
  const sa=docStatus(a), sb=docStatus(b);
  const ra = sa.key==='expired'?0:sa.key==='1m'?1:sa.key==='3m'?2:sa.key==='6m'?3:sa.key==='ok'?4:5;
  const rb = sb.key==='expired'?0:sb.key==='1m'?1:sb.key==='3m'?2:sb.key==='6m'?3:sb.key==='ok'?4:5;
  if(ra!==rb) return ra-rb;
  return (sa.days??999999)-(sb.days??999999);
}

function renderDashboard(){
  const docs=state.documents.map(d=>({...d,_s:docStatus(d)}));
  const needsSetup = !state.profile?.name && state.documents.length===0 && state.voyages.length===0 && state.travels.length===0;
  const expired=docs.filter(d=>d._s.key==='expired').length;
  const m1=docs.filter(d=>d._s.key==='1m').length;
  const m3=docs.filter(d=>d._s.key==='3m').length;
  const m6=docs.filter(d=>d._s.key==='6m').length;
  const currentVoy = [...state.voyages].sort((a,b)=>(b.signOn||'').localeCompare(a.signOn||''))[0];
  const nre = calcNre(currentTaxYear(), fyEndDate(currentTaxYear()));
  const totalSeaDays=state.voyages.reduce((s,v)=>s+(Number(v.days)||0),0);
  const cards=[
    {icon:'shield', label:'Documents needing attention', value:expired+m1+m3+m6, num:expired+m1+m3+m6, note:`Expired ${expired} · ≤1m ${m1} · ≤3m ${m3} · ≤6m ${m6}`, cls:(expired+m1)>0?'bad':(m3+m6)>0?'warn':'good'},
    {icon:'ship', label:'Total contracts', value:state.voyages.length, num:state.voyages.length, note:`Total sea days: ${totalSeaDays}`, cls:''},
    {icon:'compass', label:'Total sea service', value: fmtYMD(totalSeaDays), num:totalSeaDays, ymd:true, note:'All ranks / all vessels', cls:''},
  ];
  if(state.taxRule && state.taxRule.enabled){
    cards.push({icon:'gauge', label:`${state.taxRule.name||'Tax rule'} days outside`, value:nre.outside, num:nre.outside, note:`Target ${state.taxRule.requiredDaysOutside} · left ${nre.remaining} · ${nre.year}`, cls:nre.outside>=Number(state.taxRule.requiredDaysOutside)?'good':'warn'});
  } else {
    cards.push({icon:'globe', label:'Tax / residency rule', value:'Off', note:'No rule configured (set in Settings for your country)', cls:''});
  }
  const cardIco = (n)=> (window.mrIcon ? mrIcon(n) : '');
  document.getElementById('dashCards').innerHTML=cards.map(c=>`<div class="card"><div class="card-top"><span class="card-icon" aria-hidden="true">${cardIco(c.icon)}</span><span class="pill ${c.cls==='good'?'ok':c.cls==='bad'?'bad':c.cls==='warn'?'warn':'na'}">${c.cls==='good'?'Healthy':c.cls==='bad'?'Action':c.cls==='warn'?'Watch':'Info'}</span></div><div class="label">${esc(c.label)}</div><div class="value ${c.cls}"${c.num!==undefined?` data-num="${c.num}"`:''}${c.ymd?' data-ymd="1"':''}>${esc(c.value)}</div><div class="note">${esc(c.note)}</div></div>`).join('');
  if(typeof updateHero==='function') updateHero({docs, expired, m1, m3, m6, currentVoy, nre});

  const alerts=[];
  if(updateInfo) alerts.push(`<div class="banner good"><b>Update available:</b> Marine Passport v${esc(updateInfo.version)} — you are on v${esc(APP_VERSION)}.${updateInfo.notes?` ${esc(updateInfo.notes)}`:''} Export a backup (Settings → Data), then install the newer copy.</div>`);
  if(needsSetup) alerts.push(`<div class="banner warn"><b>New setup:</b> Go to <a href="#" onclick="showTab('settings');return false">Settings</a> to set your name, country and tax/residency rule (or leave it off if none applies). Then add documents, contracts and travel records. You can also import a JSON backup.</div>`);
  if(expired>0) alerts.push(`<div class="banner bad"><b>${expired} document(s) expired.</b> Renew them as soon as possible.</div>`);
  if(m1>0) alerts.push(`<div class="banner bad"><b>${m1} document(s) expiring within 1 month.</b></div>`);
  if(m3>0) alerts.push(`<div class="banner warn"><b>${m3} document(s) expiring within 3 months.</b></div>`);
  if(m6>0) alerts.push(`<div class="banner warn"><b>${m6} document(s) expiring within 6 months.</b></div>`);
  if(alerts.length===0) alerts.push(`<div class="banner good">No documents expiring within 6 months.</div>`);
  document.getElementById('dashAlerts').innerHTML=alerts.join('');

  const tb=document.querySelector('#dashDocs tbody');
  const soon=docs.filter(d=>['expired','1m','3m','6m'].includes(d._s.key)).sort(docSort);
  tb.innerHTML=soon.length?soon.map(d=>`<tr><td>${esc(d.name)}</td><td>${esc(d.number)}</td><td class="nowrap">${esc(fmtDate(d.expiry))}</td><td>${d._s.days??''}</td><td><span class="pill ${d._s.cls}">${esc(d._s.label)}</span></td></tr>`).join(''):'<tr><td colspan="5" class="muted">Nothing expiring within 6 months.</td></tr>';

  document.getElementById('dashVoyage').innerHTML = currentVoy ? `
    <div><b>${esc(currentVoy.ship)}</b> (${esc(currentVoy.rank||'')})</div>
    <div class="smallnote">${esc(currentVoy.type||'')} ${currentVoy.company? '· '+esc(currentVoy.company):''}</div>
    <div style="margin-top:8px">Signed on: <b>${esc(fmtDate(currentVoy.signOn))}</b></div>
    <div>Signed off: <b>${esc(fmtDate(currentVoy.signOff))}</b></div>
    <div>Days: <b>${esc(currentVoy.days)}</b></div>` : '<span class="muted">No contracts recorded.</span>';

  document.getElementById('dashNre').innerHTML = state.taxRule && state.taxRule.enabled ? nreSummaryHTML(nre) : '<span class="muted">Tax/residency rule disabled. Enable in Settings.</span>';
}

function renderDocuments(){
  const filter=document.getElementById('docFilter').value;
  const rawQ=(document.getElementById('docSearch')?.value||'').trim();
  const terms=rawQ.toLowerCase().split(/\s+/).filter(Boolean);
  let docs=state.documents.map((d,i)=>({...d,_i:i,_s:docStatus(d)}));
  docs.sort(docSort);
  docs=docs.filter(d=>{
    if(filter==='all') return true;
    if(filter==='action') return ['expired','1m','3m','6m'].includes(d._s.key);
    if(filter==='expired') return d._s.key==='expired';
    if(filter==='1m') return d._s.key==='1m';
    if(filter==='3m') return d._s.key==='3m';
    if(filter==='6m') return d._s.key==='6m';
    if(filter==='ok') return d._s.key==='ok';
    if(filter==='unlimited') return d._s.key==='unlimited';
    return true;
  });
  const afterStatus=docs.length;
  if(terms.length){
    docs=docs.filter(d=>{
      const hay=[d.name,d.number,d.notes,d.issued,fmtDate(d.issued),d.expiry,fmtDate(d.expiry),d._s.label]
        .map(x=>String(x||'').toLowerCase()).join(' ');
      return terms.every(t=>hay.includes(t));
    });
  }
  const info=document.getElementById('docSearchInfo');
  if(info){
    if(terms.length){
      const extra=filter!=='all'?` <span class="muted">(status filter also applied: ${afterStatus} matched status)</span>`:'';
      info.innerHTML=`<div class="row" style="align-items:center;gap:8px;margin-bottom:6px"><span>Showing <b>${docs.length}</b> of ${state.documents.length} documents matching <b>${esc(rawQ)}</b>${extra}</span><button type="button" class="small secondary" onclick="clearDocSearch()">Clear search</button></div>`;
    } else info.innerHTML='';
  }
  const expired=state.documents.filter(d=>docStatus(d).key==='expired').length;
  const soon=state.documents.filter(d=>['1m','3m','6m'].includes(docStatus(d).key)).length;
  document.getElementById('docBanner').innerHTML = (expired||soon) ? `<div class="banner ${expired?'bad':'warn'}"><b>Attention:</b> ${expired} expired, ${soon} expiring within 6 months.</div>` : `<div class="banner good">All dated documents are beyond the 6-month warning window.</div>`;
  const emptyMsg = terms.length
    ? `No documents match <b>${esc(rawQ)}</b>${filter!=='all'?' with this status filter':''}. <button type="button" class="small secondary" onclick="clearDocSearch()">Clear search</button>`
    : 'No documents.';
  document.getElementById('docBody').innerHTML = docs.map((d,idx)=>`<tr>
    <td>${idx+1}</td>
    <td>${esc(d.name)}${d.notes?`<div class="smallnote">${esc(d.notes)}</div>`:''}</td>
    <td>${esc(d.number||'')}</td>
    <td class="nowrap">${esc(fmtDate(d.issued))}</td>
    <td>${d.unlimited?'Unlimited':esc(d.validityYears??'')}</td>
    <td class="nowrap">${esc(fmtDate(d.expiry))}</td>
    <td>${d._s.days??''}</td>
    <td><span class="pill ${d._s.cls}">${esc(d._s.label)}</span></td>
    <td class="nowrap">${fileButton(d.file)}${(d.history&&d.history.length)?`<button class="small secondary" onclick="openDocHistory('${d.id}')">History (${d.history.length})</button> `:''}<button class="small secondary" onclick="editDoc('${d.id}')">Edit</button> <button class="small danger" onclick="delDoc('${d.id}')">Del</button></td>
  </tr>`).join('') || `<tr><td colspan="9" class="muted">${emptyMsg}</td></tr>`;
}
function clearDocSearch(){ const el=document.getElementById('docSearch'); if(el) el.value=''; renderDocuments(); }

function openDocHistory(id){
  const d=state.documents.find(x=>x.id===id); if(!d) return;
  document.getElementById('docHistoryTitle').textContent=`${d.name} — previous versions`;
  const items=[...(d.history||[])].reverse();
  document.getElementById('docHistoryBody').innerHTML = items.length ? `
    <div class="smallnote" style="margin-bottom:8px">Older records retained when this document was updated or renewed. Newest first.</div>
    <div class="table-wrap"><table>
      <thead><tr><th>Number</th><th>Issued</th><th>Validity</th><th>Expiry</th><th>Replaced on</th><th>Notes</th><th>File</th></tr></thead>
      <tbody>${items.map(h=>`<tr>
        <td>${esc(h.number||'')}</td><td class="nowrap">${esc(fmtDate(h.issued))}</td>
        <td>${h.unlimited?'Unlimited':esc(h.validityYears??'')}</td>
        <td class="nowrap">${esc(fmtDate(h.expiry))}</td>
        <td class="nowrap">${esc(fmtDate(h.replacedOn))}</td>
        <td>${esc(h.notes||'')}</td>
        <td>${h.file?`${fileButton(h.file)}<div class="smallnote">${esc(h.file.name)}</div>`:''}</td>
      </tr>`).join('')}</tbody>
    </table></div>` : '<div class="smallnote">No previous versions recorded yet.</div>';
  openModal('docHistoryPanel');
}

function openDocForm(doc){
  openModal('docFormPanel');
  document.getElementById('docFormTitle').textContent = doc?'Edit document':'Add document';
  document.getElementById('docId').value=doc?.id||'';
  document.getElementById('docName').value=doc?.name||'';
  document.getElementById('docNumber').value=doc?.number||'';
  document.getElementById('docIssued').value=doc?.issued||'';
  document.getElementById('docValidity').value=doc?.validityYears??'';
  document.getElementById('docExpiry').value=doc?.expiry||'';
  document.getElementById('docUnlimited').value=doc?.unlimited?'yes':'no';
  document.getElementById('docNotes').value=doc?.notes||'';
  document.getElementById('docFile').value='';
  const cur=document.getElementById('docFileCurrent');
  cur.innerHTML=doc?.file ? `${esc(doc.file.name)} <button class="small secondary" onclick="downloadFile('${doc.file.id}','${esc(doc.file.name).replace(/'/g,"%27")}')">Download</button>` : 'None';
  toggleUnlimited();
}
function closeDocForm(){ closeModal('docFormPanel'); }
function editDoc(id){ const d=state.documents.find(x=>x.id===id); if(d) openDocForm(d); }
function delDoc(id){ if(!confirm('Delete this document?')) return; state.documents=state.documents.filter(x=>x.id!==id); save(); renderDocuments(); renderDashboard(); }
function toggleUnlimited(){ const un=document.getElementById('docUnlimited').value==='yes'; document.getElementById('docExpiry').disabled=un; document.getElementById('docValidity').disabled=un; }
function autoExpiry(){
  if(document.getElementById('docUnlimited').value==='yes') return;
  const issued=document.getElementById('docIssued').value; const vy=num(document.getElementById('docValidity').value);
  if(!issued || vy===null) return;
  const d=parseISO(issued); if(!d) return;
  // add years (integer part) and months roughly for fraction; keep simple: years*365.25 days for fractional, else calendar years minus 1 day
  let expiry;
  if(Number.isInteger(vy)){
    const e=new Date(Date.UTC(d.getUTCFullYear()+vy, d.getUTCMonth(), d.getUTCDate()));
    e.setUTCDate(e.getUTCDate()-1); expiry=e;
  } else {
    const e=new Date(d.getTime() + Math.round(vy*365.25)*86400000 - 86400000); expiry=e;
  }
  document.getElementById('docExpiry').value=expiry.toISOString().slice(0,10);
}
async function saveDoc(){
  const id=document.getElementById('docId').value||uid();
  const doc={
    id,
    name:document.getElementById('docName').value.trim(),
    number:document.getElementById('docNumber').value.trim(),
    issued:document.getElementById('docIssued').value||null,
    validityYears:document.getElementById('docUnlimited').value==='yes'?null:num(document.getElementById('docValidity').value),
    expiry:document.getElementById('docUnlimited').value==='yes'?null:(document.getElementById('docExpiry').value||null),
    unlimited:document.getElementById('docUnlimited').value==='yes',
    notes:document.getElementById('docNotes').value.trim()
  };
  if(!doc.name){ alert('Document name is required.'); return; }
  const f=document.getElementById('docFile').files[0];
  const i=state.documents.findIndex(x=>x.id===id);
  if(f){
    const fileId=uid();
    try{ await putFile(fileId,f); }
    catch(e){ alert('Could not store attached file: '+e.message); return; }
    doc.file={id:fileId,name:f.name,size:f.size,type:f.type,uploadedAt:todayISO()};
  } else if(i>=0){
    doc.file=state.documents[i].file||null;
  }
  if(i>=0){
    const prev=state.documents[i];
    doc.history=[...(prev.history||[]),{
      number:prev.number, issued:prev.issued, validityYears:prev.validityYears,
      expiry:prev.expiry, unlimited:prev.unlimited, notes:prev.notes,
      file:prev.file||null, replacedOn:todayISO()
    }];
    state.documents[i]=doc;
  } else state.documents.push(doc);
  save(); closeDocForm(); renderDocuments(); renderDashboard();
}

function fmtYMD(totalDays){
  const p=ymdParts(totalDays);
  return `${p.years}y ${p.months}m ${p.days}d`;
}
function ymdParts(totalDays){
  const days=Math.max(0, Math.round(Number(totalDays)||0));
  const years=Math.floor(days/365);
  const rem=days-years*365;
  const months=Math.floor(rem/30);
  const d=rem-months*30;
  return {years,months,days:d,total:days};
}

function distinct(field){
  return [...new Set(state.voyages.map(v=>(v[field]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
}
function setSelectOptions(id, options, allLabel, includeBlank){
  const sel=document.getElementById(id); if(!sel) return;
  const cur=sel.value;
  sel.innerHTML=`<option value="__all__">${esc(allLabel)}</option>`
    + (includeBlank?'<option value="__unset__">(Not set)</option>':'')
    + options.map(o=>`<option value="${esc(o)}">${esc(o)}</option>`).join('');
  sel.value = cur && [...sel.options].some(o=>o.value===cur) ? cur : '__all__';
}
function enumDataVals(field){
  return [...new Set(state.voyages.map(v=>(v[field]||'').trim()).filter(Boolean))];
}
function enumMerged(standard, field){
  return [...standard, ...enumDataVals(field).filter(x=>!standard.includes(x)).sort((a,b)=>a.localeCompare(b))];
}
function renderVoyageCompanyFilters(){
  const hasUnset=f=>state.voyages.some(v=>!(v[f]||'').trim());
  setSelectOptions('voyTypeFilter', enumMerged(STANDARD_SHIP_TYPES,'type'), 'All ship types', hasUnset('type'));
  setSelectOptions('voyRankFilter', enumMerged(STANDARD_RANKS,'rank'), 'All ranks', hasUnset('rank'));
  const companies=[...new Set([...state.companies, ...enumDataVals('company')])].sort((a,b)=>a.localeCompare(b));
  setSelectOptions('voyCompanyFilter', companies, 'All companies', hasUnset('company'));
}
// Contract form dropdowns: standard vocab + any data-specific values + free "Other…" entry
function fillEnumSelect(selId, otherId, standard, currentValue){
  const sel=document.getElementById(selId); if(!sel) return;
  const field=selId==='voyRank'?'rank':'type';
  const opts=enumMerged(standard, field);
  sel.innerHTML=`<option value="">(select ${field})</option>`
    +opts.map(o=>`<option value="${esc(o)}">${esc(o)}</option>`).join('')
    +`<option value="__other__">Other (type below)…</option>`;
  const other=document.getElementById(otherId);
  if(currentValue && !opts.includes(currentValue)){ sel.value='__other__'; if(other) other.value=currentValue; }
  else { sel.value=currentValue||''; if(other) other.value=''; }
  toggleVoyOther(selId);
}
function toggleVoyOther(selId){
  const sel=document.getElementById(selId);
  const other=document.getElementById(selId==='voyRank'?'voyRankOther':'voyTypeOther');
  if(other) other.style.display=(sel&&sel.value==='__other__')?'':'none';
}
function enumValue(selId, otherId){
  const sel=document.getElementById(selId);
  if(!sel||sel.value!=='__other__') return sel?sel.value.trim():'';
  return document.getElementById(otherId).value.trim();
}
function voyageFiltered(){
  const tf=document.getElementById('voyTypeFilter')?.value||'__all__';
  const rf=document.getElementById('voyRankFilter')?.value||'__all__';
  const cf=document.getElementById('voyCompanyFilter')?.value||'__all__';
  const q=(document.getElementById('voySearch')?.value||'').trim().toLowerCase();
  const match=(val,sel)=> sel==='__all__' || (sel==='__unset__' ? !(val||'').trim() : (val||'').trim()===sel);
  return state.voyages.filter(v=> match(v.type,tf) && match(v.rank,rf) && match(v.company,cf)
    && (!q || [v.ship,v.type,v.rank,v.company,v.imo,v.officialNo,v.callSign,v.notes].some(x=>String(x||'').toLowerCase().includes(q))));
}
function renderVoyages(){
  renderVoyageCompanyFilters();
  const list=[...voyageFiltered()].sort((a,b)=>(a.signOn||'').localeCompare(b.signOn||''));
  const total=list.reduce((s,v)=>s+(Number(v.days)||0),0);
  document.getElementById('voyFilterInfo').textContent =
    `Showing ${list.length} of ${state.voyages.length} contracts · ${total} days (${fmtYMD(total)})`;
  document.getElementById('voyBody').innerHTML = list.map((v,i)=>`<tr>
    <td>${i+1}</td>
    <td>${esc(v.ship)}</td><td>${esc(v.type)}</td><td>${esc(v.imo||'')}</td><td>${esc(v.officialNo||'')}</td><td>${esc(v.callSign||'')}</td>
    <td>${esc(v.rank)}</td><td>${esc(v.company||'')}</td>
    <td class="nowrap">${esc(fmtDate(v.signOn))}</td><td class="nowrap">${esc(fmtDate(v.signOff))}</td>
    <td class="right">${esc(v.days??'')}</td>
    <td class="nowrap"><button class="small secondary" onclick="editVoy('${v.id}')">Edit</button> <button class="small danger" onclick="delVoy('${v.id}')">Del</button></td>
  </tr>`).join('') || '<tr><td colspan="12" class="muted">No contracts match these filters.</td></tr>';
}
function summaryRows(field, emptyLabel){
  const groups=new Map();
  for(const v of state.voyages){
    const key=(v[field]||'').trim() || emptyLabel;
    groups.set(key, (groups.get(key)||0)+(Number(v.days)||0));
  }
  return [...groups.entries()].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0])).map(([name,d])=>{
    const p=ymdParts(d);
    return `<tr><td>${esc(name)}</td><td class="right">${p.total}</td><td class="right">${p.years}</td><td class="right">${p.months}</td><td class="right">${p.days}</td></tr>`;
  }).join('') || `<tr><td colspan="5" class="muted">No contracts.</td></tr>`;
}
function renderSummary(){
  const total=state.voyages.reduce((s,v)=>s+(Number(v.days)||0),0);
  const p=ymdParts(total);
  document.getElementById('summaryTotal').innerHTML =
    `<tr><td><b>All sailing</b></td><td class="right"><b>${p.total}</b></td><td class="right">${p.years}</td><td class="right">${p.months}</td><td class="right">${p.days}</td></tr>`;
  document.getElementById('summaryRank').innerHTML=summaryRows('rank','Rank not set');
  document.getElementById('summaryType').innerHTML=summaryRows('type','Ship type not set');
  document.getElementById('summaryCompanyBody').innerHTML=summaryRows('company','Company not set');
}
function openVoyForm(v){
  openModal('voyFormPanel');
  document.getElementById('voyFormTitle').textContent=v?'Edit contract':'Add contract';
  document.getElementById('voyId').value=v?.id||'';
  document.getElementById('voyShip').value=v?.ship||'';
  fillEnumSelect('voyType','voyTypeOther',STANDARD_SHIP_TYPES,v?.type||'');
  document.getElementById('voyImo').value=v?.imo||'';
  document.getElementById('voyOfficial').value=v?.officialNo||'';
  document.getElementById('voyCall').value=v?.callSign||'';
  fillEnumSelect('voyRank','voyRankOther',STANDARD_RANKS,v?.rank||'');
  fillCompanySelect('voyCompany', v?.company||'');
  document.getElementById('voyOn').value=v?.signOn||'';
  document.getElementById('voyOff').value=v?.signOff||'';
  document.getElementById('voyDays').value=v?.days??'';
  document.getElementById('voyNotes').value=v?.notes||'';
}
function closeVoyForm(){ closeModal('voyFormPanel'); }
function editVoy(id){ const v=state.voyages.find(x=>x.id===id); if(v) openVoyForm(v); }
function delVoy(id){ if(!confirm('Delete this contract?')) return; state.voyages=state.voyages.filter(x=>x.id!==id); save(); renderVoyages(); renderSummary(); renderDashboard(); }
function autoVoyDays(){ const a=document.getElementById('voyOn').value,b=document.getElementById('voyOff').value; const d=daysBetweenInclusive(a,b); if(d!==null) document.getElementById('voyDays').value=d; }
function fillCompanySelect(id, value){
  const sel=document.getElementById(id);
  sel.innerHTML=['<option value="">(select company)</option>'].concat(state.companies.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`)).join('');
  if(value && !state.companies.includes(value)) { const o=document.createElement('option'); o.value=value; o.textContent=value; sel.appendChild(o); }
  sel.value=value||'';
}
function addCompanyPrompt(){
  const name=prompt('Company name:'); if(!name) return;
  const v=name.trim(); if(!v) return;
  if(!state.companies.includes(v)) state.companies.push(v);
  save(); fillCompanySelect('voyCompany', v); renderVoyageCompanyFilters(); renderSummary();
}
function saveVoy(){
  const id=document.getElementById('voyId').value||uid();
  const v={
    id, sr:null,
    ship:document.getElementById('voyShip').value.trim(),
    type:enumValue('voyType','voyTypeOther'),
    imo:document.getElementById('voyImo').value.trim(),
    officialNo:document.getElementById('voyOfficial').value.trim(),
    callSign:document.getElementById('voyCall').value.trim(),
    rank:enumValue('voyRank','voyRankOther'),
    company:document.getElementById('voyCompany').value,
    signOn:document.getElementById('voyOn').value||null,
    signOff:document.getElementById('voyOff').value||null,
    days:num(document.getElementById('voyDays').value),
    notes:document.getElementById('voyNotes').value.trim()
  };
  if(!v.ship){ alert('Ship name is required.'); return; }
  if(v.days===null){ const d=daysBetweenInclusive(v.signOn,v.signOff); if(d!==null) v.days=d; }
  const i=state.voyages.findIndex(x=>x.id===id);
  if(i>=0) state.voyages[i]=v; else state.voyages.push(v);
  save(); closeVoyForm(); renderVoyages(); renderSummary(); renderDashboard();
}

function yearBounds(yearLabel){
  const rule=state.taxRule||{yearType:'FY-APR-MAR'};
  const m=/(\d{4})/.exec(yearLabel||'');
  const y=m?+m[1]:(new Date()).getFullYear();
  let start,end,label;
  if(rule.yearType==='CAL-JAN-DEC'){ start=`${y}-01-01`; end=`${y}-12-31`; label=`${y}`; }
  else if(rule.yearType==='FY-JUL-JUN'){ start=`${y}-07-01`; end=`${y+1}-06-30`; label=`${y}-${y+1}`; }
  else if(rule.yearType==='FY-OCT-SEP'){ start=`${y}-10-01`; end=`${y+1}-09-30`; label=`${y}-${y+1}`; }
  else { start=`${y}-04-01`; end=`${y+1}-03-31`; label=`${y}-${y+1}`; } // FY-APR-MAR default
  return {start,end,label};
}
function currentTaxYear(){
  const rule=state.taxRule||{yearType:'FY-APR-MAR'};
  const now=new Date(); const y=now.getFullYear(); const mo=now.getMonth()+1;
  if(rule.yearType==='CAL-JAN-DEC') return `${y}`;
  if(rule.yearType==='FY-JUL-JUN') return mo>=7?`${y}`:`${y-1}`;
  if(rule.yearType==='FY-OCT-SEP') return mo>=10?`${y}`:`${y-1}`;
  return mo>=4?`${y}`:`${y-1}`;
}
function taxYearStartY(d){
  const rule=state.taxRule||{yearType:'FY-APR-MAR'};
  const y=d.getUTCFullYear(), mo=d.getUTCMonth()+1;
  if(rule.yearType==='CAL-JAN-DEC') return y;
  if(rule.yearType==='FY-JUL-JUN') return mo>=7?y:y-1;
  if(rule.yearType==='FY-OCT-SEP') return mo>=10?y:y-1;
  return mo>=4?y:y-1;
}
// One continuous contract/trip: closed by arrival, by its manual day count, or running to asOf.
// Sign on/off are accepted as departure/arrival fallback so contract rows entered
// with only the sign dates still count toward tax-residency days.
function tripInterval(t, asOf){
  const dep=parseISO(t.departure)||parseISO(t.signOn);
  if(!dep) return null;
  let arr=parseISO(t.arrival)||parseISO(t.signOff);
  if(!arr && num(t.daysOutside)!==null && num(t.daysOutside)>=0)
    arr=new Date(dep.getTime()+(num(t.daysOutside)+1)*86400000);
  if(!arr) arr=parseISO(asOf||todayISO());
  if(!arr || arr<dep) arr=dep;
  return {dep,arr};
}
function outsideDaysInRange(iv, from, to, rule){
  // Entry and exit days count as inside by default, so outside is strictly between them.
  const s=rule.entryExitCountAs==='outside' ? iv.dep : new Date(iv.dep.getTime()+86400000);
  const e=rule.entryExitCountAs==='outside' ? iv.arr : new Date(iv.arr.getTime()-86400000);
  const a=s>from?s:from, b=e<to?e:to;
  return a<=b ? Math.round((b-a)/86400000)+1 : 0;
}
// Allocate a single contract's outside days to each tax year it overlaps.
// The contract's true departure/arrival drive the entry/exit convention inside
// outsideDaysInRange, and each tax year clips that window to its own bounds.
// Never clamp the arrival to a year end here: capping it would make the year-end
// day itself look like an exit day (counted inside the country) and silently drop
// it for every contract that spans the boundary — an off-by-one per spanning year.
function splitByTaxYear(iv){
  const rule=state.taxRule||{};
  const out=[];
  const first=taxYearStartY(iv.dep), last=taxYearStartY(iv.arr>iv.dep?iv.arr:iv.dep);
  for(let y=first;y<=last;y++){
    const b=yearBounds(String(y));
    const days=outsideDaysInRange(iv, parseISO(b.start), parseISO(b.end), rule);
    if(days>0) out.push({startY:y,year:b.label,days});
  }
  return out;
}
function listTaxYears(){
  const cur=Number(currentTaxYear());
  let min=cur, max=cur+1;
  for(const t of state.travels){
    const iv=tripInterval(t, todayISO());
    if(!iv) continue;
    min=Math.min(min, taxYearStartY(iv.dep));
    max=Math.max(max, taxYearStartY(iv.arr));
  }
  // Continuous range so empty years (e.g. 2023-2025) are still selectable
  const years=[];
  for(let y=Math.min(min,cur); y<=Math.max(max,cur+1); y++) years.push(String(y));
  return years.sort((a,b)=>Number(b)-Number(a));
}

function fyEndDate(yearLabel){ return yearBounds(yearLabel).end; }
function calcNre(yearLabel, asOfISO){
  const rule=state.taxRule||{};
  const bounds=yearBounds(yearLabel);
  const asOf=asOfISO||bounds.end;
  const targetY=taxYearStartY(parseISO(bounds.start));
  let outside=0;
  const rows=[];
  for(const t of state.travels){
    const iv=tripInterval(t, asOf);
    if(!iv) continue;
    const splits=splitByTaxYear(iv);
    const days=splits.filter(s=>s.startY===targetY).reduce((a,s)=>a+s.days,0);
    const other=splits.filter(s=>s.startY!==targetY);
    outside+=days;
    rows.push({...t, calcDays:days, other, inWindow:days>0, spansYears:other.length>0});
  }
  const required=Number(rule.requiredDaysOutside||184);
  const remaining=Math.max(0, required-outside);
  return {year:bounds.label,start:bounds.start,end:bounds.end,outside,required,remaining,ok:outside>=required,rows,asOf};
}

function nreSummaryHTML(nre){
  const rule=state.taxRule||{};
  const status = nre.ok ? `<span class="good"><b>Target achieved</b></span>` : `<span class="warn"><b>${nre.remaining} day(s) left</b></span>`;
  const pct = Math.max(0, Math.min(100, Math.round((nre.outside / (nre.required || 1)) * 100)));
  return `
    <div><b>${esc(rule.name||'Rule')}</b> (${esc(rule.country||'')})</div>
    <div style="margin-top:8px">Year: <b>${esc(nre.year)}</b> <span class="muted">(${esc(fmtDate(nre.start))} to ${esc(fmtDate(nre.end))})</span></div>
    <div>Days outside (counted): <b style="font-size:20px" data-num="${nre.outside}">${nre.outside}</b> / ${nre.required}</div>
    <div class="nre-meter">
      <div class="nre-meter-top"><span>Outside-day progress</span><span data-pct="${pct}">${pct}%</span></div>
      <div class="nre-track"><div class="nre-fill ${nre.ok?'':'warn'}" style="width:${pct}%"></div></div>
    </div>
    <div>Status: ${status}</div>
    <div class="smallnote" style="margin-top:6px">Progress up to <b>${esc(fmtDate(nre.asOf))}</b> (financial year end by default; open trips counted to this date). Entry/exit counted as ${esc(rule.entryExitCountAs==='outside'?'outside':'inside')} country.</div>`;
}

function renderTravel(){
  const tbody=document.getElementById('travelBody');
  const list=[...state.travels];
  tbody.innerHTML=list.map(t=>`<tr>
    <td>${esc(t.fy||'')}</td>
    <td>${esc(t.ship||'')}</td>
    <td class="nowrap">${esc(fmtDate(t.signOn))}</td>
    <td class="nowrap">${esc(fmtDate(t.signOff))}</td>
    <td class="nowrap">${esc(fmtDate(t.departure))}</td>
    <td class="nowrap">${esc(fmtDate(t.arrival))}${t.arrival?'':(t.departure && t.daysOutside==null?'<span class="pill warn">open</span>':'')}</td>
    <td class="right">${esc(t.daysOutside ?? (daysOutside(t.departure,t.arrival) ?? ''))}</td>
    <td>${esc(t.notes||'')}</td>
    <td class="nowrap"><button class="small secondary" onclick="editTravel('${t.id}')">Edit</button> <button class="small danger" onclick="delTravel('${t.id}')">Del</button></td>
  </tr>`).join('') || '<tr><td colspan="9" class="muted">No travel records.</td></tr>';
}
function renderNre(){
  const sel=document.getElementById('nreYear');
  const years=listTaxYears();
  const cur=sel.value;
  sel.innerHTML=years.map(y=>{ const b=yearBounds(y); return `<option value="${esc(y)}">${esc(b.label)}</option>`; }).join('');
  if(cur && years.includes(cur)) sel.value=cur; else sel.value=currentTaxYear();
  const dl=document.getElementById('trFyYears');
  if(dl) dl.innerHTML=years.map(y=>`<option value="${esc(yearBounds(y).label)}">`).join('');
  const asOf=document.getElementById('nreAsOf');
  if(!asOf.value || renderNre._yr!==sel.value) asOf.value=fyEndDate(sel.value);
  renderNre._yr=sel.value;
  const nre=calcNre(sel.value, asOf.value);
  const rule=state.taxRule||{};
  if(!rule.enabled){ document.getElementById('nreBox').innerHTML='<div class="banner warn">Tax/residency rule is disabled. Enable it in Settings.</div>'; return; }
  const rows=nre.rows.filter(r=>r.inWindow || r.departure);
  document.getElementById('nreBox').innerHTML = `
    ${nreSummaryHTML(nre)}
    <div class="hr"></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Trip</th><th>Departure</th><th>Arrival</th><th class="right">Days outside in this year</th><th>Other year(s)</th><th class="right">Row days (manual)</th></tr></thead>
      <tbody>${rows.map(r=>`<tr><td>${esc(r.ship||'')}${r.spansYears?' <span class="pill na">spans years</span>':''}</td><td class="nowrap">${esc(fmtDate(r.departure))}</td><td class="nowrap">${esc(fmtDate(r.arrival))}${r.arrival||r.daysOutside!=null?'':' <span class="pill warn">open</span>'}</td><td class="right"><b>${r.calcDays}</b></td><td class="smallnote">${r.other.map(s=>`${esc(s.year)}: ${s.days}`).join('<br>')||''}</td><td class="right muted">${esc(r.daysOutside??'')}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No trips.</td></tr>'}</tbody>
      <tfoot><tr><th colspan="3" class="right">Total outside (calculated)</th><th class="right">${nre.outside}</th><th></th><th></th></tr></tfoot>
    </table></div>
    <div class="smallnote" style="margin-top:8px">Contracts that overlap two (or more) tax years are split automatically: each year counts only its own days (entry/exit as ${esc(rule.entryExitCountAs==='outside'?'outside':'inside')}). Manual "row days" are kept for reference from your sheet.</div>`;
}
function openTravelForm(t){
  openModal('travelFormPanel');
  document.getElementById('travelFormTitle').textContent=t?'Edit trip':'Add trip';
  document.getElementById('trId').value=t?.id||'';
  document.getElementById('trFy').value=t?.fy||'';
  document.getElementById('trShip').value=t?.ship||'';
  document.getElementById('trOn').value=t?.signOn||'';
  document.getElementById('trOff').value=t?.signOff||'';
  document.getElementById('trDep').value=t?.departure||'';
  document.getElementById('trArr').value=t?.arrival||'';
  document.getElementById('trDays').value=t?.daysOutside??'';
  document.getElementById('trNotes').value=t?.notes||'';
}
function closeTravelForm(){ closeModal('travelFormPanel'); }
function editTravel(id){ const t=state.travels.find(x=>x.id===id); if(t) openTravelForm(t); }
function delTravel(id){ if(!confirm('Delete this trip?')) return; state.travels=state.travels.filter(x=>x.id!==id); save(); renderTravel(); renderNre(); renderDashboard(); }
function autoTravelDays(){ const dep=document.getElementById('trDep').value; const arr=document.getElementById('trArr').value; const d=daysOutside(dep,arr); if(d!==null) document.getElementById('trDays').value=d; }
function saveTravel(){
  const id=document.getElementById('trId').value||uid();
  const t={
    id,
    fy:document.getElementById('trFy').value.trim(),
    ship:document.getElementById('trShip').value.trim(),
    signOn:document.getElementById('trOn').value||null,
    signOff:document.getElementById('trOff').value||null,
    departure:document.getElementById('trDep').value||null,
    arrival:document.getElementById('trArr').value||null,
    daysOutside:num(document.getElementById('trDays').value),
    notes:document.getElementById('trNotes').value.trim()
  };
  if(!t.ship && !t.departure){ alert('Enter at least a ship/trip name or departure date.'); return; }
  if(t.daysOutside===null){ const d=daysOutside(t.departure,t.arrival); if(d!==null) t.daysOutside=d; }
  const i=state.travels.findIndex(x=>x.id===id);
  if(i>=0) state.travels[i]=t; else state.travels.push(t);
  save(); closeTravelForm(); renderTravel(); renderNre(); renderDashboard();
}

function renderSettings(){
  const p=state.profile||{}; const r=state.taxRule||{};
  document.getElementById('setName').value=p.name||'';
  document.getElementById('setRank').value=p.rank||'';
  document.getElementById('setNat').value=p.nationality||'';
  document.getElementById('setCountry').value=p.country||'';
  document.getElementById('setRuleEnabled').value=r.enabled?'yes':'no';
  document.getElementById('setRuleName').value=r.name||'';
  document.getElementById('setRuleCountry').value=r.country||'';
  document.getElementById('setRuleDays').value=r.requiredDaysOutside??'';
  document.getElementById('setRuleYear').value=r.yearType||'FY-APR-MAR';
  document.getElementById('setRuleCountAs').value=r.entryExitCountAs||'inside';
  document.getElementById('setRuleNotes').value=r.notes||'';
  renderCompanies();
  renderUpdateStatus();
}
function saveSettings(){
  state.profile={
    name:document.getElementById('setName').value.trim(),
    rank:document.getElementById('setRank').value.trim(),
    nationality:document.getElementById('setNat').value.trim(),
    country:document.getElementById('setCountry').value.trim()
  };
  state.taxRule={
    enabled:document.getElementById('setRuleEnabled').value==='yes',
    name:document.getElementById('setRuleName').value.trim(),
    country:document.getElementById('setRuleCountry').value.trim(),
    requiredDaysOutside:num(document.getElementById('setRuleDays').value) ?? 0,
    yearType:document.getElementById('setRuleYear').value,
    entryExitCountAs:document.getElementById('setRuleCountAs').value,
    notes:document.getElementById('setRuleNotes').value.trim()
  };
  save(); renderSettings(); renderNre(); renderDashboard();
  alert('Settings saved.');
}
function renderCompanies(){
  const el=document.getElementById('companyList');
  el.innerHTML = state.companies.length ? state.companies.map((c,i)=>`<span class="pill na" style="margin:3px 6px 3px 0;font-size:12px">${esc(c)} <a href="#" onclick="removeCompany(${i});return false" style="color:#a33;text-decoration:none;margin-left:6px">×</a></span>`).join('') : '<span class="muted">No companies yet.</span>';
}
function addCompanyFromSettings(){
  const v=document.getElementById('newCompany').value.trim(); if(!v) return;
  if(!state.companies.includes(v)) state.companies.push(v);
  document.getElementById('newCompany').value=''; save(); renderCompanies(); renderVoyageCompanyFilters();
}
function removeCompany(i){ if(!confirm('Remove this company from the list? (Contract records keep their value.)')) return; state.companies.splice(i,1); save(); renderCompanies(); renderVoyageCompanyFilters(); }

/* ---- Update intimation (best-effort, offline-safe) ----
   The app fetches version.json from its OWN origin (relative URL), so it
   works on every launch path: http://localhost:8765, the native
   marinepassport:// scheme, and the Windows server. If the feed is newer
   than APP_VERSION we show a dashboard banner + Settings status row.
   Offline / unreachable feed fails silently at startup — never blocks. */
let updateInfo=null; // {version, notes} when the feed carries something newer
let feedState='unknown'; // 'unknown' | 'current' | 'newer' — last feed result
function versionTuple(v){ return String(v??'').split('.').map(s=>parseInt(s,10)||0); }
function isNewerVersion(latest,current){
  const a=versionTuple(latest), b=versionTuple(current);
  for(let i=0;i<Math.max(a.length,b.length);i++){ const x=a[i]||0, y=b[i]||0; if(x!==y) return x>y; }
  return false;
}
async function checkForUpdates(manual){
  let latest=null, notes='';
  try{
    const res=await fetch('version.json?_='+Date.now(), {cache:'no-store'});
    if(res.ok){ const j=await res.json(); latest=String(j.version??'').trim(); notes=String(j.notes??'').trim(); }
  }catch(e){ /* offline or no feed: stay quiet unless the user asked */ }
  if(latest && isNewerVersion(latest, APP_VERSION)){
    updateInfo={version:latest, notes};
    feedState='newer';
    if(manual) alert('A newer version of Marine Passport is available: v'+latest+(notes?'\n\n'+notes:'')+'\n\nExport a backup first (Settings → Data), then install the newer copy.');
  } else {
    updateInfo=null;
    feedState=latest?'current':'unknown';
    if(manual) alert(latest?'You are on the latest version (v'+APP_VERSION+').':'Could not reach the version feed (offline?). You are on v'+APP_VERSION+'.');
  }
  renderUpdateStatus();
  renderDashboard();
}
function renderUpdateStatus(){
  const fv=document.getElementById('footVersion'); if(fv) fv.textContent=APP_VERSION;
  const el=document.getElementById('updateStatus'); if(!el) return;
  el.innerHTML = updateInfo
    ? `<b>A newer version is available: v${esc(updateInfo.version)}.</b> You are using v${esc(APP_VERSION)}.${updateInfo.notes?`<br>${esc(updateInfo.notes)}`:''} Export a backup first (Settings → Data), then install the newer copy.`
    : feedState==='current'
      ? `You are on the latest version (v${esc(APP_VERSION)}). The app checks its version feed automatically at startup when it can reach it — being offline never blocks anything.`
      : `Running v${esc(APP_VERSION)}. The app checks its version feed automatically at startup when it can reach it — being offline never blocks anything.`;
}

function renderAll(){
  const name = state.profile?.name || 'Seafarer';
  document.getElementById('headerSub').textContent = `${name} — personal record: documents, sea service, travel & tax-residency days`;
  const sb = document.getElementById('loadSeedBtn');
  if (sb) sb.style.display = window.SEED_DATA ? '' : 'none';
  renderDashboard();
}
function init(){
  document.querySelectorAll('.form-modal').forEach(panel=>{
    const x=document.createElement('button');
    x.type='button'; x.className='modal-close'; x.textContent='×'; x.setAttribute('aria-label','Close');
    x.onclick=closeAllForms;
    panel.appendChild(x);
  });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeAllForms(); });
  // default checking date: end of the current financial year (31 Mar for Apr–Mar FY)
  const asOf=document.getElementById('nreAsOf'); if(asOf) asOf.value=fyEndDate(currentTaxYear());
  renderAll();
  // refresh warning-sensitive views on load
  renderDocuments(); renderVoyageCompanyFilters(); renderSummary(); renderTravel(); renderNre();
  showTab('dashboard');
  // best-effort version check: silent when offline, never blocks the app
  checkForUpdates(false);
}
window.addEventListener('load', init);
window.addEventListener('resize', updateNavIndicator);
