const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const timerEl = document.getElementById("timer");
const subtitleEl = document.getElementById("subtitle");
const playBtn = document.getElementById("playBtn");
const downloadBtn = document.getElementById("downloadBtn");

const DURATION = 20.0;
let isPlaying = false;
let startTime = 0;
let spokenFlags = { line1: false, line2: false, line3: false };
let mediaRecorder = null;
let recordedChunks = [];

// Background passing traffic cars
let bgCars = [
  { x: -150, speed: 240, color: "#ffd166" }, // Yellow Danfo/Taxi
  { x: 950, speed: -210, color: "#ef476f" }  // Passing red sedan
];

// Speak Nigerian Pidgin aloud
function speakPidgin(speaker, textToSpeak, displaySub, pitch, rate) {
  subtitleEl.innerHTML = `<strong style="color:#ffeb3b">${speaker}:</strong> "${displaySub}"`;
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const msg = new SpeechSynthesisUtterance(textToSpeak);
    msg.volume = 1.0;
    msg.pitch = pitch;
    msg.rate = rate;
    window.speechSynthesis.speak(msg);
  }
}

// Draw Background, Bridge, Road & Traffic
function drawEnvironment(dt) {
  // Sky
  ctx.fillStyle = "#4aa3df";
  ctx.fillRect(0, 0, 800, 400);

  // Sun
  ctx.fillStyle = "#ffeb3b";
  ctx.beginPath();
  ctx.arc(680, 55, 16, 0, Math.PI * 2);
  ctx.fill();

  // Clouds
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(120, 85, 22, 0, Math.PI * 2);
  ctx.arc(145, 80, 26, 0, Math.PI * 2);
  ctx.arc(170, 88, 20, 0, Math.PI * 2);
  ctx.fill();

  // Bridge Wall
  ctx.fillStyle = "#e0e6ed";
  ctx.fillRect(0, 180, 800, 115);
  ctx.fillStyle = "#9aa5b1";
  ctx.fillRect(0, 180, 800, 10);

  // Bridge Windows
  ctx.fillStyle = "#4aa3df";
  for (let x = 25; x < 520; x += 50) {
    ctx.fillRect(x, 198, 25, 62);
  }

  // Streetlight
  ctx.fillStyle = "#333333";
  ctx.fillRect(580, 100, 8, 195);
  ctx.fillRect(540, 100, 48, 8);

  // Road
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(0, 300, 800, 100);

  // Curb Stripes
  ctx.fillStyle = "#111111";
  ctx.fillRect(0, 292, 800, 14);
  ctx.fillStyle = "#ffffff";
  for (let x = 40; x < 800; x += 220) {
    ctx.fillRect(x, 292, 110, 14);
  }

  // Update & Draw Passing Background Cars
  bgCars.forEach(c => {
    c.x += c.speed * dt;
    if (c.speed > 0 && c.x > 950) c.x = -180;
    if (c.speed < 0 && c.x < -180) c.x = 950;

    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, 240, 110, 35);
    ctx.fillRect(c.x + 20, 220, 70, 22);
    ctx.fillStyle = "#222";
    ctx.beginPath();
    ctx.arc(c.x + 25, 275, 13, 0, Math.PI * 2);
    ctx.arc(c.x + 85, 275, 13, 0, Math.PI * 2);
    ctx.fill();
  });

  // Checkpoint Cone
  ctx.fillStyle = "#ff6b00";
  ctx.beginPath();
  ctx.moveTo(240, 292);
  ctx.lineTo(255, 248);
  ctx.lineTo(270, 292);
  ctx.closePath();
  ctx.fill();
}

