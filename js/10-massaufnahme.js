"use strict";
// ---- Massaufnahme (Skizze/Foto) --------------------------------
let measSelectedProjectId=null;
// Mehrere Fotos je Massaufnahme. Je Eintrag entweder "data:..." (neu
// aufgenommen) oder ein bereits gespeicherter Storage-Pfad - genau wie bei
// den Skizzen, damit beide denselben Weg gehen.
let measPhotos=[];
let measSketches=[]; // je Eintrag: "data:..." (neu/geändert) oder "https://..." (bereits gespeichert)
let sketchEditIndex=null; // null = neue Skizze anlegen, sonst Index in measSketches wird ersetzt
let currentMeasurementId=null;
let measurementsCache=[];
let fsCtx=null;

const SKETCH_W=1000,SKETCH_H=1414; // festes A4-Hochformat-Seitenverhältnis, unabhängig vom Zoom
let sketchFitScale=1,sketchZoom=1,sketchPanMode=false;

// ---- Strichstärke + Radiergummi als Knoepfe (v3.74) --------------------
// Statt eines <select> zyklisch per Knopfdruck durch die Staerken; statt
// eines "Loeschen"-Knopfs (loescht die ganze Zeichenflaeche) ein Radiergummi
// fuer einzelne Korrekturen - die Zeichenflaeche ist EIN geflachtes Canvas
// (Hintergrundfoto + Striche zusammen, kein eigener Hintergrund-Layer), das
// Radieren "malt" deshalb technisch mit Weiss statt echter Transparenz zu
// erzeugen - optisch identisch zum bisherigen Loeschen, nur lokal begrenzt.
const SKETCH_WIDTHS=[{v:2,label:"Dünn"},{v:4,label:"Mittel"},{v:8,label:"Dick"},{v:16,label:"Sehr dick"}];
let sketchWidthIndex=1; // "Mittel" (4), wie bisher der Vorgabewert im <select>
let sketchEraseMode=false;
function updateSketchWidthBtn(){
 if($("fsSketchWidthBtn"))$("fsSketchWidthBtn").textContent=SKETCH_WIDTHS[sketchWidthIndex].label;
}
function updateSketchColorSwatch(){
 if($("fsSketchColorSwatch"))$("fsSketchColorSwatch").style.background=$("fsSketchColor").value;
}
function updateSketchEraseBtn(){
 if($("fsSketchErase"))$("fsSketchErase").classList.toggle("active",sketchEraseMode);
}
if($("fsSketchColorBtn"))$("fsSketchColorBtn").onclick=()=>$("fsSketchColor").click();
if($("fsSketchColor"))$("fsSketchColor").addEventListener("input",()=>{
 updateSketchColorSwatch();
 // Eine bewusst gewaehlte Farbe heisst "jetzt zeichnen", nicht radieren.
 sketchEraseMode=false;updateSketchEraseBtn();
});
if($("fsSketchWidthBtn"))$("fsSketchWidthBtn").onclick=()=>{
 sketchWidthIndex=(sketchWidthIndex+1)%SKETCH_WIDTHS.length;
 updateSketchWidthBtn();
};
if($("fsSketchErase"))$("fsSketchErase").onclick=()=>{
 sketchEraseMode=!sketchEraseMode;
 updateSketchEraseBtn();
};
updateSketchWidthBtn();updateSketchColorSwatch();updateSketchEraseBtn();

// ---- Private Storage-Dateien anzeigen --------------------------
// Der Bucket "measurements" ist privat: ein gespeicherter Pfad lässt sich
// nicht mehr direkt als <img src> verwenden, dafür braucht es eine kurz
// gültige signierte URL. Alte, vor der Umstellung gespeicherte Werte sind
// noch vollständige "öffentliche" URLs – die werden hier erkannt und der
// reine Pfad daraus extrahiert, damit auch bestehende Fotos/Skizzen ohne
// Migration weiter funktionieren.
function measStoragePathFromValue(v){
 if(!v)return null;
 if(v.startsWith("data:"))return v;
 const marker="/object/public/measurements/";
 let i=v.indexOf(marker);
 if(i>=0)return decodeURIComponent(v.slice(i+marker.length));
 const marker2="/object/sign/measurements/";
 i=v.indexOf(marker2);
 if(i>=0)return decodeURIComponent(v.slice(i+marker2.length).split("?")[0]);
 return v; // schon ein reiner Speicherpfad
}
async function storageSignedUrl(value){
 const path=measStoragePathFromValue(value);
 if(!path)return null;
 if(path.startsWith("data:"))return path;
 const {data,error}=await sb.storage.from("measurements").createSignedUrl(path,3600);
 return (error||!data)?null:data.signedUrl;
}
// Löst alle <img data-signed-src="…"> innerhalb eines Containers auf,
// nachdem eine Liste mit Foto-/Skizzenvorschauen neu gezeichnet wurde.
function resolveSignedThumbnails(container){
 if(!container)return;
 container.querySelectorAll("img[data-signed-src]").forEach(img=>{
  storageSignedUrl(img.dataset.signedSrc).then(url=>{if(url)img.src=url});
 });
}

