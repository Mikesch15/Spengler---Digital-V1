"use strict";
// ===========================================================================
// EINLAUFBLECH · FREIES PROFIL (v3.450) – gemeinsam für gerade (js/29) und konisch (js/30)
// ===========================================================================
// Neben dem bisherigen Schema (Mass A, Dachneigung, Umschläge, enges Mass A − 2) kann ein
// Einlaufblech ein FREIES Profil haben, z. B. das Einlaufblech fürs Blechdach (Schröder-Programm
// «EB Kreuzmatt»): alle Schenkel und Winkel frei, parallel gebogen, OHNE enges Mass.
//
// Modell: profil = {art:"frei", schenkel:[{laenge,winkel}], aNr, restNr}
//  - schenkel/winkel wie beim Freien Profil (js/14): winkel = Abkantung VOR dem Schenkel,
//    90 = rechter Winkel, 180 = Umschlag, Richtung über das Vorzeichen; der erste Winkel zählt nicht.
//  - aNr: der Schenkel, der «Mass A» ist. Seine Länge kommt aus Mass A (gerade) bzw. aus Mass links/
//    rechts des Stücks (konisch) – nicht aus der Tabelle.
//  - restNr: der Schenkel, der den Rest der Abwicklung aufnimmt: Rest = Abwicklung − alle übrigen.
//    Damit bleibt die Abwicklung bei jedem Stück gleich, auch wenn sich Mass A (konisch) ändert.
// Diese Datei rechnet und zeichnet nur; Speichern/Füllen bleibt in js/29 und js/30.
// ===========================================================================

