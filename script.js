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
let currentSubtitle = "";
let mediaRecorder = null;
let recordedChunks = [];

// Web Audio setup for downloadable sound
let audioCtx = null;
let audioDest = null;

function initAudio() {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContext();
    audioDest = audioCtx.createMediaStreamDestination();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function playCartoonSpeech(baseFreq, durationSec) {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const syllables = Math.floor(durationSec / 0.14);

  for (let i = 0; i < syllables; i++) {
    const t = now + i * 0.14;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(baseFreq + (i % 3) * 25, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    gain.connect(audioDest);
    osc.start(t);
    osc.stop(t + 0.12);
  }
}

function playWhistle() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(2600, now);
  osc.frequency.linearRampToValueAtTime(2900, now + 0.15);
  osc.frequency.linearRampToValueAtTime(2500, now + 0.35);
  gain.gain.setValueAtTime(0.01, now);
  gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  gain.connect(audioDest);
  osc.start(now);
  osc.stop(now + 0.42);
}

// Background passing traffic cars
let car1 = { x: -160, speed: 220, color: "#ffd166" };
let car2 = { x: 960, speed: -190, color: "#ef476f" };

function speakPidgin(speaker, textToSpeak, displaySub, pitch, rate, voiceFreq, talkDur) {
  currentSubtitle = `${speaker.toUpperCase()}: "${displaySub}"`;
  subtitleEl.innerHTML = `<strong style="color:#ffeb3b">${speaker}:</strong> "${displaySub}"`;

  playCartoonSpeech(voiceFreq, talkDur);

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const msg = new SpeechSynthesisUtterance(textToSpeak);
    msg.volume = 1.0;
    msg.pitch = pitch;
    msg.rate = rate;
    window.speechSynthesis.speak(msg);
  }
}