function measMedienStatus(){
 const box=$("fotoStatus");
 if(!box)return;
 const f=measPhotos.length;
 const n=measSketches.length;
 if(!f&&!n){
  box.innerHTML='<span style="color:#8a5312">Noch kein Foto und keine Skizze – mindestens eines von beiden ist zum Speichern nötig.</span>'+measProjektHinweis();
  return;
 }
 const teile=[];
 if(f)teile.push(f===1?"1 Foto":f+" Fotos");
 if(n)teile.push(n===1?"1 Skizze":n+" Skizzen");
 box.innerHTML='<span style="color:#1f5c39">✓ '+esc(teile.join(" · "))+' erfasst.</span>'+measProjektHinweis();
}
// Ohne Projekt laesst sich eine Massaufnahme ueberhaupt nicht speichern -
// js/16 bricht dann mit einer Meldung ab, und Fotos haetten ausserdem keinen
// gueltigen Speicherpfad (er waere "measurements/null/...", CLAUDE.md 56.7).
// Bis v3.03 erfuhr man das erst beim Druck auf Speichern, also nach dem
// Erfassen. Jetzt steht es von Anfang an da.
function measProjektHinweis(){
 const ohne=(typeof measSelectedProjectId==="undefined")||!measSelectedProjectId;
 return ohne
  ?'<br><span style="color:#8a5312">Noch kein Projekt gewählt – ohne Projekt lässt sich die Massaufnahme nicht speichern.</span>'
  :"";
}
function renderMeasPhotoGallery(){
 const box=$("measPhotoGallery");
 if(!box)return;
 box.innerHTML=measPhotos.map((src,i)=>`<div class="sketch-thumb-wrap">
<img class="sketch-thumb" data-signed-src="${esc(src)}">
<div class="sketch-thumb-actions">
<button type="button" class="gray" data-draw-photo="${i}">✏️</button>
<button type="button" class="red" data-remove-photo="${i}">✕</button>
</div>
</div>`).join("")||'<div class="small" style="color:var(--muted)">Noch kein Foto</div>';
 resolveSignedThumbnails(box);
 measMedienStatus();
}
function renderSketchGallery(){
 $("measSketchGallery").innerHTML=measSketches.map((src,i)=>`<div class="sketch-thumb-wrap">
<img class="sketch-thumb" data-signed-src="${esc(src)}">
<div class="sketch-thumb-actions">
<button type="button" class="gray" data-edit-sketch="${i}">✏️</button>
<button type="button" class="red" data-remove-sketch="${i}">✕</button>
</div>
</div>`).join("")||'<div class="small" style="color:var(--muted)">Noch keine Skizze</div>';
 resolveSignedThumbnails($("measSketchGallery"));
 measMedienStatus();
}
$("measPhotoGallery").addEventListener("click",async e=>{
 const zeichnen=e.target.closest("[data-draw-photo]");
 if(zeichnen){
  const i=Number(zeichnen.dataset.drawPhoto), src=measPhotos[i];
  if(!src)return;
  // Ein bereits gespeicherter Pfad muss vor dem Zeichnen zu einer
  // signierten URL aufgeloest werden - der Bucket ist privat.
  const url=src.startsWith("data:")?src:await storageSignedUrl(src);
  if(!url){appAlert("Das Foto konnte nicht geladen werden.");return}
  openSketchFullscreen(url);
  return;
 }
 const weg=e.target.closest("[data-remove-photo]");
 if(weg){measPhotos.splice(Number(weg.dataset.removePhoto),1);renderMeasPhotoGallery();}
});
$("measSketchGallery").addEventListener("click",e=>{
 const ed=e.target.closest("[data-edit-sketch]");
 if(ed){const i=Number(ed.dataset.editSketch);openSketchFullscreen(measSketches[i],i);return}
 const rm=e.target.closest("[data-remove-sketch]");
 if(rm){measSketches.splice(Number(rm.dataset.removeSketch),1);renderSketchGallery();}
});

function applySketchZoom(){
 const canvas=$("fsSketchCanvas");
 const scale=sketchFitScale*sketchZoom;
 canvas.style.width=(SKETCH_W*scale)+"px";
 canvas.style.height=(SKETCH_H*scale)+"px";
 $("fsZoomLabel").textContent=Math.round(sketchZoom*100)+"%";
}
function setPanMode(on){
 sketchPanMode=on;
 $("fsPanFloating").classList.toggle("active",on);
 $("fsPanFloating").textContent=on?"✋ Verschieben":"✏️ Zeichnen";
}
$("fsPanFloating").onclick=()=>setPanMode(!sketchPanMode);
$("fsZoomIn").onclick=()=>{sketchZoom=Math.min(4,+(sketchZoom+0.25).toFixed(2));applySketchZoom()};
$("fsZoomOut").onclick=()=>{sketchZoom=Math.max(0.5,+(sketchZoom-0.25).toFixed(2));applySketchZoom()};

// Verhindert, dass ein Zwei-Finger-Pinch auf der Zeichenfläche die ganze Seite zoomt
// (Sicherheitsnetz zusätzlich zu touch-action, da sich v.a. Safari nicht immer daran hält).
document.addEventListener("touchmove",e=>{
 if(!$("sketchFullscreen").hidden&&e.touches.length>1)e.preventDefault();
},{passive:false});
document.addEventListener("gesturestart",e=>{
 if(!$("sketchFullscreen").hidden)e.preventDefault();
});

