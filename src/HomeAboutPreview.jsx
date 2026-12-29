import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import './home-about.css';

const band = 40;
const glyphBands = [
  { color: '#004D35', chars: '-/1' },
  { color: '#009966', chars: '1/<>+' },
  { color: '#00E69A', chars: '{}+01' },
  { color: '#00FFB2', chars: '0#{}' },
];

function preparePortrait(image, width, height, dpr) {
  const layer = document.createElement('canvas');
  layer.width = Math.ceil(width * dpr);
  layer.height = Math.ceil(height * dpr);
  const ink = layer.getContext('2d');
  if (!ink) return null;
  ink.drawImage(image, 0, 0, layer.width, layer.height);
  const pixels = ink.getImageData(0, 0, layer.width, layer.height);
  const { data } = pixels;
  let left = layer.width, right = 0;
  // Keep photographic detail between the characters, particularly in the eyes.
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    if (data[i + 3] >= 24) {
      const x = (i / 4) % layer.width;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
    }
    const gray = 5 + .27 * (.2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2]);
    data[i] = data[i + 1] = data[i + 2] = gray;
  }
  if (left >= right) return null;
  ink.putImageData(pixels, 0, 0);
  ink.scale(layer.width / width, layer.height / height);
  const fontSize = Math.max(7, Math.min(11, width / 49));
  ink.font = '500 ' + fontSize + 'px "JetBrains Mono", Consolas, monospace';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.globalCompositeOperation = 'source-atop';

  // Downsample once to get the mean tone of each character cell.
  const grid = document.createElement('canvas');
  grid.width = Math.max(1, Math.round(width / (ink.measureText('0').width + .8)));
  grid.height = Math.max(1, Math.round(height / (fontSize * 1.12)));
  const reader = grid.getContext('2d');
  if (!reader) return null;
  reader.imageSmoothingQuality = 'high';
  reader.drawImage(image, 0, 0, grid.width, grid.height);
  const samples = reader.getImageData(0, 0, grid.width, grid.height).data;
  for (let row = 0; row < grid.height; row++) {
    for (let col = 0; col < grid.width; col++) {
      const i = (row * grid.width + col) * 4;
      if (samples[i + 3] < 24) continue;
      const light = .2126 * samples[i] + .7152 * samples[i + 1] + .0722 * samples[i + 2];
      const tone = Math.min(1, Math.pow(light / 215, .8));
      const { color, chars } = glyphBands[Math.min(3, Math.floor(tone * 4))];
      const symbol = chars[(row * 7 + col * 11 + Math.floor(light / 9)) % chars.length];
      ink.fillStyle = color;
      ink.globalAlpha = .62 + .38 * tone;
      ink.fillText(symbol, (col + .5) * width / grid.width, (row + .5) * height / grid.height);
    }
  }
  const strip = document.createElement('canvas');
  strip.width = band;
  strip.height = 1;
  const painter = strip.getContext('2d');
  if (!painter) return null;
  const fade = painter.createLinearGradient(0, 0, band, 0);
  fade.addColorStop(0, 'black');
  fade.addColorStop(1, 'transparent');
  painter.fillStyle = fade;
  painter.fillRect(0, 0, band, 1);
  return { layer, strip, left: left / dpr, right: right / dpr };
}
function enableScanner(host, image, canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let width, height, dpr, cached, frame, last;
  let visible = false, active = false, position = 1, target = 1;

  function draw(time) {
    frame = 0;
    const dt = Math.min((time - last) / 1000, .08);
    last = time;
    position += (target - position) * (1 - Math.exp(-(active ? 49 : 19) * dt));
    if (Math.abs(position - target) * width < .08) position = target;
    ctx.clearRect(0, 0, width, height);
    if (position === 1 && target === 1) return;
    const span = cached.right - cached.left;
    // Contract the feather at the ends so the extrema are exact.
    const edge = cached.left + position * span;
    const feather = Math.min(band, 2 * span * Math.min(position, 1 - position));
    const startX = edge - feather / 2;
    ctx.drawImage(cached.layer, 0, 0, width, height);
    if (position > 0) {
      ctx.clearRect(0, 0, startX, height);
      ctx.globalCompositeOperation = 'destination-out';
      if (feather > 0) ctx.drawImage(cached.strip, startX, 0, feather, height);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (position !== target) frame = requestAnimationFrame(draw);
  }
  function start() {
    if (visible && cached && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }
  function resize() {
    const w = image.clientWidth, h = image.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (!visible || !image.naturalWidth || !w || !h || (cached && w === width && h === height && ratio === dpr)) return;
    width = w; height = h; dpr = ratio;
    cached = preparePortrait(image, w, h, ratio);
    canvas.width = Math.ceil(w * ratio);
    canvas.height = Math.ceil(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    start();
  }
  function point(event) {
    if (!visible || !cached || !event.isPrimary) return;
    const rect = host.getBoundingClientRect();
    const x = (event.clientX - rect.left) * width / rect.width;
    target = Math.max(0, Math.min(1, (x - cached.left) / (cached.right - cached.left)));
    active = true;
    start();
  }
  function leave() { active = false; target = 1; start(); }
  function release(event) { if (event.pointerType !== 'mouse') leave(); }
  const size = new ResizeObserver(resize);
  size.observe(image);
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) resize();
    else {
      cancelAnimationFrame(frame);
      frame = 0; position = target = 1;
      active = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  });
  view.observe(host);
  image.addEventListener('load', resize);
  const events = { pointerenter: point, pointermove: point, pointerdown: point, pointerup: release, pointercancel: leave, pointerleave: leave };
  for (const [name, handler] of Object.entries(events)) host.addEventListener(name, handler, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    view.disconnect();
    image.removeEventListener('load', resize);
    for (const [name, handler] of Object.entries(events)) host.removeEventListener(name, handler);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}

export default function HomeAboutPreview() {
  const root = useRef(null), host = useRef(null), photo = useRef(null), canvas = useRef(null);
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      for (const el of root.current.querySelectorAll('h2, .portrait-subject, .portrait-intro')) {
        gsap.from(el, { opacity: 0, y: 12, duration: 0.8, ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 96%', once: true } });
      }
      return enableScanner(host.current, photo.current, canvas.current);
    });
    return () => media.revert();
  }, []);
  return <section id="about-me" className="home-portrait" ref={root} aria-labelledby="portrait-title">
    <div className="portrait-stage">
      <h2 id="portrait-title"><span>ABOUT</span>{' '}<span>ME</span></h2>
      <div className="portrait-subject" ref={host}>
        <img src="/images/portrait.png" width="1086" height="1448" alt="Abhinav C with folded arms" ref={photo} loading="lazy" decoding="async" draggable="false"/>
        <canvas ref={canvas} aria-hidden="true"/>
      </div>
    </div>
    <div className="portrait-intro">
      <p>I'm Abhinav C, a Computer Science student at<br className="portrait-break"/> Government College of Engineering Kannur.</p>
      <p>I enjoy understanding how software works, breaking down complex problems and building applications that serve a purpose. I'm constantly improving my skills through hands-on development and continuous learning.</p>
    </div>
  </section>;
}
