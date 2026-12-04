/* A fixed sky exposure. The connected points are the six words in a round. */
(() => {
  const canvas = document.getElementById('star-art');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const width = 920, height = 550;
  const sky = document.createElement('canvas');
  sky.width = width;
  sky.height = height;
  const ink = sky.getContext('2d');
  let seed = 88421;
  function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  const lattice = Float32Array.from({length: 128 * 128}, random);
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const s = x - ix, t = y - iy, u = s*s*(3-2*s), v=t*t*(3-2*t);
    const idx = (iy & 127)*128, next = ((iy+1)&127)*128;
    const a = ix & 127, b = (ix+1)&127;
    return (lattice[idx+a]*(1-u)+lattice[idx+b]*u)*(1-v) + (lattice[next+a]*(1-u)+lattice[next+b]*u)*v;
  }
  const exposure = ink.createImageData(width, height);
  for (let row=0; row<height; row++) for (let col=0; col<width; col++) {
    const x=col/width, y=row/height;
    const near=noise(x*5.8+7,y*5.8+3), medium=noise(x*15,y*15), fine=noise(x*48,y*48);
    const ribbon=(y-(.99-.85*x)+.2*(near-.5));
    const band=Math.exp(-ribbon*ribbon*17);
    const grain=Math.max(0,near*.51+medium*.31+fine*.18-.28);
    const dust=band*grain*grain*150;
    const soft=Math.max(0,1-1.1*Math.hypot(x-.52,y-.5));
    const d=(row*width+col)*4, variation=(random()-.5)*2.2;
    exposure.data[d]=4+dust*.71+soft*2+variation;
    exposure.data[d+1]=8+dust*.89+soft*4+variation;
    exposure.data[d+2]=16+dust*1.12+soft*11+variation;
    exposure.data[d+3]=255;
  }
  ink.putImageData(exposure,0,0);
  function glow(c,x,y,r,stops) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    for(const [off,color] of stops)g.addColorStop(off,color);
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  for(let i=0;i<1280;i++) {
    const x=random()*width,y=random()*height,p=random();
    const r=.25+Math.pow(p,7)*1.12;
    ink.fillStyle=`rgba(${167+Math.round(random()*65)},${183+Math.round(random()*59)},243,${.18+random()*.59})`;
    ink.beginPath(); ink.arc(x,y,r,0,2*Math.PI); ink.fill();
    if(p>.98)glow(ink,x,y,5,[[0,'#d3e1f0ad'],[.3,'#9cc0d054'],[1,'#739fc000']]);
  }
  const nodes=[[.19,.70],[.39,.565],[.53,.46],[.79,.27],[.414,.23],[.654,.70]];
  const still = document.createElement('canvas');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let sweep = 0;
  function draw() {
    cancelAnimationFrame(sweep);
    const box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(box.width*dpr);canvas.height=Math.round(box.height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);const w=box.width,h=box.height;
    ctx.drawImage(sky,0,0,w,h);
    const unit=w/520;
    const points=nodes.map(([x,y])=>[x*w,y*h]);
    ctx.lineWidth=Math.max(.7,unit*.9);ctx.lineJoin='round';ctx.strokeStyle='rgba(171,202,225,.62)';ctx.beginPath();
    for (const [a,b] of [[0,1],[1,2],[2,3],[2,4],[2,5]]) {ctx.moveTo(...points[a]);ctx.lineTo(...points[b]);}
    ctx.stroke();
    for(const [i,[x,y]] of points.entries()){
      const size=unit*([1,.77,1.64,1.06,.95,.72][i]);
      glow(ctx,x,y,31*size,[[0,'#f7fbffff'],[.038,'#f6fdffff'],[.09,'#dcefffee'],[.16,'#b7d5efb0'],[.35,'#90c1f04a'],[.7,'#7faee815'],[1,'#78a6ff00']]);
      for(const [angle,span] of [[.09,13], [Math.PI/2+.09,11]]) {
        ctx.save();ctx.translate(x,y);ctx.rotate(angle);const g=ctx.createLinearGradient(-span*size,0,span*size,0);
        g.addColorStop(0,'#b7d8ff00');g.addColorStop(.5,'#ffffffed');g.addColorStop(1,'#b7d8ff00');ctx.fillStyle=g;ctx.fillRect(-span*size,-.42,span*2*size,.84);ctx.restore();
      }
    }
    const [sx,sy]=points[2];ctx.lineWidth=.65;ctx.strokeStyle='rgba(190,219,240,.5)';
    for(let j=0;j<4;j++){ctx.beginPath();const a=Math.PI*(.25+j*.5);ctx.arc(sx,sy,23*unit,a-.2,a+.2);ctx.stroke();}
    still.width=canvas.width; still.height=canvas.height;
    still.getContext('2d').drawImage(canvas,0,0);
  }
  function trace() {
    if (motion.matches || !still.width || document.hidden) return;
    cancelAnimationFrame(sweep);
    const {width:w, height:h} = canvas.getBoundingClientRect();
    const start = performance.now();
    function frame(now) {
      ctx.drawImage(still,0,0,w,h);
      const elapsed = now-start;
      if (elapsed >= 950 || motion.matches || document.hidden) return;
      const arms = [[0,1,0],[1,2,190],[2,3,390],[2,4,390],[2,5,390]];
      for (const [a,b,delay] of arms) {
        const t = (elapsed-delay)/390;
        if (t <= 0 || t >= 1) continue;
        const x = nodes[a][0]+(nodes[b][0]-nodes[a][0])*t;
        const y = nodes[a][1]+(nodes[b][1]-nodes[a][1])*t;
        ctx.globalAlpha = Math.sin(t*Math.PI);
        glow(ctx,x*w,y*h,9*w/520,[[0,'#ffffff'],[.24,'#bdddf4d0'],[1,'#8ab6e400']]);
      }
      ctx.globalAlpha = 1;
      sweep=requestAnimationFrame(frame);
    }
    sweep=requestAnimationFrame(frame);
  }
  const card = canvas.closest('a');
  card.addEventListener('pointerenter', event => {if (event.pointerType !== 'touch') trace();});
  card.addEventListener('focus', trace);
  window.addEventListener('pagehide', () => cancelAnimationFrame(sweep));
  window.addEventListener('pageshow', draw);
  if(window.ResizeObserver)new ResizeObserver(draw).observe(canvas);else window.addEventListener('resize',draw);
  draw();
})();