let sketchDoneCallback=null;
async function openSketchFullscreen(bgSrc,editIndex,doneCallback){
 sketchEditIndex=(typeof editIndex==="number")?editIndex:null;
 sketchDoneCallback=doneCallback||null;
 const overlay=$("sketchFullscreen"),canvas=$("fsSketchCanvas"),viewport=$("sketchViewport");
 overlay.hidden=false;
 canvas.width=SKETCH_W;canvas.height=SKETCH_H;
 setPanMode(false);
 sketchEraseMode=false;updateSketchEraseBtn();
 // Vor requestAnimationFrame auflösen: ein gespeicherter Pfad/eine alte
 // URL ist im privaten Bucket erst nach dem Signieren als <img> ladbar.
 const resolvedBg=(typeof bgSrc==="string"&&bgSrc)?await storageSignedUrl(bgSrc):null;
 requestAnimationFrame(()=>{
  const vw=viewport.clientWidth-28,vh=viewport.clientHeight-28;
  sketchFitScale=Math.max(0.1,Math.min(vw/SKETCH_W,vh/SKETCH_H));
  sketchZoom=1;
  applySketchZoom();
  viewport.scrollTop=0;viewport.scrollLeft=0;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,SKETCH_W,SKETCH_H);
  ctx.lineCap="round";ctx.lineJoin="round";
  fsCtx=ctx;
  if(resolvedBg){
   const img=new Image();
   img.crossOrigin="anonymous";
   img.onload=()=>{
    const scale=Math.min(SKETCH_W/img.width,SKETCH_H/img.height);
    const w=img.width*scale,h=img.height*scale;
    ctx.drawImage(img,(SKETCH_W-w)/2,(SKETCH_H-h)/2,w,h);
   };
   img.src=resolvedBg;
  }
 });
}
(function initFsSketchDrawing(){
 const canvas=$("fsSketchCanvas"),viewport=$("sketchViewport");
 let drawing=false,lastX=0,lastY=0;
 const activePointers=new Map(); // pointerId -> {x,y} in Bildschirmkoordinaten
 let pinchStartDist=0,pinchStartZoom=1,pinchStartMid=null,pinchStartScroll=null;
 let panStart=null; // {x,y,scrollLeft,scrollTop}

 function pos(e){
  const r=canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)*(canvas.width/r.width),y:(e.clientY-r.top)*(canvas.height/r.height)};
 }
 function dist(p1,p2){return Math.hypot(p1.x-p2.x,p1.y-p2.y)}
 function mid(p1,p2){return {x:(p1.x+p2.x)/2,y:(p1.y+p2.y)/2}}

 canvas.addEventListener("pointerdown",e=>{
  canvas.setPointerCapture(e.pointerId);
  activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(activePointers.size===2){
   drawing=false;
   const pts=[...activePointers.values()];
   pinchStartDist=dist(pts[0],pts[1]);
   pinchStartZoom=sketchZoom;
   pinchStartMid=mid(pts[0],pts[1]);
   pinchStartScroll={left:viewport.scrollLeft,top:viewport.scrollTop};
   panStart=null;
  }else if(activePointers.size===1){
   if(sketchPanMode){
    panStart={x:e.clientX,y:e.clientY,scrollLeft:viewport.scrollLeft,scrollTop:viewport.scrollTop};
   }else{
    drawing=true;const p=pos(e);lastX=p.x;lastY=p.y;
   }
  }
  e.preventDefault();
 });
 canvas.addEventListener("pointermove",e=>{
  if(!activePointers.has(e.pointerId))return;
  activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(activePointers.size===2){
   const pts=[...activePointers.values()];
   const d=dist(pts[0],pts[1]);
   if(pinchStartDist>0){
    sketchZoom=Math.max(0.5,Math.min(4,+(pinchStartZoom*(d/pinchStartDist)).toFixed(3)));
    applySketchZoom();
   }
   if(pinchStartMid){
    const m=mid(pts[0],pts[1]);
    viewport.scrollLeft=pinchStartScroll.left-(m.x-pinchStartMid.x);
    viewport.scrollTop=pinchStartScroll.top-(m.y-pinchStartMid.y);
   }
   e.preventDefault();
   return;
  }
  if(panStart){
   viewport.scrollLeft=panStart.scrollLeft-(e.clientX-panStart.x);
   viewport.scrollTop=panStart.scrollTop-(e.clientY-panStart.y);
   e.preventDefault();
   return;
  }
  if(drawing&&fsCtx){
   const p=pos(e);
   fsCtx.strokeStyle=sketchEraseMode?"#ffffff":$("fsSketchColor").value;
   fsCtx.lineWidth=SKETCH_WIDTHS[sketchWidthIndex].v;
   fsCtx.beginPath();fsCtx.moveTo(lastX,lastY);fsCtx.lineTo(p.x,p.y);fsCtx.stroke();
   lastX=p.x;lastY=p.y;
   e.preventDefault();
  }
 });
 function endPointer(e){
  activePointers.delete(e.pointerId);
  drawing=false;
  panStart=null;
  pinchStartDist=0;
  pinchStartMid=null;
 }
 canvas.addEventListener("pointerup",endPointer);
 canvas.addEventListener("pointercancel",endPointer);
})();
$("fsSketchCancel").onclick=()=>{sketchDoneCallback=null;$("sketchFullscreen").hidden=true};
$("fsSketchDone").onclick=()=>{
 const dataUrl=$("fsSketchCanvas").toDataURL("image/png");
 if(sketchDoneCallback){
  const cb=sketchDoneCallback;
  sketchDoneCallback=null;
  $("sketchFullscreen").hidden=true;
  cb(dataUrl);
  return;
 }
 if(sketchEditIndex!==null&&measSketches[sketchEditIndex]!==undefined)measSketches[sketchEditIndex]=dataUrl;
 else measSketches.push(dataUrl);
 renderSketchGallery();
 $("sketchFullscreen").hidden=true;
};
$("addSketch").onclick=()=>openSketchFullscreen();

