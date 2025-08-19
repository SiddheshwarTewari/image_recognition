// NeonSight AI — browser-side image captioning, classification, and detection
const { pipeline } = window.TRANSFORMERS;

// UI elements
const canvas = document.getElementById('canvas');
const overlay = document.getElementById('overlay');
const ctx = canvas.getContext('2d');
const octx = overlay.getContext('2d');
const upload = document.getElementById('upload');
const clearBtn = document.getElementById('clear');
const sampleBtn = document.getElementById('sample');
const analyzeBtn = document.getElementById('analyze');
const statusEl = document.getElementById('status');
const progressBar = document.getElementById('progress');
const resultEl = document.getElementById('result');
const historyEl = document.getElementById('history');
const modelStatusEl = document.getElementById('model-status');
const modeLabel = document.getElementById('mode-label');
const modelLabel = document.getElementById('model-label');
const modeChips = [...document.querySelectorAll('.chip[role="tab"]')];

const MODES = {
  caption: {
    task: 'image-to-text',
    model: 'Xenova/blip-image-captioning-base',
    label: 'BLIP base',
    present: (out) => out?.[0]?.generated_text || ''
  },
  classify: {
    task: 'image-classification',
    model: 'Xenova/vit-base-patch16-224',
    label: 'ViT base',
    present: (out) => {
      // sort high→low and show top-5 with percentages
      return (out || [])
        .sort((a,b)=> (b.score||0)-(a.score||0))
        .slice(0,5)
        .map(x => `${x.label} — ${(x.score*100).toFixed(1)}%`).join('\n');
    }
  },
  detect: {
    task: 'object-detection',
    model: 'Xenova/detr-resnet-50',
    label: 'DETR R50',
    present: (out) => {
      // draw boxes and return a summary
      drawDetections(out || []);
      const lines = (out || [])
        .sort((a,b)=> (b.score||0)-(a.score||0))
        .slice(0,6)
        .map(x => `${x.label} — ${(x.score*100).toFixed(1)}%`);
      return lines.join('\n');
    }
  }
};

let currentMode = 'caption';
let PIPES = {}; // cache of initialized pipelines
let drawing = false;

// Initialize canvas with a neutral background
ctx.fillStyle = '#0a0f1f';
ctx.fillRect(0,0,canvas.width,canvas.height);

// Mode switching
modeChips.forEach(chip => chip.addEventListener('click', () => setMode(chip.dataset.mode)));
function setMode(mode){
  if(!MODES[mode]) return;
  currentMode = mode;
  modeChips.forEach(c => c.setAttribute('aria-checked', c.dataset.mode === mode ? 'true':'false'));
  modeLabel.textContent = capitalize(mode);
  modelLabel.textContent = MODES[mode].label;
  resultEl.textContent = '';
  clearOverlay();
}

// Upload handling
upload.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = evt => {
    const img = new Image();
    img.onload = () => {
      drawImageCover(img);   // <— paint it into the canvas
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
});


// Sample image (royalty‑free placeholder)
sampleBtn.addEventListener('click', () => {
  const img = new Image();
  // A crisp 1024 photo of city street with people and cars; CC0 placeholder
  img.crossOrigin = 'anonymous';
  img.onload = () => drawImageCover(img);
  img.src = 'https://images.unsplash.com/photo-1491555103944-7c647fd857e6?w=1280&q=80&auto=format&fit=crop';
});

// Drawing support (optional: neon brush)
canvas.addEventListener('mousedown', e => { drawing = true; stroke(e); });
canvas.addEventListener('mousemove', e => drawing && stroke(e));
window.addEventListener('mouseup', () => { drawing = false; ctx.beginPath(); });

function stroke(e){
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  const y = (e.clientY - rect.top) * (canvas.height / rect.height);
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#00f0ff';
  ctx.shadowBlur = 8;
  ctx.shadowColor = '#00f0ff';
  ctx.lineTo(x,y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x,y);
}

