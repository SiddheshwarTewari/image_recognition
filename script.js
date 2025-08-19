// NeonSight AI — MobileNet V2 Classifier
// Requires: <script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs"></script>
//           <script src="https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet"></script>

// Elements
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const upload = document.getElementById('upload');
const sampleBtn = document.getElementById('sample');
const clearBtn = document.getElementById('clear');
const analyzeBtn = document.getElementById('analyze');
const statusEl = document.getElementById('status');
const progressBar = document.getElementById('progress');
const resultEl = document.getElementById('result');
const modelStatusEl = document.getElementById('model-status');

let model = null;

// Initialise canvas background
ctx.fillStyle = '#0a0f1f';
ctx.fillRect(0, 0, canvas.width, canvas.height);

// Draw image onto the square canvas
function drawImageCover(img) {
  const cw = canvas.width, ch = canvas.height;
  const iw = img.width, ih = img.height;
  const ir = iw / ih, cr = cw / ch;
  let sx, sy, sw, sh;
  if (ir > cr) {
    sh = ih; sw = ih * cr; sx = (iw - sw) / 2; sy = 0;
  } else {
    sw = iw; sh = iw / cr; sx = 0; sy = (ih - sh) / 2;
  }
  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#0a0f1f';
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
}

// Handle uploads
upload.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      drawImageCover(img);
      statusEl.textContent = 'Image loaded';
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

// Load a sample image
sampleBtn.addEventListener('click', () => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    drawImageCover(img);
    statusEl.textContent = 'Sample image loaded';
  };
  img.src = 'https://a.cdn-hotels.com/gdcs/production12/d1130/83f1c8c6-e12d-4e69-8433-c5bbc90b5ad6.jpg';
});

// Clear canvas
clearBtn.addEventListener('click', () => {
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = '#0a0f1f';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  resultEl.textContent = '';
  statusEl.textContent = 'Cleared';
});

// Analyze image
analyzeBtn.addEventListener('click', async () => {
  statusEl.textContent = 'Loading model…';
  modelStatusEl.textContent = 'Loading';
  progressBar.style.width = '20%';

  if (!model) {
    model = await mobilenet.load();
  }

  modelStatusEl.textContent = 'MobileNet V2';
  statusEl.textContent = 'Analyzing…';
  progressBar.style.width = '60%';

  // Classify
  const predictions = await model.classify(canvas);
  progressBar.style.width = '100%';

  // Display
  resultEl.textContent = predictions
    .map(p => `${p.className} — ${(p.probability * 100).toFixed(2)}%`)
    .join('\n');

  statusEl.textContent = 'Done';
});