function resizeImageFile(file,maxDim,quality,format){
 format=format||"jpeg";
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>{
   const img=new Image();
   img.onload=()=>{
    let w=img.width,h=img.height;
    if(w>maxDim||h>maxDim){
     if(w>h){h=Math.round(h*maxDim/w);w=maxDim}
     else{w=Math.round(w*maxDim/h);h=maxDim}
    }
    const c=document.createElement("canvas");c.width=w;c.height=h;
    c.getContext("2d").drawImage(img,0,0,w,h);
    resolve(c.toDataURL(format==="png"?"image/png":"image/jpeg",quality));
   };
   img.onerror=()=>reject(new Error("Bild konnte nicht gelesen werden."));
   img.src=reader.result;
  };
  reader.onerror=()=>reject(new Error("Datei konnte nicht gelesen werden."));
  reader.readAsDataURL(file);
 });
}
// v3.122: derselbe Handler fuer BEIDE Felder (Kamera und Galerie). Er
// arbeitet mit e.target, nicht mit einer festen Feld-Id - welches der beiden
// Felder das Foto geliefert hat, ist ihm deshalb gleich.
fotoFelderVerdrahten("measPhotoInput",async e=>{
 const dateien=Array.from(e.target.files||[]);
 if(!dateien.length)return;
 const pq=photoQualitySettings();
 const misslungen=[];
 for(const file of dateien){
  try{ measPhotos.push(await resizeImageFile(file,pq.maxDim,pq.quality)); }
  catch(err){ misslungen.push(file.name+" ("+err.message+")"); }
 }
 // Zuruecksetzen, damit dieselbe Datei erneut gewaehlt werden kann.
 e.target.value="";
 renderMeasPhotoGallery();
 if(misslungen.length)appAlert("Nicht geladen:\n"+misslungen.join("\n"));
});

function dataUrlToBlob(dataUrl){
 const [meta,b64]=dataUrl.split(",");
 const mime=meta.match(/data:(.*);base64/)[1];
 const bin=atob(b64);
 const arr=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
 return new Blob([arr],{type:mime});
}
// "folder" ist der vollständige Ordnerpfad im Bucket (z. B.
// "measurements/<projectId>/<measurementId>/photo" oder "company-logo").
// Gibt nur noch den Speicherpfad zurück, keine öffentliche URL mehr –
// der Bucket ist privat, angezeigt wird über storageSignedUrl().
async function uploadMeasurementImage(dataUrl,folder){
 const blob=dataUrlToBlob(dataUrl);
 const ext=blob.type==="image/png"?"png":"jpg";
 const path=`${folder}/${Date.now()}_${Math.random().toString(36).slice(2,8)}.${ext}`;
 const {error}=await sb.storage.from("measurements").upload(path,blob,{contentType:blob.type,upsert:false});
 if(error)throw error;
 return path;
}

$("measProjectSearch").addEventListener("input",e=>{
 const box=$("measProjectResults");
 box.innerHTML=searchProjects(e.target.value).map(p=>projektVorschlagHtml(p,"data-pick-meas-project")).join("");
 if(box.innerHTML)positionSuggest(e.target,box);
});
$("measProjectSearch").addEventListener("focus",e=>{
 e.target.select();
 const box=$("measProjectResults");
 box.innerHTML=searchProjects(e.target.value).map(p=>projektVorschlagHtml(p,"data-pick-meas-project")).join("");
 if(box.innerHTML)positionSuggest(e.target,box);
});
function setMeasProjectField(projId){
 measSelectedProjectId=projId||null;
 const proj=allProjects.find(x=>x.id===measSelectedProjectId);
 $("measProjectSearch").value=proj?proj.name:"";
 $("measProjectSelectedLabel").textContent=proj?"":"Kein Projekt ausgewählt";
 if($("measType").value==="einlaufblech_konisch")refreshEbkRinneList();
 if($("measType").value==="einlaufblech_gerade")refreshEbRinneList();
 // Der Hinweis "zum Speichern der Bilder muss ein Projekt gewaehlt sein"
 // muss verschwinden, sobald eines gewaehlt ist.
 measMedienStatus();
}
$("measProjectResults").addEventListener("click",e=>{
 const it=e.target.closest("[data-pick-meas-project]");if(!it)return;
 setMeasProjectField(Number(it.dataset.pickMeasProject));
 $("measProjectResults").innerHTML="";
});

// ---- Marke fuer die Warteschlange (v3.04) --------------------------------
// Wird eine NEUE Massaufnahme ohne Verbindung zweimal gespeichert, darf das
// keinen zweiten Datensatz ergeben. Diese Marke bleibt, solange dasselbe
// Formular offen ist, und wird beim Anlegen/Oeffnen neu gesetzt.
let measWsMarke=null;
let measWsAbgelegt=false;
function measWsNeueMarke(){
 measWsMarke="meas-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
 measWsAbgelegt=false;
}
function measWsToken(){ if(!measWsMarke)measWsNeueMarke(); return measWsMarke }