clearBtn.addEventListener('click', () => {
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = '#0a0f1f';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  resultEl.textContent = '';
  statusEl.textContent = 'Cleared';
  clearOverlay();
});

// Analyze
analyzeBtn.addEventListener('click', async () => {
  resultEl.textContent = '';
  clearOverlay();
  const dataURL = canvas.toDataURL('image/png');

  const m = MODES[currentMode];
  setStatus('Loading model…', 'warn');
  setModelStatus('Loading');

  try {
    const pipe = await getPipeline(m.task, m.model, (p) => updateProgress(p));
    setStatus('Analyzing…', 'ok');
    setModelStatus(m.label);

    const outputs = await pipe(dataURL, { topk: 5, threshold: 0.15, progress_callback: (p) => updateProgress(p) });

    // For DETR, we also draw boxes
    if (currentMode !== 'detect') clearOverlay();

    const text = m.present(outputs);
    resultEl.textContent = text || 'No result.';
    pushHistory(capitalize(currentMode), text);
    setStatus('Done', 'ok');
    updateProgress({ progress: 1 });
  } catch (err) {
    console.error(err);
    setStatus('Error during analysis', 'err');
    resultEl.textContent = String(err?.message || err || 'Unknown error');
    setModelStatus('Error');
  }
});

// Lazy init pipelines with progress
async function getPipeline(task, model, onProgress){
  if (PIPES[model]) return PIPES[model];
  const pipe = await pipeline(task, model, { progress_callback: onProgress });
  PIPES[model] = pipe;
  return pipe;
}

// Helpers
function drawImageCover(img){
  const cw = canvas.width, ch = canvas.height;
  const iw = img.width, ih = img.height;
  const ir = iw / ih, cr = cw / ch;
  let sx, sy, sw, sh;
  if (ir > cr) { sh = ih; sw = ih * cr; sx = (iw - sw) / 2; sy = 0; }
  else { sw = iw; sh = iw / cr; sx = 0; sy = (ih - sh) / 2; }
  ctx.clearRect(0,0,cw,ch);
  ctx.fillStyle = '#0a0f1f';
  ctx.fillRect(0,0,cw,ch);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  clearOverlay();
}


function clearOverlay(){
  octx.clearRect(0,0,overlay.width,overlay.height);
}

function drawDetections(items){
  clearOverlay();
  for (const det of items){
    const [x1, y1, x2, y2] = det.box || det.bbox || [];
    if ([x1,y1,x2,y2].some(v => typeof v !== 'number')) continue;
    const w = (x2 - x1), h = (y2 - y1);
    octx.strokeStyle = 'rgba(0,240,255,0.95)';
    octx.lineWidth = 3;
    octx.strokeRect(x1, y1, w, h);

    const label = `${det.label} ${(det.score*100).toFixed(1)}%`;
    const pad = 6;
    const tw = Math.max(80, octx.measureText(label).width + pad*2);
    octx.fillStyle = 'rgba(0,240,255,0.18)';
    octx.fillRect(x1, Math.max(0,y1-22), tw, 22);
    octx.fillStyle = '#d8faff';
    octx.font = '12px JetBrains Mono, monospace';
    octx.fillText(label, x1 + pad, Math.max(12, y1-6));
  }
}

function updateProgress(evt){
  if (!evt || typeof evt.progress !== 'number') return;
  const pct = Math.max(0, Math.min(100, Math.round(evt.progress * 100)));
  progressBar.style.width = pct + '%';
}

function setStatus(text, tone=''){
  statusEl.textContent = text;
  statusEl.className = 'status mono ' + (tone || '');
}

function setModelStatus(text){
  modelStatusEl.textContent = text;
}

function pushHistory(mode, text){
  const div = document.createElement('div');
  div.textContent = `• ${mode}: ${text.split('\n')[0].slice(0,120)}`;
  historyEl.prepend(div);
}

function capitalize(s){ return s.charAt(0).toUpperCase()+s.slice(1); }




