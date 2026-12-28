const video = document.getElementById("camera");
const canvas = document.getElementById("cameraCanvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const placeholder = document.getElementById("placeholder");
const cameraStatus = document.getElementById("cameraStatus");
const cameraError = document.getElementById("cameraError");
const startButton = document.getElementById("startCamera");
const stopButton = document.getElementById("stopCamera");
const captureButton = document.getElementById("captureColor");
const preview = document.getElementById("colorPreview");
const hexValue = document.getElementById("hexValue");
const rgbValue = document.getElementById("rgbValue");
const hslValue = document.getElementById("hslValue");
const historyElement = document.getElementById("colorHistory");
const toast = document.getElementById("toast");

let stream = null;
let liveTimer = null;
let selected = { r: 168, g: 85, b: 247 };
let collection = [];
let lastSample = 0;

function rgbToHex({ r, g, b }) {
  return "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  if (h < 0) h += 360;
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function showColor(color) {
  selected = color;
  const hex = rgbToHex(color);
  const hsl = rgbToHsl(color);
  preview.style.backgroundColor = hex;
  hexValue.textContent = hex;
  rgbValue.textContent = `${color.r}, ${color.g}, ${color.b}`;
  hslValue.textContent = `${hsl.h}, ${hsl.s}%, ${hsl.l}%`;
}

function sampleAt(clientX, clientY) {
  if (!video.videoWidth || !video.videoHeight) return;
  const rect = video.getBoundingClientRect();
  const scale = Math.max(rect.width / video.videoWidth, rect.height / video.videoHeight);
  const drawnWidth = video.videoWidth * scale;
  const drawnHeight = video.videoHeight * scale;
  const offsetX = (rect.width - drawnWidth) / 2;
  const offsetY = (rect.height - drawnHeight) / 2;
  const x = Math.max(0, Math.min(video.videoWidth - 1, Math.floor((clientX - rect.left - offsetX) / scale)));
  const y = Math.max(0, Math.min(video.videoHeight - 1, Math.floor((clientY - rect.top - offsetY) / scale)));
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const pixel = ctx.getImageData(x, y, 1, 1).data;
  showColor({ r: pixel[0], g: pixel[1], b: pixel[2] });
}

function sampleCenter() {
  if (!stream || video.readyState < 2) return;
  const rect = video.getBoundingClientRect();
  sampleAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
}

async function startCamera() {
  cameraError.textContent = "";
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    cameraError.textContent = "Camera access needs a supported browser and a secure HTTPS connection (or localhost).";
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    video.srcObject = stream;
    await video.play();
    video.style.display = "block";
    placeholder.style.display = "none";
    document.querySelector(".aim-reticle").style.display = "block";
    document.getElementById("cameraTip").style.display = "block";
    cameraStatus.textContent = "CAMERA ON";
    cameraStatus.classList.add("on");
    startButton.disabled = true;
    stopButton.disabled = false;
    captureButton.disabled = false;
    liveTimer = window.setInterval(sampleCenter, 180);
  } catch (error) {
    let message = "Could not start the camera. Please allow camera permission and try again.";
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") message = "Camera permission was blocked. Allow camera access in your browser's site settings, then try again.";
    if (error.name === "NotFoundError") message = "No camera was found on this device.";
    if (error.name === "NotReadableError") message = "The camera may already be in use by another app. Close it and try again.";
    cameraError.textContent = message;
  }
}

function stopCamera() {
  if (liveTimer) window.clearInterval(liveTimer);
  liveTimer = null;
  if (stream) stream.getTracks().forEach(track => track.stop());
  stream = null;
  video.srcObject = null;
  video.style.display = "none";
  placeholder.style.display = "block";
  document.querySelector(".aim-reticle").style.display = "none";
  document.getElementById("cameraTip").style.display = "none";
  cameraStatus.textContent = "CAMERA OFF";
  cameraStatus.classList.remove("on");
  startButton.disabled = false;
  stopButton.disabled = true;
  captureButton.disabled = true;
}

function addToCollection(color = selected) {
  const hex = rgbToHex(color);
  if (collection.some(item => item.hex === hex)) {
    showToast("This color is already in your collection.");
    return;
  }
  collection.unshift({ ...color, hex });
  collection = collection.slice(0, 24);
  renderCollection();
  showToast("Color added to your collection.");
}

function renderCollection() {
  historyElement.innerHTML = "";
  if (!collection.length) {
    historyElement.innerHTML = '<div class="empty-state">Your captured colors will appear here.</div>';
    return;
  }
  collection.forEach(color => {
    const button = document.createElement("button");
    button.className = "history-item";
    button.type = "button";
    button.innerHTML = '<div class="history-swatch"></div><span class="history-code"></span><small>Click to select</small>';
    button.querySelector(".history-swatch").style.backgroundColor = color.hex;
    button.querySelector(".history-code").textContent = color.hex;
    button.addEventListener("click", () => showColor(color));
    historyElement.appendChild(button);
  });
}

function showToast(message) {
  toast.textContent = message;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => { toast.textContent = ""; }, 1800);
}

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    showToast("Copied " + value);
  } catch {
    const field = document.createElement("textarea");
    field.value = value;
    document.body.appendChild(field);
    field.select();
    document.execCommand("copy");
    field.remove();
    showToast("Copied " + value);
  }
}

function applyTheme() {
  const hex = rgbToHex(selected);
  const hsl = rgbToHsl(selected);
  const luminance = (0.2126 * selected.r + 0.7152 * selected.g + 0.0722 * selected.b) / 255;
  document.documentElement.style.setProperty("--accent", hex);
  document.documentElement.style.setProperty("--accent-rgb", `${selected.r},${selected.g},${selected.b}`);
  document.documentElement.style.setProperty("--bg", luminance > 0.68 ? "#171522" : hex);
  document.body.style.backgroundColor = luminance > 0.68 ? "#171522" : hex;
  document.body.style.color = "#fff";
  showToast("Website accent theme updated!");
}

startButton.addEventListener("click", startCamera);
stopButton.addEventListener("click", stopCamera);
captureButton.addEventListener("click", () => addToCollection());
video.addEventListener("click", event => {
  sampleAt(event.clientX, event.clientY);
  addToCollection();
});
document.getElementById("copyHex").addEventListener("click", () => copyText(rgbToHex(selected)));
document.querySelectorAll("[data-copy]").forEach(button => {
  button.addEventListener("click", () => {
    const type = button.dataset.copy;
    copyText(type === "rgb" ? `rgb(${selected.r}, ${selected.g}, ${selected.b})` : (() => {
      const hsl = rgbToHsl(selected);
      return `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
    })());
  });
});
document.getElementById("applyTheme").addEventListener("click", applyTheme);
document.getElementById("favoriteColor").addEventListener("click", event => {
  addToCollection();
  event.currentTarget.classList.add("saved");
  event.currentTarget.textContent = "♥";
});
document.getElementById("clearHistory").addEventListener("click", () => {
  collection = [];
  renderCollection();
  showToast("Collection cleared.");
});
window.addEventListener("beforeunload", stopCamera);
showColor(selected);
renderCollection();