function drawTrafficCar(c, dt) {
  c.x += c.speed * dt;
  if (c.speed > 0 && c.x > 960) c.x = -180;
  if (c.speed < 0 && c.x < -180) c.x = 960;

  ctx.save();
  ctx.translate(c.x, 228);
  ctx.fillStyle = c.color;
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(0, 18, 115, 32, 6);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(22, 0, 68, 22, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#3a4750";
  ctx.fillRect(28, 4, 24, 14);
  ctx.fillRect(58, 4, 26, 14);

  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.arc(26, 50, 12, 0, Math.PI * 2);
  ctx.arc(88, 50, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnvironment(dt) {
  // Sky
  ctx.fillStyle = "#4aa3df";
  ctx.fillRect(0, 0, 800, 400);

  // Sun
  ctx.fillStyle = "#ffeb3b";
  ctx.beginPath();
  ctx.arc(680, 55, 14, 0, Math.PI * 2);
  ctx.fill();

  // Detailed Clouds
  ctx.fillStyle = "#ffffff";
  ctx.fill(new Path2D("M90,90 Q105,65 130,80 Q155,60 175,85 Q195,85 190,105 L85,105 Q75,95 90,90 Z"));
  ctx.fill(new Path2D("M430,85 Q445,65 465,75 Q485,60 500,80 Q515,80 510,95 L425,95 Q415,90 430,85 Z"));

  // Bridge Wall & Railings
  ctx.fillStyle = "#e0e6ed";
  ctx.fillRect(0, 180, 800, 115);
  ctx.fillStyle = "#9aa5b1";
  ctx.fillRect(0, 180, 800, 10);

  // Bridge Pillars
  ctx.fillStyle = "#4aa3df";
  for (let x = 20; x <= 470; x += 50) {
    ctx.fillRect(x, 195, 25, 65);
  }

  // Streetlight
  ctx.fillStyle = "#333333";
  ctx.fillRect(580, 100, 8, 195);
  ctx.fillRect(540, 100, 48, 8);

  // Passing Background Traffic (drawn BEFORE road curb & foreground characters)
  drawTrafficCar(car1, dt);
  drawTrafficCar(car2, dt);

  // Road & Curb
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(0, 300, 800, 100);
  ctx.fillStyle = "#111111";
  ctx.fillRect(0, 292, 800, 15);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(40, 292, 110, 15);
  ctx.fillRect(260, 292, 110, 15);
  ctx.fillRect(480, 292, 110, 15);

  // Checkpoint Cone
  ctx.fillStyle = "#ff6b00";
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(240, 292);
  ctx.lineTo(255, 248);
  ctx.lineTo(270, 292);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(247, 268, 16, 6);
}

function drawSUVWheel(wx) {
  ctx.fillStyle = "#111";
  ctx.strokeStyle = "#444";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(wx, 115, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#888";
  ctx.beginPath();
  ctx.arc(wx, 115, 14, 0, Math.PI * 2);
  ctx.fill();
}

function drawSUV(carX) {
  ctx.save();
  ctx.translate(carX, 175);

  // Detailed SUV Body
  ctx.fillStyle = "#1f1f1f";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 2;
  const body = new Path2D("M20,65 L45,25 L230,25 L270,65 L280,115 L10,115 Z");
  ctx.fill(body);
  ctx.stroke(body);

  // Slanted Windows
  ctx.fillStyle = "#3a4750";
  ctx.fill(new Path2D("M52,32 L130,32 L130,62 L32,62 Z"));
  ctx.fill(new Path2D("M140,32 L222,32 L252,62 L140,62 Z"));

  // Tail Light
  ctx.fillStyle = "#ff2a2a";
  ctx.beginPath();
  ctx.roundRect(12, 68, 25, 10, 3);
  ctx.fill();

  drawSUVWheel(70);
  drawSUVWheel(220);
  ctx.restore();
}

function drawOfficer(x, armAngle, isTalking, time) {
  ctx.save();
  ctx.translate(x, 115);

  // Detailed Uniform Torso
  ctx.fillStyle = "#4a4a4a";
  ctx.strokeStyle = "#222";
  ctx.lineWidth = 2;
  const torso = new Path2D("M10,150 L95,150 L110,285 L0,285 Z");
  ctx.fill(torso);
  ctx.stroke(torso);

  // Shirt Pocket & Buttons
  ctx.fillStyle = "#3d3d3d";
  ctx.fillRect(55, 185, 25, 30);
  ctx.strokeRect(55, 185, 25, 30);
  ctx.fillStyle = "#222";
  ctx.beginPath();
  ctx.arc(88, 175, 3, 0, Math.PI * 2);
  ctx.arc(88, 200, 3, 0, Math.PI * 2);
  ctx.fill();

  // Detailed Face Shape & Nose
  ctx.fillStyle = "#6e4f43";
  const face = new Path2D("M25,40 Q85,35 95,85 Q105,105 90,115 Q85,145 45,145 Q15,145 20,90 Z");
  ctx.fill(face);
  ctx.stroke(face);

  const nose = new Path2D("M92,82 Q115,88 95,102");
  ctx.fill(nose);
  ctx.stroke(nose);

  // Eyebrow
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.stroke(new Path2D("M62,65 Q78,58 92,65"));

  // Eye (with periodic blink)
  const isBlinking = (time % 3.5) > 3.35;
  ctx.save();
  ctx.translate(78, 76);
  ctx.scale(1, isBlinking ? 0.1 : 1);
  ctx.fillStyle = "#ffcccc";
  ctx.strokeStyle = "#222";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Talking Mouth
  ctx.save();
  ctx.translate(80, 121);
  const mouthScale = isTalking ? 0.4 + Math.abs(Math.sin(time * 18)) * 0.9 : 0.35;
  ctx.scale(1, mouthScale);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#222";
  ctx.lineWidth = 1.5;
  const mouth = new Path2D("M-12,-3 Q2,-6 12,-3 Q5,9 -12,-3 Z");
  ctx.fill(mouth);
  ctx.stroke(mouth);
  ctx.restore();

  // Detailed Police Cap & Visor
  ctx.fillStyle = "#333333";
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 2;
  const cap = new Path2D("M5,42 Q50,15 105,38 L95,55 L15,55 Z");
  ctx.fill(cap);
  ctx.stroke(cap);

  ctx.fillStyle = "#1a1a1a";
  ctx.fill(new Path2D("M65,50 Q105,48 118,58 Q95,65 65,55 Z"));

  // Cap Badges
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(82, 32, 4, 0, Math.PI * 2);
  ctx.arc(85, 43, 5, 0, Math.PI * 2);
  ctx.fill();

  // Pointing Arm & Hand
  ctx.save();
  ctx.translate(55, 175);
  ctx.rotate(armAngle);
  ctx.fillStyle = "#4a4a4a";
  ctx.strokeStyle = "#222";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-15, -15, 60, 32, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#6e4f43";
  ctx.beginPath();
  ctx.roundRect(40, -8, 85, 18, 6);
  ctx.fill();
  ctx.stroke();

  const hand = new Path2D("M120,-8 L160,-3 Q165,0 160,4 L130,5 L130,15 L115,15 Z");
  ctx.fill(hand);
  ctx.stroke(hand);
  ctx.restore();

  ctx.restore();
}

function drawMusenze(x, opacity, isTalking, cuffed, time) {
  if (opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x, 125);

  // Name Tag
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.beginPath();
  ctx.roundRect(25, -14, 80, 20, 4);
  ctx.fill();
  ctx.fillStyle = "#ffeb3b";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MUSENZE", 65, 0);
  ctx.textAlign = "left";

  // Detailed Red Shirt Body & Collars
  ctx.fillStyle = "#d90429";
  ctx.strokeStyle = "#222";
  ctx.lineWidth = 2;
  const shirt = new Path2D("M25,135 L115,135 L135,275 L10,275 Z");
  ctx.fill(shirt);
  ctx.stroke(shirt);

  ctx.fillStyle = "#ef233c";
  ctx.lineWidth = 1.5;
  const collarL = new Path2D("M50,135 L65,165 L40,155 Z");
  const collarR = new Path2D("M85,135 L65,165 L95,155 Z");
  ctx.fill(collarL);
  ctx.stroke(collarL);
  ctx.fill(collarR);
  ctx.stroke(collarR);

  // Folded Arm
  ctx.fillStyle = "#d90429";
  ctx.lineWidth = 2;
  const arm = new Path2D("M105,145 Q135,195 110,245 L75,235 Q95,195 85,160 Z");
  ctx.fill(arm);
  ctx.stroke(arm);

  // Handcuffs
  if (cuffed) {
    ctx.strokeStyle = "#d9d9d9";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(45, 215, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(72, 215, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(56, 215);
    ctx.lineTo(61, 215);
    ctx.stroke();
  }

  // Detailed Face & Hair
  ctx.fillStyle = "#a87554";
  ctx.strokeStyle = "#222";
  ctx.lineWidth = 2;
  const face = new Path2D("M35,30 Q95,25 100,80 Q100,135 60,135 Q25,135 28,80 Z");
  ctx.fill(face);
  ctx.stroke(face);

  ctx.fillStyle = "#111111";
  ctx.fill(new Path2D("M30,45 Q30,15 70,15 Q105,15 102,55 Q95,35 70,32 Q45,30 30,45 Z"));

  // Eyebrows
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.stroke(new Path2D("M32,58 Q45,53 55,60"));
  ctx.stroke(new Path2D("M68,60 Q80,53 92,58"));

  // Left Eye & Right Eye
  const isBlinking = ((time + 1.2) % 3.5) > 3.35;
  drawMusenzeEye(44, isBlinking);
  drawMusenzeEye(78, isBlinking);

  // Nose
  ctx.strokeStyle = "#222";
  ctx.lineWidth = 2;
  ctx.stroke(new Path2D("M56,68 L48,92 L62,95"));

  // Talking Mouth
  ctx.save();
  ctx.translate(60, 113);
  const mouthScale = isTalking ? 0.35 + Math.abs(Math.sin(time * 18)) * 0.9 : 0.25;
  ctx.scale(1, mouthScale);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#222";
  ctx.lineWidth = 1.5;
  const mouth = new Path2D("M-14,-1 Q0,-5 14,-1 Q0,11 -14,-1 Z");
  ctx.fill(mouth);
  ctx.stroke(mouth);
  ctx.restore();

  ctx.restore();
}

function drawMusenzeEye(ex, isBlinking) {
  ctx.save();
  ctx.translate(ex, 68);
  ctx.scale(1, isBlinking ? 0.1 : 1);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#222";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.arc(-2, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCanvasSubtitles() {
  if (!currentSubtitle) return;
  ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
  ctx.fillRect(30, 345, 740, 42);
  ctx.fillStyle = "#ffeb3b";
  ctx.font = "bold 15px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(currentSubtitle, 400, 371);
  ctx.textAlign = "left";
}

let lastFrameTime = performance.now();
function renderFrame(now) {
  const dt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;

  let elapsed = isPlaying ? (now - startTime) / 1000 : 0;
  if (elapsed > DURATION) elapsed = DURATION;

  timerEl.textContent = `${elapsed.toFixed(1)}s / ${DURATION.toFixed(1)}s`;

  let carX = elapsed < 2.2 ? 820 - (elapsed / 2.2) * 360 : 460;
  let musenzeOpacity = elapsed < 2.0 ? 0 : Math.min(1, (elapsed - 2.0) / 0.6);
  let musenzeX = elapsed < 18.0 ? 590 : 590 + ((elapsed - 18.0) / 2.0) * 50;
  let officerX = elapsed < 13.5 ? 20 : (elapsed < 15.0 ? 20 + ((elapsed - 13.5) / 1.5) * 350 : (elapsed < 18.0 ? 370 : 370 + ((elapsed - 18.0) / 2.0) * 50));
  let armAngle = elapsed < 2.4 ? 1.1 : (elapsed < 14.5 ? 0 : 0.45);
  let cuffed = elapsed >= 15.0;

  if (isPlaying) {
    if (elapsed >= 2.2 && !spokenFlags.line1) {
      spokenFlags.line1 = true;
      playWhistle();
      setTimeout(() => {
        speakPidgin("Police Officer", "Oga stop there! Park well! Where you day come from this time?", "Oga stop there! Park well! Where you dey come from dis time?", 0.75, 0.95, 130, 4.5);
      }, 450);
    }
    if (elapsed >= 7.8 && !spokenFlags.line2) {
      spokenFlags.line2 = true;
      speakPidgin("Musenze", "Officer, you no get right to ask me that kind question! Wetin I do?", "Officer, you no get right to ask me dat kind question! Wetin I do?", 1.15, 1.0, 220, 4.5);
    }
    if (elapsed >= 13.6 && !spokenFlags.line3) {
      spokenFlags.line3 = true;
      speakPidgin("Police Officer", "Oh, you day challenge law? You are under arrest! Enter back motor now!", "Oh, you dey challenge law? You are under arrest! Enter back motor now!", 0.70, 0.95, 125, 5.0);
    }
  }

  let officerTalking = isPlaying && ((elapsed >= 2.6 && elapsed <= 7.2) || (elapsed >= 13.6 && elapsed <= 19.0));
  let musenzeTalking = isPlaying && (elapsed >= 7.8 && elapsed <= 12.5);

  drawEnvironment(dt);
  drawSUV(carX);
  drawMusenze(musenzeX, musenzeOpacity, musenzeTalking, cuffed, elapsed);
  drawOfficer(officerX, armAngle, officerTalking, elapsed);
  drawCanvasSubtitles();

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

function startAnimation() {
  if (isPlaying) return;
  initAudio();
  isPlaying = true;
  startTime = performance.now();
  spokenFlags = { line1: false, line2: false, line3: false };
  currentSubtitle = "Musenze approaches the police checkpoint...";
  playBtn.disabled = true;
  playBtn.textContent = "● Recording (20s)...";
  downloadBtn.classList.add("disabled");
  subtitleEl.innerHTML = "<em>Musenze approaches the police checkpoint...</em>";

  recordedChunks = [];
  if (canvas.captureStream && window.MediaRecorder) {
    const canvasStream = canvas.captureStream(30);
    const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
      ...audioDest.stream.getAudioTracks()
    ]);

    mediaRecorder = new MediaRecorder(combinedStream, { mimeType: "video/webm" });
    mediaRecorder.ondataavailable = e => {
      if (e.data.size > 0) recordedChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunks, { type: "video/webm" });
      downloadBtn.href = URL.createObjectURL(blob);
      downloadBtn.classList.remove("disabled");
      subtitleEl.innerHTML = "<strong>Done!</strong> Tap <strong>Save to Gallery</strong> to download the video with audio.";
    };
    mediaRecorder.start();
  }
}

requestAnimationFrame(renderFrame);