// Vorlage: Einlaufblech Blechdach - so vom Anwender vorgegeben (v3.451): 10/−45, 15/−180, A/135, 35/−90, Rest/−180, 15/180.
// Schräge, Mass A, Auflage unter dem Dachblech, Umschlag zurück, Rest auf dem Dach, Umschlag oben.
const EBP_VORLAGE=Object.freeze({art:"frei",aNr:2,restNr:4,schenkel:Object.freeze([
 {laenge:10,winkel:-45},{laenge:15,winkel:-180},{laenge:0,winkel:135},{laenge:35,winkel:-90},{laenge:0,winkel:-180},{laenge:15,winkel:180}
])});
function ebpVorlage(){return JSON.parse(JSON.stringify(EBP_VORLAGE))}
function ebpIstFrei(p){return !!(p&&p.art==="frei"&&Array.isArray(p.schenkel))}
function ebpZahl(v){const n=Number(String(v==null?"":v).replace(",","."));return Number.isFinite(n)?n:0}
// Ein Profil aus gespeicherten Daten (unbekannt/kaputt -> Standard)
function ebpAusDaten(d){
 if(!ebpIstFrei(d))return {art:"standard"};
 const sch=d.schenkel.filter(s=>s&&typeof s==="object").map(s=>({laenge:ebpZahl(s.laenge),winkel:ebpZahl(s.winkel)}));
 const nr=v=>Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<sch.length?Number(v):null;
 return {art:"frei",schenkel:sch,aNr:nr(d.aNr),restNr:nr(d.restNr)};
}
// Summe der festen Schenkel (ohne A und Rest)
function ebpFestSumme(p){
 return (p.schenkel||[]).reduce((s,x,i)=>i===p.aNr||i===p.restNr?s:s+ebpZahl(x.laenge),0);
}
// Rest = Abwicklung − feste Schenkel − A
function ebpRest(p,A,abwicklung){
 if(!ebpIstFrei(p))return 0;
 return ebpZahl(abwicklung)-ebpFestSumme(p)-(p.aNr!=null?ebpZahl(A):0);
}
// Die Schenkel mit eingesetztem A und Rest (zum Zeichnen / für die Biegeanalyse)
function ebpSchenkel(p,A,abwicklung){
 if(!ebpIstFrei(p))return [];
 const r=ebpRest(p,A,abwicklung);
 return p.schenkel.map((s,i)=>({laenge:i===p.aNr?ebpZahl(A):i===p.restNr?Math.max(0,Math.round(r*10)/10):ebpZahl(s.laenge),winkel:ebpZahl(s.winkel)}));
}
function ebpSvg(p,A,abwicklung){
 if(typeof generateProfilDiagramSvg!=="function")return "";
 const s=ebpSchenkel(p,A,abwicklung);
 return s.length?generateProfilDiagramSvg(s):"";
}
// Prüfungen (Text wie in den übrigen Kontroll-Registern)
function ebpPruefungen(p,A,abwicklung){
 const m=[];
 if(!ebpIstFrei(p))return m;
 const n=(p.schenkel||[]).length;
 if(n<2)m.push({art:"fehler",text:"Das freie Profil braucht mindestens zwei Schenkel."});
 if(p.aNr==null)m.push({art:"fehler",text:"Im freien Profil ist kein Schenkel als «Mass A» markiert."});
 if(p.restNr==null)m.push({art:"fehler",text:"Im freien Profil ist kein Schenkel als «Rest» markiert – er nimmt den Rest der Abwicklung auf."});
 if(p.aNr!=null&&p.aNr===p.restNr)m.push({art:"fehler",text:"«Mass A» und «Rest» müssen verschiedene Schenkel sein."});
 if(p.restNr!=null&&p.aNr!==p.restNr){
  const r=ebpRest(p,A,abwicklung);
  if(r<0)m.push({art:"fehler",text:"Rest "+Math.round(r*10)/10+" mm – die übrigen Schenkel und Mass A sind zusammen grösser als die Abwicklung ("+ebpZahl(abwicklung)+" mm)."});
  else if(r===0)m.push({art:"warnung",text:"Der Rest-Schenkel ist 0 mm lang."});
 }
 (p.schenkel||[]).forEach((s,i)=>{if(i!==p.aNr&&i!==p.restNr&&!(ebpZahl(s.laenge)>0))m.push({art:"fehler",text:"Schenkel "+(i+1)+" hat keine Länge."})});
 return m;
}
// Auswahl Standard / Freies Profil (oben im Register Geometrie)
function ebpArtHtml(ziel,p){
 const f=ebpIstFrei(p);
 return `<div class="ebp-art" role="radiogroup" aria-label="Profil">
<label class="rechte-schalter"><input type="radio" name="ebpArt_${ziel}" data-ebp-art="standard" data-ebp-ziel="${ziel}"${f?"":" checked"}> Standard (Mass A, Dachneigung, Umschläge)</label>
<label class="rechte-schalter"><input type="radio" name="ebpArt_${ziel}" data-ebp-art="frei" data-ebp-ziel="${ziel}"${f?" checked":""}> Freies Profil (z. B. Blechdach) – parallel gebogen, ohne enges Mass</label></div>`;
}
// Tabelle der Schenkel. aText: was beim A-Schenkel steht (z. B. "= Mass A 30 mm" oder "= Mass links/rechts").
function ebpEditorHtml(ziel,p,A,abwicklung,aText){
 const r=ebpRest(p,A,abwicklung);
 const zeilen=(p.schenkel||[]).map((s,i)=>{
  const istA=i===p.aNr,istR=i===p.restNr&&!istA;
  const laenge=istA?`<span class="ra-wert ebp-wert" style="white-space:nowrap;padding:6px 8px">${esc(aText||"= Mass A")}</span>`
   :istR?`<span style="white-space:nowrap;padding:6px 8px" class="ra-wert ebp-wert${r<0?" ra-rest":""}" data-ebp-restwert="${ziel}">= Rest ${esc(String(Math.round(r*10)/10))} mm</span>`
   :`<input data-ebp-laenge="${i}" data-ebp-ziel="${ziel}" type="number" inputmode="decimal" step="0.1" style="width:76px" value="${esc(String(s.laenge===""?"":s.laenge))}">`;
  const winkel=`<input data-ebp-winkel="${i}" data-ebp-ziel="${ziel}" type="number" inputmode="decimal" step="1" style="width:64px" value="${esc(String(s.winkel))}"${i===0?' title="Erster Schenkel: nur die Lage in der Skizze"':""}>`;
  return `<tr><td>${i+1}</td><td>${laenge}</td><td>${winkel}</td>
<td class="p-mitte"><input type="radio" name="ebpA_${ziel}" data-ebp-a="${i}" data-ebp-ziel="${ziel}"${istA?" checked":""} aria-label="Schenkel ${i+1} ist Mass A"></td>
<td class="p-mitte"><input type="radio" name="ebpR_${ziel}" data-ebp-rest="${i}" data-ebp-ziel="${ziel}"${i===p.restNr?" checked":""} aria-label="Schenkel ${i+1} nimmt den Rest auf"></td>
<td class="p-mitte"><button type="button" class="red ra-weg" data-ebp-weg="${i}" data-ebp-ziel="${ziel}" title="Schenkel löschen">✕</button></td></tr>`;
 }).join("");
 return `<div class="scroll"><table class="eb-table ebp-tab" style="width:auto;min-width:0">
<thead><tr><th>Nr.</th><th>Länge (mm)</th><th>Winkel (°)</th><th>A</th><th>Rest</th><th></th></tr></thead>
<tbody>${zeilen||'<tr><td colspan="6" class="small">Noch kein Schenkel.</td></tr>'}</tbody></table></div>
<div class="bar"><button type="button" class="gray" data-ebp-plus="${ziel}">＋ Schenkel</button><button type="button" class="gray" data-ebp-vorlage="${ziel}">Vorlage Blechdach</button></div>
<div class="small" style="color:var(--muted)">Winkel = Abkantung vor dem Schenkel, wie beim Freien Profil (beim ersten Schenkel nur die Lage in der Skizze): 90 = rechter Winkel, 180 = Umschlag, das Vorzeichen gibt die Richtung. «Mass A» kommt aus ${ziel==="ebka"?"Mass links/rechts jedes Stücks":"dem Feld Mass A"}, «Rest» füllt die Abwicklung auf – sie bleibt bei jedem Stück gleich. Kein enges Mass.</div>`;
}