// Draw Musenze's Black SUV
function drawSUV(carX) {
  ctx.save();
  ctx.translate(carX, 175);
  ctx.fillStyle = "#1f1f1f";
  ctx.beginPath();
  ctx.moveTo(20, 65);
  ctx.lineTo(45, 25);
  ctx.lineTo(230, 25);
  ctx.lineTo(270, 65);
  ctx.lineTo(280, 115);
  ctx.lineTo(10, 115);
  ctx.closePath();
  ctx.fill();

  // Windows
  ctx.fillStyle = "#3a4750";
  ctx.fillRect(55, 34, 75, 28);
  ctx.fillRect(140, 34, 80, 28);

  // Tail light
  ctx.fillStyle = "#ff2a2a";
  ctx.fillRect(12, 68, 22, 10);

  // Wheels
  [70, 220].forEach(wx => {
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(wx, 115, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#888";
    ctx.beginPath();
    ctx.arc(wx, 115, 12, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

// Draw Police Officer
function drawOfficer(x, armAngle, isTalking, time) {
  ctx.save();
  ctx.translate(x, 115);

  // Uniform Torso
  ctx.fillStyle = "#2b2d42";
  ctx.fillRect(10, 150, 85, 135);

  // Head
  ctx.fillStyle = "#6e4f43";
  ctx.beginPath();
  ctx.arc(58, 92, 42, 0, Math.PI * 2);
  ctx.fill();

  // Police Cap
  ctx.fillStyle = "#1d1e2c";
  ctx.fillRect(12, 42, 92, 16);
  ctx.fillRect(55, 52, 62, 7);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(82, 47, 5, 0, Math.PI * 2);
  ctx.fill();

  // Eye
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(78, 78, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.arc(80, 78, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Animated Mouth
  ctx.fillStyle = "#ffffff";
  const mouthOpen = isTalking ? Math.abs(Math.sin(time * 18)) * 8 + 2 : 2;
  ctx.fillRect(70, 112, 18, mouthOpen);

  // Pointing Arm
  ctx.save();
  ctx.translate(55, 175);
  ctx.rotate(armAngle);
  ctx.fillStyle = "#2b2d42";
  ctx.fillRect(0, -14, 55, 28);
  ctx.fillStyle = "#6e4f43";
  ctx.fillRect(55, -9, 85, 18);
  ctx.restore();

  ctx.restore();
}

// Draw Musenze
function drawMusenze(x, opacity, isTalking, cuffed, time) {
  if (opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x, 125);

  // Name Tag
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(22, -16, 86, 20);
  ctx.fillStyle = "#ffeb3b";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("MUSENZE", 36, -2);

  // Red Shirt
  ctx.fillStyle = "#d90429";
  ctx.fillRect(25, 135, 90, 140);

  // Head
  ctx.fillStyle = "#a87554";
  ctx.beginPath();
  ctx.arc(68, 82, 40, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.arc(68, 65, 40, Math.PI, 0);
  ctx.fill();

  // Eyes
  ctx.fillStyle = "#fff";
  ctx.fillRect(42, 72, 12, 8);
  ctx.fillRect(72, 72, 12, 8);
  ctx.fillStyle = "#111";
  ctx.fillRect(44, 74, 5, 5);
  ctx.fillRect(74, 74, 5, 5);

  // Animated Mouth
  ctx.fillStyle = "#ffffff";
  const mouthOpen = isTalking ? Math.abs(Math.sin(time * 18)) * 8 + 2 : 2;
  ctx.fillRect(54, 105, 22, mouthOpen);

  // Handcuffs
  if (cuffed) {
    ctx.strokeStyle = "#e0e0e0";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(48, 215, 10, 0, Math.PI * 2);
    ctx.arc(72, 215, 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

// Render Loop
let lastFrameTime = performance.now();
function renderFrame(now) {
  const dt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;

  let elapsed = isPlaying ? (now - startTime) / 1000 : 0;
  if (elapsed > DURATION) elapsed = DURATION;

  timerEl.textContent = `${elapsed.toFixed(1)}s / ${DURATION.toFixed(1)}s`;

  // Timeline Positions
  let carX = elapsed < 2.2 ? 820 - (elapsed / 2.2) * 360 : 460;
  let musenzeOpacity = elapsed < 2.0 ? 0 : Math.min(1, (elapsed - 2.0) / 0.6);
  let musenzeX = elapsed < 18.0 ? 560 : 560 + ((elapsed - 18.0) / 2.0) * 60;
  let officerX = elapsed < 13.5 ? 30 : (elapsed < 15.0 ? 30 + ((elapsed - 13.5) / 1.5) * 310 : (elapsed < 18.0 ? 340 : 340 + ((elapsed - 18.0) / 2.0) * 60));
  let armAngle = elapsed < 2.4 ? 1.1 : (elapsed < 14.5 ? 0 : 0.4);
  let cuffed = elapsed >= 15.0;

  // Trigger Spoken Lines
  if (isPlaying) {
    if (elapsed >= 2.5 && !spokenFlags.line1) {
      spokenFlags.line1 = true;
      speakPidgin("Police Officer", "Oga stop there! Park well! Where you day come from this time?", "Oga stop there! Park well! Where you dey come from dis time?", 0.75, 0.95);
    }
    if (elapsed >= 7.8 && !spokenFlags.line2) {
      spokenFlags.line2 = true;
      speakPidgin("Musenze", "Officer, you no get right to ask me that kind question! Wetin I do?", "Officer, you no get right to ask me dat kind question! Wetin I do?", 1.15, 1.0);
    }
    if (elapsed >= 13.6 && !spokenFlags.line3) {
      spokenFlags.line3 = true;
      speakPidgin("Police Officer", "Oh, you day challenge law? You are under arrest! Enter back motor now!", "Oh, you dey challenge law? You are under arrest! Enter back motor now!", 0.70, 0.95);
    }
  }

  let officerTalking = isPlaying && ((elapsed >= 2.5 && elapsed <= 7.2) || (elapsed >= 13.6 && elapsed <= 19.2));
  let musenzeTalking = isPlaying && (elapsed >= 7.8 && elapsed <= 13.0);

  // Draw Layers
  drawEnvironment(dt);
  drawSUV(carX);
  drawMusenze(musenzeX, musenzeOpacity, musenzeTalking, cuffed, elapsed);
  drawOfficer(officerX, armAngle, officerTalking, elapsed);

  // Finish & Enable Download
  if (isPlaying && elapsed >= DURATION) {
    isPlaying = false;
    playBtn.disabled = false;
    playBtn.textContent = "↻ Replay & Record (20s)";
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
  }

  requestAnimationFrame(renderFrame);
}

// Start Animation + Video Recording
function startAnimation() {
  if (isPlaying) return;
  isPlaying = true;
  startTime = performance.now();
  spokenFlags = { line1: false, line2: false, line3: false };
  playBtn.disabled = true;
  playBtn.textContent = "● Recording (20s)...";
  downloadBtn.classList.add("disabled");
  subtitleEl.innerHTML = "<em>Musenze approaches the police checkpoint...</em>";

  // Start Canvas Video Recording
  recordedChunks = [];
  if (canvas.captureStream && window.MediaRecorder) {
    const stream = canvas.captureStream(30);
    mediaRecorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    mediaRecorder.ondataavailable = e => {
      if (e.data.size > 0) recordedChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunks, { type: "video/webm" });
      downloadBtn.href = URL.createObjectURL(blob);
      downloadBtn.classList.remove("disabled");
      subtitleEl.innerHTML = "<strong>Done!</strong> Tap <strong>Save to Gallery</strong> to download the video.";
    };
    mediaRecorder.start();
  }
}

// Start idle preview loop immediately
requestAnimationFrame(renderFrame);
