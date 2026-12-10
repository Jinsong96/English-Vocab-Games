(() => {
  'use strict';

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const limit = (value, min, max) => Math.min(max,Math.max(min,value));

  function attach(scene, turn) {
    const canvas = scene.querySelector('canvas');
    const pen = canvas.getContext('2d');
    const image = new Image();
    const width = canvas.width;
    const height = canvas.height;
    let frame = 0;
    let last = 0;
    let target = 0;
    let angle = 0;
    let energy = 0;
    let phase = 0;

    function paint() {
      if (!pen || !image.naturalWidth) return;
      const aspect = width / height;
      const sourceWidth = Math.min(image.naturalWidth,image.naturalHeight * aspect);
      const sourceHeight = sourceWidth / aspect;
      const left = (image.naturalWidth - sourceWidth) / 2;
      const top = (image.naturalHeight - sourceHeight) / 2;
      const bands = 36;
      const bandHeight = height / bands;

      // Displace the image in horizontal bands. Motion grows towards the water below the horizon.
      for (let band = 0; band < bands; band += 1) {
        const depth = band / (bands - 1);
        const water = depth ** 1.45;
        const crest = Math.sin(phase - depth * 5.7) * energy * 21;
        const swell = (angle * 21 + crest) * water;
        const zoom = 27 + Math.abs(swell);
        pen.drawImage(image,left,top + band * sourceHeight / bands,sourceWidth,sourceHeight / bands + 1,
          swell - zoom,band * bandHeight,width + 2 * zoom,bandHeight + 1);
      }

      if (!energy) return;
      pen.save();
      pen.globalCompositeOperation = 'screen';
      pen.lineWidth = 1.3;
      for (let ripple = 0; ripple < 5; ripple += 1) {
        const travel = ((phase * .17 + ripple * .23) % 1 + 1) % 1;
        const y = height * (.59 + travel * .34);
        const fade = Math.sin(Math.PI * travel) * energy * .47;
        pen.strokeStyle = `rgba(214,253,255,${fade})`;
        pen.beginPath();
        for (let x = 0; x <= width; x += 9) {
          const curve = Math.sin(x / 62 - phase * 1.05 + ripple) * (4 + travel * 5)
            + Math.sin(x / 31 + ripple) * 2 + angle * (x - width / 2) * .046;
          if (x === 0) pen.moveTo(x,y+curve);
          else pen.lineTo(x,y+curve);
        }
        pen.stroke();
      }
      pen.restore();
    }

    function position() {
      scene.style.setProperty('--turn', angle);
      scene.style.setProperty('--light-shift', `${50 + angle * 31}%`);
      scene.style.setProperty('--surge', Math.min(energy,1));
    }

    function animate(now) {
      frame = 0;
      if (!scene.isConnected) return;
      const dt = last ? limit(now-last,0,40) : 16;
      last = now;
      if (motion.matches) {
        angle = target;
        energy = phase = 0;
      } else {
        angle += (target-angle) * (1-Math.exp(-dt/95));
        phase += dt * (.004 + energy * .008);
        energy *= Math.exp(-dt/480);
        if (energy < .025) energy = 0;
      }
      position();
      paint();
      if (!motion.matches && (energy || Math.abs(target-angle) > .002)) frame = requestAnimationFrame(animate);
    }

    function setTarget(value) {
      const next = limit(value,-1,1);
      if (next !== target && !motion.matches) energy = limit(energy + .27 + Math.abs(next-target) * 1.65,.3,1.3);
      target = next;
      turn.value = Math.round(next * 100);
      turn.setAttribute('aria-valuetext', next < -.1 ? '向左倾斜' : next > .1 ? '向右倾斜' : '卡片正面');
      if (!frame) {
        last = 0;
        frame = requestAnimationFrame(animate);
      }
    }

    function pointAt(event) {
      const box = scene.getBoundingClientRect();
      setTarget((event.clientX - box.left) / box.width * 2 - 1);
    }

    scene.addEventListener('pointerdown',event => {
      if (!event.isPrimary) return;
      if (event.pointerType !== 'mouse') scene.setPointerCapture(event.pointerId);
      pointAt(event);
    });
    scene.addEventListener('pointermove',event => {
      if (event.isPrimary && (event.pointerType === 'mouse' || scene.hasPointerCapture(event.pointerId))) pointAt(event);
    });
    scene.addEventListener('pointerleave',event => {
      if (event.pointerType === 'mouse') setTarget(0);
    });
    scene.addEventListener('pointercancel',() => setTarget(0));
    turn.addEventListener('input',() => setTarget(Number(turn.value)/100));
    image.onload = () => { if (scene.isConnected) paint(); };
    image.src = 'assets/ocean-wave.webp';
    setTarget(0);
  }

  window.ClubTide = {attach};
})();