// ---- Bedienung (ein Handler für beide Arten) ----------------------------------------------
// js/29 und js/30 melden sich mit ebpAnmelden(ziel,{profil:()=>p, setzen:p=>..., neu:()=>..., live:()=>...}) an.
const EBP_ZIELE={};
function ebpAnmelden(ziel,api){EBP_ZIELE[ziel]=api}
function ebpApi(el){const z=el&&el.getAttribute&&el.getAttribute("data-ebp-ziel");return z&&EBP_ZIELE[z]?EBP_ZIELE[z]:null}
document.addEventListener("click",e=>{
 const t=e.target&&e.target.closest?e.target.closest("[data-ebp-plus],[data-ebp-vorlage],[data-ebp-weg]"):null;
 if(!t)return;
 const ziel=t.getAttribute("data-ebp-plus")||t.getAttribute("data-ebp-vorlage")||t.getAttribute("data-ebp-ziel");
 const api=EBP_ZIELE[ziel];if(!api)return;
 const p=api.profil();
 if(t.hasAttribute("data-ebp-plus")){p.schenkel.push({laenge:"",winkel:90})}
 else if(t.hasAttribute("data-ebp-vorlage")){api.setzen(ebpVorlage());api.neu();return}
 else{
  const i=Number(t.getAttribute("data-ebp-weg"));p.schenkel.splice(i,1);
  const fix=v=>v==null?null:(v===i?null:(v>i?v-1:v));p.aNr=fix(p.aNr);p.restNr=fix(p.restNr);
 }
 api.neu();
});
document.addEventListener("change",e=>{
 const t=e.target;if(!t||!t.hasAttribute||!t.hasAttribute("data-ebp-ziel"))return;
 const api=ebpApi(t);if(!api)return;
 if(t.hasAttribute("data-ebp-art")){
  if(t.getAttribute("data-ebp-art")==="frei"){const alt=api.profil();api.setzen(ebpIstFrei(alt)&&alt.schenkel.length?alt:(api.letztesFrei&&api.letztesFrei())||ebpVorlage())}
  else{const alt=api.profil();if(ebpIstFrei(alt)&&api.merken)api.merken(alt);api.setzen({art:"standard"})}
  api.neu();return;
 }
 const p=api.profil();
 if(t.hasAttribute("data-ebp-a")){p.aNr=Number(t.getAttribute("data-ebp-a"));if(p.restNr===p.aNr)p.restNr=null;api.neu();return}
 if(t.hasAttribute("data-ebp-rest")){p.restNr=Number(t.getAttribute("data-ebp-rest"));if(p.aNr===p.restNr)p.aNr=null;api.neu();return}
});
// Tippen: nur das Modell und die abgeleiteten Anzeigen (das Feld behält den Fokus)
document.addEventListener("input",e=>{
 const t=e.target;if(!t||!t.hasAttribute||!t.hasAttribute("data-ebp-ziel"))return;
 const api=ebpApi(t);if(!api)return;
 const p=api.profil();
 if(t.hasAttribute("data-ebp-laenge")){const i=Number(t.getAttribute("data-ebp-laenge"));p.schenkel[i].laenge=t.value===""?"":ebpZahl(t.value)}
 else if(t.hasAttribute("data-ebp-winkel")){const i=Number(t.getAttribute("data-ebp-winkel"));p.schenkel[i].winkel=ebpZahl(t.value)}
 else return;
 api.live();
});