// ---- Als Vorlage (v3.04) --------------------------------------------------
// Eine bestehende Massaufnahme wird zur Grundlage einer NEUEN. Uebernommen
// werden ausschliesslich Typ, Material und die gerechneten Masse (data);
// Bezeichnung, Notiz, Datum, Fotos und Skizzen bleiben leer.
//
// Bewusst NICHT uebernommen:
//   * das Projekt der VORLAGE - eine Vorlage ist gerade dann nuetzlich, wenn
//     dieselbe Konstruktion auf einer anderen Baustelle wiederkommt. Welches
//     Projekt die Kopie bekommt, entscheidet der Aufrufer (aus dem Cockpit
//     heraus das gerade geoeffnete) - nie stillschweigend das der Vorlage.
//   * Fotos und Skizzen - sie zeigen ein anderes Dach.
//   * Ersteller und Zeitstempel - die setzt der Trigger serverseitig.
// Es entsteht KEINE Verknuepfung zur Ursprungsaufnahme: die Kopie ist ein
// eigenstaendiger Datensatz, eine spaetere Aenderung an ihr wirkt nicht
// zurueck.
function measurementAlsVorlage(m,projektId){
 if(!m)return;
 const typ=m.type||"skizze_foto";
 newMeasurementWithType(typ);
 if($("measType").value!==typ)return;    // Modul gesperrt - nichts kopieren
 if(projektId!==undefined&&projektId!==null)setMeasProjectField(projektId);
 // Ab hier wie beim Oeffnen, nur ohne Identitaet der Vorlage.
 const kopie={id:null,type:typ,title:"",note:"",date:new Date().toISOString().slice(0,10),
   project_id:measSelectedProjectId||null,
   photo_paths:[],sketch_paths:[],photo_path:null,sketch_path:null,
   data:JSON.parse(JSON.stringify(m.data||{}))};
 measFelderAusData(kopie);
 $("measTitle").value=(m.title?m.title+" (Kopie)":"");
 // Die Fuellen-Funktionen der Module setzen ihr Register zurueck, ohne ueber
 // SetzeSchritt zu laufen - Sichtbarkeit und Titel deshalb noch einmal.
 if(typeof measMedienSichtbarkeit==="function")measMedienSichtbarkeit(typ);
 updateMeasFormTitle();
 $("measTitle").focus();
}

