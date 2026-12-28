const video=document.getElementById("camera");
const canvas=document.getElementById("cameraCanvas");
const ctx=canvas.getContext("2d",{willReadFrequently:true});
const hexCode=document.getElementById("hexCode");
const captureButton=document.getElementById("captureButton");
const buttonText=document.getElementById("buttonText");
const cameraCard=document.getElementById("cameraCard");
const error=document.getElementById("error");
const hint=document.getElementById("hint");
const status=document.getElementById("status");
const mode=document.getElementById("mode");
let stream=null,scanFrame=0,lastHex="",running=false,lastUpdate=0;
function toHex(r,g,b){return "#"+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,"0")).join("").toUpperCase()}
function setColor(hex){
 if(hex===lastHex)return;
 lastHex=hex;
 document.documentElement.style.setProperty("--color",hex);
 document.body.style.backgroundColor=hex;
 hexCode.textContent=hex;
 hexCode.classList.remove("pop");
 void hexCode.offsetWidth;
 hexCode.classList.add("pop");
 document.querySelector('meta[name="theme-color"]').content=hex;
}
function scan(){
 if(!running||video.readyState<2)return;
 const now=performance.now();
 if(now-lastUpdate>110){
  const w=video.videoWidth,h=video.videoHeight;
  canvas.width=w;canvas.height=h;
  ctx.save();ctx.translate(w,0);ctx.scale(-1,1);ctx.drawImage(video,0,0,w,h);ctx.restore();
  const x=Math.floor(w/2),y=Math.floor(h/2);
  const p=ctx.getImageData(x,y,1,1).data;
  setColor(toHex(p[0],p[1],p[2]));
  lastUpdate=now;
 }
 scanFrame=requestAnimationFrame(scan);
}
async function start(){
 error.textContent="";
 if(!navigator.mediaDevices?.getUserMedia){error.textContent="Camera needs HTTPS and a supported browser. Open this site using its Netlify HTTPS link.";return}
 captureButton.disabled=true;buttonText.textContent="OPENING CAMERA...";
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}});
  video.srcObject=stream;await video.play();
  running=true;cameraCard.classList.add("active");
  captureButton.classList.add("capturing");buttonText.textContent="STOP LIVE CAPTURE";
  document.querySelector(".button-icon").textContent="Ⅱ";
  hint.textContent="Live color is changing your entire screen";
  status.textContent="LIVE COLOR DETECTION";mode.textContent="SCANNING";
  captureButton.disabled=false;
  scan();
 }catch(e){
  captureButton.disabled=false;buttonText.textContent="START LIVE CAPTURE";
  document.querySelector(".button-icon").textContent="◉";
  error.textContent=e.name==="NotAllowedError"?"Camera permission denied. Allow camera access in your browser settings.":"Camera could not start. Check that a camera is connected and not being used by another app.";
 }
}
function stop(){
 running=false;cancelAnimationFrame(scanFrame);
 if(stream)stream.getTracks().forEach(track=>track.stop());
 stream=null;video.srcObject=null;cameraCard.classList.remove("active");
 captureButton.classList.remove("capturing");buttonText.textContent="START LIVE CAPTURE";
 document.querySelector(".button-icon").textContent="◉";
 hint.textContent="Camera stopped · Tap to capture another color";
 status.textContent="COLOR YOUR WORLD";mode.textContent="PAUSED";
}
captureButton.addEventListener("click",()=>running?stop():start());
document.getElementById("closeCamera").addEventListener("click",stop);
hexCode.addEventListener("click",async()=>{
 try{await navigator.clipboard.writeText(hexCode.textContent);hint.textContent="Copied "+hexCode.textContent}
 catch{hint.textContent="Select the code to copy it"}
});
window.addEventListener("beforeunload",()=>{if(stream)stream.getTracks().forEach(track=>track.stop())});
