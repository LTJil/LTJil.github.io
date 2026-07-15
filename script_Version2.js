// 转盘逻辑与 UI 控制
(() => {
  // DOM
  const canvas = document。getElementById('wheel');
  const startBtn = document。getElementById('startBtn');
  const centerBtn = document。getElementById('centerBtn');
  const modeBtn = document。getElementById('modeBtn');
  const modeModal = document。getElementById('modeModal');
  const modeClose = document。getElementById('modeClose');
  const settingsBtn = document。getElementById('settingsBtn');
  const settingsModal = document。getElementById('settingsModal');
  const settingsClose = document。getElementById('settingsClose');
  const saveSettings = document。getElementById('saveSettings');
  const itemsInput = document。getElementById('itemsInput');
  const setPassword = document。getElementById('setPassword');
  const enterPassword = document。getElementById('enterPassword');
  const unlockBtn = document。getElementById('unlockBtn');
  const downloadBtn = document。getElementById('downloadBtn');

  // Storage keys
  const KEY_ITEMS = 'wheel_items_v1';
  const KEY_PASS = 'wheel_pass_v1';
  const KEY_MODE = 'wheel_mode_v1';

  // Defaults
  const defaultItems = [
    '张三'，'李四'，'王五'，'赵六'，'惩罚：做10个俯卧撑'，'奖励：一杯饮料'
  ];

  // Canvas setup
  const ctx = canvas。getContext('2d');
  let w = canvas。width = canvas。clientWidth;
  let h = canvas。height = canvas。clientHeight;
  let cx = w/2， cy = h/2;
  let radius = Math。min(w，h)/2 - 10;

  window。addEventListener('resize'， () => {
    w = canvas。width = canvas。clientWidth;
    h = canvas。height = canvas。clientHeight;
    cx = w/2; cy = h/2; radius = Math。min(w，h)/2 - 10;
    drawWheel();
  });

  // State
  let items = loadItems();
  let rotation = 0; // degrees
  let spinning = false;

  function loadItems(){
    try{
      const s = localStorage。getItem(KEY_ITEMS);
      if(!s) return defaultItems;
      const arr = JSON。parse(s);
      if(Array。isArray(arr) && arr。length>0) return arr;
      return defaultItems;
    }catch(e){ return defaultItems; }
  }

  function saveItems(arr){
    localStorage。setItem(KEY_ITEMS， JSON。stringify(arr));
    items = arr;
    drawWheel();
  }

  function getPassword(){ return localStorage.getItem(KEY_PASS) || ''; }
  function setPasswordToStore(p){ if(p) localStorage.setItem(KEY_PASS,p); else localStorage.removeItem(KEY_PASS); }

  // Colors
  function colorFor(i){
    const palette = ['#FFB259','#FF7A90','#6FCF97','#56CCF2','#9B51E0','#F2994A','#E0E0E0'];
    return palette[i % palette.length];
  }

  // Draw wheel
  function drawWheel(){
    const n = items.length;
    const seg = 2*Math.PI / n;
    ctx.clearRect(0,0,w,h);
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(rotation * Math.PI/180);
    // segments
    for(let i=0;i<n;i++){
      const start = -Math.PI/2 + i*seg;
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.arc(0,0,radius,start,start+seg);
      ctx.closePath();
      ctx.fillStyle = colorFor(i);
      ctx.fill();
      // text
      ctx.save();
      ctx.fillStyle = '#111';
      ctx.translate(0,0);
      ctx.rotate(start + seg/2);
      ctx.textAlign = 'right';
      ctx.font = `${Math.max(12, radius/12)}px sans-serif`;
      const text = items[i];
      // wrap if too long
      wrapText(ctx, text, radius - 20);
      ctx.restore();
    }
    // center circle
    ctx.beginPath();
    ctx.fillStyle = '#fff';
    ctx.arc(0,0, radius*0.28, 0, Math.PI*2);
    ctx.fill();
    ctx.restore();
  }

  function wrapText(ctx, text, maxWidth){
    const lines = [];
    const words = text.split(/\s+/);
    let line = '';
    for(const w of words){
      const test = line ? (line + ' ' + w) : w;
      if(ctx.measureText(test).width > maxWidth){
        if(line) lines.push(line);
        line = w;
      } else line = test;
    }
    if(line) lines.push(line);
    // draw lines from radius towards center
    const fontSize = parseInt(ctx.font,10) || 14;
    const lineHeight = fontSize * 1.05;
    const startY = - (lines.length-1) * lineHeight/2;
    for(let i=0;i<lines.length;i++){
      ctx.fillText(lines[i], radius - 10, startY + i*lineHeight + fontSize/2);
    }
  }

  // Spin animation
  function spinOnce(){
    if(spinning) return;
    spinning = true;
    const n = items.length;
    const current = rotation % 360;
    // 随机若干圈 + 偏移到随机分区
    const extraSpins = 360 * (3 + Math.floor(Math.random()*3)); // 3~5圈
    const randSegment = Math.floor(Math.random()*n);
    // compute target so that the selected segment ends at top (arrow指向顶部)
    const segAngle = 360 / n;
    // segment center angle (starting from top = -90deg), segment i center = -90 + segAngle*(i+0.5)
    const targetCenter = -90 + segAngle*(randSegment + 0.5);
    // We want final rotation such that rotated wheel brings that center to 0 (top). Since rotation is clockwise positive:
    // finalRotation %360 === -targetCenter (mod 360)
    const desiredFinal = (360 - ((targetCenter+360)%360)) %360;
    // choose final as current + extraSpins + delta to desiredFinal
    // compute minimal positive delta from current to desiredFinal
    let delta = (desiredFinal - current + 360) % 360;
    const finalRotation = rotation + extraSpins + delta;
    const duration = 4200 + Math.random()*1600; // ms
    animateRotation(rotation, finalRotation, duration, () => {
      spinning = false;
      rotation = finalRotation % 360;
      const winner = computeWinner(rotation, n);
      setTimeout(()=> alert('抽中：' + items[winner]), 200);
    });
  }

  function animateRotation(from, to, duration, cb){
    const start = performance.now();
    const diff = to - from;
    function easeOutCubic(t){ return 1 - Math.pow(1-t,3); }
    function frame(now){
      const t = Math.min(1, (now - start)/duration);
      const v = easeOutCubic(t);
      rotation = from + diff * v;
      drawWheel();
      if(t < 1) requestAnimationFrame(frame);
      else { if(cb) cb(); }
    }
    requestAnimationFrame(frame);
  }

  function computeWinner(finalRotationDeg, n){
    // convert to radians
    const angle = (finalRotationDeg % 360 + 360) % 360;
    // angleFromTop = (2π - angleRad + π/2) % 2π
    const angleRad = angle * Math.PI/180;
    const angleFromTop = (2*Math.PI - angleRad + Math.PI/2) % (2*Math.PI);
    const seg = 2*Math.PI / n;
    const idx = Math.floor(angleFromTop / seg) % n;
    return idx;
  }

  // UI bindings
  startBtn.addEventListener('click', spinOnce);
  centerBtn.addEventListener('click', spinOnce);
  centerBtn.addEventListener('keyup', (e)=>{ if(e.key==='Enter' || e.key===' ') spinOnce(); });

  modeBtn.addEventListener('click', ()=> { modeModal.setAttribute('aria-hidden','false'); });
  modeClose.addEventListener('click', ()=> { modeModal.setAttribute('aria-hidden','true'); });

  downloadBtn.addEventListener('click', ()=> {
    // 跳转到下载页面（单独页面）
    window.location.href = '/download.html';
  });

  settingsBtn.addEventListener('click', ()=> {
    settingsModal.setAttribute('aria-hidden','false');
    // 填入当前值
    itemsInput.value = loadItems().join('\n');
    setPassword.value = '';
    enterPassword.value = '';
    // 初始是否锁定由是否已设置密码决定
    const p = getPassword();
    if(p){
      itemsInput.disabled = true;
      unlockBtn.disabled = false;
    } else {
      itemsInput.disabled = false;
      unlockBtn.disabled = true;
    }
  });
  settingsClose.addEventListener('click', ()=> { settingsModal.setAttribute('aria-hidden','true'); });

  unlockBtn.addEventListener('click', ()=> {
    const p = enterPassword.value || '';
    if(p === getPassword()){
      itemsInput.disabled = false;
      alert('已解锁，可以编辑。编辑完成请点击保存。');
    } else alert('密码错误');
  });

  saveSettings.addEventListener('click', ()=> {
    // 若存在密码且 itemsInput 处于禁用状态，提示需要解锁
    if(getPassword() && itemsInput.disabled){
      alert('请先输入密码解锁后再保存。');
      return;
    }
    // 保存 items
    const arr = itemsInput.value.split(/\r?\n/).map(s=>s.trim()).filter(s=>s.length>0);
    if(arr.length === 0){ alert('请输入至少一项'); return; }
    saveItems(arr);
    // 密码设置
    const newPass = setPassword.value || '';
    setPasswordToStore(newPass);
    alert('已保存设置（保存在本地浏览器）。');
    settingsModal.setAttribute('aria-hidden','true');
  });

  // close modals by clicking outside
  document.querySelectorAll('.modal').forEach(m => {
    m.addEventListener('click', (e) => {
      if(e.target === m) m.setAttribute('aria-hidden','true');
    });
  });

  // initial draw
  drawWheel();
})();