function newMeasurementWithType(type){
 if(modulGesperrt("meas:"+type)){appAlert("Dieses Modul ist noch in Entwicklung und steht vorerst nur Administratoren zur Verfügung.");return}
 sperreFuerEintrag("massaufnahme",null);
 isDirty=false;
 measEditReturnTo="measurementsModal";
 currentMeasurementId=null;
 currentMeasurementMeta={};
 measWsNeueMarke();
 // v3.05: eine noch nicht gespeicherte Massaufnahme hat keinen Arbeitsstatus.
 if(typeof mwStandAusZeile==="function"){mwStandAusZeile(null);renderMeasWorkflow()}
 if(typeof mtZeichnen==="function")mtZeichnen(null);   // v3.392
 // v3.15: welche Massaufnahme im Formular offen ist - daran haengt, ob in
 // ihrer Zuschnittansicht abgehakt werden kann. Eine neue hat noch keine.
 if(typeof zeFormularAuf==="function")zeFormularAuf(null);
 if(typeof verNeuLaden==="function")verNeuLaden();   // v3.09 Fassungen
 $("printMeasurementBtn").hidden=false;
 $("measType").value=type;
 showMeasTypeSection(type);
 $("measTitle").value="";
 $("measNote").value="";
 $("measDate").value=new Date().toISOString().slice(0,10);
 fotoFelderLeeren("measPhotoInput");
 measPhotos=[];
 measSketches=[];
 // v3.16: Material fuer den Regierapport - eine neue Aufnahme hat keines.
 if(typeof measRapportMaterialZuruecksetzen==="function")measRapportMaterialZuruecksetzen();
 if(typeof measStaerkeZuruecksetzen==="function")measStaerkeZuruecksetzen();
 // v3.33: Rolle oder Tafel - eine neue Aufnahme steht auf "automatisch".
 if(typeof measZuschnittFormZuruecksetzen==="function")measZuschnittFormZuruecksetzen();
 renderMeasPhotoGallery();
 // Neue Aufnahme: der Foto-/Skizzenbereich der Register-Arten startet
 // wieder zugeklappt.
 if(typeof measMedienZuruecksetzen==="function")measMedienZuruecksetzen();
 renderSketchGallery();
 $("eb_gesamtlaenge").value="";
 $("eb_massA").value="";
 $("eb_winkel").value="";
 $("eb_abwicklung").value="250";
 $("eb_montage").value="links";
 ebPieces=[];
 if(typeof ebaZuruecksetzen==="function")ebaZuruecksetzen();
 renderEbPiecesTable();
 $("eb_material").value="";
 $("foto_material").value="";
 rinneSegments=[];
 rinneDilas=[];
 $("rinne_abwicklung").value="250";
 $("rinne_material").value=String(measurementMaterialOrFallback(null).id||"");
 renderRinneResult();
 if(typeof rinneAufnahmeZuruecksetzen==="function")rinneAufnahmeZuruecksetzen();
 ebkPieces=[];
 $("ebk_abwicklung").value="250";
 $("ebk_dachneigung").value="";
 $("ebk_montage").value="links";
 $("ebk_material").value="";
 if(typeof ebkaZuruecksetzen==="function")ebkaZuruecksetzen();
 renderEbkPiecesTable();
 fpSchenkel=[];
 fpSegmente=[];
 $("fp_konisch").value="nein";
 $("fp_ansicht").value="links";
 $("fp_material").value="";
 if(typeof fpaZuruecksetzen==="function")fpaZuruecksetzen();
 renderFpSchenkelTable();
 renderFpSegmenteList();
 madSegments=[];
 madSchieber=[];
 $("mad_material").value=String(measurementMaterialOrFallback(null).id||"");
 $("mad_breite").value=310;
 $("mad_gefaelle").value=5;
 $("mad_hoeheLinks").value=50;
 $("mad_hoeheRechts").value=50;
 $("mad_umschlagLinks").value=15;
 $("mad_umschlagRechts").value=15;
 $("mad_saum").value=10;
 // Biegewinkel: Vorgabe passend zum Standard-Gefaelle von 5 Grad.
 $("mad_biegeLinks").value=95;
 $("mad_biegeRechts").value=85;
 $("mad_windexponiert").checked=false;
 $("mad_manuell").checked=false;
 if(typeof madaZuruecksetzen==="function")madaZuruecksetzen();
 renderMadResult();
 $("luk_hoehe").value="";
 $("luk_laengeOben").value="";
 $("luk_winkel").value="95";
 $("luk_achsabstand").value=lukAchsabstand;
 $("luk_hilfsriss").value=lukHilfsriss;
 $("luk_seite").value="rechts";
 $("luk_material").value="";
 renderLukResult();
 anbFormularZuruecksetzen();
 if(typeof anbaZuruecksetzen==="function")anbaZuruecksetzen();
 $("anb_material").value="";
 if(typeof zwMaterialChipSetzen==="function")zwMaterialChipSetzen("anb_material","anschlussblech");
 einfFormularZuruecksetzen();
 if(typeof einfaZuruecksetzen==="function")einfaZuruecksetzen();
 $("einf_material").value="";
 kehleFormularZuruecksetzen();
 if(typeof keaZuruecksetzen==="function")keaZuruecksetzen();
 if(typeof lukaZuruecksetzen==="function")lukaZuruecksetzen();
 if(typeof kamaZuruecksetzen==="function")kamaZuruecksetzen();
 if(typeof mdZuruecksetzen==="function")mdZuruecksetzen();   // v3.402: Metalldach war hier vergessen worden
 if(typeof arZuruecksetzen==="function")arZuruecksetzen();   // v3.413: Ablaufrohr
 if(typeof blFuellen==="function")blFuellen(null);
 if(typeof dfaZuruecksetzen==="function")dfaZuruecksetzen();
 rinneFormularZuruecksetzen();
 if(typeof rpaZuruecksetzen==="function")rpaZuruecksetzen();
 $("rp_material").value="";
 if(typeof zwMaterialChipSetzen==="function")zwMaterialChipSetzen("rp_material","rinne");
 setMeasProjectField(currentProjectId);
 $("measurementsModal").hidden=true;
 $("measurementEditModal").hidden=false;
 // Zum Schluss noch einmal: die Zuruecksetzen-Funktionen oben setzen das
 // Register ihres Moduls zurueck, ohne ueber SetzeSchritt zu laufen. Ohne
 // diese Zeile bliebe der Foto-/Skizzenbereich auf dem Stand von vorher.
 if(typeof measMedienSichtbarkeit==="function")measMedienSichtbarkeit();
 updateMeasFormTitle();
}
function updateMeasFormTitle(){
 const h2=document.querySelector("#measurementEditModal h2");
 // v2.44: Objektadresse als Haupttitel, Massaufnahme-Art direkt
 // dahinter. Modals sind im Druck ausgeblendet (css/03-druck.css), die
 // PDF-Ausgabe ist davon nicht betroffen.
 if(h2)h2.textContent=`📐 ${eintragAdresse({project_id:measSelectedProjectId},$("measTitle").value)} · ${MEAS_TYPE_LABELS[$("measType").value]||""}`;
 // Dezente Ersteller-/Bearbeiter-Anzeige, wiederverwendet dieselbe Logik
 // wie der PDF-Briefkopf (erstelltGeaendertText(), js/16-massaufnahme-
 // formular.js) - siehe CLAUDE.md 36.
 const meta=erstelltGeaendertText(currentMeasurementMeta);
 $("measMetaInfo").textContent=meta;
 $("measMetaInfo").hidden=!meta;
 updateVerlaufToggleVisibility($("measVerlaufToggle"),$("measVerlaufBody"),currentMeasurementId);
}
// Fuellt alle Fachfelder aus m.data. Herausgeloest aus openMeasurement,
// damit die Vorlagen-Kopie (measurementAlsVorlage) exakt denselben Weg geht -
// eine Wahrheit statt zweier Fuell-Logiken, die auseinanderlaufen koennen.
function measFelderAusData(m){
 const d=m.data||{};
 $("foto_material").value=findMeasurementMaterial(d.material)?.id??"";
 $("eb_gesamtlaenge").value=d.gesamtlaenge||"";
 $("eb_massA").value=d.massA||"";
 $("eb_winkel").value=d.winkel||"";
 $("eb_abwicklung").value=d.abwicklung||"250";
 $("eb_montage").value=d.montage||"links";
 $("eb_material").value=findMeasurementMaterial(d.material)?.id??"";
 ebPieces=(m.type==="einlaufblech_gerade"&&Array.isArray(d.pieces))?d.pieces.map(p=>({...p})):[];
 if(m.type==="einlaufblech_gerade"&&typeof ebaFuellen==="function")ebaFuellen(d);
 if(m.type==="einlaufblech_gerade"){renderEbPiecesTable();refreshEbRinneList();}
 rinneSegments=(m.type==="rinne_halbrund"&&Array.isArray(d.segments))?d.segments.map(s=>({...s})):[];
 rinneDilas=(m.type==="rinne_halbrund"&&Array.isArray(d.dilas))?d.dilas.map(dd=>({...dd})):[];
 $("rinne_abwicklung").value=d.rinneAbwicklung||"250";
 $("rinne_material").value=String(measurementMaterialOrFallback(d.material).id||"");
 if(m.type==="rinne_halbrund")renderRinneResult();
 if(typeof rinneAufnahmeFuellen==="function")
  if(typeof rinneAufnahmeFuellen==="function")rinneAufnahmeFuellen(m.type==="rinne_halbrund"?d:null);   // v3.449: fehlt ein Modul, oeffnen die anderen Arten trotzdem
 ebkPieces=(m.type==="einlaufblech_konisch"&&Array.isArray(d.pieces))?d.pieces.map(p=>({...p})):[];
 $("ebk_abwicklung").value=d.abwicklung||"250";
 $("ebk_dachneigung").value=d.dachneigung||"";
 $("ebk_montage").value=d.montage||"links";
 $("ebk_material").value=findMeasurementMaterial(d.material)?.id??"";
 if(m.type==="einlaufblech_konisch"&&typeof ebkaFuellen==="function")ebkaFuellen(d);
 if(m.type==="einlaufblech_konisch"){renderEbkPiecesTable();refreshEbkRinneList();}
 fpSchenkel=((m.type==="freies_profil"||m.type==="dachrandblech")&&Array.isArray(d.schenkel))?d.schenkel.map(s=>({...s})):[];
 fpSegmente=((m.type==="freies_profil"||m.type==="dachrandblech")&&Array.isArray(d.segmente))?d.segmente.map(s=>({...s,massen:(s.massen||[]).map(mm=>({...mm}))})):[];
 $("fp_konisch").value=d.konisch?"ja":"nein";
 $("fp_ansicht").value=d.ansicht||"links";
 $("fp_material").value=findMeasurementMaterial(d.material)?.id??"";
 if((m.type==="freies_profil"||m.type==="dachrandblech")&&typeof fpaFuellen==="function")fpaFuellen(d);
 if(m.type==="freies_profil"||m.type==="dachrandblech"){renderFpSchenkelTable();renderFpSegmenteList();}
 madSegments=(m.type==="mauerabdeckung"&&Array.isArray(d.segments))?d.segments.map(x=>({...x})):[];
 madSchieber=(m.type==="mauerabdeckung"&&Array.isArray(d.schieber))?d.schieber.map(x=>({...x})):[];
 if(m.type==="mauerabdeckung"){
  $("mad_material").value=String(measurementMaterialOrFallback(d.material).id||"");
  const pr=d.profil||{};
  $("mad_breite").value=pr.breite??310;
  $("mad_gefaelle").value=pr.gef??5;
  $("mad_hoeheLinks").value=pr.hL??50;
  $("mad_hoeheRechts").value=pr.hR??50;
  $("mad_umschlagLinks").value=pr.umL??15;
  $("mad_umschlagRechts").value=pr.umR??15;
  $("mad_saum").value=pr.saum??10;
  // Aeltere Massaufnahmen haben keine Biegewinkel gespeichert. Dann gilt
  // genau das frueher zwangslaeufige Ergebnis (Schenkel senkrecht).
  {const vg=madBiegeVorgabe(pr.gef??5);
   $("mad_biegeLinks").value=pr.wL??vg.links;
   $("mad_biegeRechts").value=pr.wR??vg.rechts;}
  $("mad_windexponiert").checked=!!pr.wind;
  $("mad_manuell").checked=true; // gespeicherte Schieber nicht überschreiben
  if(typeof madaFuellen==="function")madaFuellen(d);
  renderMadResult();
 }
 if(m.type==="lukarne"){
  if(typeof lukaFuellen==="function")lukaFuellen(d);
  $("luk_hoehe").value=d.hoehe??"";
  $("luk_laengeOben").value=d.laengeOben??"";
  $("luk_winkel").value=d.winkel??95;
  $("luk_achsabstand").value=d.achsabstand??lukAchsabstand;
  $("luk_hilfsriss").value=d.hilfsrissWunsch??d.hilfsriss??lukHilfsriss;
  $("luk_seite").value=d.seite==="links"?"links":"rechts";
  $("luk_material").value=findMeasurementMaterial(d.material)?.id??"";
  renderLukResult();
 }
 if(typeof anbFormularFuellen==="function")anbFormularFuellen(m.type==="anschlussblech"?d:null);   // v3.449: fehlt ein Modul, oeffnen die anderen Arten trotzdem
 if(typeof anbaFuellen==="function")anbaFuellen(m.type==="anschlussblech"?d:null);
 $("anb_material").value=(m.type==="anschlussblech"&&findMeasurementMaterial(d.material))?findMeasurementMaterial(d.material).id:"";
 if(typeof zwMaterialChipSetzen==="function")zwMaterialChipSetzen("anb_material","anschlussblech");
 if(typeof einfFormularFuellen==="function")einfFormularFuellen(m.type==="einfassung_rund"?d:null);   // v3.449: fehlt ein Modul, oeffnen die anderen Arten trotzdem
 if(typeof einfaFuellen==="function")einfaFuellen(m.type==="einfassung_rund"?d:null);
 $("einf_material").value=(m.type==="einfassung_rund"&&findMeasurementMaterial(d.material))?findMeasurementMaterial(d.material).id:"";
 if(typeof kehleFormularFuellen==="function")kehleFormularFuellen(m.type==="kehle"?d:null);   // v3.449: fehlt ein Modul, oeffnen die anderen Arten trotzdem
 if(typeof keaFuellen==="function")keaFuellen(m.type==="kehle"?d:null);
 if(typeof kamaFuellen==="function")kamaFuellen(m.type==="kamineinfassung"?d:null);
 if(typeof mdFuellen==="function")mdFuellen(m.type==="metalldach"?d:null);
 if(typeof arFuellen==="function")arFuellen(m.type==="ablaufrohr"?d:null);
 if(typeof blFuellen==="function")blFuellen(d);
 if(typeof dfaFuellen==="function")dfaFuellen(m.type==="dachfenstereinfassung"?d:null);
 if(typeof rinneFormularFuellen==="function")rinneFormularFuellen(m.type==="rinne"?d:null);   // v3.449: fehlt ein Modul, oeffnen die anderen Arten trotzdem
 if(typeof rpaFuellen==="function")rpaFuellen(m.type==="rinne"?d:null);
 $("rp_material").value=(m.type==="rinne"&&findMeasurementMaterial(d.material))?findMeasurementMaterial(d.material).id:"";
 if(typeof zwMaterialChipSetzen==="function")zwMaterialChipSetzen("rp_material","rinne");
}

