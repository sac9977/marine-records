/* Marine Passport — 3D network & dynamism layer.
   Inspired by the Dribbble "3D Animation Exploration" motion language:
   hub-and-node 3D network, traveling green data pulses that ignite cards on arrival,
   cascading relays, isometric pillar floor shockwaves, spring-overshoot choreography.
   Zero external dependencies; runs offline from file:// or any static host. */
(function(){
  'use strict';

  const ICONS = {
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h4"/>',
    ship: '<path d="M3 17l1.5 3h15l1.5-3-9-3z"/><path d="M5 15V9h14v6"/><path d="M9 9V5h6v4"/><path d="M12 2v3"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    gauge: '<path d="M4 14a8 8 0 1 1 16 0"/><path d="M12 14l4-4"/><path d="M3 18h18"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/><path d="M8 7h7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    building: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M10 21v-4h4v4"/>',
    db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    shield: '<path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/>',
    layers: '<path d="M12 2l10 5-10 5L2 7z"/><path d="M2 12l10 5 10-5"/><path d="M2 17l10 5 10-5"/>'
  };
  function icoSvg(name){
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]||ICONS.compass}</svg>`;
  }
  window.mrIcon = icoSvg;

  function pickIcon(t){
    t = t.toLowerCase();
    if(t.includes('how the count')) return 'book';
    if(t.includes('tax') || t.includes('nre') || t.includes('day counter')) return 'gauge';
    if(t.includes('expiring') || t.includes('document')) return 'file';
    if(t.includes('voyage') || t.includes('contract')) return 'ship';
    if(t.includes('summary')) return 'layers';
    if(t.includes('travel') || t.includes('presence')) return 'globe';
    if(t.includes('profile')) return 'user';
    if(t.includes('companies')) return 'building';
    if(t.includes('data')) return 'db';
    return 'compass';
  }

  function decoratePanelIcons(){
    document.querySelectorAll('.panel:not(.form-modal) > h2').forEach(h=>{
      if(h.dataset.ico) return;
      h.dataset.ico = '1';
      const span = document.createElement('span');
      span.className = 'h-ico';
      span.setAttribute('aria-hidden','true');
      span.innerHTML = icoSvg(pickIcon(h.textContent));
      h.prepend(span);
    });
  }

  /* ---------------- Motion preferences & spring curves ---------------- */
  const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mode = () => document.documentElement.dataset.motion || 'full';
  const isReduced = () => mode() !== 'full';
  const offMotion = () => mode() === 'off';
  const clamp = (v,a,b) => v<a?a:v>b?b:v;

  // Damped harmonic oscillator samples for real overshoot & settle
  function springCurve(stiffness, damping, count){
    count = count || 36;
    const dt = 1/300;
    let x = 0, v = 0, t = 0;
    const out = [];
    const totalT = 0.85;
    const stride = Math.max(1, Math.floor((totalT/dt)/count));
    let step = 0;
    for(let n=0; n<count; n++){
      for(; step < (n+1)*stride; step++){
        const a = -stiffness*(x - 1) - damping*v;
        v += a*dt; x += v*dt;
      }
      out.push(n===0 ? 0 : x);
    }
    out[out.length-1] = 1;
    return out;
  }
  const SPR = springCurve(240, 20, 40); // ~10% overshoot, clean settle

  // Native CSS spring easing via linear() when supported
  (function applySpringEasing(){
    try{
      if(window.CSS && CSS.supports('transition-timing-function', 'linear(0, 1)')){
        const vals = [];
        let x = 0, v = 0;
        const dt = 0.55/240, k = 210, c = 16;
        for(let i=0;i<=240;i++){
          const a = -k*(x-1) - c*v;
          v += a*dt; x += v*dt;
          if(i % 8 === 0) vals.push(+x.toFixed(4));
        }
        vals[vals.length-1] = 1;
        document.documentElement.style.setProperty('--spring', `linear(${vals.join(',')})`);
      }
    }catch(e){}
  })();

  /* ---------------- Number count-up engine ---------------- */
  const numTweens = new WeakMap();
  function tweenValue(el, to, opts){
    opts = opts || {};
    const from = opts.from !== undefined ? opts.from : 0;
    const dur = opts.duration || 850;
    const ymd = !!opts.ymd;
    const pct = !!opts.pct;
    const fmt = v => {
      if(pct) return Math.round(v) + '%';
      if(ymd) return (typeof fmtYMD === 'function') ? fmtYMD(Math.round(v)) : String(Math.round(v));
      return String(Math.round(v));
    };
    if(isReduced() || from === to){
      el.textContent = fmt(to);
      return;
    }
    const prev = numTweens.get(el);
    if(prev) cancelAnimationFrame(prev);
    const start = performance.now();
    function frame(now){
      const u = clamp((now - start)/dur, 0, 1);
      const e = u === 1 ? 1 : 1 - Math.pow(2, -10*u);
      el.textContent = fmt(from + (to - from)*e);
      if(u < 1) numTweens.set(el, requestAnimationFrame(frame));
      else numTweens.delete(el);
    }
    numTweens.set(el, requestAnimationFrame(frame));
  }

  function animateNumbersIn(root, opts){
    if(!root) return;
    opts = opts || {};
    root.querySelectorAll('[data-num]').forEach((el,i)=>{
      const to = parseFloat(el.dataset.num);
      if(isNaN(to)) return;
      const from = opts.fromZero ? 0 : (el.__lastNum !== undefined ? el.__lastNum : 0);
      tweenValue(el, to, {from, duration: opts.duration || 900, ymd: el.dataset.ymd==='1'});
      el.__lastNum = to;
    });
    root.querySelectorAll('[data-pct]').forEach(el=>{
      const to = parseFloat(el.dataset.pct);
      if(isNaN(to)) return;
      tweenValue(el, to, {from:0, duration:950, pct:true});
    });
  }

  function growBars(root){
    if(!root || isReduced()) return;
    root.querySelectorAll('.nre-fill').forEach((bar,i)=>{
      bar.getAnimations().forEach(a=>{ if(a.__mrBar) a.cancel(); });
      const a = bar.animate([
        {transform:'scaleX(0)'},
        {transform:'scaleX(1)'}
      ], {duration:950, delay:i*90, easing:'cubic-bezier(.18,1.08,.3,1)', fill:'backwards'});
      a.__mrBar = true;
    });
  }

  /* ---------------- Hero live data bindings ---------------- */
  let heroNreTargetPct = 0;
  window.updateHero = function(d){
    const sub = document.getElementById('heroSub');
    const nreEl = document.getElementById('heroNreCard');
    const seaEl = document.getElementById('heroSeaCard');
    const shipEl = document.getElementById('heroShipCard');
    const docEl = document.getElementById('heroDocCard');
    if(!sub || !nreEl) return;
    const p = (typeof state !== 'undefined' && state.profile) || {};
    const bits = [];
    if(p.name) bits.push(p.name);
    if(p.rank) bits.push(p.rank);
    if(p.country) bits.push(p.country);
    sub.textContent = (bits.length ? bits.join(' · ') + ' — ' : '') + 'documents, sea service, travel and tax-residency days in one offline command deck.';

    const nre = d.nre, rule = (typeof state !== 'undefined' && state.taxRule) || {};
    if(rule.enabled){
      const pct = clamp(Math.round((nre.outside / (nre.required||1))*100), 0, 100);
      heroNreTargetPct = pct;
      nreEl.innerHTML = `
        <div class="fc-head"><span>${esc(rule.name||'Tax rule')} outside</span><span style="color:${nre.ok?'#076240':'#824407'}">${nre.ok?'ON TRACK':nre.remaining+' LEFT'}</span></div>
        <div class="fc-row" style="margin-top:8px">
          <div class="fc-ring" data-ring style="--pct:${isReduced() ? pct : 0}"><span data-ring-lbl>${isReduced() ? pct+'%' : '0%'}</span></div>
          <div><div class="fc-num" style="margin-top:0;font-size:1.5rem">${nre.outside}<span style="font-size:.82rem;color:#526379;font-weight:700"> / ${nre.required}</span></div><div class="fc-sub">FY ${esc(nre.year)}</div></div>
        </div>
        <div class="fc-bar"><i style="width:${pct}%"></i></div>`;
      const fcBar = nreEl.querySelector('.fc-bar > i');
      if(fcBar && !isReduced()){
        fcBar.style.width = '0%';
        requestAnimationFrame(()=>requestAnimationFrame(()=>{ fcBar.style.width = pct + '%'; }));
      }
    } else {
      heroNreTargetPct = 0;
      nreEl.innerHTML = `
        <div class="fc-head"><span>Tax / residency rule</span><span>OFF</span></div>
        <div class="fc-num" style="font-size:1.4rem">No rule</div>
        <div class="fc-sub">Enable a rule in Settings</div>`;
    }

    if(seaEl){
      const days = state.voyages.reduce((s,v)=>s+(Number(v.days)||0),0);
      const pt = ymdParts(days);
      seaEl.innerHTML = `
        <div class="fc-head"><span>Sea service</span><span class="fc-pill">${state.voyages.length} contracts</span></div>
        <div style="display:flex;align-items:center;gap:10px;margin-top:9px">
          <div class="mini-tile">${icoSvg('compass')}</div>
          <div style="min-width:0">
            <div class="fc-num fc-sea-num" data-pop style="margin-top:0">${pt.years}y ${pt.months}m ${pt.days}d</div>
            <div class="fc-sub" style="margin-top:2px;font-size:.7rem">${days.toLocaleString()} days · all ranks</div>
          </div>
        </div>`;
    }

    if(shipEl){
      const v = d.currentVoy;
      shipEl.innerHTML = v ? `
        <div class="fc-head"><span>Latest contract</span><span class="fc-pill">${esc(v.days??0)} d</span></div>
        <div style="display:flex;align-items:center;gap:10px;margin-top:9px">
          <div class="mini-tile">${icoSvg('ship')}</div>
          <div style="min-width:0">
            <div data-pop style="font-size:.98rem;font-weight:800;letter-spacing:-.02em;color:#0a2540;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:152px">${esc(v.ship)}</div>
            <div class="fc-sub" style="margin-top:1px;font-size:.7rem">${esc(v.rank||'—')}${v.type? ' · '+esc(v.type):''}</div>
          </div>
        </div>
        <div class="fc-sub" style="margin-top:6px;font-size:.67rem;color:#526379">${esc(fmtDate(v.signOn))} → ${esc(fmtDate(v.signOff))}</div>` : `
        <div class="fc-head"><span>Latest contract</span></div>
        <div style="font-size:1.02rem;font-weight:800;color:#0a2540;margin-top:8px">No contracts yet</div>`;
    }

    if(docEl){
      const due = d.expired + d.m1 + d.m3 + d.m6;
      const cls = (d.expired + d.m1) ? 'bad' : (due ? 'warn' : '');
      const label = (d.expired + d.m1) ? 'Action needed' : (due ? 'Renew soon' : 'All clear');
      const total = state.documents.length || 1;
      const clearPct = Math.round((state.documents.length - due)/total*100);
      docEl.innerHTML = `
        <div class="fc-head"><span>Documents</span><span class="fc-pill ${cls}">${label}</span></div>
        <div style="display:flex;align-items:baseline;gap:6px;margin-top:5px">
          <span class="fc-num" data-pop style="font-size:1.3rem;margin-top:0">${due}</span>
          <span class="fc-sub" style="font-size:.7rem">of ${state.documents.length} need attention</span>
        </div>`;
    }
    if(netRef) netRef.layoutRoutes();
  };

  /* ---------------- Toast notifications ---------------- */
  function toast(msg){
    let wrap = document.querySelector('.mr-toast-wrap');
    if(!wrap){
      wrap = document.createElement('div');
      wrap.className = 'mr-toast-wrap';
      document.body.appendChild(wrap);
    }
    while(wrap.children.length >= 3) wrap.firstChild.remove();
    const el = document.createElement('div');
    el.className = 'mr-toast';
    el.innerHTML = `<span class="t-ico">✓</span><span>${esc(msg)}</span>`;
    wrap.appendChild(el);
    if(!isReduced()){
      el.animate([
        {opacity:0, translate:'0px 22px', scale:'0.9'},
        {opacity:1, translate:'0px -3px', scale:'1.02', offset:0.65},
        {opacity:1, translate:'0px 0px', scale:'1'}
      ], {duration:480, easing:'cubic-bezier(.22,1,.36,1)'});
    }
    setTimeout(()=>{
      if(!el.isConnected) return;
      if(isReduced()){ el.remove(); return; }
      const a = el.animate([{opacity:1, translate:'0px 0px'},{opacity:0, translate:'0px 10px'}], {duration:220, easing:'ease-in', fill:'forwards'});
      a.onfinish = ()=>el.remove();
    }, 2400);
  }

  /* ---------------- Hero network state (shared) ---------------- */
  let netRef = null;

  /* ---------------- 3D Earth: baked world map + WebGL globe ---------------- */
  function buildEarthTextures(){
    const land = (window.MR_WORLD && window.MR_WORLD.land) || [];
    if(!land.length) return null;
    const W = 2048, H = 1024, MW = 1024, MH = 512, CW = 1024, CH = 512;
    const map = document.createElement('canvas'); map.width = W; map.height = H;
    const mask = document.createElement('canvas'); mask.width = MW; mask.height = MH;
    const clouds = document.createElement('canvas'); clouds.width = CW; clouds.height = CH;
    const mc = map.getContext('2d'), kc = mask.getContext('2d'), cc = clouds.getContext('2d');
    if(!mc || !kc || !cc) return null;

    // Ocean
    const og = mc.createLinearGradient(0, 0, 0, H);
    og.addColorStop(0, '#0a2c4e'); og.addColorStop(0.5, '#0e4066'); og.addColorStop(1, '#0a2c4e');
    mc.fillStyle = og; mc.fillRect(0, 0, W, H);

    const X  = lon => (lon + 180) / 360 * W,  Y  = lat => (90 - lat) / 180 * H;
    const Xs = lon => (lon + 180) / 360 * MW, Ys = lat => (90 - lat) / 180 * MH;
    function tracePath(ctx, rings, sx, sy){
      ctx.beginPath();
      for(const r of rings){
        const a = r.split(',');
        for(let i = 0; i < a.length; i += 2){
          const x = sx(+a[i]), y = sy(+a[i+1]);
          if(i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
    }

    // Land with a gentle top-to-bottom gradient
    const lg = mc.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, '#43b268'); lg.addColorStop(0.45, '#2c9450'); lg.addColorStop(1, '#1d7440');
    for(const rings of land){ tracePath(mc, rings, X, Y); mc.fillStyle = lg; mc.fill('evenodd'); }
    // Coastline glow
    mc.lineWidth = 2; mc.strokeStyle = 'rgba(190,244,214,0.4)';
    for(const rings of land){ tracePath(mc, rings, X, Y); mc.stroke(); }
    // Polar ice caps
    const ig = mc.createLinearGradient(0, 0, 0, H);
    ig.addColorStop(0, 'rgba(235,244,252,0.95)'); ig.addColorStop(0.07, 'rgba(235,244,252,0.5)');
    ig.addColorStop(0.13, 'rgba(235,244,252,0)'); ig.addColorStop(0.87, 'rgba(235,244,252,0)');
    ig.addColorStop(0.94, 'rgba(235,244,252,0.55)'); ig.addColorStop(1, 'rgba(235,244,252,0.97)');
    mc.fillStyle = ig; mc.fillRect(0, 0, W, H);

    // Land mask (ocean-only specular in the shader)
    kc.fillStyle = '#000'; kc.fillRect(0, 0, MW, MH);
    kc.fillStyle = '#fff';
    for(const rings of land){ tracePath(kc, rings, Xs, Ys); kc.fill('evenodd'); }

    // Clouds: seamless value-noise fBm -> alpha (period-locked so the seam wraps)
    const img = cc.createImageData(CW, CH), dta = img.data;
    let seed = 1337;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const GS = 64, grid = new Float32Array(GS * GS);
    for(let i = 0; i < grid.length; i++) grid[i] = rnd();
    function vnoise(x, y){
      const xi = Math.floor(x), yi = Math.floor(y);
      const tx = x - xi, ty = y - yi;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const i0 = ((xi % GS) + GS) % GS, j0 = ((yi % GS) + GS) % GS;
      const i1 = (i0 + 1) % GS, j1 = (j0 + 1) % GS;
      const a = grid[j0 * GS + i0], b = grid[j0 * GS + i1], c = grid[j1 * GS + i0], e = grid[j1 * GS + i1];
      const top = a + (b - a) * sx, bot = c + (e - c) * sx;
      return top + (bot - top) * sy;
    }
    for(let y = 0; y < CH; y++){
      const lat = 90 - (y + 0.5) / CH * 180;
      const band = 0.6 + 0.4 * Math.abs(Math.sin(lat * Math.PI / 46)); // equatorial belt + mid-latitude storm tracks
      for(let x = 0; x < CW; x++){
        let v = 0, amp = 0.55, f = 1;
        for(let o = 0; o < 4; o++){ v += vnoise(x / CW * 16 * f, y / CH * 8 * f) * amp; amp *= 0.5; f *= 2; }
        let a = (v - 0.52) / 0.2; a = a < 0 ? 0 : a > 1 ? 1 : a; a = a * a * (3 - 2 * a);
        const i4 = (y * CW + x) * 4;
        dta[i4] = 255; dta[i4+1] = 255; dta[i4+2] = 255;
        dta[i4+3] = Math.round(a * band * 205);
      }
    }
    cc.putImageData(img, 0, 0);
    return { map, mask, clouds };
  }

  function createOrb(){
    const canvas = document.getElementById('orbCanvas');
    if(!canvas || !(window.MR_WORLD && window.MR_WORLD.land && window.MR_WORLD.land.length)){ canvas.style.display = 'none'; return null; }
    const gl = canvas.getContext('webgl', {alpha:true, antialias:false, premultipliedAlpha:false}) || canvas.getContext('experimental-webgl');
    if(!gl){ canvas.style.display = 'none'; return null; }
    const TEX = buildEarthTextures();
    if(!TEX){ canvas.style.display = 'none'; return null; }

    const vs = `attribute vec2 a_pos; void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }`;
    const fsSrc = `
      precision highp float;
      uniform float u_time;
      uniform vec2 u_tilt;
      uniform float u_burst;
      uniform vec2 u_res;
      uniform sampler2D u_map;
      uniform sampler2D u_mask;
      uniform sampler2D u_clouds;

      mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
      mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }

      vec3 signalRing(vec3 n, vec3 N, float speed, vec3 col){
        float planeDist = abs(dot(n, N));
        float ring = exp(-planeDist * 110.0);
        vec3 U = normalize(cross(N, abs(N.z) > 0.9 ? vec3(1.,0.,0.) : vec3(0.,0.,1.)));
        vec3 V = cross(N, U);
        float ang = atan(dot(n, V), dot(n, U));
        float dAng = mod(speed * u_time - ang, 6.2831853);
        float tail = exp(-dAng * 4.5);
        float head = exp(-dAng * 80.0);
        return col * ring * (0.12 + tail * 0.9 + head * 2.8);
      }

      void main(){
        vec2 uv = (gl_FragCoord.xy / u_res - 0.5) * 2.0;
        vec3 ro = vec3(0.0, 0.0, 3.4);
        vec3 rd = normalize(vec3(uv * 1.52, -3.4));
        float d = length(cross(ro, rd));
        float b = dot(ro, rd);
        float h = b*b - (dot(ro,ro) - 1.0);

        float aa = 1.0 - smoothstep(0.996, 1.004, d);
        float glow = exp(-max(d - 1.0, 0.0) * 7.0) * (0.5 + u_burst * 0.65);
        vec3 glowCol = mix(vec3(0.16,0.60,0.95), vec3(0.29,0.83,0.90), clamp(uv.y*0.9 + 0.5, 0.0, 1.0));

        vec3 sc = vec3(0.0);
        if(h > 0.0){
          vec3 pos = ro + rd * (-b - sqrt(h));
          vec3 n = normalize(pos);
          mat3 R = rotY(u_tilt.x * 0.8 - u_time * 0.16) * rotX(0.30 - u_tilt.y * 0.55);
          vec3 sn = R * n;

          float lon = atan(sn.x, sn.z);
          float lat = asin(clamp(sn.y, -1.0, 1.0));
          vec2 tuv = vec2(lon / 6.2831853 + 0.5, lat / 3.1415926 + 0.5);

          vec3 base = texture2D(u_map, tuv).rgb;
          float land = texture2D(u_mask, tuv).r;

          vec3 L1 = normalize(vec3(-0.55, 0.78, 0.95));
          vec3 L2 = normalize(vec3(0.85, -0.45, 0.35));
          float diff = max(dot(n, L1), 0.0);
          float bounce = max(dot(n, L2), 0.0);
          float ndl = dot(n, L1);

          // Day/night surface
          sc = base * (0.14 + 1.12 * diff) + vec3(0.10, 0.22, 0.30) * bounce * 0.35;
          // Warm sunrise/sunset terminator band
          sc += vec3(0.85, 0.45, 0.20) * exp(-abs(ndl) * 7.0) * 0.10 * smoothstep(-0.2, 0.4, dot(n, -rd));
          // Sun glint + broad sheen on ocean only
          vec3 H = normalize(L1 - rd);
          float nh = max(dot(n, H), 0.0);
          float ocean = 1.0 - land;
          sc += vec3(0.95, 0.99, 1.0) * pow(nh, 110.0) * 0.9 * ocean * diff;
          sc += vec3(0.45, 0.75, 0.95) * pow(nh, 10.0) * 0.10 * ocean;

          // Drifting clouds
          float cl = texture2D(u_clouds, vec2(tuv.x + u_time * 0.004, tuv.y)).a;
          sc = mix(sc, vec3(0.98, 1.0, 1.0) * (0.20 + 1.05 * diff), cl * 0.62);

          // Orbiting signal rings (kept from the network motif, subtle over Earth)
          vec3 rn = rotY(u_time*0.12) * n;
          sc += signalRing(rn, normalize(vec3(0.42, 0.84, 0.34)), 2.3, vec3(0.35, 1.0, 0.55)) * 0.5;
          sc += signalRing(rn, normalize(vec3(-0.68, 0.52, 0.51)), -1.8, vec3(0.29, 0.85, 0.94)) * 0.45;
          sc += signalRing(rn, normalize(vec3(0.15, 0.62, -0.77)), 2.9, vec3(0.53, 0.96, 0.68)) * 0.4;

          // Atmosphere rim
          float fres = pow(1.0 - max(dot(n, -rd), 0.0), 2.6);
          vec3 rimCol = mix(vec3(0.30, 0.72, 1.0), vec3(0.35, 0.95, 0.62), clamp(n.y * 0.8 + 0.5, 0.0, 1.0));
          sc += rimCol * fres * (0.95 + u_burst * 1.3);

          sc = clamp(sc, 0.0, 1.0);
        }

        float outA = aa + glow * (1.0 - aa);
        if(outA < 0.001){ gl_FragColor = vec4(0.0); return; }
        vec3 outRGB = (sc * aa + glowCol * glow * (1.0 - aa)) / outA;
        gl_FragColor = vec4(outRGB, outA);
      }
    `;
    function compile(type, src){
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){ gl.deleteShader(s); return null; }
      return s;
    }
    const v = compile(gl.VERTEX_SHADER, vs), f = compile(gl.FRAGMENT_SHADER, fsSrc);
    if(!v || !f){ canvas.style.display = 'none'; return null; }
    const prog = gl.createProgram();
    gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog, gl.LINK_STATUS)){ canvas.style.display = 'none'; return null; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uTilt = gl.getUniformLocation(prog, 'u_tilt');
    const uBurst = gl.getUniformLocation(prog, 'u_burst');
    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uMapL = gl.getUniformLocation(prog, 'u_map');
    const uMaskL = gl.getUniformLocation(prog, 'u_mask');
    const uCloudsL = gl.getUniformLocation(prog, 'u_clouds');

    function makeTex(src){
      const tx = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      return tx;
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, makeTex(TEX.map));    gl.uniform1i(uMapL, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, makeTex(TEX.mask));   gl.uniform1i(uMaskL, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, makeTex(TEX.clouds)); gl.uniform1i(uCloudsL, 2);
    gl.clearColor(0,0,0,0);

    function resize(){
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      if(canvas.width !== w || canvas.height !== h){ canvas.width = w; canvas.height = h; gl.viewport(0,0,w,h); }
    }
    canvas.style.display = 'block';
    const cssOrb = document.querySelector('.orb-css');
    if(cssOrb) cssOrb.style.opacity = '0';

    return {
      draw(t, tx, ty, burst){
        resize();
        gl.uniform1f(uTime, t);
        gl.uniform2f(uTilt, tx, ty);
        gl.uniform1f(uBurst, burst);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }

  /* ---------------- Isometric 3D pillar floor ---------------- */
  function createFloor(){
    const canvas = document.getElementById('floorCanvas');
    if(!canvas) return null;
    const ctx = canvas.getContext('2d');
    if(!ctx) return null;

    const NX = 24, NZ = 11;
    const cells = [];
    for(let i=0;i<NZ;i++){
      for(let j=0;j<NX;j++){
        const wx = j - (NX-1)/2, wz = i - (NZ-1)/2;
        cells.push({wx, wz, depth: wx + wz, dist: Math.hypot(wx, wz*1.6)});
      }
    }
    cells.sort((a,b)=>a.depth - b.depth); // painter's order: back to front

    // Color lookup buckets for energy 0..1
    const lerp = (a,b,t) => Math.round(a + (b-a)*t);
    const C = [];
    for(let k=0;k<=24;k++){
      const e = k/24;
      C.push({
        top: `rgb(${lerp(38,134,e)},${lerp(110,239,e)},${lerp(84,172,e)})`,
        left: `rgb(${lerp(14,24,e)},${lerp(56,138,e)},${lerp(44,86,e)})`,
        right: `rgb(${lerp(20,74,e)},${lerp(84,190,e)},${lerp(60,118,e)})`
      });
    }

    let W = 0, H = 0, dpr = 1;
    const geom = {hw: 16, hh: 7.5, cx: 0, cy: 0};
    function resize(){
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      const w = Math.max(1, Math.round(W*dpr)), h = Math.max(1, Math.round(H*dpr));
      if(canvas.width !== w || canvas.height !== h){ canvas.width = w; canvas.height = h; }
      geom.hw = clamp((W*0.95)/(NX*0.82), 11, 23);
      geom.hh = geom.hw * 0.46;
      geom.cx = W * (W > 980 ? 0.68 : 0.5);
      geom.cy = H * 0.60;
    }
    resize();
    window.addEventListener('resize', resize);

    function draw(t, ripples){
      resize();
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,W,H);
      const {hw, hh, cx, cy} = geom;
      const fadeTop = 6, fadeSpan = 78;

      for(let k=0;k<cells.length;k++){
        const c = cells[k];
        const sx = cx + (c.wx - c.wz)*hw;
        const sy = cy - (c.wx + c.wz)*hh;
        if(sy < -20 || sy > H + 24) continue;
        const alpha = clamp((sy - fadeTop)/fadeSpan, 0, 1);
        if(alpha <= 0.01) continue;

        const wave = Math.pow(Math.max(0, Math.sin(c.dist*0.44 - t*2.5)), 2.4);
        let boost = 0;
        for(let r=0;r<ripples.length;r++){
          const rp = ripples[r];
          const age = t - rp.born;
          if(age < 0 || age > 1.8) continue;
          const dr = Math.hypot(c.wx - rp.wx, (c.wz - rp.wz)*1.4) - age*15;
          boost += Math.exp(-dr*dr/7) * (1 - age/1.8);
        }
        const energy = clamp(wave*0.5 + boost*1.15, 0, 1);
        const bh = 2.5 + wave*11 + boost*30;
        const col = C[Math.round(energy*24)];
        ctx.globalAlpha = alpha;

        // Left face
        ctx.fillStyle = col.left;
        ctx.beginPath();
        ctx.moveTo(sx - hw*0.82, sy);
        ctx.lineTo(sx, sy + hh*0.82);
        ctx.lineTo(sx, sy + hh*0.82 - bh);
        ctx.lineTo(sx - hw*0.82, sy - bh);
        ctx.closePath();
        ctx.fill();

        // Right face
        ctx.fillStyle = col.right;
        ctx.beginPath();
        ctx.moveTo(sx + hw*0.82, sy);
        ctx.lineTo(sx, sy + hh*0.82);
        ctx.lineTo(sx, sy + hh*0.82 - bh);
        ctx.lineTo(sx + hw*0.82, sy - bh);
        ctx.closePath();
        ctx.fill();

        // Top face
        ctx.fillStyle = col.top;
        ctx.beginPath();
        ctx.moveTo(sx, sy - hh*0.82 - bh);
        ctx.lineTo(sx + hw*0.82, sy - bh);
        ctx.lineTo(sx, sy + hh*0.82 - bh);
        ctx.lineTo(sx - hw*0.82, sy - bh);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Convert hero-relative screen point to floor grid (wx, wz) for localized shockwaves
    function heroToGrid(hx, hy){
      const {hw, hh, cx, cy} = geom;
      const dx = (hx - cx)/hw;
      const dy = (cy - (hy - (canvas.parentElement.clientHeight - H)))/hh;
      return {wx: (dx + dy)/2, wz: (dy - dx)/2};
    }

    return {draw, heroToGrid, resize};
  }

  /* ---------------- Hero network & master loop ---------------- */
  function initHeroNetwork(){
    const hero = document.getElementById('dashHero');
    const stage = document.getElementById('heroStage');
    const svg = document.getElementById('heroNet');
    if(!hero || !stage || !svg) return;

    const orbWrap = stage.querySelector('.orb-wrap');
    const ring1 = stage.querySelector('.orbit-ring.r1');
    const ring2 = stage.querySelector('.orbit-ring.r2');
    orbWrap.style.zIndex = '2';
    const sats = [stage.querySelector('.sat.s1'), stage.querySelector('.sat.s2'), stage.querySelector('.sat.s3')];

    const cardDefs = [
      {key:'nre',  el:document.getElementById('heroNreCard'),  baseRX: 5, baseRY: 9,  phase:0.0, dir: 1},
      {key:'sea',  el:document.getElementById('heroSeaCard'),  baseRX: 5, baseRY: -9, phase:1.6, dir:-1},
      {key:'ship', el:document.getElementById('heroShipCard'), baseRX:-5, baseRY: -9, phase:3.2, dir:-1},
      {key:'doc',  el:document.getElementById('heroDocCard'),  baseRX:-5, baseRY: 9,  phase:4.7, dir: 1}
    ].filter(c=>c.el);

    // Per-card physical spring state
    const cards = cardDefs.map((d,i)=>({
      ...d, enter:0, enterV:0, enterDelay: 0.14 + i*0.09,
      popP:0, popV:0, ig:0, hover:0, hoverT:0
    }));
    const byKey = {};
    cards.forEach(c=>byKey[c.key] = c);

    const SVGNS = 'http://www.w3.org/2000/svg';
    svg.innerHTML = '';
    const trackLayer = document.createElementNS(SVGNS, 'g');
    const pulseLayer = document.createElementNS(SVGNS, 'g');
    svg.appendChild(trackLayer);
    svg.appendChild(pulseLayer);

    const routes = [];
    function addRoute(id, group, fromKey, toKey, kind, bow){
      const g = document.createElementNS(SVGNS, 'g');
      g.setAttribute('class', 'route');
      const line = document.createElementNS(SVGNS, 'path');
      line.setAttribute('class', 'net-line');
      const flow = document.createElementNS(SVGNS, 'path');
      flow.setAttribute('class', 'net-flow');
      g.appendChild(line); g.appendChild(flow);
      trackLayer.appendChild(g);
      const r = {id, g, line, flow, fromKey, toKey, kind, bow, len:0, d:''};
      routes.push(r);
      return r;
    }

    // Hub -> each node spoke (permanent)
    cards.forEach((c,i)=>addRoute('spoke-'+c.key, 'hub', 'hub', c.key, 'spoke', (i%2===0?1:-1)*26));
    const order = ['nre','sea','ship','doc'];
    let ringRoutes = [];
    let routeMap = {};

    function anchors(){
      const hub = {x: orbWrap.offsetLeft, y: orbWrap.offsetTop};
      const map = {hub};
      cards.forEach(c=>{
        if(c.el.offsetWidth === 0){ map[c.key] = null; return; }
        map[c.key] = {x: c.el.offsetLeft + c.el.offsetWidth/2, y: c.el.offsetTop + c.el.offsetHeight/2};
      });
      return map;
    }

    function curveD(p0, p3, bow){
      const dx = p3.x - p0.x, dy = p3.y - p0.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      // Perpendicular unit vector
      const nx = -dy/dist, ny = dx/dist;
      const c1x = p0.x + dx*0.3 + nx*bow, c1y = p0.y + dy*0.3 + ny*bow;
      const c2x = p0.x + dx*0.7 + nx*bow, c2y = p0.y + dy*0.7 + ny*bow;
      return `M${p0.x.toFixed(1)},${p0.y.toFixed(1)} C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p3.x.toFixed(1)},${p3.y.toFixed(1)}`;
    }

    let orbR = 130;
    function layoutRoutes(){
      const A = anchors();
      orbR = Math.max(60, (orbWrap.offsetWidth || 300)*0.44);

      // Rebuild ring relay arcs across currently visible cards so mobile never breaks chains
      routes.forEach(r=>{ if(r.kind === 'ring') r.g.remove(); });
      for(let i=routes.length-1;i>=0;i--){ if(routes[i].kind === 'ring') routes.splice(i,1); }
      ringRoutes = [];
      const visOrder = order.filter(k => byKey[k] && A[k]);
      for(let i=0;i<visOrder.length && visOrder.length>=2;i++){
        ringRoutes.push(addRoute(`ring-${visOrder[i]}-${visOrder[(i+1)%visOrder.length]}`, 'ring', visOrder[i], visOrder[(i+1)%visOrder.length], 'ring', 80));
      }

      routes.forEach(r=>{
        const a = A[r.fromKey], b = A[r.toKey];
        if(!a || !b){ r.g.style.display = 'none'; r.len = 0; return; }
        r.g.style.display = '';
        let d;
        if(r.kind === 'spoke'){
          const dx = b.x - a.x, dy = b.y - a.y, dist = Math.max(1, Math.hypot(dx,dy));
          const p0 = {x: a.x + dx/dist*orbR*0.84, y: a.y + dy/dist*orbR*0.84};
          d = curveD(p0, b, r.bow);
        } else {
          // Bow outward away from hub so relay arcs sweep around the constellation
          const mx = (a.x + b.x)/2 - A.hub.x, my = (a.y + b.y)/2 - A.hub.y;
          const dx = b.x - a.x, dy = b.y - a.y, L = Math.max(1, Math.hypot(dx,dy));
          let nx = -dy/L, ny = dx/L;
          if(nx*mx + ny*my < 0){ nx = -nx; ny = -ny; }
          const bowPx = 78;
          const c1x = a.x + dx*0.28 + nx*bowPx, c1y = a.y + dy*0.28 + ny*bowPx;
          const c2x = a.x + dx*0.72 + nx*bowPx, c2y = a.y + dy*0.72 + ny*bowPx;
          d = `M${a.x.toFixed(1)},${a.y.toFixed(1)} C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
        }
        r.d = d;
        r.line.setAttribute('d', d);
        r.flow.setAttribute('d', d);
        r.len = r.line.getTotalLength();
      });
      routeMap = {};
      routes.forEach(r=>routeMap[r.id] = r);
    }
    // Pulses
    const pulses = [];
    const pendingHops = [];
    const ripples = [];
    let orbBurst = 0;
    let simT = 0;
    let dashOffset = 0;

    function makePulseVisual(){
      const g = document.createElementNS(SVGNS, 'g');
      const tail = document.createElementNS(SVGNS, 'path');
      tail.setAttribute('class', 'net-tail');
      const c1 = document.createElementNS(SVGNS, 'circle');
      c1.setAttribute('r', '11'); c1.setAttribute('fill', 'rgba(74,222,128,.22)');
      const c2 = document.createElementNS(SVGNS, 'circle');
      c2.setAttribute('r', '5.5'); c2.setAttribute('fill', '#4ade80');
      const c3 = document.createElementNS(SVGNS, 'circle');
      c3.setAttribute('r', '2.6'); c3.setAttribute('fill', '#ffffff');
      g.appendChild(tail); g.appendChild(c1); g.appendChild(c2); g.appendChild(c3);
      pulseLayer.appendChild(g);
      return {g, tail, c1, c2, c3};
    }

    function spawnPulse(routeId, opts){
      const r = routeMap[routeId];
      if(!r || !r.len || r.g.style.display === 'none') return;
      if(pulses.length > 12) return;
      opts = opts || {};
      const vis = makePulseVisual();
      const p = {
        r, u:0, speed: 1/(opts.dur || 1.05),
        dir: opts.reverse ? -1 : 1,
        relay: !!opts.relay, hopsLeft: opts.hopsLeft || 0,
        ...vis
      };
      pulses.push(p);
    }

    function popCardContent(c){
      const targets = c.el.querySelectorAll('[data-pop], .fc-num');
      targets.forEach(el=>{
        el.style.transformOrigin = 'left center';
        if(isReduced()) return;
        el.getAnimations().forEach(a=>{ if(a.__mrPop) a.cancel(); });
        const a = el.animate([
          {transform:'scale(1)'},
          {transform:'scale(1.1)', offset:0.35},
          {transform:'scale(1)'}
        ], {duration:420, easing:'cubic-bezier(.22,1,.36,1)'});
        a.__mrPop = true;
      });
    }

    function pushRippleAtHeroPoint(hx, hy){
      if(!floor) return;
      const g = floor.heroToGrid(hx, hy);
      ripples.push({wx: g.wx, wz: g.wz, born: simT});
      while(ripples.length > 10) ripples.shift();
    }

    function igniteCard(key){
      const c = byKey[key];
      if(!c) return;
      c.ig = 1;
      c.popV = 8.2;
      popCardContent(c);
      pushRippleAtHeroPoint(c.el.offsetLeft + c.el.offsetWidth/2, c.el.offsetTop + c.el.offsetHeight/2 + hero.offsetTop);
    }

    function onPulseArrive(p){
      if(p.relay){
        igniteCard(p.r.toKey);
        if(p.hopsLeft > 0 && ringRoutes.length){
          const idx = ringRoutes.indexOf(p.r);
          const nextRoute = ringRoutes[(idx + 1) % ringRoutes.length];
          pendingHops.push({at: simT + 0.14, routeId: nextRoute.id, hopsLeft: p.hopsLeft - 1});
        } else {
          // Return surge into hub
          const backRoute = routeMap[`spoke-${p.r.toKey}`];
          if(backRoute) spawnPulse(backRoute.id, {reverse:true, dur:0.85});
        }
      } else if(p.dir < 0){
        // Arrived back at hub: orb flare + central shockwave
        orbBurst = 1.0;
        if(floor){
          ripples.push({wx:0, wz:0, born:simT});
          while(ripples.length > 10) ripples.shift();
        }
      } else {
        igniteCard(p.r.toKey);
      }
    }

    function stepPulses(dt){
      // Scheduled relay hops
      for(let i=pendingHops.length-1;i>=0;i--){
        if(simT >= pendingHops[i].at){
          const h = pendingHops.splice(i,1)[0];
          if(h.routeId) spawnPulse(h.routeId, {relay:true, hopsLeft:h.hopsLeft, dur:0.72});
        }
      }
      for(let i=pulses.length-1;i>=0;i--){
        const p = pulses[i];
        p.u += p.speed * dt;
        const uDone = p.u >= 1;
        const u = uDone ? 1 : p.u;
        const s = p.dir > 0 ? u : (1 - u);
        const sHead = s * p.r.len;
        const tailLen = Math.min(46, p.r.len*0.28);
        const sStart = clamp(p.dir > 0 ? sHead - tailLen : sHead, 0, p.r.len);
        const sEnd = p.dir > 0 ? sHead : clamp(sHead + tailLen, 0, p.r.len);

        if(uDone){
          p.g.remove();
          pulses.splice(i,1);
          onPulseArrive(p);
          continue;
        }
        // Tail polyline (5 samples)
        const pts = [];
        for(let k=0;k<=4;k++){
          const ss = sStart + (sEnd - sStart)*(k/4);
          const pt = p.r.line.getPointAtLength(ss);
          pts.push((k===0?'M':'L') + pt.x.toFixed(1) + ',' + pt.y.toFixed(1));
        }
        p.tail.setAttribute('d', pts.join(' '));
        const head = p.r.line.getPointAtLength(clamp(sHead, 0, p.r.len));
        for(const c of [p.c1, p.c2, p.c3]){ c.setAttribute('cx', head.x.toFixed(1)); c.setAttribute('cy', head.y.toFixed(1)); }
      }
    }

    // Pointer parallax + hover coupling
    let tx = 0, ty = 0, cx = 0, cy = 0;
    hero.addEventListener('pointermove', e=>{
      if(isReduced()) return;
      const r = hero.getBoundingClientRect();
      tx = ((e.clientX - r.left)/r.width - 0.5)*2;
      ty = ((e.clientY - r.top)/r.height - 0.5)*2;
    });
    hero.addEventListener('pointerleave', ()=>{ tx = 0; ty = 0; });
    cards.forEach(c=>{
      c.el.addEventListener('pointerenter', ()=>{
        c.hoverT = 1;
        routes.forEach(r=>{ if(r.fromKey===c.key || r.toKey===c.key) r.g.classList.add('route-hot'); });
      });
      c.el.addEventListener('pointerleave', ()=>{
        c.hoverT = 0;
        routes.forEach(r=>{ if(r.fromKey===c.key || r.toKey===c.key) r.g.classList.remove('route-hot'); });
      });
      const go = ()=>{
        const tab = c.el.dataset.goto;
        if(!tab) return;
        c.ig = 1; c.popV = 8;
        pushRippleAtHeroPoint(c.el.offsetLeft + c.el.offsetWidth/2, c.el.offsetTop + c.el.offsetHeight/2 + hero.offsetTop);
        if(typeof showTab === 'function') showTab(tab);
      };
      c.el.addEventListener('click', go);
      c.el.addEventListener('keydown', e=>{ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); go(); } });
    });

    const orb = createOrb();
    const floor = createFloor();
    let raf = 0, lastNow = 0, spokeTimer = 0, relayTimer = 1.4, spokeIdx = 0;
    let orbEnter = 0, orbEnterV = 0;
    let visible = true;

    function resetSpringsImmediate(){
      cards.forEach(c=>{ c.enter = 1; c.enterV = 0; c.popP = 0; c.popV = 0; c.ig = 0; });
      orbEnter = 1; orbEnterV = 0;
      simT = 0.4;
    }

    function renderFrame(dt){
      simT += dt;
      const t = simT;

      // Springs integration (sub-stepped for stability)
      if(isReduced()){
        orbEnter = 1; orbEnterV = 0;
        for(const c of cards){ c.enter = 1; c.enterV = 0; c.popP = 0; c.popV = 0; c.ig = 0; c.hover = 0; }
      } else {
        const sub = 4, sdt = dt/sub;
        for(let s=0;s<sub;s++){
          if(simT > 0.06){
            const aO = 260*(1 - orbEnter) - 21*orbEnterV;
            orbEnterV += aO*sdt; orbEnter += orbEnterV*sdt;
          }
          for(const c of cards){
            if(simT < c.enterDelay){ c.enter = 0; c.enterV = 0; continue; }
            const a = 230*(1 - c.enter) - 17*c.enterV;
            c.enterV += a*sdt; c.enter += c.enterV*sdt;
            const ap = -320*c.popP - 18*c.popV;
            c.popV += ap*sdt; c.popP += c.popV*sdt;
          }
        }
      }

      cx += (tx - cx)*Math.min(1, dt*8);
      cy += (ty - cy)*Math.min(1, dt*8);
      orbBurst *= Math.exp(-dt*3.4);

      // Orb + rings + satellites
      const breath = isReduced() ? 0 : Math.sin(t*1.7)*0.014;
      const orbScale = Math.max(0.05, (0.35 + 0.65*orbEnter) * (1 + breath + orbBurst*0.045));
      orbWrap.style.transform = `translate(calc(-50% + ${(cx*10).toFixed(2)}px), calc(-50% + ${(cy*8).toFixed(2)}px)) scale(${orbScale.toFixed(4)})`;

      if(ring1) ring1.style.transform = `rotateX(64deg) rotateZ(${(-18 + (isReduced()?0:t*15)).toFixed(2)}deg)`;
      if(ring2) ring2.style.transform = `rotateX(70deg) rotateZ(${(24 - (isReduced()?0:t*11)).toFixed(2)}deg)`;
      sats.forEach((s,i)=>{
        if(!s) return;
        const R = (i===0 ? 176 : i===1 ? 208 : 150) * (orbWrap.offsetWidth ? orbWrap.offsetWidth/300 : 1);
        const sp = i===1 ? -0.85 : (i===2 ? 1.5 : 1.1);
        const ang = (isReduced() ? i*2 : t*sp) + i*2.1;
        const inc = [1.12, 1.22, 0.95][i], az = [-0.32, 0.42, 0.1][i];
        const vx = Math.cos(ang), vz = Math.sin(ang);
        const x2 = vx*Math.cos(az), y2 = vx*Math.sin(az), z2 = vz;
        const y3 = y2*Math.cos(inc) - z2*Math.sin(inc);
        const z3 = y2*Math.sin(inc) + z2*Math.cos(inc);
        const depth = (z3 + 1)/2;
        const sc = 0.65 + 0.55*depth;
        s.style.transform = `translate3d(${(x2*R + cx*10).toFixed(1)}px, ${(y3*R*0.78 + cy*8).toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
        s.style.zIndex = z3 > 0 ? '4' : '1';
        s.style.opacity = (0.35 + 0.65*depth).toFixed(2);
      });

      // Floating cards
      for(const c of cards){
        if(c.el.offsetWidth === 0) continue;
        c.ig *= Math.exp(-dt*4.8);
        c.hover += (c.hoverT - c.hover)*Math.min(1, dt*12);
        const e = c.enter;
        const op = clamp(e*2.4, 0, 1);
        const bobY = isReduced() ? 0 : Math.sin(t*1.35 + c.phase)*6.5;
        const bobRX = isReduced() ? 0 : Math.sin(t*1.05 + c.phase)*2.4;
        const bobRY = isReduced() ? 0 : Math.cos(t*0.9 + c.phase)*2.8;
        const entY = (1 - e)*52;
        const entS = Math.max(0.05, 0.3 + 0.7*e);
        const dx = isReduced() ? 0 : cx*15*c.dir;
        const dy = bobY + entY - c.popP*11 - c.hover*5;
        const rx = c.baseRX + bobRX - cy*9*c.dir - c.popP*4;
        const ry = c.baseRY + bobRY + cx*12*c.dir;
        const sc = entS * (1 + c.popP*0.055 + c.hover*0.04);
        c.el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
        c.el.style.opacity = op.toFixed(3);
        c.el.style.setProperty('--ig', c.ig.toFixed(3));
        if(c.ig > 0.02){ c.el.style.setProperty('--gx', (50 + Math.sin(t*3 + c.phase)*30).toFixed(1)+'%'); c.el.style.setProperty('--gy', '35%'); }
        // Smooth conic ring progress
        const ring = c.el.querySelector('[data-ring]');
        if(ring){
          const cur = parseFloat(ring.style.getPropertyValue('--pct')) || 0;
          const next = isReduced() ? heroNreTargetPct : cur + (heroNreTargetPct - cur)*Math.min(1, dt*7);
          ring.style.setProperty('--pct', next.toFixed(2));
          const lbl = ring.querySelector('[data-ring-lbl]');
          if(lbl) lbl.textContent = Math.round(next) + '%';
        }
      }

      if(isReduced()){
        layoutRoutes();
        pulses.forEach(p=>p.g.remove());
        pulses.length = 0;
        routes.forEach(r=>r.flow.setAttribute('stroke-dashoffset', '0'));
      } else {
        dashOffset = (dashOffset - dt*32) % 14;
        for(const r of routes){
          if(r.len > 0) r.flow.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));
        }
        // Ambient spoke packets from hub -> node
        spokeTimer -= dt;
        if(spokeTimer <= 0){
          spokeTimer = 0.78 + Math.random()*0.25;
          const visibleCards = cards.filter(c=>c.el.offsetWidth > 0);
          if(visibleCards.length){
            const c = visibleCards[spokeIdx % visibleCards.length];
            spokeIdx++;
            spawnPulse('spoke-' + c.key, {dur: 0.95 + Math.random()*0.25});
          }
        }
        // Cascading relay wave around the ring of cards
        relayTimer -= dt;
        if(relayTimer <= 0){
          relayTimer = 3.2 + Math.random()*0.9;
          if(ringRoutes.length >= 2){
            const startR = ringRoutes[Math.floor(Math.random()*ringRoutes.length)];
            spawnPulse(startR.id, {relay:true, hopsLeft: ringRoutes.length - 1, dur:0.78});
          }
        }
        stepPulses(dt);
      }

      if(orb) orb.draw(isReduced() ? 4.2 : t, cx, cy, isReduced() ? 0 : orbBurst);
      if(floor) floor.draw(isReduced() ? 3.6 : t, isReduced() ? [] : ripples);
    }

    function loop(now){
      raf = 0;
      if(document.hidden || !visible || !document.getElementById('tab-dashboard').classList.contains('active')) return;
      const dt = lastNow ? Math.min(0.05, (now - lastNow)/1000) : 1/60;
      lastNow = now;
      renderFrame(isReduced() ? 0.016 : dt);
      if(!isReduced()) raf = requestAnimationFrame(loop);
      else raf = 0; // static mode: draw one static frame and stop until next event
    }
    function kick(){
      if(!raf && !document.hidden && visible && document.getElementById('tab-dashboard').classList.contains('active')){
        lastNow = 0;
        raf = requestAnimationFrame(loop);
      }
    }

    function replayIntro(){
      pulses.forEach(p=>p.g.remove()); pulses.length = 0;
      pendingHops.length = 0;
      simT = 0; orbEnter = 0; orbEnterV = 0;
      cards.forEach((c,i)=>{ c.enter = 0; c.enterV = 0; c.popP = 0; c.popV = 0; c.ig = 0; c.enterDelay = 0.12 + i*0.09; });
      spokeTimer = 0.45; relayTimer = 1.9; spokeIdx = 0;
      if(!isReduced()){
        ripples.push({wx:0, wz:0, born:0.15});
        layoutRoutes();
      }
      kick();
    }

    layoutRoutes();
    window.addEventListener('resize', ()=>{ layoutRoutes(); kick(); });
    if('ResizeObserver' in window){
      new ResizeObserver(()=>{ layoutRoutes(); }).observe(stage);
    }
    if('IntersectionObserver' in window){
      new IntersectionObserver(entries=>{
        visible = entries[0].isIntersecting;
        if(visible) kick();
      }).observe(hero);
    }
    document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) kick(); });
    new MutationObserver(()=>kick()).observe(document.getElementById('tab-dashboard'), {attributes:true, attributeFilter:['class']});
    mql.addEventListener('change', ()=>{
      if(isReduced()){ resetSpringsImmediate(); layoutRoutes(); }
      kick();
    });

    window.addEventListener('mr-motionchange', ()=>{
      if(mode() === 'full'){ replayIntro(); }
      else {
        resetSpringsImmediate(); layoutRoutes();
        const lbl = document.querySelector('#heroNreCard [data-ring-lbl]');
        const ring = document.querySelector('#heroNreCard [data-ring]');
        if(ring && lbl){ ring.style.setProperty('--pct', heroNreTargetPct); lbl.textContent = Math.round(heroNreTargetPct)+'%'; }
        kick();
      }
    });
    netRef = {layoutRoutes, replayIntro, kick, igniteCard, cards};
    kick();
    // Draw static fallback frame immediately for reduced motion
    if(isReduced()){ resetSpringsImmediate(); renderFrame(0.016); }
  }

  /* ---------------- App-wide choreography & hooks ---------------- */
  function springEntrance(els, opts){
    if(isReduced() || !els.length) return;
    opts = opts || {};
    const dy = opts.dy !== undefined ? opts.dy : 24;
    const dur = opts.duration || 600;
    const stagger = opts.stagger || 40;
    const maxN = opts.max || 10;
    els.slice(0, maxN).forEach((el, i)=>{
      el.getAnimations().forEach(a=>{ if(a.__mrEnter) a.cancel(); });
      const frames = SPR.map((s, k)=>({
        opacity: clamp((k/(SPR.length-1))*3.5, 0, 1),
        transform: `translate3d(0, ${((1-s)*dy).toFixed(2)}px, 0) scale(${(0.975 + 0.025*s).toFixed(4)})`
      }));
      const a = el.animate(frames, {duration:dur, delay:i*stagger, easing:'linear', fill:'backwards'});
      a.__mrEnter = true;
    });
  }

  function rowCascade(panel){
    if(isReduced() || !panel) return;
    panel.querySelectorAll('tbody').forEach(tb=>{
      [...tb.rows].slice(0, 14).forEach((tr, i)=>{
        tr.getAnimations().forEach(a=>{ if(a.__mrRow) a.cancel(); });
        const a = tr.animate([
          {opacity:0, transform:'translate3d(0,9px,0)'},
          {opacity:1, transform:'translate3d(0,0,0)'}
        ], {duration:440, delay:80 + i*24, easing:'cubic-bezier(.22,1,.36,1)', fill:'backwards'});
        a.__mrRow = true;
      });
    });
  }

  function springModal(panel){
    if(!panel || offMotion()) return;
    if(isReduced()){
      panel.animate([{opacity:0},{opacity:1}], {duration:140, easing:'ease-out'});
      return;
    }
    const scrim = document.getElementById('modalScrim');
    if(scrim){
      scrim.getAnimations().forEach(a=>a.cancel());
      scrim.animate([{opacity:0},{opacity:1}], {duration:200, easing:'ease-out', fill:'backwards'});
    }
    panel.getAnimations().forEach(a=>a.cancel());
    const frames = SPR.map((s, k)=>({
      opacity: clamp((k/(SPR.length-1))*4, 0, 1),
      translate: `0px ${((1-s)*42).toFixed(2)}px`,
      scale: (0.9 + 0.1*s).toFixed(4)
    }));
    panel.animate(frames, {duration:560, easing:'linear', fill:'backwards'});
  }

  function flashTables(tbodyIds){
    if(isReduced()) return;
    tbodyIds.forEach(id=>{
      const tb = document.getElementById(id);
      if(!tb) return;
      [...tb.rows].slice(0, 3).forEach(tr=>{
        tr.animate([{backgroundColor:'rgba(74,222,128,.32)'},{backgroundColor:'rgba(74,222,128,0)'}], {duration:1500, easing:'ease-out'});
      });
    });
  }

  function installAppHooks(){
    decoratePanelIcons();

    // Live UTC clock on every screen
    const clockEl = document.getElementById('utcClock');
    function tickClock(){
      if(clockEl) clockEl.textContent = new Date().toISOString().slice(11,19);
    }
    tickClock();
    setInterval(tickClock, 1000);

    // Motion mode toggle: On (full) -> Reduced -> Off, persisted locally
    const mBtn = document.getElementById('motionToggle');
    const mLbl = document.getElementById('motionToggleLabel');
    function applyModeUI(){
      const m = mode();
      document.documentElement.dataset.motion = m;
      if(mLbl) mLbl.textContent = m === 'full' ? 'Motion: On' : m === 'reduced' ? 'Motion: Reduced' : 'Motion: Off';
      if(mBtn) mBtn.setAttribute('aria-pressed', m !== 'off' ? 'true' : 'false');
    }
    applyModeUI();
    if(mBtn){
      mBtn.addEventListener('click', ()=>{
        const next = mode() === 'full' ? 'reduced' : mode() === 'reduced' ? 'off' : 'full';
        try{ localStorage.setItem('mr_motion_mode', next); }catch(e){}
        document.documentElement.dataset.motion = next;
        applyModeUI();
        window.dispatchEvent(new CustomEvent('mr-motionchange', {detail:{mode:next}}));
      });
    }

    // Wrap showTab -> spring panel assembly + row cascade + KPI roll
    const origShowTab = window.showTab;
    let lastShownTab = 'dashboard';
    window.showTab = function(name){
      origShowTab(name);
      const panel = document.getElementById('tab-'+name);
      if(netRef){
        if(name === 'dashboard' && lastShownTab !== 'dashboard') netRef.replayIntro();
        else netRef.kick();
      }
      lastShownTab = name;
      if(!panel || isReduced()) return;
      const panels = [...panel.querySelectorAll(':scope > .panel:not(.form-modal), :scope > .split > .panel:not(.form-modal)')];
      springEntrance(panels, {dy:22, duration:580, stagger:45, max:7});
      rowCascade(panel);
    };

    // Wrap renderDashboard -> numbers tween from previous value (reacts to saves!)
    const origRenderDash = window.renderDashboard;
    window.renderDashboard = function(){
      const prevByLabel = {};
      document.querySelectorAll('#dashCards .card').forEach(cardEl=>{
        const lbl = cardEl.querySelector('.label')?.textContent;
        const v = cardEl.querySelector('[data-num]');
        if(lbl && v && elNumValid(v)) prevByLabel[lbl] = parseFloat(v.dataset.num);
      });
      origRenderDash();
      decoratePanelIcons();
      document.querySelectorAll('#dashCards .card').forEach(cardEl=>{
        const lbl = cardEl.querySelector('.label')?.textContent;
        const el = cardEl.querySelector('[data-num]');
        if(el){
          const to = parseFloat(el.dataset.num);
          const from = (lbl && prevByLabel[lbl] !== undefined && !isNaN(to)) ? prevByLabel[lbl] : 0;
          tweenValue(el, to, {from, duration:850, ymd: el.dataset.ymd==='1'});
          el.__lastNum = to;
        }
      });
      animateNumbersIn(document.getElementById('dashNre'), {fromZero:true});
      growBars(document.getElementById('dashNre'));
    };
    function elNumValid(el){ return el.dataset.num !== undefined && el.dataset.num !== '' && !isNaN(parseFloat(el.dataset.num)); }

    // Wrap renderNre so year/date changes animate the day counter & meter
    const origRenderNre = window.renderNre;
    let nreRenderedOnce = false;
    window.renderNre = function(){
      const prev = document.querySelector('#nreBox [data-num]');
      const prevVal = prev ? parseFloat(prev.dataset.num) : 0;
      origRenderNre();
      const box = document.getElementById('nreBox');
      if(box && document.getElementById('tab-travel')?.classList.contains('active') && !isReduced()){
        box.querySelectorAll('[data-num]').forEach(el=>{
          tweenValue(el, parseFloat(el.dataset.num), {from: prevVal || 0, duration:650});
        });
        growBars(box);
      }
      nreRenderedOnce = true;
    };

    // Wrap openModal -> 3D spring sheet pop (scrim stays blur-free)
    const origOpenModal = window.openModal;
    window.openModal = function(id){
      origOpenModal(id);
      springModal(document.getElementById(id));
    };

    // Save confirmations -> toast + row shimmer (checks modal actually closed = saved)
    function hookSave(name, panelId, msg, tbodyIds){
      const fn = window[name];
      if(typeof fn !== 'function') return;
      window[name] = function(){
        const res = fn.apply(this, arguments);
        Promise.resolve(res).then(()=>{
          const p = document.getElementById(panelId);
          if(p && !p.classList.contains('open')){
            toast(msg);
            flashTables(tbodyIds);
            if(netRef){ netRef.igniteCard(panelId === 'docFormPanel' ? 'doc' : panelId === 'voyFormPanel' ? 'ship' : 'nre'); }
          }
        }).catch(()=>{});
        return res;
      };
    }
    hookSave('saveDoc', 'docFormPanel', 'Document saved — logbook & alerts updated', ['docBody']);
    hookSave('saveVoy', 'voyFormPanel', 'Contract logged — sea service updated', ['voyBody']);
    hookSave('saveTravel', 'travelFormPanel', 'Trip saved — NRE day count updated', ['travelBody']);

    // Pointer 3D tilt + specular glare on KPI cards
    let tiltedCard = null;
    function clearTilt(card){
      if(!card) return;
      card.classList.remove('tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    }
    document.addEventListener('pointermove', e=>{
      if(e.pointerType === 'touch' || isReduced() || document.body.classList.contains('modal-open')){
        if(tiltedCard){ clearTilt(tiltedCard); tiltedCard = null; }
        return;
      }
      const card = e.target.closest('.card');
      if(card !== tiltedCard){
        clearTilt(tiltedCard);
        tiltedCard = card;
      }
      if(!card) return;
      card.classList.add('tilting');
      const r = card.getBoundingClientRect();
      if(!r.width || !r.height) return;
      const px = clamp((e.clientX - r.left)/r.width, 0, 1)*2 - 1;
      const py = clamp((e.clientY - r.top)/r.height, 0, 1)*2 - 1;
      card.style.setProperty('--rx', (-py*6).toFixed(2) + 'deg');
      card.style.setProperty('--ry', (px*7).toFixed(2) + 'deg');
      card.style.setProperty('--gx', (50 + px*45).toFixed(1) + '%');
      card.style.setProperty('--gy', (50 + py*45).toFixed(1) + '%');
    }, {passive:true});
    document.addEventListener('pointerout', e=>{
      const card = e.target.closest && e.target.closest('.card');
      if(card && (!e.relatedTarget || !card.contains(e.relatedTarget))){
        clearTilt(card);
        if(tiltedCard === card) tiltedCard = null;
      }
    }, {passive:true});
  }

  function initDesign3D(){
    if(window.__design3dReady) return;
    window.__design3dReady = true;
    installAppHooks();
    initHeroNetwork();
    // Opening choreography (init() already rendered dashboard)
    decoratePanelIcons();
    const dash = document.getElementById('dashCards');
    animateNumbersIn(dash, {fromZero:true});
    animateNumbersIn(document.getElementById('dashNre'), {fromZero:true});
    growBars(document.getElementById('dashNre'));
    growBars(document.getElementById('nreBox'));
    if(!isReduced()){
      springEntrance([...document.querySelectorAll('.hero-copy > *')], {dy:22, duration:700, stagger:55, max:6});
      springEntrance(dash ? [...dash.children] : [], {dy:26, duration:680, stagger:65, max:4});
      springEntrance([...document.querySelectorAll('#tab-dashboard .panel')], {dy:24, duration:640, stagger:60, max:4});
      rowCascade(document.getElementById('tab-dashboard'));
      if(netRef) netRef.replayIntro();
    }
  }

  window.addEventListener('load', ()=>setTimeout(initDesign3D, 0), {once:true});
})();