function openMeasurement(m){
 sperreFuerEintrag("massaufnahme",m&&m.created_by,m&&m.bearbeiter);   // v3.392: freigegebene Personen zaehlen wie der Ersteller
 isDirty=false;
 currentMeasurementId=m.id;
 measWsNeueMarke();
 currentMeasurementMeta={created_by:m.created_by,created_at:m.created_at,updated_by:m.updated_by,updated_at:m.updated_at};
 $("printMeasurementBtn").hidden=false;
 $("measTitle").value=m.title||"";
 $("measNote").value=m.note||"";
 $("measDate").value=m.date||new Date().toISOString().slice(0,10);
 $("measType").value=m.type||"skizze_foto";
 // Zugeklappt starten; nach dem Laden der Medien (unten) wird die
 // Sichtbarkeit noch einmal gesetzt - eine Aufnahme MIT Fotos zeigt sie
 // sofort, sonst saehe es aus, als waeren sie weg.
 if(typeof measMedienZuruecksetzen==="function")measMedienZuruecksetzen();
 showMeasTypeSection($("measType").value);
 setMeasProjectField(m.project_id);
 fotoFelderLeeren("measPhotoInput");
 // Aeltere Aufnahmen haben nur photo_path - sie oeffnen mit genau diesem
 // einen Foto, es wird keines erfunden.
 measPhotos=(m.photo_paths&&m.photo_paths.length)?[...m.photo_paths]:(m.photo_path?[m.photo_path]:[]);
 renderMeasPhotoGallery();
 measSketches=(m.sketch_paths&&m.sketch_paths.length)?[...m.sketch_paths]:(m.sketch_path?[m.sketch_path]:[]);
 renderSketchGallery();
 // v3.16: aus der Spalte, NICHT aus data - eine vor v3.16 gespeicherte
 // Aufnahme hat die Spalte nicht und oeffnet mit leerer Liste.
 if(typeof measRapportMaterialFuellen==="function")measRapportMaterialFuellen(m);
 // v3.31: Die Staerke steht in einer eigenen Spalte, nicht in data.
 if(typeof measStaerkeSetzen==="function")measStaerkeSetzen(m.staerke_mm);
 // v3.33: die Wahl Rolle/Tafel steht ebenfalls in einer eigenen Spalte.
 if(typeof measZuschnittFormSetzen==="function")measZuschnittFormSetzen(m.zuschnitt_form);
 if(typeof measMedienSichtbarkeit==="function")measMedienSichtbarkeit(m.type);
 // Alle Fachfelder aus m.data fuellen - dieselbe Stelle, die auch die
 // Vorlagen-Kopie benutzt (v3.04).
 measFelderAusData(m);
 $("measurementsModal").hidden=true;
 $("measurementEditModal").hidden=false;
 // Zum Schluss noch einmal: die Fuellen-Funktionen oben setzen das Register
 // ihres Moduls zurueck, ohne ueber SetzeSchritt zu laufen. Ohne diese Zeile
 // bliebe der Foto-/Skizzenbereich auf dem Stand von vorher offen.
 if(typeof measMedienSichtbarkeit==="function")measMedienSichtbarkeit(m.type);
 // v3.05 Arbeitsstatus aus der geladenen Zeile - kein zweiter Ladevorgang.
 if(typeof mwStandAusZeile==="function"){mwStandAusZeile(m);renderMeasWorkflow()}
 if(typeof mtZeichnen==="function")mtZeichnen(m);   // v3.392
 if(typeof zeFormularAuf==="function")zeFormularAuf(m.id);
 if(typeof verNeuLaden==="function")verNeuLaden();   // v3.09 Fassungen
 updateMeasFormTitle();
}
