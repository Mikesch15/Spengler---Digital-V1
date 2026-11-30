"use strict";

/*
 * MASSAUFNAHME-FORMULAR
 *
 * Zentrale Formularlogik für die verschiedenen Massaufnahme-Arten.
 *
 * Grundprinzip:
 * - Bestehende Fachmodule liefern Berechnungen und Eingaben.
 * - Dieses Modul verbindet Formular, Datenmodell und Darstellung.
 * - Gemeinsame Daten wie Fotos/Skizzen, Regierapport-Material,
 *   Materialstärke und Zuschnittform werden zentral verarbeitet.
 *
 * Unterstützte Massaufnahme-Arten:
 * - Skizze / Foto
 * - Einlaufblech gerade
 * - Rinne halbrund
 * - Einlaufblech konisch
 * - Freies Profil
 * - Mauerabdeckung
 * - Lukarne
 * - Anschlussblech
 * - Einfassung rund
 * - Kamineinfassung
 * - Kehle
 * - Rinne
 *
 * Bestehende Fachfunktionen und Datenstrukturen nicht duplizieren.
 * Alte gespeicherte Massaufnahmen müssen weiterhin geöffnet werden können.
 */

function showMeasTypeSection(type){
 $("measTypeFoto").hidden=(type!=="skizze_foto");
 // Die Statuszeile der Skizze/Foto-Aufnahme sagt, was tatsaechlich erfasst
 // ist - auch direkt nach dem Umschalten der Art.
 if(typeof measMedienStatus==="function")measMedienStatus();
 $("measTypeEinlaufblech").hidden=(type!=="einlaufblech_gerade");
 $("measTypeRinne").hidden=(type!=="rinne_halbrund");
 $("measTypeEinlaufblechKonisch").hidden=(type!=="einlaufblech_konisch");
 $("measTypeFreiesProfil").hidden=(type!=="freies_profil"&&type!=="dachrandblech");
 $("measTypeMauerabdeckung").hidden=(type!=="mauerabdeckung");
 $("measTypeLukarne").hidden=(type!=="lukarne");
 $("measTypeMetalldach").hidden=(type!=="metalldach");
 $("measTypeAblaufrohr").hidden=(type!=="ablaufrohr");
 $("measTypeAnschlussblech").hidden=(type!=="anschlussblech");
 $("measTypeEinfassungRund").hidden=(type!=="einfassung_rund");
 $("measTypeKamin").hidden=(type!=="kamineinfassung");
 $("measTypeDachfenster").hidden=(type!=="dachfenstereinfassung");
 $("measTypeKehle").hidden=(type!=="kehle");
 $("measTypeRinneProfil").hidden=(type!=="rinne");
 if(type==="einlaufblech_gerade"&&typeof renderEinlaufblechAufnahme==="function")renderEinlaufblechAufnahme();
 if(type==="rinne_halbrund"){renderRinneResult();if(typeof renderRinneAufnahme==="function")renderRinneAufnahme();}
 if(type==="einlaufblech_konisch"&&typeof renderEinlaufblechKonischAufnahme==="function")renderEinlaufblechKonischAufnahme();
 if(type==="einlaufblech_gerade")refreshEbRinneList();
 if(type==="freies_profil"||type==="dachrandblech"){
  // v3.369: Dachrandblech ist eine Variante des Freien Profils (js/89)
  if(type==="dachrandblech"&&typeof drbAktivieren==="function")drbAktivieren();
  else if(typeof drbDeaktivieren==="function")drbDeaktivieren();
  renderFpSchenkelTable();renderFpSegmenteList();
  if(typeof renderFreiesProfilAufnahme==="function")renderFreiesProfilAufnahme();}
 if(type==="mauerabdeckung"){renderMadResult();if(typeof renderMauerabdeckungAufnahme==="function")renderMauerabdeckungAufnahme();}
 if(type==="lukarne"&&typeof renderLukarneAufnahme==="function")renderLukarneAufnahme();
 if(type==="metalldach"&&typeof renderMetalldachAufnahme==="function")renderMetalldachAufnahme();
 if(type==="ablaufrohr"&&typeof renderAblaufrohrAufnahme==="function")renderAblaufrohrAufnahme();
 if(type==="anschlussblech"){renderAnbResult();
  if(typeof renderAnschlussblechAufnahme==="function")renderAnschlussblechAufnahme();}
 if(type==="einfassung_rund"){renderEinfResult();
  if(typeof renderEinfassungAufnahme==="function")renderEinfassungAufnahme();}
 if(type==="kamineinfassung"&&typeof renderKaminAufnahme==="function")renderKaminAufnahme();
 if(type==="dachfenstereinfassung"&&typeof renderDfaAufnahme==="function")renderDfaAufnahme();
 if(type==="kehle"&&typeof renderKehleAufnahme==="function")renderKehleAufnahme();
 if(type==="rinne"){renderRinneResult();
  if(typeof renderRinneAufnahmeRegister==="function")renderRinneAufnahmeRegister();}
 measMedienSichtbarkeit(type);
}
$("measType").addEventListener("change",e=>showMeasTypeSection(e.target.value));
$("openEinlaufblechSettings").onclick=()=>{
 settingsReturnToMeasurement=true;
 $("measurementEditModal").hidden=true;
 renderSettings();
 applyCompanyName();
 applyEinlaufblechSettings();
 document.querySelectorAll(".settings-tab").forEach(b=>b.classList.toggle("active",b.dataset.settingsTab==="measurements"));
 document.querySelectorAll(".settings-tab-panel").forEach(p=>{p.hidden=(p.dataset.settingsPanel!=="measurements")});
 const sec=document.querySelector('.settings-section[data-section="einlaufblech"]');
 if(sec)sec.classList.add("open");
 $("settingsModal").hidden=false;
};

// Fotos und Skizzen gehoeren seit v2.70 zu jeder Massaufnahme-Art.
// Eine Stelle, ein Ergebnis - so kann keine Art vergessen gehen.
// ---- Fotos und Skizzen nur im letzten Register ---------------------------
// Elf Arten fuehren ueber Register durch die Erfassung. Der Foto-/Skizzen-
// bereich gehoert dort ans ENDE und ist genau dann sichtbar, wenn das
// LETZTE Register offen ist - sonst nie.
//
// Bis v3.01 hing das an einem Merker ("einmal aufgeklappt bleibt offen") und
// an einer Ausnahme fuer eine Aufnahme, die schon Fotos hat. Beides zusammen
// hat den Bereich in der Praxis in JEDEM Register gezeigt: eine gespeicherte
// Aufnahme mit Foto oeffnete offen, und nach einem einzigen "Fertig" blieb er
// bis zum Schliessen des Formulars offen. Gemessen und beides entfernt.
//
// Eine Tabelle, eine Wahrheit: die Schluesselliste der Arten MIT Registern
// wird daraus abgeleitet, damit die beiden nicht auseinanderlaufen koennen.
const MEAS_MEDIEN_LETZTES_REGISTER={
 rinne_halbrund:      ()=>raSchritt   >=RA_REGISTER.length,
 einlaufblech_gerade: ()=>ebaSchritt  >=EBA_REGISTER.length,
 einlaufblech_konisch:()=>ebkaSchritt >=EBKA_REGISTER.length,
 freies_profil:       ()=>fpaSchritt  >=fpaRegister().length,
 dachrandblech:       ()=>fpaSchritt  >=fpaRegister().length,
 mauerabdeckung:      ()=>madaSchritt >=MADA_REGISTER.length,
 kehle:               ()=>keaSchritt  >=KEA_REGISTER.length,
 lukarne:             ()=>lukaSchritt >=LUKA_REGISTER.length,
 metalldach:          ()=>mdSchritt   >=MD_REGISTER.length,
 ablaufrohr:          ()=>arSchritt   >=AR_REGISTER.length,
 kamineinfassung:     ()=>kamSchritt  >=KAM_REGISTER.length,
 dachfenstereinfassung:()=>dfaSchritt >=DFA_REGISTER.length,
 einfassung_rund:     ()=>einfaSchritt>=EINFA_REGISTER.length,
 rinne:               ()=>rpaSchritt  >=RPA_REGISTER.length,
 anschlussblech:      ()=>anbaSchritt >=ANBA_REGISTER.length
};
const MEAS_MEDIEN_AM_ENDE=Object.keys(MEAS_MEDIEN_LETZTES_REGISTER);
// v3.16: Die Liste "Material fuer den Regierapport" steht wie die Medien am
// Ende und folgt derselben Regel - zwei verschiedene Regeln fuer zwei
// benachbarte Bloecke waeren nicht nachvollziehbar.
function measAbschlussBlockSetzen(versteckt){
 const mat=$("measRapportMaterial");
 if(mat)mat.hidden=!!versteckt;
}
function measMedienSichtbarkeit(type){
 const box=$("measMedienBereich");
 if(!box)return;
 const art=type||$("measType").value;
 const letztes=MEAS_MEDIEN_LETZTES_REGISTER[art];
 // Arten ohne Register (Skizze/Foto): wie bisher immer sichtbar.
 if(!letztes){box.hidden=false;measAbschlussBlockSetzen(false);return}
 // Im Zweifel zeigen statt verstecken - ein fehlendes Modul darf die
 // Foto-Erfassung nicht unerreichbar machen.
 let amEnde=true;
 try{amEnde=!!letztes()}catch(e){console.error("Register-Stand unbekannt:",e)}
 box.hidden=!amEnde;
 measAbschlussBlockSetzen(!amEnde);
}
// Wird vom "Fertig"-Knopf jeder Register-Art gerufen. Der Bereich ist auf dem
// letzten Register ohnehin schon sichtbar; die Module scrollen danach hin und
// heben ihn kurz hervor.
function measMedienAufklappen(){measMedienSichtbarkeit()}
// Der frueher noetige Merker ist entfallen. Die Funktion bleibt, damit die
// beiden Aufrufstellen in js/10 unveraendert bleiben.
function measMedienZuruecksetzen(){}

function measMedienAusFormular(){
 // photo_path bleibt das erste Foto - damit oeffnen und drucken aeltere
 // Stellen, die nur dieses eine Feld kennen, unveraendert weiter.
 return {photo_path:measPhotos[0]||null,
         photo_paths:measPhotos.slice(),
         sketch_paths:measSketches.slice()};
}
function buildMeasurementFromForm(){
 const type=$("measType").value;
 const base={
  title:$("measTitle").value,
  note:$("measNote").value,
  date:$("measDate").value,
  type,
  project_id:measSelectedProjectId,
  // v3.16: Material fuer den Regierapport. Steht in base und gilt damit
  // fuer alle zwoelf Zweige - eine Stelle, nicht zwoelf.
  rapport_material:(typeof measRapportMaterialAusFormular==="function")?measRapportMaterialAusFormular():[],
  // v3.31: Materialstaerke. Steht wie rapport_material in base und gilt
  // damit fuer alle zwoelf Zweige - eine Stelle, nicht zwoelf.
  staerke_mm:(typeof measStaerkeGet==="function")?measStaerkeGet():null,
  // v3.33: Rolle oder Tafel. Steht ebenfalls in base - eine Stelle, nicht
  // zwoelf. null heisst "automatisch": dann entscheidet der Materialbestand.
  zuschnitt_form:(typeof measZuschnittFormGet==="function")?measZuschnittFormGet():null,
 };
 if(type==="einlaufblech_gerade"){
  const massA=Number($("eb_massA").value)||0;
  const winkel=Number($("eb_winkel").value)||0;
  const montage=$("eb_montage").value;
  const abwicklung=Number($("eb_abwicklung").value);
  const engeSeite=ebEngeSeite();
  // v3.450: freies Profil (js/111) - kein enges Mass, die Restbreite ist der Rest-Schenkel
  const frei=typeof ebaIstFrei==="function"&&ebaIstFrei();
  const massAEng=frei?massA:Math.max(0,massA-2);
  const restBreite=frei?ebaRestbreite():ebRestbreite();
  const gesamtlaenge=ebPieces.reduce((s,p)=>s+(Number(p.laenge)||0),0);
  // Superset: die acht bisherigen Felder bleiben Zeichen für Zeichen gleich,
  // die neuen kommen dazu. Eine vor v2.74 gespeicherte Aufnahme laesst sich
  // dadurch unveraendert oeffnen.
  const zusatz=(typeof ebaZusatzDaten==="function")?ebaZusatzDaten():{};
  return {...base,...measMedienAusFormular(),data:{gesamtlaenge,massA,massAEng,winkel,montage,abwicklung,engeSeite,restBreite,pieces:ebPieces,material:$("eb_material").value,...zusatz}};
 }
 if(type==="rinne_halbrund"){
  if(typeof raBruecke==="function")raBruecke();
  const segmentsWithZuschnitt=rinneSegments.map(s=>({...s,zuschnittlaenge:calcRinneSegment(s)}));
  const gesamtlaenge=rinneSegments.reduce((s,seg)=>s+(Number(seg.laenge)||0),0);
  const material=$("rinne_material").value;
  const {boundaries}=computeRinneBoundaries(rinneSegments);
  // Stückliste mitspeichern, damit ein späterer Ausdruck dieselben Zahlen
  // zeigt, auch wenn Anschluss- oder Dila-Masse zwischenzeitlich geändert werden.
  const stueckliste=berechneRinneStueckliste(rinneSegments,rinneDilas,boundaries,rinneDilaMass);
  // Die bisherigen Felder bleiben unveraendert erhalten - dadurch oeffnen
  // und drucken aeltere Datensaetze genau wie zuvor. Die Erfassung ergaenzt
  // nur zusaetzliche Felder (Verlauf mit Stutzen, Halter, Rinnenboden,
  // Normlaengen).
  const zusatz=(typeof rinneAufnahmeZusatzDaten==="function")?rinneAufnahmeZusatzDaten():{};
  return {...base,...measMedienAusFormular(),data:{rinneAbwicklung:$("rinne_abwicklung").value,material,segments:segmentsWithZuschnitt,gesamtlaenge,dilas:rinneDilas,boundaries,stueckliste,dilaMass:rinneDilaMass,...zusatz}};
 }
 if(type==="einlaufblech_konisch"){
  const abwicklung=Number($("ebk_abwicklung").value);
  const dachneigung=Number($("ebk_dachneigung").value)||0;
  const montage=$("ebk_montage").value;
  const engeSeite=ebkEngeSeite();
  const gesamtlaenge=ebkPieces.reduce((s,p)=>s+(Number(p.laenge)||0),0);
  // v3.450: freies Profil - kein enges Mass (eng = Mass)
  const ebkFreiS=typeof ebkaIstFrei==="function"&&ebkaIstFrei();
  const piecesWithEng=ebkPieces.map(p=>({...p,...(ebkFreiS?{massLinksEng:Number(p.massLinks)||0,massRechtsEng:Number(p.massRechts)||0}:calcEbkPiece(p))}));
  // Superset: die sieben bisherigen Felder bleiben Zeichen fuer Zeichen
  // gleich, die neuen kommen dazu. Eine vor v2.76 gespeicherte Aufnahme
  // laesst sich dadurch unveraendert oeffnen und drucken.
  const zusatz=(typeof ebkaZusatzDaten==="function")?ebkaZusatzDaten():{};
  return {...base,...measMedienAusFormular(),data:{abwicklung,dachneigung,montage,engeSeite,pieces:piecesWithEng,gesamtlaenge,material:$("ebk_material").value,...zusatz}};
 }
 if(type==="freies_profil"||type==="dachrandblech"){
  const konisch=$("fp_konisch").value==="ja";
  // Dieselben fuenf Felder wie bisher, dazu die abgeleiteten Werte (Flaeche,
  // Ausmass, Zuschnitt). Eine aeltere Aufnahme oeffnet unveraendert.
  const zusatz=(typeof fpaZusatzDaten==="function")?fpaZusatzDaten():{};
  return {...base,...measMedienAusFormular(),data:{schenkel:fpSchenkel,konisch,segmente:fpSegmente,ansicht:$("fp_ansicht").value,material:$("fp_material").value,...zusatz}};
 }
 if(type==="mauerabdeckung"){
  const material=$("mad_material").value;
  const {boundaries,gesamtlaenge}=computeMadBoundaries(madSegments,madGeschlossen);
  const stueckliste=berechneMadStueckliste(madSegments,madSchieber,boundaries,madBodenMass,madSchieberMass,madGehrungMass,madGeschlossen);
  // Dieselben zehn Felder wie bisher, dazu die abgeleiteten Werte (Flaeche,
  // Ausmass, Zuschnitt aus Rollenblech). Eine aeltere Aufnahme oeffnet
  // unveraendert.
  const zusatz=(typeof madaZusatzDaten==="function")?madaZusatzDaten():{};
  return {...base,...measMedienAusFormular(),data:{
   material,
   profil:madProfilMasse(),
   abwicklung:Math.round(madProfilMasse().abwicklung),
   segments:madSegments,
   schieber:madSchieber,
   boundaries,
   gesamtlaenge,
   stueckliste,
   bodenMass:madBodenMass,
   schieberMass:(typeof madaSchieberMassWert==="function"?madaSchieberMassWert():madSchieberMass),
   gehrungMass:madGehrungMass,
   ...zusatz
  }};
 }
 if(type==="lukarne"){
  // Die Eingaben kommen aus der Aufnahme (js/36) - sie enthalten zusaetzlich
  // die Zugaben DIESER Massaufnahme. Ohne das Modul faellt es auf die alten
  // Formularfelder zurueck.
  const g=berechneLukarne(typeof lukaEingaben==="function"?lukaEingaben():lukEingabenAusFeldern());
  if(!g)return {...base,...measMedienAusFormular(),data:{}};
  // Scharenliste mitspeichern: ein einmal gedrucktes PDF bleibt dadurch
  // gleich, auch wenn eine Zugabe später geändert wird.
  return {...base,...measMedienAusFormular(),data:{
   hoehe:g.H,
   laengeOben:g.L,
   winkel:g.alpha,
   achsabstand:g.p,
   hilfsrissWunsch:g.hilfsrissWunsch,
   hilfsriss:g.hilfsriss,
   seite:g.seite,
   breite:g.W,
   spitzeVersatz:g.dy,
   schraege:g.A,
   anzahl:g.anzahl,
   flaeche:g.flaeche,
   zugabeBreite:g.zugabeBreite,
   zugabeLaenge:g.zugabeLaenge,
   scharen:g.scharen,
   material:(typeof lukA==="object"&&lukA)?lukA.material:$("luk_material").value,
   ...((typeof lukaZusatzDaten==="function")?lukaZusatzDaten():{})
  }};
 }
 if(type==="anschlussblech"){
  const e=anbEingabenAusFeldern();
  const g=berechneAnschlussblech(e);
  // Ergebnis mitspeichern, damit ein gedrucktes PDF gleich bleibt.
  // Zusatzfelder ab v3.01 (Register-Aufnahme). Die Felder darueber bleiben
  // Zeichen fuer Zeichen dieselben - eine Aufnahme bis v3.00 oeffnet und
  // druckt unveraendert.
  const zusatz=(typeof anbaZusatzDaten==="function")?anbaZusatzDaten():{};
  return {...base,...measMedienAusFormular(),data:{...e,
   abwicklung:g?g.abwicklung:0,
   teile:g?g.teile:[],
   stueckliste:g?g.stuecke:[],
   flaeche:g?g.flaeche:0,
   material:$("anb_material").value,
   ...zusatz
  }};
 }
 if(type==="einfassung_rund"){
  // Seit v2.96 kommen alle Werte aus dem Register-Modul js/38. Der Payload
  // ist ein SUPERSET: die Felder des alten Formulars bleiben unveraendert
  // erhalten (mit den Werten der ersten Einfassung), damit ein Datensatz bis
  // v2.95 unveraendert oeffnet und druckt.
  if(typeof einfaDaten==="function")
   return {...base,...measMedienAusFormular(),data:einfaDaten()};
  const e=einfEingabenAusFeldern();
  const g=einfBerechnen(e);
  return {...base,...measMedienAusFormular(),data:{...e,
   abwicklung:g?g.abwicklung:0,
   breiteGesamt:g?g.breiteGesamt:null,
   anzahlBleilappen:g?g.anzahlBleilappen:null,
   material:$("einf_material").value
  }};
 }
 if(type==="metalldach"){
  // Neues Modul (v3.398): alle Werte kommen aus js/100
  return {...base,...measMedienAusFormular(),data:(typeof mdDaten==="function")?mdDaten():{}};
 }
 if(type==="ablaufrohr"){
  // Neues Modul (v3.413): alle Werte kommen aus js/103
  return {...base,...measMedienAusFormular(),data:(typeof arDaten==="function")?arDaten():{}};
 }
 if(type==="kamineinfassung"){
  // Neues Modul (v2.90): alle Werte kommen aus js/37, es gibt kein altes
  // Formular, auf das zurueckgefallen werden muesste.
  return {...base,...measMedienAusFormular(),
   data:(typeof kamaDaten==="function")?kamaDaten():{}};
 }
 if(type==="dachfenstereinfassung"){
  // Neues Modul (v3.52): alle Werte kommen aus js/66, es gibt kein altes
  // Formular, auf das zurueckgefallen werden muesste.
  return {...base,...measMedienAusFormular(),
   data:(typeof dfaDaten==="function")?dfaDaten():{}};
 }
 if(type==="kehle"){
  // Nur die drei Eingaben sind Nutzereingabe; die Excel-Resultate werden
  // mitgespeichert, damit ein spaeter gedrucktes PDF unveraendert bleibt
  // (gleiches Vorgehen wie bei Anschlussblech/Einfassung Rund).
  const e=kehleEingabenAusFeldern();
  // Ohne Firstgehrung wird nicht gerechnet - dann werden auch keine Winkel
  // gespeichert statt Platzhalter abzulegen.
  const mitGehrung=(typeof keaMitGehrung==="function")?keaMitGehrung():true;
  const g=mitGehrung?kehleBerechnen(e):{ok:false};
  const werte={};
  if(g&&g.ok)["Q","R","S","T","tanU","tanV","U","V","U90","V90","W","A","X","Y","Z","AA","AB","AC","AD","AE",
   "b","c","d","e","f","g","h","i","k","l","m","n","o","p","mitte"].forEach(k=>{werte[k]=g[k]});
  // Superset: die bisherigen Felder bleiben Zeichen fuer Zeichen gleich,
  // die neuen (Material, Abwicklung, Ausfuehrung, Segmente, Zuschnitt,
  // Flaeche, Ausmass, Rollenblech) kommen nur dazu.
  const zusatz=(typeof keaZusatzDaten==="function")?keaZusatzDaten():{};
  return {...base,...measMedienAusFormular(),data:{
   nh:e.nh===""?null:Number(e.nh),
   nl:e.nl===""?null:Number(e.nl),
   gl:e.gl===""?null:Number(e.gl),
   ...werte,
   ...zusatz
  }};
 }
 if(type==="rinne"){
  // Profil und Ansetztypen werden als Momentaufnahme mitgespeichert.
  // Eine spaetere Aenderung der Vorgaben veraendert dadurch gespeicherte
  // Rinnenstuecke nicht rueckwirkend.
  const w=rinneWerte(rinneAktiveWerte());
  const anzahl=rinneVariable(w.profil).length;
  const z=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
  const seite=q=>{const l=[];for(let i=0;i<anzahl;i++)l.push(z(Array.isArray(q)?q[i]:undefined));return l};
  const stuecke=rinneStuecke.map(st=>{
   const g=rinneStueckRechnen(st,w);
   return {
    links:seite(st.links),rechts:seite(st.rechts),
    laenge:z(st.laenge),ansetzL:st.ansetzL,ansetzR:st.ansetzR,
    abwicklungLinks:g.abwicklungLinks,abwicklungRechts:g.abwicklungRechts,
    zuschnitt:g.zuschnitt
   };
  });
  // Zusatzfelder ab v3.00 (Register-Aufnahme). Die Felder darueber bleiben
  // Zeichen fuer Zeichen dieselben - eine Aufnahme bis v2.99 oeffnet und
  // druckt unveraendert.
  const zusatz=(typeof rpaZusatzDaten==="function")?rpaZusatzDaten():{};
  return {...base,...measMedienAusFormular(),data:{
   profil:w.profil,ansetz:w.ansetz,
   fixSumme:rinneFixSumme(w.profil),
   varMasse:rinneVariable(w.profil).map(v=>({buchstabe:v.buchstabe,name:v.name})),
   stuecke,
   material:$("rp_material")?$("rp_material").value:"",
   ...zusatz
  }};
 }
 return {...base,...measMedienAusFormular(),data:{material:$("foto_material")?$("foto_material").value:""}};
}
$("printMeasurementBtn").onclick=()=>printMeasurement(Object.assign(buildMeasurementFromForm(),currentMeasurementMeta));
$("cancelMeasurement").onclick=()=>{
 $("measurementEditModal").hidden=true;
 measEditZurueck();   // zentrale Rueckkehr, siehe js/24-projekt-cockpit.js
 isDirty=false;
};

$("saveMeasurement").onclick=async()=>{
 const title=$("measTitle").value.trim();
 const type=$("measType").value;
 if(!title){appAlert("Bitte eine Bezeichnung eingeben.");return}
 if(!measSelectedProjectId){appAlert("Bitte zuerst ein Projekt auswählen. Eine Massaufnahme kann nur einem Projekt zugeordnet gespeichert werden.");return}
 if(type==="skizze_foto"&&!measPhotos.length&&measSketches.length===0){appAlert("Bitte ein Foto aufnehmen oder mindestens eine Skizze zeichnen.");return}
 if(type==="einlaufblech_gerade"){
  if(!ebPieces.length||!ebPieces.some(p=>Number(p.laenge)>0)){appAlert("Bitte mindestens ein Stück mit einer gültigen Länge erfassen.");return}
  if(!Number($("eb_massA").value)||Number($("eb_massA").value)<=0){appAlert("Bitte Mass A eingeben (Pflichtfeld).");return}
  const ebFrei=typeof ebaIstFrei==="function"&&ebaIstFrei();
  if(!ebFrei&&($("eb_winkel").value===""||$("eb_winkel").value===null)){appAlert("Bitte Dachneigung / Winkel eingeben (Pflichtfeld).");return}
  if(ebFrei){const f=ebpPruefungen(ebA.profil,ebA.massA,ebA.abwicklung).filter(x=>x.art==="fehler");if(f.length){appAlert(f[0].text);return}}
 }
 if(type==="rinne_halbrund"){
  if(typeof raBruecke==="function")raBruecke();
  if(!rinneSegments.length||!rinneSegments.some(s=>Number(s.laenge)>0)){
   appAlert("Bitte mindestens einen Rinnenabschnitt mit einer gültigen Länge eingeben.");return}
 }
 if(type==="einlaufblech_konisch"){
  if(!ebkPieces.length||!ebkPieces.some(p=>Number(p.laenge)>0)){appAlert("Bitte mindestens ein Stück mit einer gültigen Länge erfassen.");return}
  const ebkFrei=typeof ebkaIstFrei==="function"&&ebkaIstFrei();
  if(!ebkFrei&&($("ebk_dachneigung").value===""||$("ebk_dachneigung").value===null)){appAlert("Bitte Dachneigung / Winkel eingeben (Pflichtfeld).");return}
  if(ebkFrei){const f=ebkaProfilFehler();if(f){appAlert(f);return}}
  if(ebkPieces.some(p=>!Number(p.massLinks)||!Number(p.massRechts))){appAlert("Bitte bei jedem Stück Mass links und Mass rechts eingeben (Pflichtfelder).");return}
 }
 if(type==="freies_profil"||type==="dachrandblech"){
  if(type==="dachrandblech"&&typeof drbSync==="function")drbSync();
  if(!fpSchenkel.length){appAlert("Bitte mindestens einen Schenkel im Profil erfassen.");return}
  if(!fpSegmente.length){appAlert(type==="dachrandblech"?"Bitte im Grundriss mindestens eine Kante mit Länge erfassen – daraus entstehen die Stücke.":"Bitte mindestens ein Segment erfassen.");return}
 }
 if(type==="mauerabdeckung"){
  if(!madSegments.length){appAlert("Bitte mindestens ein Segment erfassen.");return}
  if(madSegments.some(s=>!Number(s.laenge))){appAlert("Bitte bei jedem Segment eine Länge eingeben.");return}
 }
 if(type==="lukarne"){
  if(!berechneLukarne(typeof lukaEingaben==="function"?lukaEingaben():lukEingabenAusFeldern())){appAlert("Bitte Höhe, obere Länge, Winkel und Achsabstand eingeben. Der obere Innenwinkel muss zwischen 90° und 180° liegen.");return}
 }
 if(type==="anschlussblech"){
  const e=anbEingabenAusFeldern();
  if(!(Number(e.a)>0)){appAlert("Bitte mindestens das Mass a eingeben.");return}
 }
 if(type==="einfassung_rund"){
  // Die Kontrolle des Moduls ist die eine Wahrheit - was dort ein Fehler ist,
  // blockiert auch das Speichern.
  if(typeof einfaPruefungen==="function"){
   const f=einfaPruefungen().filter(x=>x.art==="fehler");
   if(f.length){appAlert(f.map(x=>x.text).join("\n"));return}
  }else{
   const e=einfEingabenAusFeldern();
   if(!(Number(e.durchmesser)>0)){appAlert("Bitte den Rohrdurchmesser eingeben.");return}
   if(!(Number(e.a)>0)||!(Number(e.c)>0)){appAlert("Bitte mindestens die Masse a und c eingeben.");return}
  }
 }
 if(type==="metalldach"&&typeof mdaPruefungen==="function"){
  const f=mdaPruefungen().filter(x=>x.art==="fehler");
  if(f.length){appAlert(f.map(x=>x.text).join("\n"));return}
 }
 if(type==="ablaufrohr"&&typeof arPruefungen==="function"){
  const f=arPruefungen().filter(x=>x.art==="fehler");
  if(f.length){appAlert(f.map(x=>x.text).join("\n"));return}
 }
 if(type==="kamineinfassung"){
  // Die Kontrolle des Moduls ist die eine Wahrheit - was dort ein Fehler
  // ist, blockiert auch das Speichern.
  if(typeof kamaPruefungen==="function"){
   const f=kamaPruefungen().filter(x=>x.art==="fehler");
   if(f.length){appAlert(f.map(x=>x.text).join("\n"));return}
  }
 }
 if(type==="dachfenstereinfassung"){
  if(typeof dfaPruefungen==="function"){
   const f=dfaPruefungen().filter(x=>x.art==="fehler");
   if(f.length){appAlert(f.map(x=>x.text).join("\n"));return}
  }
 }
 if(type==="kehle"){
  // Ohne Firstgehrung wird gar nicht gerechnet - dann darf das Speichern
  // auch keine Neigungen verlangen.
  const mitGehrung=(typeof keaMitGehrung==="function")?keaMitGehrung():true;
  if(mitGehrung){
   const g=kehleBerechnen(kehleEingabenAusFeldern());
   if(!g.ok){appAlert(g.fehler.join("\n"));return}
  }
  if(typeof kehleA==="object"&&kehleA){
   if(!kehleA.material){appAlert("Bitte ein Material wählen.");return}
   if(!(kehleA.segmente||[]).length){appAlert("Bitte mindestens ein Segment erfassen.");return}
  }
 }
 if(type==="rinne"){
  if(!rinneProfil.length){appAlert("Bitte zuerst das Rinnenprofil festlegen (mindestens ein Segment).");return}
  if(!rinneStuecke.length){appAlert("Bitte mindestens ein Rinnenstück erfassen.");return}
  if(!rinneStuecke.some(st=>Number(st.laenge)>0)){appAlert("Bitte bei mindestens einem Rinnenstück eine Länge M/M eingeben.");return}
 }
 // Ohne Verbindung: in die Warteschlange statt einer Absage (v3.04).
 // Erst hier - alle fachlichen Pruefungen sind bestanden, es wird also nichts
 // Unvollstaendiges eingereiht.
 if(wsIstOffline()){
  const form=buildMeasurementFromForm();
  const r=await wsEinreihen({
   tabelle:"measurements",
   zielId:currentMeasurementId||null,
   // Zweimal speichern soll denselben Eintrag ersetzen, nicht einen zweiten
   // Datensatz anlegen. measWsToken merkt sich das Formular.
   schluessel:measWsToken(),
   standVorher:currentMeasurementMeta?currentMeasurementMeta.updated_at:null,
   titel:`${MEAS_TYPE_LABELS[type]||type} · ${title}`,
   payload:{project_id:measSelectedProjectId||null,type,title,
     note:$("measNote").value,
     date:$("measDate").value||new Date().toISOString().slice(0,10),
     data:(typeof blMitZuschnitt==="function"?blMitZuschnitt:((a,d)=>d))(type,(typeof efMitStand==="function")?efMitStand(type,form.data):(form.data||{})),
     // v3.16: auch offline mitgeben - sonst waere die Materialliste nach
     // der Uebertragung weg.
     rapport_material:form.rapport_material||[],
     // v3.31: auch offline mitgeben - sonst waere die Staerke nach der
     // Uebertragung weg.
     staerke_mm:form.staerke_mm===undefined?null:form.staerke_mm,
     // v3.33: auch offline mitgeben - sonst waere die Wahl Rolle/Tafel nach
     // der Uebertragung weg.
     zuschnitt_form:form.zuschnitt_form===undefined?null:form.zuschnitt_form},
   // Fotos und Skizzen reisen als data:-URLs mit und werden erst beim
   // Senden hochgeladen - offline gibt es weder Zeilen-ID noch Storage.
   bilder:{photo_paths:measPhotos.slice(),sketch_paths:measSketches.slice()}
  });
  if(!r.ok){
   appAlert("Keine Verbindung – und diese Massaufnahme lässt sich auf diesem Gerät auch nicht "
    +"zwischenspeichern ("+(r.grund||"unbekannter Grund")+").\n\nDie Eingaben bleiben im "
    +"Formular stehen. Bitte speichern, sobald wieder eine Verbindung besteht.");
   return;
  }
  measWsAbgelegt=true;
  appAlert("Keine Verbindung.\n\nDie Massaufnahme wartet jetzt auf diesem Gerät und wird "
   +"übertragen, sobald wieder eine Verbindung besteht. Bis dahin ist sie NICHT in der "
   +"Datenbank – bitte das Gerät nicht zurücksetzen.");
  $("measurementEditModal").hidden=true;
  await measEditZurueck();
  isDirty=false;
  return;
 }
 $("saveMeasurement").disabled=true;
 let platzhalterId=null; // falls hier eine Zeile nur für die Ordner-ID angelegt wird
 try{
  const form=buildMeasurementFromForm();
  const warNeu=!currentMeasurementId;
  let workingId=currentMeasurementId;
  let photoUrls=measPhotos.slice(),sketchUrls=measSketches.slice();
  {
   // Fotos/Skizzen sollen eindeutig unter measurements/<projectId>/<measurementId>/…
   // abgelegt werden – bei einer neuen Massaufnahme gibt es diese ID aber
   // erst nach dem ersten Speichern. Deshalb bei neuen Foto-/Skizzen-Uploads
   // zuerst eine Platzhalterzeile anlegen, um die echte ID zu bekommen.
   const hatNeueDateien=measPhotos.some(s=>s.startsWith("data:"))||measSketches.some(s=>s.startsWith("data:"));
   if(!workingId&&hatNeueDateien){
    const {data:neu,error:eNeu}=await sb.from("measurements").insert({
     project_id:measSelectedProjectId||null,type,title,note:$("measNote").value,
     date:$("measDate").value||new Date().toISOString().slice(0,10),
     data:form.data||{},
     created_by:currentProfile?currentProfile.id:null,created_at:new Date().toISOString()
    }).select().maybeSingle();
    if(eNeu)throw eNeu;
    workingId=neu.id;
    platzhalterId=neu.id;
   }
   const ordner=`measurements/${measSelectedProjectId}/${workingId}`;
   photoUrls=[];
   for(const f of measPhotos){
    photoUrls.push(f.startsWith("data:")?await uploadMeasurementImage(f,`${ordner}/photo`):f);
   }
   sketchUrls=[];
   for(const s of measSketches){
    sketchUrls.push(s.startsWith("data:")?await uploadMeasurementImage(s,`${ordner}/sketches`):s);
   }
  }
  const jetzt=new Date().toISOString();
  const payload={
   project_id:measSelectedProjectId||null,
   type,
   title,
   note:$("measNote").value,
   date:$("measDate").value||new Date().toISOString().slice(0,10),
   photo_path:photoUrls[0]||null,
   photo_paths:photoUrls,
   sketch_path:sketchUrls[0]||null,
   sketch_paths:sketchUrls,
   data:(typeof blMitZuschnitt==="function"?blMitZuschnitt:((a,d)=>d))(type,(typeof efMitStand==="function")?efMitStand(type,form.data):(form.data||{})),   // v3.395: Einstellungs-Stand fuers Ruestblatt; v3.402: Bleilappen-Zuschnitt
   // v3.16: Material fuer den Regierapport. Der Speicher-Payload wird hier
   // ausdruecklich aufgebaut - ohne diese Zeile ginge die Liste beim
   // Speichern verloren, obwohl sie im Formular steht.
   rapport_material:form.rapport_material||[],
   // v3.31: Der Speicher-Payload wird hier ausdruecklich aufgebaut - ohne
   // diese Zeile ginge die Staerke beim Speichern verloren, obwohl sie im
   // Formular steht.
   staerke_mm:form.staerke_mm===undefined?null:form.staerke_mm,
   // v3.33: Der Speicher-Payload wird hier ausdruecklich aufgebaut - ohne
   // diese Zeile ginge die Wahl Rolle/Tafel beim Speichern verloren.
   zuschnitt_form:form.zuschnitt_form===undefined?null:form.zuschnitt_form,
   updated_by:currentProfile?currentProfile.id:null,
   updated_at:jetzt
  };
  // v3.279: Was ist VOR diesem Speichern in der Datenbank abgelegt? Daraus ergibt
  // sich nach dem Speichern, welche Bilder ersetzt oder entfernt wurden (siehe
  // measBilderAufraeumen). Gelesen wird die Zeile selbst, nicht der Zustand des
  // Formulars: nur sie sagt, was wirklich im Speicher haengt.
  const bilderVorher=workingId&&!warNeu?await measBilderGespeichert(workingId):[];
  // v3.06: Der Workflow-Trigger kann beim Speichern die Freigabe verfallen
  // lassen. Das steht nur in der zurueckgelesenen Zeile - deshalb .select().
  const {data:gespeichert,error}=workingId
   ?await sb.from("measurements").update(payload).eq("id",workingId).select("id,workflow_status,freigabe_verfallen")
   :await sb.from("measurements").insert({...payload,created_by:currentProfile?currentProfile.id:null,created_at:jetzt}).select("id,workflow_status,freigabe_verfallen");
  if(error)throw error;
  // v3.279: erst NACH dem erfolgreichen Speichern - ein gescheiterter Versuch
  // darf nie eine Datei kosten, auf die die gespeicherte Zeile noch zeigt.
  await measBilderAufraeumen(workingId,measSelectedProjectId,bilderVorher,photoUrls.concat(sketchUrls));
  if(typeof mwNachSpeichern==="function")mwNachSpeichern(Array.isArray(gespeichert)?gespeichert[0]:gespeichert);
  // v3.417: kam die Massaufnahme aus einem CAD-Teil (js/104), wird sie dort vermerkt - nur bei einer NEUEN Aufnahme.
  if(warNeu&&typeof cadTeilNachSpeichern==="function")cadTeilNachSpeichern(Array.isArray(gespeichert)?gespeichert[0]:gespeichert);
  currentMeasurementId=workingId;
  measLoeschenKnopfAktualisieren();
  if(typeof cadSendenFormKnopf==="function")cadSendenFormKnopf();
  currentMeasurementMeta=warNeu
   ?{created_by:currentProfile?currentProfile.id:null,created_at:jetzt,updated_by:null,updated_at:null}
   :{...currentMeasurementMeta,updated_by:payload.updated_by,updated_at:jetzt};
  $("measurementEditModal").hidden=true;
  await measEditZurueck();   // zentrale Rueckkehr, siehe js/24-projekt-cockpit.js
  // v3.05: eine neue Massaufnahme ist sofort eine offene Freigabe-Aufgabe.
  if(typeof aufgabenNeuLaden==="function")aufgabenNeuLaden();
  isDirty=false;
 }catch(err){
  if(platzhalterId)await sb.from("measurements").delete().eq("id",platzhalterId).then(()=>{},()=>{});
  appAlert("Fehler beim Speichern: "+(err.message||err));
 }
 $("saveMeasurement").disabled=false;
};

// ---- Ersetzte Bilder aufraeumen (v3.279) -----------------------------------
// Ansage des Anwenders (9.10.2026): die App soll verwaiste Dateien beim
// Ersetzen selbst loeschen. Vorher lud jedes erneute Speichern einer bearbeiteten
// Skizze eine NEUE Datei hoch und liess die alte im Speicher liegen (belegt am
// Beispiel Massaufnahme 114: erste Fassung 08:19:22, ersetzt 08:19:57).
//
// Sicherungen - geloescht wird nur, wenn ALLES davon zutrifft:
//   1. Die Datei stand VOR dem Speichern in dieser Massaufnahme (gelesen aus der
//      Zeile, nicht aus dem Formular) und steht NACH dem Speichern nicht mehr
//      darin: sie wurde ersetzt oder entfernt.
//   2. Sie liegt im EIGENEN Ordner dieser Massaufnahme
//      "measurements/<Projekt>/<Massaufnahme>/". Aeltere flache Pfade, Dateien
//      anderer Massaufnahmen oder Projekte werden nie angefasst.
//   3. Keine andere Massaufnahme des Projekts verweist darauf.
//   4. Das Speichern selbst ist gelungen (der Aufruf steht hinter dem UPDATE).
// Scheitert das Loeschen, ist das kein Fehler des Speicherns: die Datei bleibt
// dann als verwaiste liegen und taucht wie bisher in der System-Administration auf.
function measBildPfade(z){
 if(!z)return [];
 const l=[];
 [z.photo_path,z.sketch_path].forEach(x=>{if(x)l.push(x)});
 [z.photo_paths,z.sketch_paths].forEach(a=>{if(Array.isArray(a))a.forEach(x=>{if(x)l.push(x)})});
 return [...new Set(l)];
}
async function measBilderGespeichert(id){
 try{
  const {data,error}=await sb.from("measurements").select("photo_path,sketch_path,photo_paths,sketch_paths").eq("id",id).maybeSingle();
  if(error||!data)return [];
  return measBildPfade(data);
 }catch(e){return []}
}
async function measBilderAufraeumen(id,projektId,vorher,nachher){
 try{
  const bleibt=new Set(nachher||[]);
  const praefix=`measurements/${projektId}/${id}/`;
  let weg=(vorher||[]).filter(pf=>typeof pf==="string"&&!bleibt.has(pf)&&pf.startsWith(praefix));
  if(!weg.length)return 0;
  // 3. Verweist eine ANDERE Massaufnahme des Projekts darauf, bleibt die Datei.
  const {data:andere,error}=await sb.from("measurements")
   .select("id,photo_path,sketch_path,photo_paths,sketch_paths").eq("project_id",projektId).neq("id",id);
  if(error)return 0;                       // im Zweifel nichts loeschen
  const belegt=new Set();
  (andere||[]).forEach(z=>measBildPfade(z).forEach(x=>belegt.add(x)));
  weg=weg.filter(pf=>!belegt.has(pf));
  if(!weg.length)return 0;
  const {error:eDel}=await sb.storage.from("measurements").remove(weg);
  if(eDel){console.error("Ersetzte Bilder nicht entfernt:",eDel);return 0}
  return weg.length;
 }catch(e){console.error("Aufraeumen ersetzter Bilder:",e);return 0}
}

let measurementListProjectId=null;
async function renderMeasurementsOverview(){
 const {data,error}=await sb.from("measurements").select("*").order("created_at",{ascending:false}).limit(recentCount);
 if(error){$("recentMeasurementsList").innerHTML=`<div class="empty">Fehler: ${esc(error.message)}</div>`;return}
 // v3.276: archivierte Massaufnahmen stehen nicht in der Uebersicht (sie sind
 // im Projekt unter "Archivierte anzeigen" erreichbar).
 const rows=(data||[]).filter(m=>!m.archived);
 measurementsCache=rows;
 const typeLabels=MEAS_TYPE_LABELS;
 $("recentMeasurementsList").innerHTML=rows.length?rows.map(m=>{
  const proj=allProjects.find(p=>p.id===m.project_id);
  let thumbHtml;
  if(m.type==="einlaufblech_gerade"){
   const d=m.data||{};
   const anzahl=(d.pieces&&d.pieces.length)||0;
   thumbHtml=`<div class="meas-thumb meas-thumb-empty" style="font-size:10px;line-height:1.2;padding:2px">${anzahl}×<br>${d.massA||0}mm</div>`;
  }else{
   const thumb=m.photo_path||(m.sketch_paths&&m.sketch_paths[0])||m.sketch_path;
   thumbHtml=thumb?`<img class="meas-thumb" data-signed-src="${esc(thumb)}" loading="lazy">`:'<div class="meas-thumb meas-thumb-empty">–</div>';
  }
  return `<div class="meas-row">
${thumbHtml}
<div class="meas-row-info"><b>${esc(eintragAdresse(m,m.title))}</b><span>${esc(infoZeileOhne(eintragAdresse(m,m.title),typeLabels[m.type]||m.type,m.title,proj?proj.name:"Kein Projekt",m.date))}</span></div>
<div class="meas-row-actions">
<button class="blue" data-open-measurement="${m.id}" title="Öffnen">✏️</button>
<button class="red" data-del-measurement="${m.id}" title="Löschen">×</button>
</div>
</div>`;
 }).join(""):'<div class="empty">Noch keine Massaufnahmen vorhanden.</div>';
 resolveSignedThumbnails($("recentMeasurementsList"));
}
$("recentMeasurementsList").addEventListener("click",async e=>{
 const o=e.target.closest("[data-open-measurement]");
 if(o){const m=measurementsCache.find(x=>x.id===Number(o.dataset.openMeasurement));if(m)openMeasurement(m);return}
 const d=e.target.closest("[data-del-measurement]");
 if(d){
  if(!await appConfirm("Diese Massaufnahme wirklich löschen?"))return;
  sb.from("measurements").delete().eq("id",Number(d.dataset.delMeasurement)).then(({error})=>{
   if(error){appAlert("Fehler: "+error.message);return}
   renderMeasurementsOverview();
  });
 }
});

function pdfDateiname(...teile){
 const bereinigt=teile.map(s=>String(s||"").trim()).filter(Boolean);
 return bereinigt.join(" – ")||"Dokument";
}
function formatDatumZeit(iso){
 if(!iso)return null;
 const d=new Date(iso);
 if(isNaN(d.getTime()))return null;
 return d.toLocaleString("de-CH",{dateStyle:"medium",timeStyle:"short"});
}
// ---- Gemeinsamer PDF-Briefkopf und Fusszeile ----------------------
// Wird von printMeasurement (hier) und printAusmass (17-ausmass.js)
// benutzt, damit alle Ausdrucke gleich aussehen wie der Regierapport:
// Firmenlogo/-anschrift oben, "Erstellt/Geändert von" klein unten.
function erstelltGeaendertText(record){
 record=record||{};
 const erstelltName=profileName(record.created_by);
 const erstelltZeit=formatDatumZeit(record.created_at);
 const geaendertName=profileName(record.updated_by);
 const geaendertZeit=formatDatumZeit(record.updated_at);
 const teile=[];
 // "Unbekannter Benutzer": das ursprüngliche Profil existiert nicht mehr
 // (z. B. Mitarbeiter entfernt) - das Ereignis selbst (Zeitpunkt) bleibt
 // trotzdem erhalten, siehe CLAUDE.md 36.
 if(erstelltName||erstelltZeit)teile.push(`Erstellt von ${esc(erstelltName||"Unbekannter Benutzer")}${erstelltZeit?" am "+esc(erstelltZeit):""}`);
 if(geaendertName||geaendertZeit)teile.push(`Zuletzt geändert von ${esc(geaendertName||"Unbekannter Benutzer")}${geaendertZeit?" am "+esc(geaendertZeit):""}`);
 return teile.join(" · ");
}
// ---- Gemeinsame professionelle PDF-Bausteine ---------------------
// Wird von printMeasurement (hier) und printAusmass (17-ausmass.js)
// benutzt. Ein einziges Layout fuer alle Ausdrucke ausser dem
// Regierapport - der druckt weiterhin ueber css/03-druck.css die
// App-Seite selbst und ist von diesen Bausteinen nicht betroffen.
// Ein einziger Kopf fuer alle PDFs ausser dem Regierapport (v2.54).
// Frueher zwei Bausteine (Briefkopf + Datenraster) - jetzt eine
// Komponente, damit Massaufnahme und Ausmass zwingend identisch
// aussehen. Kein Tabellenraster, keine Kaestchen, keine Kartenoptik:
// ruhiges Firmenbriefpapier.
//
//   [Logo/Firmenname]                        MASSAUFNAHME
//   Firmenanschrift klein                    02.09.2026
//
//   ADRESSE ALS GROSSER HAUPTTITEL
//   Projektname · Auftrag 2026-123 · Auftraggeber
//
//   Massaufnahme: Kehle
//   Bezeichnung:  Kehle Lukarne Nord
//   Bearbeiter:   Mike Ledermann
//   ------------------------------------------------------------
function pdfDatumKurz(wert){
 const s=String(wert||"").trim();
 if(!s)return "";
 const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
 return t?`${t[3]}.${t[2]}.${t[1]}`:s;
}
function pdfKopfHtml(opt){
 const o=opt||{};
 const src=o.logoSrc!==undefined?o.logoSrc:logoUrl;
 const logo=src
  ? `<img src="${esc(src)}" alt="">`
  : `<div class="pdf-logo-text">${esc(companyName)}</div>`;
 // Ohne Logo tritt der Firmenname an dessen Stelle - dann steht er
 // darunter nicht noch einmal.
 const firmaUnten=[src?companyName:"",companyAddress||""].filter(x=>String(x).trim()).join("\n");
 // Objektadresse ueber die bestehende zentrale Logik, keine zweite Quelle.
 const adresse=eintragAdresse({project_id:o.datensatz?o.datensatz.project_id:null},o.bezeichnung||"");
 const p=o.projekt||{};
 // Ruhige Informationszeile statt Tabelle - nur vorhandene Werte.
 const projektzeile=[
  String(p.name||"").trim(),
  String(p.order_no||"").trim()?"Auftrag "+String(p.order_no).trim():"",
  String(p.customer||"").trim()
 ].filter(Boolean).join(" · ");
 const bez=String(o.bezeichnung||"").trim();
 const zeilen=[];
 if(o.unterart)zeilen.push([o.dokumenttyp,o.unterart]);
 if(bez&&bez!==adresse)zeilen.push(["Bezeichnung",bez]);
 // v3.31: Material und Staerke gehoeren auf jedes Blatt - EINE Stelle
 // statt zwoelf Druckzweige.
 if(o.material)zeilen.push(["Material",o.material]);
 if(o.bearbeiter)zeilen.push(["Bearbeiter",o.bearbeiter]);
 const datum=pdfDatumKurz(o.datum);
 return `<div class="pdf-head">
<div class="pdf-head-firma"><div class="pdf-logo">${logo}</div>${
 firmaUnten?`<div class="pdf-firma">${esc(firmaUnten)}</div>`:""}</div>
<div class="pdf-head-typ"><div class="pdf-doktyp">${esc(String(o.dokumenttyp||"").toUpperCase())}</div>${
 datum?`<div class="pdf-datum">${esc(datum)}</div>`:""}</div>
</div>
<div class="pdf-titel"><h1>${esc(adresse)}</h1>${
 projektzeile?`<div class="pdf-projekt">${esc(projektzeile)}</div>`:""}</div>${
 zeilen.length?`<div class="pdf-info">${zeilen.map(z=>
  `<div><span>${esc(z[0])}:</span> ${esc(z[1])}</div>`).join("")}</div>`:""}
<div class="pdf-trenner"></div>`;
}
function pdfFooterHtml(record){
 const teile=[esc(companyName)];
 const info=erstelltGeaendertText(record);
 if(info)teile.push(info);
 teile.push("Gedruckt am "+esc(new Date().toLocaleString("de-CH",{dateStyle:"medium",timeStyle:"short"})));
 return `<div class="pdf-foot">${teile.join(" · ")}</div>`;
}
// Spalten, deren Werte durchgehend Zahlen sind, rechtsbuendig setzen -
// ohne die Inhalte der einzelnen Druckzweige anzufassen. Bearbeitet
// werden ausschliesslich einfache Zellen ohne verschachtelte Elemente;
// alles andere bleibt unveraendert.
const PDF_ZAHL_MUSTER=/^-?[\d'’.,]+(\s*(mm|cm|m|m²|m2|°|%|kg|Stk\.?|St\.))?$|^[–-]$/;
function pdfZahlenRechts(html){
 return String(html).replace(/<table class="(eb-cutlist|am-cutlist)"[^>]*>[\s\S]*?<\/table>/g,tab=>{
  const koepfe=[...tab.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map(m=>m[1]);
  const zeilen=[...tab.matchAll(/<tr\b[^>]*>((?:\s*<td\b[^>]*>[\s\S]*?<\/td>\s*)+)<\/tr>/g)]
   .map(m=>[...m[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(x=>x[1]));
  if(!koepfe.length||!zeilen.length)return tab;
  const spalten=koepfe.length;
  const rechts=[];
  for(let i=0;i<spalten;i++){
   const werte=zeilen.filter(z=>z.length===spalten).map(z=>z[i]);
   rechts[i]=werte.length>0&&werte.every(v=>!/</.test(v)&&PDF_ZAHL_MUSTER.test(v.trim()));
  }
  if(!rechts.some(Boolean))return tab;
  let kopfNr=-1;
  tab=tab.replace(/<th\b([^>]*)>/g,(m,attr)=>{kopfNr++;return rechts[kopfNr]?`<th${attr} class="r">`:m});
  return tab.replace(/<tr\b([^>]*)>((?:\s*<td\b[^>]*>[\s\S]*?<\/td>\s*)+)<\/tr>/g,(m,attr,inhalt)=>{
   const zellen=[...inhalt.matchAll(/<td\b[^>]*>[\s\S]*?<\/td>/g)].map(x=>x[0]);
   if(zellen.length!==spalten)return m;
   let nr=-1;
   const neu=inhalt.replace(/<td\b([^>]*)>/g,(mm,a)=>{nr++;return rechts[nr]?`<td${a} class="r">`:mm});
   return `<tr${attr}>${neu}</tr>`;
  });
 });
}
// Ein einziges Stylesheet fuer alle diese PDFs. Zurueckhaltend,
// schwarz/weiss druckbar, ohne App-Optik.
const PDF_LAYOUT_CSS=`
 @page{size:A4 portrait;margin:14mm 14mm 17mm;
  @bottom-right{content:"Seite " counter(page) " von " counter(pages);
   font-family:Arial,Helvetica,sans-serif;font-size:6.5pt;color:#7b858c}}
 *{box-sizing:border-box}
 body{font-family:Arial,Helvetica,sans-serif;color:#17202a;margin:0;font-size:8.5pt;line-height:1.35;
  -webkit-print-color-adjust:exact;print-color-adjust:exact;padding-bottom:9mm}
 /* Kopf: ruhiges Firmenbriefpapier, kein Raster und keine Kaestchen */
 .pdf-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10mm;margin:0}
 .pdf-head-firma{min-width:0}
 .pdf-logo img{max-height:16mm;max-width:64mm;display:block}
 .pdf-logo-text{font-size:13pt;font-weight:800;letter-spacing:.04em;line-height:1.1;color:#17202a}
 .pdf-firma{margin-top:1.4mm;font-size:6.6pt;color:#5b666e;line-height:1.45;white-space:pre-line}
 .pdf-head-typ{text-align:right;flex:0 0 auto;padding-top:.5mm}
 .pdf-doktyp{font-size:9.5pt;font-weight:800;text-transform:uppercase;letter-spacing:.2em;color:#17202a;
  white-space:nowrap}
 .pdf-datum{margin-top:1.2mm;font-size:8pt;color:#5b666e;white-space:nowrap}
 /* Dokumenttitel: Objektadresse gross, darunter eine ruhige Projektzeile */
 .pdf-titel{margin:7mm 0 0}
 .pdf-titel h1{font-size:15pt;font-weight:800;margin:0;line-height:1.18;letter-spacing:-.01em;color:#17202a;
  word-break:break-word}
 .pdf-projekt{margin-top:1.5mm;font-size:8.5pt;color:#3d4850;word-break:break-word}
 .pdf-info{margin-top:3.5mm;font-size:8pt;color:#17202a;line-height:1.55}
 .pdf-info span{display:inline-block;min-width:24mm;color:#6b757c}
 .pdf-trenner{border-top:.75pt solid #a7b1b8;margin:4.5mm 0 5mm}
 /* Abschnitte */
 .eb-section-head,.am-section-head{background:#17202a;color:#fff;font-size:6.9pt;font-weight:800;
  text-transform:uppercase;letter-spacing:.11em;padding:1.6mm 2.4mm;margin:5mm 0 0;
  page-break-after:avoid;break-after:avoid}
 .eb-section-head:first-of-type,.am-section-head:first-of-type{margin-top:0}
 /* Angaben-Raster */
 .eb-info-table,.am-info-table{width:100%;border-collapse:collapse;border:.5pt solid #b3bcc2;
  border-top:0;table-layout:fixed;page-break-inside:avoid;break-inside:avoid}
 .eb-info-table td,.am-info-table td{border-right:.5pt solid #cfd6db;border-bottom:.5pt solid #cfd6db;
  padding:1.7mm 2.4mm;vertical-align:top}
 .eb-info-table tr td:last-child,.am-info-table tr td:last-child{border-right:0}
 .eb-info-table tr:last-child td,.am-info-table tr:last-child td{border-bottom:0}
 .eb-info-table label,.am-info-table label{display:block;font-size:5.6pt;font-weight:700;
  text-transform:uppercase;letter-spacing:.07em;color:#6b757c;margin:0 0 .6mm}
 .eb-info-table .val,.am-info-table .val{font-size:8pt;font-weight:700;color:#17202a;
  font-variant-numeric:tabular-nums;word-break:break-word}
 /* Technische Tabellen.
    Eine Tabelle wird NICHT mitten auseinandergerissen: passt sie nicht mehr
    auf die angebrochene Seite, wandert sie als Ganzes auf die naechste. Ist
    sie laenger als eine ganze Seite, teilt der Browser sie trotzdem - dann
    wiederholt sich der Tabellenkopf (table-header-group) und es bricht
    weiterhin keine einzelne Zeile auf. */
 table.eb-cutlist,table.am-cutlist{width:100%;border-collapse:collapse;margin:0;
  border:.5pt solid #b3bcc2;border-top:0;
  page-break-inside:avoid;break-inside:avoid}
 .eb-cutlist thead,.am-cutlist thead{display:table-header-group}
 .eb-cutlist tr,.am-cutlist tr{page-break-inside:avoid;break-inside:avoid}
 .eb-cutlist tbody,.am-cutlist tbody{page-break-inside:auto;break-inside:auto}
 .eb-cutlist th,.am-cutlist th{background:#e9edf0;color:#17202a;text-align:left;font-size:6.5pt;
  font-weight:800;padding:1.6mm 2.2mm;text-transform:uppercase;letter-spacing:.05em;
  border-bottom:.5pt solid #9aa4ab;border-right:.5pt solid #cfd6db}
 .eb-cutlist td,.am-cutlist td{padding:1.5mm 2.2mm;border-bottom:.5pt solid #dde3e7;
  border-right:.5pt solid #eef1f3;font-size:8pt;font-variant-numeric:tabular-nums;vertical-align:top}
 .eb-cutlist th:last-child,.am-cutlist th:last-child,
 .eb-cutlist td:last-child,.am-cutlist td:last-child{border-right:0}
 .eb-cutlist tbody tr:nth-child(even) td,.am-cutlist tbody tr:nth-child(even) td{background:#f7f9fa}
 .eb-cutlist tbody tr:last-child td,.am-cutlist tbody tr:last-child td{border-bottom:0}
 .eb-cutlist th.r,.eb-cutlist td.r,.am-cutlist th.r,.am-cutlist td.r{text-align:right;
  white-space:nowrap;width:1%}
 .eb-cutlist td.warn{color:#17202a;font-weight:800}
 .am-cutlist tfoot td{border-top:1pt solid #17202a;padding:1.8mm 2.2mm;font-size:8.5pt;font-weight:800}
 /* Zeichnungen */
 /* Seitlicher Freiraum: einzelne Zeichnungen setzen Beschriftungen bis an
    den Rand ihrer viewBox - ohne diesen Abstand wuerde ein Text am
    Blattrand abgeschnitten. Die Zeichnungen selbst bleiben unveraendert. */
 .eb-diagram{text-align:center;margin:3mm 0 0;padding:0 5mm;page-break-inside:avoid;break-inside:avoid}
 .eb-diagram svg{max-width:100%;max-height:95mm;width:auto;height:auto}
 .eb-diagram-row{display:flex;justify-content:center;align-items:flex-start;gap:8mm;margin:3mm 0 0;
  page-break-inside:avoid;break-inside:avoid}
 .eb-diagram-row .eb-diagram{flex:1;min-width:0;margin:0;padding:0 2mm}
 .eb-diagram-title{font-size:6.4pt;font-weight:700;color:#6b757c;text-transform:uppercase;
  letter-spacing:.07em;margin-bottom:1.6mm}
 .eb-diagram-row svg{max-width:100%!important;max-height:72mm;width:auto;height:auto}
 /* Vier Schnitte je A4-Seite (Ansage des Anwenders, 7.10.2026). Satzspiegel
    bei A4 hoch mit diesen Raendern: 182 x 266 mm. Zwei Spalten ergeben rund
    88 mm je Zelle; die Hoehengrenze von 108 mm laesst neben zwei Reihen noch
    Platz fuer Ueberschrift und Zeilentitel. */
 /* Das Raster bleibt als Ganzes zusammen. Ohne das bricht es mitten drin um:
    bei vier Schnitten standen zwei auf der Seite und zwei auf der naechsten,
    obwohl darunter eine halbe Seite frei war. Passt die Vierergruppe nicht
    mehr, wandert sie geschlossen auf die naechste Seite - das ist genau
    "vier Stueck je A4-Seite". */
 .eb-diagram-gitter{display:grid;grid-template-columns:1fr 1fr;gap:5mm 6mm;margin:3mm 0 0;
  page-break-inside:avoid;break-inside:avoid}
 .eb-diagram-gitter .eb-diagram{margin:0;padding:0 2mm;
  page-break-inside:avoid;break-inside:avoid}
 .eb-diagram-gitter svg{max-width:100%!important;max-height:108mm;width:auto;height:auto}
 /* Jede weitere Vierergruppe beginnt auf einer neuen Seite. */
 .eb-gitter-neue-seite{page-break-before:always;break-before:page}
 /* Kehle: b/c/d bleiben deutlich hervorgehoben, aber schwarz/weiss tauglich */
 .kehle-print-haupt{border:1.2pt solid #17202a;border-top:0;padding:2.5mm 3mm;margin:0;
  page-break-inside:avoid;break-inside:avoid}
 .kehle-print-haupt div{display:flex;align-items:baseline;gap:3mm;padding:1.4mm 0;
  border-top:.5pt solid #dde3e7}
 .kehle-print-haupt div:first-child{border-top:0}
 .kehle-print-haupt .bu{font-size:12pt;font-weight:800;width:6mm;flex:0 0 6mm}
 .kehle-print-haupt .wert{font-size:15pt;font-weight:800;width:24mm;flex:0 0 24mm;text-align:right;
  font-variant-numeric:tabular-nums}
 .kehle-print-haupt .txt{font-size:7.4pt;color:#5b666e;flex:1 1 auto;min-width:0}
 /* Notiz */
 .note{font-size:8pt;white-space:pre-wrap;margin:3mm 0 0;padding:2mm 2.6mm;
  border-left:2pt solid #b3bcc2;background:#f7f9fa;page-break-inside:avoid;break-inside:avoid}
 /* Fotos und Skizzen: nie verzerrt, nie abgeschnitten */
 .pdf-bild{margin:3mm 0 0;text-align:center;page-break-inside:avoid;break-inside:avoid}
 .pdf-bild img{max-width:100%;height:auto;display:block;margin:0 auto;border:.5pt solid #cfd6db}
 .pdf-bild .pdf-bild-titel{font-size:6.4pt;font-weight:700;color:#6b757c;text-transform:uppercase;
  letter-spacing:.07em;margin-bottom:1.6mm}
 img.photo{max-height:150mm;width:auto}
 img.sketch{max-height:225mm;width:auto}
 .sketch-page{page-break-before:always;break-before:page}
 /* Fusszeile */
 .pdf-foot{position:fixed;left:0;right:0;bottom:0;font-size:6.2pt;color:#7b858c;text-align:center;
  padding-top:1.2mm;border-top:.5pt solid #d9e0e4;background:#fff}`;

// Ein Zuschnittstueck wird im Druck genauso geschrieben wie am Bildschirm:
// Laenge x Breite, z. B. "2'070 × 250 mm". Die Breite kommt aus dem
// GESPEICHERTEN Datensatz - ein einmal gedrucktes Blatt bleibt gleich.
function pdfLxB(laenge,breite){
 const l=Math.round(Number(laenge)||0), b=Math.round(Number(breite)||0);
 return b>0 ? l+" × "+b : String(l);
}
// opt.listen  "alle" oder eine Liste von Kategorie-Schluesseln: dann wird ohne
//             Dialog gedruckt (Prüfstände, spätere automatische Ausdrucke).
//             Ohne opt fragt der gemeinsame Dialog aus js/35.
// ---------------------------------------------------------------------------
// Zwei gemeinsame Abschnitte fuer den Ausdruck jeder Massaufnahme (v3.04).
//
// Bis v3.03 waren die Kategorien "Materialliste" und "Kontrolle / Hinweise"
// im Auswahldialog zwar vorhanden, aber immer ausgegraut - kein Modul hat
// einen solchen Abschnitt erzeugt (CLAUDE.md 90.9). Beide entstehen jetzt
// zentral aus dem GESPEICHERTEN Datensatz.

// Was an Material gebraucht wird: Sorte, Blechflaeche und die Zeilen des
// Ausmasses, die eine Materialmenge tragen. Ohne Artikelnummern und ohne
// Preise - wie das Ausmass selbst.
function pdfMateriallisteHtml(m){
 const d=(m&&m.data)||{};
 const mat=(typeof findMeasurementMaterial==="function")?findMeasurementMaterial(d.material):null;
 const zeilen=[];
 if(mat)zeilen.push({b:"Material",m:mat.name,e:""});
 if(d.flaeche_m2)zeilen.push({b:"Blechfläche",m:Number(d.flaeche_m2).toFixed(2).replace(".",","),e:"m²"});
 if(d.abwicklung)zeilen.push({b:"Abwicklung (Streifenbreite)",m:String(Math.round(Number(d.abwicklung)||0)),e:"mm"});
 // Aus dem gespeicherten Ausmass alles uebernehmen, was eine Menge in einer
 // Materialeinheit hat - Stueckzahlen und Laengen gehoeren zum Ausmass, nicht
 // zur Materialliste.
 (Array.isArray(d.ausmass)?d.ausmass:[]).forEach(z=>{
  if(!z||!z.einheit)return;
  if(["m²","m2","kg","Stk.","Stück"].indexOf(String(z.einheit))<0)return;
  if(/^(Material|Blechfläche)/i.test(String(z.bezeichnung||"")))return;
  zeilen.push({b:z.bezeichnung,m:z.menge,e:z.einheit});
 });
 // v3.16: die in dieser Aufnahme erfasste Materialliste fuer den
 // Regierapport. Bezeichnung, Dim. und Einheit kommen aus dem Katalog -
 // eine unbekannte EDV-Nr. wird als solche ausgewiesen statt geraten.
 // Preise stehen bewusst nicht im Massaufnahme-PDF.
 const rm=(m&&Array.isArray(m.rapport_material))?m.rapport_material:[];
 rm.forEach(z=>{
  const no=String(z&&z.no!=null?z.no:"").trim();
  if(!no)return;
  const x=(typeof materialFor==="function")?materialFor(no):null;
  zeilen.push({b:no+(x?" · "+x[1]:" · nicht im Katalog")+(x&&x[2]?" · "+x[2]:""),
    m:z.qty,e:(x&&x[3])||""});
 });
 if(!zeilen.length)return "";
 return `<div class="eb-section-head">Materialliste</div>
<table class="eb-cutlist"><thead><tr><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${zeilen.map(z=>`<tr><td>${esc(z.b)}</td><td>${esc(String(z.m))}</td><td>${esc(z.e)}</td></tr>`).join("")}</tbody></table>
<div class="note" style="font-size:7.5pt">Ohne Artikelnummern und ohne Preise – entsteht allein aus dieser Aufnahme.</div>`;
}

// Der Kontrollstand, wie er beim Speichern war, plus die Notiz. Er wird NICHT
// neu gerechnet - sonst zeigte ein spaeter gedrucktes Blatt etwas anderes als
// das gespeicherte.
function pdfKontrolleHtml(m){
 const d=(m&&m.data)||{};
 const k=Array.isArray(d.kontrolle)?d.kontrolle:[];
 // Die Notiz drucken die einzelnen Zweige bereits selbst (Abschnitt "Notiz",
 // ebenfalls Kategorie "Kontrolle / Hinweise") - sie gehoert hier nicht noch
 // einmal hin. Ohne gespeicherten Kontrollstand entfaellt der Abschnitt ganz,
 // statt eine leere Tabelle zu drucken.
 if(!k.length)return "";
 return `<div class="eb-section-head">Kontrolle</div>
<table class="eb-cutlist"><thead><tr><th>Art</th><th>Hinweis</th></tr></thead><tbody>`
  +k.map(x=>`<tr><td>${x&&x.art==="fehler"?"Fehler":"Hinweis"}</td><td>${esc((x&&x.text)||"")}</td></tr>`).join("")
  +`</tbody></table>
<div class="note" style="font-size:7.5pt">Stand beim Speichern dieser Massaufnahme.</div>`;
}

// v3.293: Der SYNCHRONE Aufbau des Druckkoerpers - aus printMeasurement herausgezogen,
// damit das Ruestblatt (js/80) dieselben Masse zeigen kann wie das PDF, ohne eine zweite
// Zusammenstellung je Art. Gedruckt wird unveraendert dasselbe: printMeasurement ruft
// diese Funktion und haengt nur Fenster und Druck daran. Kein await darin.
//   ctx: {logoSrc, medienHtml, photoSrcs, sketchSrcs}  (fuers Ruestblatt leer)
//   Rueckgabe: {bodyHtml (wie bisher gedruckt), kopfHtml, koerper (Fachteil OHNE Kopf,
//   Materialliste, Kontrolle, Bilder)}
function measPdfAufbau(m,ctx){
 const proj=allProjects.find(p=>p.id===m.project_id);
 const typeLabels=MEAS_TYPE_LABELS;
 const {logoSrc,medienHtml,photoSrcs,sketchSrcs}=ctx;
 const sachbearbeiter=esc(currentProfile?`${currentProfile.first_name} ${currentProfile.last_name}`:"–");
 const cell2=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
 // Exakt derselbe zentrale Kopf wie beim jeweils anderen Dokumenttyp
 // (pdfKopfHtml, js/16) - nur Dokumenttyp und Unterart unterscheiden sich.
 // v3.31: Material und Staerke in den Kopf - eine Stelle statt zwoelf
 // Druckzweige. data.material fuehren alle zwoelf Arten, die Staerke steht
 // seit v3.31 in einer eigenen Spalte. Fehlt eines von beiden, wird es
 // weggelassen statt erfunden.
 const matZeile=(function(){
  const t=[];
  const mm=(m.data&&m.data.material)?
   ((typeof findMeasurementMaterial==="function")?findMeasurementMaterial(m.data.material):null):null;
  if(mm&&mm.name)t.push(mm.name);
  const st=(typeof measStaerkeText==="function")?measStaerkeText(m.staerke_mm):"";
  if(st)t.push(st);
  // v3.33: Rolle oder Tafel. Genommen wird der GESPEICHERTE Plan
  // (pmatPlanRoh, js/48) - nicht die heutige Einstellung; ein einmal
  // gedrucktes Blatt bleibt damit gleich. Arten ohne Rollen-/Tafelplan
  // (Skizze/Foto, Rinne Halbrund mit Normlaengen) bekommen nichts angedichtet.
  const roh=(typeof pmatPlanRoh==="function")?pmatPlanRoh(m):null;
  if(roh&&typeof zuWort==="function")t.push(zuWort({form:roh.form}).kopf);
  return t.join(" · ");
 })();
 // v3.293: fuers Ruestblatt (ctx.ohneKopf) wird kein Kopf gebaut - er wuerde nur wieder abgeschnitten.
 const kopfHtml=ctx.ohneKopf?"":pdfKopfHtml({
  datensatz:m,projekt:proj,bezeichnung:m.title,
  dokumenttyp:"Massaufnahme",unterart:typeLabels[m.type]||m.type,
  datum:m.date||"",
  material:matZeile,
  bearbeiter:currentProfile?`${currentProfile.first_name} ${currentProfile.last_name}`:"",
  logoSrc
 });

 let bodyHtml;
 if(m.type==="einlaufblech_gerade"){
  const d=m.data||{};
  const pieces=d.pieces||[];
  const engeSeite=d.engeSeite||"rechts";
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  const matName=esc((findMeasurementMaterial(d.material)||{}).name||"–");
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<tr>${cell("Abwicklung",esc(d.abwicklung||"–")+" mm")}${cell("Gesamtlänge",esc(d.gesamtlaenge||0)+" mm")}</tr>
${d.profil&&d.profil.art==="frei"?`<tr>${cell("Profil","frei, parallel gebogen")}${cell("Montage",'von '+esc(d.montage||"–"))}</tr>
<tr>${cell("Mass A",esc(d.massA||0)+" mm")}${cell("Anzahl Stück",esc((pieces&&pieces.length)||0))}</tr>`:`<tr>${cell("Dachneigung / Winkel",esc(d.winkel||0)+"°")}${cell("Montage",'von '+esc(d.montage||"–")+` (eng ${esc(engeSeite)})`)}</tr>
<tr>${cell("Mass A",esc(d.massAEng||0)+` mm eng ${esc(engeSeite)} (${esc(d.massA||0)} mm)`)}${cell("Anzahl Stück",esc((pieces&&pieces.length)||0))}</tr>`}
<tr>${cell("Material",matName)}${d.flaeche_m2?cell("Blechfläche",esc(String(d.flaeche_m2).replace(".",","))+" m²"):"<td></td>"}</tr>
${d.gava&&d.gava.aktiv?`<tr>${cell("Haltebleche (GAVA)",esc(d.gava.gerechnet??"–")+" Stk."+(d.gava.abstand_mm?" à "+esc(d.gava.abstand_mm)+" mm":""))}<td></td></tr>`:""}
</table>
<div class="eb-diagram-row">
 <div class="eb-diagram">
  <div class="eb-diagram-title">Schnittskizze</div>
  ${rsSvg(m,"Schnittskizze")}
 </div>
 <div class="eb-diagram">
  <div class="eb-diagram-title">Grundriss</div>
  ${rsSvg(m,"Grundriss")}
 </div>
</div>
${Array.isArray(d.ausmass)&&d.ausmass.length?`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td><td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`:""}
<div class="eb-section-head">Stücke</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Zuschnitt L × B (mm)</th><th>Ger. L</th><th>Ger. R</th></tr></thead>
<tbody>${pieces.map((p,i)=>`<tr><td>${i+1}</td><td>${esc(pdfLxB(p.laenge,d.abwicklung))}</td><td>${p.gehrungLinks?"Ja":"–"}</td><td>${p.gehrungRechts?"Ja":"–"}</td></tr>`).join("")}</tbody>
</table>
${zuDruckHtml(d.rollen,d.abwicklung,"Stück")}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="rinne_halbrund"){
  const d=m.data||{};
  const segs=d.segments||[];
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  const fittingLabel=id=>{const f=rinneFittingTypes.find(x=>x.id===Number(id));return f?`${f.symbol?f.symbol+" – ":""}${f.name}`:"–"};
  const dilas=d.dilas||[];
  const matTab=rinneMaterialTabelle(d.material);
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<tr>${cell("Rinnengrösse",esc(d.groesse||d.rinneAbwicklung||"–")+" mm")}${cell("Gesamtlänge",esc(d.gesamtlaenge||0)+" mm")}${cell("Ausführung",d.ausfuehrung==="eckig"?"Eckig":"Halbrund")}</tr>
<tr>${cell("Material",esc(matTab.label))}${cell("Dilatationselemente",dilas.length?esc(dilas.length)+" Stück"+(d.dilasManuell?" (von Hand)":""):"Keine nötig")}
${d.halter?cell("Rinnenhalter",esc(Math.round(Number(d.halter.anzahl!=null&&d.halter.anzahl!==""?d.halter.anzahl:(Number(d.gesamtlaenge||0)>0&&Number(d.halter.abstand_mm)>0?Math.floor(Number(d.gesamtlaenge)/Number(d.halter.abstand_mm))+1:0))||0))+" Stk."+(d.halter.abstand_mm?" à "+esc(d.halter.abstand_mm)+" mm":"")):"<td></td>"}</tr>
${d.rinnenboden?`<tr>${cell("Rinnenboden links",d.rinnenboden.links?"ja":"nein")}${cell("Rinnenboden rechts",d.rinnenboden.rechts?"ja":"nein")}<td></td></tr>`:""}
</table>
${Array.isArray(d.ausmass)&&d.ausmass.length?`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td><td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`:""}
<div class="eb-section-head">Grundriss</div>
<div class="eb-diagram">${rsSvg(m,"Grundriss")}</div>
<div class="eb-section-head">Dilatationselemente</div>
${(()=>{
 if(!segs.length)return '<div class="note">Keine Segmente vorhanden.</div>';
 // Beim Speichern abgelegte Stückliste bevorzugen – so bleibt ein einmal
 // gedrucktes PDF unverändert, auch wenn Masse später angepasst werden.
 const stuecke=(Array.isArray(d.stueckliste)&&d.stueckliste.length)
  ? d.stueckliste
  : berechneRinneStueckliste(segs,dilas,d.boundaries||[],d.dilaMass!==undefined?d.dilaMass:rinneDilaMass);
 const brR=Number(d.groesse||d.rinneAbwicklung)||0;
 const zeilen=stuecke.map(st=>`<tr><td>${st.nr}</td><td>${esc(st.von)} → ${esc(st.bis)}</td><td>${Math.round(st.abstand)}</td><td>${esc(pdfLxB(st.zuschnitt,brR))}</td><td>${Math.round(st.pos)}</td></tr>`);
 return `<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Von → Bis</th><th>Abstand (mm)</th><th>Zuschnitt L × B (mm)</th><th>Position ab Start (mm)</th></tr></thead>
<tbody>${zeilen.join("")}</tbody>
</table>`;
})()}
<div class="eb-section-head">Segmente</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Länge (mm)</th><th>Links</th><th>Rechts</th><th>Winkel (°)</th><th>Zuschnitt L × B (mm)</th></tr></thead>
<tbody>${segs.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.laenge||0)}</td><td>${esc(fittingLabel(s.linksTyp))}</td><td>${esc(fittingLabel(s.rechtsTyp))}</td><td>${esc(s.winkel??0)}</td><td>${esc(pdfLxB(s.zuschnittlaenge??calcRinneSegment(s),Number(d.groesse||d.rinneAbwicklung)||0))}</td></tr>`).join("")}</tbody>
</table>
${(()=>{
 // Normlängen und Verschnitt aus dem gespeicherten Plan. Bewusst NICHT neu
 // gerechnet: ein einmal gedrucktes Blatt soll gleich bleiben, auch wenn
 // die Normlängen der Firma später geändert werden.
 const np=d.normplan;
 if(!np||!Array.isArray(np.stangen)||!np.stangen.length)return "";
 const nachL={};
 np.stangen.forEach(x=>{nachL[x.laenge]=(nachL[x.laenge]||0)+1});
 const bedarf=Object.keys(nachL).map(Number).sort((x,y)=>y-x)
  .map(l=>`${nachL[l]} × ${(l/1000).toFixed(2)} m`).join(" · ");
 return `<div class="eb-section-head">Normlängen und Verschnitt</div>
<table class="eb-cutlist">
<thead><tr><th>Stange</th><th>Normlänge</th><th>Zuschnitte (mm)</th><th>Rest (mm)</th></tr></thead>
<tbody>${np.stangen.map((x,i)=>`<tr><td>${i+1}</td><td>${(Number(x.laenge)/1000).toFixed(2)} m</td>`
 +`<td>${(x.stuecke||[]).map(v=>esc(Math.round(v))).join(" + ")||"–"}</td>`
 +`<td>${esc(Math.round(x.rest||0))}</td></tr>`).join("")}</tbody>
</table>
<div class="note">Bedarf: ${esc(bedarf)} · Verschnitt ${esc(Math.round(np.verschnitt||0))} mm von ${esc(Math.round(np.gesamt||0))} mm.
${np.optimal?"Kombination mit dem geringsten Materialeinsatz."
  :"Beste gefundene Kombination – nicht jede Möglichkeit wurde durchgerechnet."}
${(np.zuLang||[]).length?` ACHTUNG: ${np.zuLang.length} Zuschnitt(e) sind länger als die längste Normlänge und im Plan nicht enthalten.`:""}</div>`;
})()}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="mauerabdeckung"){
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  const d=m.data||{};
  const segs=d.segments||[];
  const tab=madMaterialTabelle(d.material);
  const stuecke=(Array.isArray(d.stueckliste)&&d.stueckliste.length)
   ? d.stueckliste
   : berechneMadStueckliste(segs,d.schieber||[],d.boundaries||[],d.bodenMass??madBodenMass,d.schieberMass??madSchieberMass,d.gehrungMass??madGehrungMass,!!d.geschlossen);
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<tr>${cell("Material",esc(tab.label))}${cell("Gesamtlänge",esc(Math.round(d.gesamtlaenge||0))+" mm")}<td></td></tr>
<tr>${cell("Abwicklung",esc(d.abwicklung||0)+" mm")}${cell("Schieber",(d.schieber||[]).length?esc((d.schieber||[]).length)+" Stück":"Keine nötig")}</tr>
<tr>${(()=>{const pr=d.profil||{};const vg=(typeof madBiegeVorgabe==="function")?madBiegeVorgabe(pr.gef||0):{links:90,rechts:90};return cell("Biegewinkel links",esc(pr.wL??vg.links)+"°")+cell("Biegewinkel rechts",esc(pr.wR??vg.rechts)+"°");})()}</tr>
</table>
<div class="eb-section-head">Profil (Querschnitt)</div>
<div class="eb-diagram">${rsSvg(m,"Profil (Querschnitt)")}</div>
<div class="eb-section-head">Grundriss</div>
<div class="eb-diagram">${rsSvg(m,"Grundriss")}</div>
<div class="eb-section-head">Segmente</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Länge (mm)</th><th>Winkel (°)</th><th>Boden Anfang</th><th>Boden Ende</th></tr></thead>
<tbody>${segs.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.laenge||0)}</td><td>${esc(s.winkel??0)}</td><td>${s.bodenLinks?"ja":"–"}</td><td>${s.bodenRechts?"ja":"–"}</td></tr>`).join("")}</tbody>
</table>
<div class="eb-section-head">Schieber und Zuschnitt</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Von → Bis</th><th>Abstand (mm)</th><th>Zuschnitt L × B (mm)</th></tr></thead>
<tbody>${stuecke.map(st=>`<tr><td>${st.nr}</td><td>${esc(st.von)} → ${esc(st.bis)}</td><td>${Math.round(st.abstand)}</td><td>${esc(pdfLxB(st.zuschnitt,d.abwicklung))}</td></tr>`).join("")}</tbody>
</table>
${d.flaeche_m2?`<div class="eb-section-head">Blechfläche</div>
<table class="eb-info-table"><tr>${cell("Fläche",esc(Number(d.flaeche_m2).toFixed(2).replace(".",","))+" m²")}${cell("Gesamtlänge",esc(Math.round(d.gesamtlaenge||0))+" mm")}${cell("Abwicklung",esc(d.abwicklung||0)+" mm")}</tr></table>`:""}
${zuDruckHtml(d.rollen,d.abwicklung,"Stück")}
${(Array.isArray(d.ausmass)&&d.ausmass.length)?`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td><td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`:""}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="lukarne"){
  const d=m.data||{};
  const g=berechneLukarne({hoehe:d.hoehe,laengeOben:d.laengeOben,winkel:d.winkel,
   achsabstand:d.achsabstand,hilfsrissWunsch:d.hilfsrissWunsch!==undefined?d.hilfsrissWunsch:d.hilfsriss,
   seite:d.seite,zugabeLaenge:d.zugabeLaenge,zugabeBreite:d.zugabeBreite});
  const scharen=(Array.isArray(d.scharen)&&d.scharen.length)?d.scharen:(g?g.scharen:[]);
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  const zugabeTxt=(d.zugabeBreite||d.zugabeLaenge)
   ? `${esc(Math.round(d.zugabeBreite||0))} mm Breite / ${esc(Math.round(d.zugabeLaenge||0))} mm Länge`
   : "keine";
  const matName=esc((findMeasurementMaterial(d.material)||{}).name||"–");
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<tr>${cell("Seite",d.seite==="links"?"Linke Seite":"Rechte Seite")}${cell("Anzahl Scharen",esc(d.anzahl||scharen.length||0))}</tr>
<tr>${cell("Vordere Höhe H",esc(Math.round(d.hoehe||0))+" mm")}${cell("Obere Länge L",esc(Math.round(d.laengeOben||0))+" mm")}</tr>
<tr>${cell("Oberer Innenwinkel",esc(d.winkel||0)+"°")}${cell("Schräge A (Dach)",esc(Math.round(d.schraege||0))+" mm")}</tr>
<tr>${cell("Waagerechte Breite",esc(Math.round(d.breite||0))+" mm")}${cell("Achsabstand Scharen",esc(Math.round(d.achsabstand||0))+" mm")}</tr>
<tr>${cell("Hilfsriss unter Oberkante",esc(Math.round(d.hilfsriss||0))+" mm")}${cell("Fläche",esc((Math.round((d.flaeche||0)*100)/100).toFixed(2))+" m²")}</tr>
<tr>${cell("Zugabe Zuschnitt",zugabeTxt)}${cell("Letzte Schar (Restbreite)",esc(Math.round(scharen.length?scharen[scharen.length-1].breite:0))+" mm")}</tr>
<tr>${cell("Material",matName)}${d.flaeche_m2?cell("Blechfläche",esc(String(d.flaeche_m2).replace(".",","))+" m²"):"<td></td>"}</tr>
</table>
<div class="eb-section-head">Plan</div>
<div class="eb-diagram">${rsSvg(m,"Plan")}</div>
<div class="eb-section-head">Scharen</div>
<table class="eb-cutlist">
<thead><tr><th rowspan="2">Pos.</th><th colspan="3">Linke Kante</th><th colspan="3">Rechte Kante</th><th rowspan="2">Zuschnitt B &#215; L</th></tr><tr><th>&#8593; ab HR</th><th>&#8595; ab HR</th><th>H&#246;he</th><th>&#8593; ab HR</th><th>&#8595; ab HR</th><th>H&#246;he</th></tr></thead>
<tbody>${lukScharenZeilen(scharen,d.seite)}</tbody>
</table>
<div class="note" style="font-size:8pt;color:#68737d">Alle Masse in mm. &#8593; / &#8595; = Mass ab Hilfsriss (HR) nach oben bzw. nach unten, &#8222;H&#246;he&#8220; = ganze Scharkante. Links und rechts wie im Plan; bei der linken Wange liegt die Front rechts.</div>
${(Array.isArray(d.ausmass)&&d.ausmass.length)?`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td><td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`:""}
${zuDruckHtml(d.zuschnitt,0,"Schar")}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="anschlussblech"){
  const d=m.data||{};
  const erg=berechneAnschlussblech(d);
  const teile=(Array.isArray(d.teile)&&d.teile.length)?d.teile:(erg?erg.teile:[]);
  // Beim Speichern abgelegte Stückliste bevorzugen – ein einmal gedrucktes
  // PDF bleibt dadurch gleich, auch wenn später ein Mass geändert wird.
  const stuecke=(Array.isArray(d.stueckliste)&&d.stueckliste.length)?d.stueckliste:(erg?erg.stuecke:[]);
  const abw=d.abwicklung||(erg?erg.abwicklung:0);
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  const deckName=(ANB_DECKUNGEN[d.deckung]||{}).name||"–";
  const matName=esc((findMeasurementMaterial(d.material)||{}).name||"–");
  const massZeilen=Object.keys((ANB_ARTEN[d.art]||{masse:{}}).masse)
   .map(k=>`<tr><td>${esc(k)}</td><td>${esc(ANB_ARTEN[d.art].masse[k].text||"")}</td><td>${esc(Math.round(Number(d[k])||0))} mm</td><td>${(()=>{const mi=anbMindestmass(d.art,k,d.deckung);return mi!==null?"mind. "+mi+" mm":"–"})()}</td></tr>`).join("");
  const segmente=Array.isArray(d.segmente)?d.segmente:[];
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<tr>${cell("Anschluss",esc(anbTitel(d)))}${cell("Deckmaterial",esc(deckName))}</tr>
<tr>${cell("Zuschnittbreite",esc(Math.round(abw))+" mm")}${cell("Gesamtlänge",esc(Math.round(d.laenge||0))+" mm")}</tr>
<tr>${cell("Material",matName)}<td></td></tr>
</table>
<div class="eb-section-head">Schnitt</div>
<div class="eb-diagram">${rsSvg(m,"Schnitt")}</div>
${segmente.length?`<div class="eb-section-head">Segmente</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Segmentlänge (mm)</th><th>Knick</th></tr></thead>
<tbody>${segmente.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(Math.round(s.laenge||0))}</td><td>${s.knick?`${esc(s.knickWinkel||0)}° · ${esc(Math.round(s.knickMass||0))} mm ab Vorderkante`:"–"}</td></tr>`).join("")}</tbody>
</table>`:""}
<div class="eb-section-head">Masse</div>
<table class="eb-cutlist">
<thead><tr><th>Mass</th><th>Bedeutung</th><th>Wert</th><th>Vorgabe</th></tr></thead>
<tbody>${massZeilen}
<tr><td>–</td><td>${d.ausfuehrung==="ort"?"Aufkantung über Dach":"Aufkantung an der Wand"}</td><td>${esc(Math.round(d.ausfuehrung==="ort"?(d.ortAufkantung||0):(d.wandAufkantung||0)))} mm</td><td>–</td></tr>
<tr><td>–</td><td>Umschlag am Blechende</td><td>${esc(Math.round(d.saum||0))} mm</td><td>–</td></tr>
</tbody>
</table>
<div class="eb-section-head">Abwicklung</div>
<table class="eb-cutlist">
<thead><tr><th>Teil</th><th>Abwicklung (mm)</th></tr></thead>
<tbody>${teile.map(t=>`<tr><td>${esc(t.name)}</td><td>${esc(Math.round(t.abwicklung))}</td></tr>`).join("")}</tbody>
</table>
${(erg&&erg.ohneZuschnitt&&erg.ohneZuschnitt.length)?`<div class="note">${erg.ohneZuschnitt.map(n=>esc(n)).join(" und ")} nicht im Zuschnitt enthalten – eigenes Material.</div>`:""}
${(erg&&erg.anzahlBleilappen!==null)?`<div class="note"><b>Anzahl Bleilappen:</b> ${esc(erg.anzahlBleilappen)} (Lattenabstand ${esc(Math.round(d.lattenabstand||0))} mm)</div>`:""}
${stuecke.length?`<div class="eb-section-head">Stückliste</div>
<table class="eb-cutlist">
<thead><tr><th>Stück</th><th>Zuschnitt L × B (mm)</th></tr></thead>
<tbody>${stuecke.map(s=>`<tr><td>${esc(s.nr)}${s.gehrung?" · First":""}</td><td>${esc(pdfLxB(s.laenge,abw))}</td></tr>`).join("")}</tbody>
</table>
${(()=>{const l=stuecke[stuecke.length-1];return (l&&l.gehrung)?`<div class="note">Endstück mit Firstgehrung: ${esc(Math.round(l.laengeOhneGehrung))} mm plus ${esc(Math.round(l.laenge-l.laengeOhneGehrung))} mm Gehrungszugabe.</div>`:""})()}`:""}
${(erg&&erg.warnungen.length)?`<div class="note" style="color:#b42318">${erg.warnungen.map(w=>esc(w)).join("<br>")}</div>`:""}
${(Array.isArray(d.ausmass)&&d.ausmass.length)?`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td><td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`:""}
${zuDruckHtml(d.zuschnitt,abw,"St\u00fcck")}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="einfassung_rund"){
  const d=m.data||{};
  const erg=einfBerechnen(d);
  const abw=d.abwicklung||(erg?erg.abwicklung:0);
  const breiteGesamt=d.breiteGesamt!==undefined&&d.breiteGesamt!==null?d.breiteGesamt:(erg?erg.breiteGesamt:null);
  const anzahlBleilappen=d.anzahlBleilappen!==undefined&&d.anzahlBleilappen!==null?d.anzahlBleilappen:(erg?erg.anzahlBleilappen:null);
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  // ALLE Schnitte, vier je A4-Seite (Ansage des Anwenders, 7.10.2026). Bis
  // v3.264 stand hier genau einer: der Datensatz spiegelt die erste
  // Einfassung auf oberster Ebene, und nur die zeichnete rsSvg(m,"Schnitt").
  // Bei mehreren Einfassungen fehlten die uebrigen im Ausdruck ganz.
  //
  // Geholt werden sie ueber rsSkizzen() - dieselbe Quelle, aus der auch die
  // Ruestansicht zeichnet. Der Ausdruck baut nichts nach (siehe Abschnitt J
  // in pruefstand-vermassung-v3-32).
  // v3.267, Ansage des Anwenders: "die masse unter den schnittskizzen sind
  // nicht noetig". Unter den Schnitten stand bis v3.266 eine Tabelle "Masse"
  // mit a, b und c. Sie war doppelt - jede Zeichnung beschriftet a, b und c
  // selbst - und bei mehreren Einfassungen sogar irrefuehrend: die Tabelle
  // zeigte nur die Werte der ersten (der Datensatz spiegelt sie auf oberster
  // Ebene), waehrend die Schnitte daneben andere Werte trugen. Je Einfassung
  // bleibt die Stueckliste darunter.
  const einfSchnitteHtml=(()=>{
   const alle=(typeof rsSkizzen==="function"?rsSkizzen(m):[])
     .filter(x=>/^Schnitt( \d+)?$/.test(x.titel));
   if(!alle.length)return "";
   const einf=Array.isArray(d.einfassungen)?d.einfassungen:[];
   const titel=i=>{
    const e=einf[i];
    const name=((e&&e.bez)||"").trim()||("Einfassung "+(i+1));
    const dm=Math.round(Number(e&&e.durchmesser)||0);
    return name+(dm>0?" · Ø "+dm+" mm":"");
   };
   let h=`<div class="eb-section-head">Schnitt${alle.length>1?"e":""}</div>`;
   for(let i=0;i<alle.length;i+=4){
    h+=`<div class="eb-diagram-gitter${i?" eb-gitter-neue-seite":""}">`
     +alle.slice(i,i+4).map((sk,j)=>`<div class="eb-diagram">${
        alle.length>1?`<div class="eb-diagram-title">${esc(titel(i+j))}</div>`:""
       }${sk.svg}</div>`).join("")
     +`</div>`;
   }
   return h;
  })();
  // Gespeichert ist unveraendert die Dachneigung; gedruckt wird ab v2.97 der
  // Innenwinkel Dach/Rohr (Dachneigung + 90) - dieselbe Korrektur der
  // Beschriftung wie bei der Kamineinfassung in v2.95 (CLAUDE.md 99.3).
  const deckName=(EINF_DECKUNGEN[d.deckung]||{}).name||"–";
  const matName=esc((findMeasurementMaterial(d.material)||{}).name||"–");
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<!-- v3.267: hier stand "&Oslash; Standrohr". cell() schickt die Beschriftung
     durch esc() - die Entitaet wurde dadurch mitescapet und im Blatt stand
     woertlich "&OSLASH; STANDROHR" (gesehen im erzeugten A4-PDF). Darum das
     Zeichen selbst, nicht die Entitaet. -->
<tr>${cell("Eindeckungsart",esc(deckName))}${cell("Ø Standrohr",esc(Math.round(d.durchmesser||0))+" mm")}</tr>
<tr>${cell("Winkel Dach/Rohr",(d.winkel===0||d.winkel)?esc(Number(d.winkel)+90)+"°":"–")}${cell("Material",matName)}</tr>
<tr>${cell("Abwicklung (Querschnitt)",esc(Math.round(abw))+" mm")}${cell("Breite der gesamten Einfassung",breiteGesamt?esc(Math.round(breiteGesamt))+" mm":"–")}</tr>
<tr>${cell("Zuschnitt L × B",breiteGesamt?esc(pdfLxB(abw,breiteGesamt))+" mm":"–")}${cell("Anzahl Bleilappen",anzahlBleilappen!==null?esc(anzahlBleilappen):"–")}</tr>
<tr>${cell("Lattenabstand",esc(Math.round(d.lattenabstand||0))+" mm")}<td></td></tr>
</table>
${einfSchnitteHtml}
${(()=>{
  // Ab v2.96 koennen mehrere Einfassungen erfasst sein. Gedruckt wird
  // ausschliesslich, was beim Speichern abgelegt wurde - ein einmal
  // gedrucktes Blatt bleibt gleich. Ein Datensatz bis v2.95 hat diese
  // Felder nicht; dann bleiben die Abschnitte weg.
  const liste=Array.isArray(d.einfassungen)?d.einfassungen:[];
  if(liste.length<2&&!Array.isArray(d.zuschnitte))return "";
  const teile=Array.isArray(d.zuschnitte)?d.zuschnitte:[];
  const bl=d.bleilappenGesamt;
  return (teile.length?`<div class="eb-section-head">Stückliste</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Einfassung</th><th>Zuschnitt L × B (mm)</th><th>Bleilappen</th></tr></thead>
<tbody>${teile.map(t=>`<tr><td>${esc(t.nr)}</td>
<td>${esc(t.name)}${t.hinweis?" · "+esc(t.hinweis):""}</td>
<td>${esc(pdfLxB(t.laenge,t.breite))}</td>
<td>${t.bleilappen===null||t.bleilappen===undefined?"–":esc(t.bleilappen)}</td></tr>`).join("")}</tbody>
${(bl!==null&&bl!==undefined)?`<tfoot><tr><td colspan="3">Bleilappen gesamt</td><td>${esc(bl)}</td></tr></tfoot>`:""}
</table>`:"")
   +(d.flaeche_m2?`<div class="note" style="font-size:8pt;color:#68737d">Blechfläche ${
      esc(String(d.flaeche_m2).replace(".",","))} m²</div>`:"")
   +zuDruckHtml(d.rollen,0,"Einfassung")
   +((Array.isArray(d.ausmass)&&d.ausmass.length)?`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td>
<td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`:"");
 })()}
${(erg&&erg.warnungen.length)?`<div class="note" style="color:#b42318">${erg.warnungen.map(w=>esc(w)).join("<br>")}</div>`:""}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="einlaufblech_konisch"){
  const d=m.data||{};
  const pieces=d.pieces||[];
  const engeSeite=d.engeSeite||"rechts";
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  const masseEngeSeite=pieces.map(p=>Number(engeSeite==="links"?p.massLinks:p.massRechts)||0).filter(v=>v>0);
  const repMass=masseEngeSeite.length?masseEngeSeite.reduce((a,b)=>a+b,0)/masseEngeSeite.length:null;
  const restBreite=repMass?(Number(d.abwicklung)-repMass-(Number(einlaufblechKonischSettings.umschlag_oben)||0)-(Number(einlaufblechKonischSettings.umschlag_unten)||0)):null;
  const matName=esc((findMeasurementMaterial(d.material)||{}).name||"–");
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<tr>${cell("Abwicklung",esc(d.abwicklung||"–")+" mm")}${cell("Gesamtlänge",esc(d.gesamtlaenge||0)+" mm")}</tr>
<tr>${d.profil&&d.profil.art==="frei"?cell("Profil","frei, parallel gebogen – Abwicklung gleich, Mass A je Stück"):cell("Dachneigung / Winkel",esc(d.dachneigung||0)+"°")}${cell("Montage",'von '+esc(d.montage||"–")+(d.profil&&d.profil.art==="frei"?"":` (eng ${esc(engeSeite)})`))}</tr>
<tr>${cell("Material",matName)}<td></td></tr>
</table>
<div class="eb-diagram-row">
 <div class="eb-diagram">
  <div class="eb-diagram-title">Schnittskizze</div>
  ${rsSvg(m,"Schnittskizze")}
 </div>
 <div class="eb-diagram">
  <div class="eb-diagram-title">Grundriss</div>
  ${rsSvg(m,"Grundriss")}
 </div>
</div>
${Array.isArray(d.ausmass)&&d.ausmass.length?`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td><td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`:""}
<div class="eb-section-head">Stücke</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Zuschnitt L × B (mm)</th><th>Ger. L</th><th>Ger. R</th><th>Mass links (mm)</th><th>Mass rechts (mm)</th></tr></thead>
<tbody>${pieces.map((p,i)=>{
 const warn=ebkRestbreite(engeSeite==="links"?p.massLinks:p.massRechts,d.abwicklung)<0;
 const linksTxt=engeSeite==="links"?`${esc(p.massLinksEng??0)} (${esc(p.massLinks||0)})`:esc(p.massLinks||0);
 const rechtsTxt=engeSeite==="rechts"?`${esc(p.massRechtsEng??0)} (${esc(p.massRechts||0)})`:esc(p.massRechts||0);
 return `<tr><td>${i+1}</td><td>${esc(pdfLxB(p.laenge,d.abwicklung))}</td><td>${p.gehrungLinks?"Ja":"–"}</td><td>${p.gehrungRechts?"Ja":"–"}</td><td${warn&&engeSeite==="links"?' class="warn"':""}>${linksTxt}${warn&&engeSeite==="links"?" ⚠️":""}</td><td${warn&&engeSeite==="rechts"?' class="warn"':""}>${rechtsTxt}${warn&&engeSeite==="rechts"?" ⚠️":""}</td></tr>`;
}).join("")}</tbody>
</table>
${zuDruckHtml(d.rollen,d.abwicklung,"Stück","Die Konizität wird innerhalb des Streifens angerissen.")}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="freies_profil"||m.type==="dachrandblech"){
  const d=m.data||{};
  const istDrb=m.type==="dachrandblech";
  const schenkel=d.schenkel||[];
  const segmente=d.segmente||[];
  const konisch=!!d.konisch;
  // Die Zuschnittbreite eines Segments ist die Summe seiner Masse - beim
  // konischen Profil die groessere der beiden Seiten, denn der Streifen muss
  // das breitere Ende enthalten. Gerechnet wird nur aus den GESPEICHERTEN
  // Massen, nichts kommt aus dem gerade offenen Formular.
  const fpSegBreite=seg=>{
   const liste=Array.isArray(seg&&seg.massen)?seg.massen:[];
   let l=0,r=0;
   liste.forEach(x=>{
    const a2=Number(x&&x.links), b2=Number(x&&x.rechts), c2=Number(x&&x.mass);
    if(konisch){ l+=Number.isFinite(a2)?a2:0; r+=Number.isFinite(b2)?b2:0; }
    else l+=Number.isFinite(c2)?c2:0;
   });
   return konisch?Math.max(l,r):l;
  };
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  const matName=esc((findMeasurementMaterial(d.material)||{}).name||"–");
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<tr>${cell("Anzahl Schenkel",esc(schenkel.length))}${istDrb?"<td></td>":cell("Konisch",konisch?"Ja":"Nein")}</tr>
<tr>${cell("Material",matName)}<td></td></tr>
</table>
<div class="eb-section-head">Profil</div>
<div class="eb-diagram">${rsSvg(m,"Profil")}</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Länge (mm)</th><th>Winkel (°)</th></tr></thead>
<tbody>${schenkel.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.laenge||0)}</td><td>${esc(s.winkel||0)}</td></tr>`).join("")}</tbody>
</table>
${istDrb&&typeof drbDruckHtml==="function"?drbDruckHtml(d,cell):`<div class="eb-section-head">Segmente</div>
${segmente.map((seg,i)=>`<div style="margin-top:3mm">
<b>Segment ${i+1}</b> · Zuschnitt ${esc(pdfLxB(seg.laenge,fpSegBreite(seg)))} mm
<table class="eb-cutlist">
<thead><tr><th>Schenkel</th>${konisch?"<th>Mass links (mm)</th><th>Mass rechts (mm)</th>":"<th>Mass (mm)</th>"}</tr></thead>
<tbody>${schenkel.map((s,j)=>{
 const mm=(seg.massen&&seg.massen[j])||{};
 return konisch?`<tr><td>${j+1}</td><td>${esc(mm.links||0)}</td><td>${esc(mm.rechts||0)}</td></tr>`:`<tr><td>${j+1}</td><td>${esc(mm.mass||0)}</td></tr>`;
}).join("")}</tbody>
</table>
</div>`).join("")}`}
${(()=>{
 // Ausmass, Flaeche und Zuschnitt nur, wenn sie im Datensatz stehen. Aeltere
 // Aufnahmen (vor v2.77) drucken unveraendert ohne diese Abschnitte, und es
 // wird NICHT neu gerechnet - so bleibt ein einmal gedrucktes Blatt gleich.
 const zeilen=Array.isArray(d.ausmass)?d.ausmass:[];
 const zu=d.zuschnitt||null;
 const flaeche=Number(d.flaeche_m2);
 let html="";
 if(zeilen.length){
  html+=`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${zeilen.map(x=>`<tr><td>${esc(x.pos)}</td><td>${esc(x.bezeichnung)}</td><td>${esc(x.menge)}</td><td>${esc(x.einheit)}</td></tr>`).join("")}</tbody>
</table>`;
 }
 if(Number.isFinite(flaeche)&&flaeche>0){
  html+=`<table class="eb-info-table"><tr>${cell("Blechfl\u00e4che",esc(flaeche.toFixed(2).replace(".",","))+" m\u00b2")}<td></td></tr></table>`;
 }
 html+=zuDruckHtml(zu,0,istDrb?"Stück":"Segment");
 return html;
})()}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="rinne"){
  // Nutzt den zentralen PDF-Kopf und die bestehenden Drucktabellen.
  // Gerechnet wird nur mit den im Datensatz gespeicherten Werten,
  // damit ein spaeter gedrucktes PDF unveraendert bleibt.
  const d=m.data||{};
  const w=rinneWerte(d);
  const varListe=rinneVariable(w.profil);
  const fix=rinneFixSumme(w.profil);
  const stuecke=Array.isArray(d.stuecke)?d.stuecke:[];
  const matName=(findMeasurementMaterial(d.material)||{}).name;
  const mm=v=>{const n=Number(v);return Number.isFinite(n)?(Math.round(n*10)/10).toLocaleString("de-CH"):"\u2013"};
  const seiteText=q=>{
   const l=Array.isArray(q)?q:(q?[q.a,q.b,q.c]:[]);
   return varListe.length?varListe.map((v,j)=>mm(l[j])).join(" / "):"\u2013";
  };
  const wert=st=>{
   // Gespeicherte Ergebnisse bevorzugen, sonst aus dem mitgespeicherten
   // Profil neu rechnen (aeltere Datensaetze ohne Ergebnisfelder).
   const g=rinneStueckRechnen(st,w);
   return {
    l:st.abwicklungLinks!==undefined&&st.abwicklungLinks!==null?st.abwicklungLinks:g.abwicklungLinks,
    r:st.abwicklungRechts!==undefined&&st.abwicklungRechts!==null?st.abwicklungRechts:g.abwicklungRechts,
    z:st.zuschnitt!==undefined&&st.zuschnitt!==null?st.zuschnitt:g.zuschnitt
   };
  };
  const summeZuschnitt=stuecke.reduce((s2,st)=>s2+Number(wert(st).z||0),0);
  const erstes=stuecke[0];
  const skizze=rsSvg(m,"Profilskizze");
  const kopfMasse=varListe.length?varListe.map(v=>v.buchstabe).join(" / "):"\u2013";
  const formel=(varListe.length?varListe.map(v=>v.buchstabe).join(" + ")+" + ":"")+mm(fix)+" mm";
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<tr>${cell2("Material",esc(matName||"\u2013"))}${cell2("Fixmasse gesamt",esc(mm(fix)+" mm"))}</tr>
<tr>${cell2("Variable Masse",esc(kopfMasse))}${cell2("Abwicklung",esc(formel))}</tr>
<tr>${cell2("St\u00fccke",esc(String(stuecke.length)))}${d.flaeche_m2?cell2("Blechfl\u00e4che",esc(String(d.flaeche_m2).replace(".",","))+" m\u00b2"):"<td></td>"}</tr>
</table>
<div class="eb-section-head">Profil</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Bezeichnung</th><th>Art</th><th>L\u00e4nge</th><th>Winkel</th></tr></thead>
<tbody>${w.profil.map((seg,i)=>{
 const v=varListe.find(x=>x.index===i);
 return `<tr><td>${v?esc(v.buchstabe):(i+1)}</td><td>${esc(seg.name||"")}</td>`
  +`<td>${v?"variabel":"fix"}</td><td>${v?"je St\u00fcck":esc(mm(seg.laenge))}</td>`
  +`<td>${esc(mm(seg.winkel))}\u00b0</td></tr>`;
}).join("")}</tbody>
</table>
<div class="eb-section-head">Profilskizze</div>
<div class="eb-diagram">${skizze}</div>
<div class="eb-section-head">Rinnenst\u00fccke</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Links${varListe.length?" "+esc(varListe.map(v=>v.buchstabe).join("/")):""}</th><th>L\u00e4nge M/M</th><th>Rechts${varListe.length?" "+esc(varListe.map(v=>v.buchstabe).join("/")):""}</th><th>Ansetzen L</th><th>Ansetzen R</th><th>Abw. L</th><th>Abw. R</th><th>Zuschnitt L \u00d7 B</th></tr></thead>
<tbody>${stuecke.map((st,i)=>{
 const g=wert(st);
 return `<tr><td>${i+1}</td><td>${esc(seiteText(st.links))}</td><td>${esc(mm(st.laenge))}</td><td>${esc(seiteText(st.rechts))}</td>`
  +`<td>${esc(RINNE_ANSETZ_LABELS[st.ansetzL]||st.ansetzL||"")}</td><td>${esc(RINNE_ANSETZ_LABELS[st.ansetzR]||st.ansetzR||"")}</td>`
  // Die Breite des Streifens ist die groessere der beiden Abwicklungen -
 // ein konisches Stueck muss auf der breiteren Seite Platz haben.
  +`<td>${esc(mm(g.l))}</td><td>${esc(mm(g.r))}</td>`
  +`<td>${esc(pdfLxB(g.z,Math.max(Number(g.l)||0,Number(g.r)||0)))}</td></tr>`;
}).join("")}</tbody>
</table>
${stuecke.some(st=>{const g=wert(st);return Math.round(Number(g.l)||0)!==Math.round(Number(g.r)||0)})
 ?`<div class="note">Bei einem St\u00fcck mit unterschiedlicher Abwicklung links und rechts bestimmt die
<b>gr\u00f6ssere</b> Seite die Streifenbreite.</div>`:""}
<table class="eb-info-table" style="margin-top:2mm">
<tr>${cell2("Zuschnittl\u00e4nge gesamt",esc(mm(summeZuschnitt)+" mm"))}<td></td></tr>
</table>
${(Array.isArray(d.ausmass)&&d.ausmass.length)?`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td><td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`:""}
${zuDruckHtml(d.zuschnitt,0,"St\u00fcck")}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="metalldach"){
  bodyHtml=mdDruckHtml(m,kopfHtml);
 }else if(m.type==="ablaufrohr"){
  bodyHtml=arDruckHtml(m,kopfHtml);
 }else if(m.type==="kamineinfassung"){
  // Gedruckt wird ausschliesslich, was beim Speichern abgelegt wurde - ein
  // einmal gedrucktes Blatt bleibt dadurch gleich, auch wenn spaeter eine
  // Einstellung geaendert wird.
  const d=m.data||{};
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  const mm=v=>esc(Math.round(Number(v)||0));
  const paar=k=>{
   const w=d[k]||{};
   return d.getrennt?(mm(w.l)+" / "+mm(w.r)):mm(w.l);
  };
  const seitenTxt=d.getrennt?" (links / rechts)":"";
  const teile=Array.isArray(d.zuschnitte)?d.zuschnitte:[];
  const bl=d.bleilappen||{};
  const deckName=((typeof EINF_DECKUNGEN==="object"&&EINF_DECKUNGEN[d.deckung])||{}).name||"–";
  const matName=esc((findMeasurementMaterial(d.material)||{}).name||"–");
  // Die Skizze wird aus dem GESPEICHERTEN Datensatz gezeichnet. Fehlen die
  // dafuer noetigen Masse, liefert kamaSkizze() einen Hinweis statt einer
  // Zeichnung - der gehoert nicht ins PDF, deshalb die Pruefung auf <svg.
  const kamSkizze=titel=>{
   const h=rsSvg(m,titel);
   return h?`<div class="eb-diagram">${h}</div>`:"";
  };
  const kamSchnitt=kamSkizze("Schnitt")+(d.getrennt?kamSkizze("Schnitt rechts"):"");
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<tr>${cell("Deckungsmaterial",esc(deckName))}${cell("Material",matName)}</tr>
<tr>${cell("A · vorne bis Vorderkant Kamin",mm(d.a)+" mm")}${cell("D · Hinterkant Kamin bis unter Deckmaterial",mm(d.d)+" mm")}</tr>
<tr>${cell("E · 90°-Aufbug hinten",mm(d.e)+" mm")}${cell("Keil hinterkant Kamin",mm(d.keil)+" mm")}</tr>
<tr>${(()=>{
  // Seit v2.95 stehen hier die am Bau gemessenen Innenwinkel Dach/Wand.
  // Datensaetze bis v2.94 trugen die Neigung vom Senkrechten und werden
  // umgerechnet, damit im PDF nicht die falsche Zahl steht (an den
  // Zuschnitten aendert das nichts - die sind gespeichert).
  const dach=d.winkelBezug==="dach";
  const wv=dach?(Number(d.winkelVorne)||0):90+(Number(d.winkelVorne)||0);
  const wh=dach?(Number(d.winkelHinten)||0):90-(Number(d.winkelHinten)||0);
  return cell("Winkel Dach/Wand vorne",esc(wv)+"°")+cell("Winkel Dach/Wand hinten",esc(wh)+"°");
 })()}</tr>
<tr>${cell("B · Seitenteil vorne"+seitenTxt,paar("b")+" mm")}${cell("C · Seitenteil hinten"+seitenTxt,paar("c")+" mm")}</tr>
<tr>${cell("F · bis Deckmaterial"+seitenTxt,paar("f")+" mm")}${cell("G · unter Deckmaterial"+seitenTxt,paar("g")+" mm")}</tr>
<tr>${cell("Seitliche Höhe"+seitenTxt,paar("hoehe")+" mm")}${cell("Überlappung Knick",mm(d.ueberlappung)+" mm")}</tr>
<tr>${cell("Breite vorne / hinten",mm(d.breiteVorne)+" / "+mm(d.breiteHinten)+" mm")}${cell("Umschlag vorne / hinten / Seite",mm(d.umschlagVorne)+" / "+mm(d.umschlagHinten)+" / "+mm(d.umschlagSeite)+" mm")}</tr>
<tr>${cell("Kaminlänge längs Dach",(d.kaminLaenge?(d.getrennt?mm(d.kaminLaenge.l)+" / "+mm(d.kaminLaenge.r):mm(d.kaminLaenge.l)):"–")+" mm")}${d.flaeche_m2?cell("Blechfläche",esc(String(d.flaeche_m2).replace(".",","))+" m²"):"<td></td>"}</tr>
<tr>${cell("Lattenabstand",d.lattenabstand?mm(d.lattenabstand)+" mm":"–")}<td></td></tr>
</table>
${kamSchnitt?`<div class="eb-section-head">Schnitt</div>${kamSchnitt}`:""}
${teile.length?`<div class="eb-section-head">Stückliste</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Teil</th><th>Zuschnitt L × B (mm)</th><th>Abwicklung aus</th></tr></thead>
<tbody>${teile.map(t=>`<tr><td>${esc(t.nr)}</td><td>${esc(t.name)}${t.seite?" "+esc(t.seite):""}</td>
<td>${esc(pdfLxB(t.laenge,t.breite))}</td>
<td>${esc((t.teile||[]).filter(x=>Number(x.wert)>0).map(x=>x.name+" "+Math.round(Number(x.wert))).join(" + ")||"–")}</td></tr>`).join("")}</tbody>
</table>`:""}
${(Array.isArray(bl.zeilen)&&bl.zeilen.length&&bl.gesamt!==null&&bl.gesamt!==undefined)?`<div class="eb-section-head">Bleilappen</div>
<table class="eb-cutlist">
<thead><tr><th>Seitenteil</th><th>Länge (mm)</th><th>Bleilappen</th></tr></thead>
<tbody>${bl.zeilen.map(x=>`<tr><td>${esc(x.name)}</td><td>${mm(x.laenge)}</td><td>${x.anzahl===null?"–":esc(x.anzahl)}</td></tr>`).join("")}
<tr><td colspan="2">Gesamt</td><td>${esc(bl.gesamt)}</td></tr></tbody>
</table>
<div class="note" style="font-size:8pt;color:#68737d">Je Seitenteil abgerundet aus Länge ÷ Lattenabstand (${mm(bl.lattenabstand||d.lattenabstand)} mm).</div>`:""}
${zuDruckHtml(d.rollen,0,"Teil")}
${(Array.isArray(d.ausmass)&&d.ausmass.length)?`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td><td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`:""}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="dachfenstereinfassung"){
  // Gedruckt wird ausschliesslich, was beim Speichern abgelegt wurde -
  // gleiches Vorgehen wie bei der Kamineinfassung (js/37) direkt darüber.
  const d=m.data||{};
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  const mm=v=>esc(Math.round(Number(v)||0));
  const paar=k=>{
   const w=d[k]||{};
   return d.getrennt?(mm(w.l)+" / "+mm(w.r)):mm(w.l);
  };
  // v3.269: Die Aufbordungshoehen sind seit v3.9x EINE Zahl (nicht mehr je
  // Seite). paar() las sie als {l,r}-Objekt: bei einer Zahl ist w.l leer, im
  // Ausdruck stand "0 mm" - obwohl die Zeichnung F = 80 und Q = 95 zeigte und
  // die Stueckliste damit rechnete (gesehen am Blatt "Nord Nr.1", 8.10.2026).
  // Aeltere Datensaetze tragen sie noch als {l,r}: dort gilt wie beim Laden
  // (js/66) das GROESSERE Mass.
  const hoehe=k=>{
   const w=d[k];
   return (w&&typeof w==="object")?Math.max(Number(w.l)||0,Number(w.r)||0):(Number(w)||0);
  };
  const seitenTxt=d.getrennt?" (links / rechts)":"";
  const teile=Array.isArray(d.zuschnitte)?d.zuschnitte:[];
  const bl=d.bleilappen||{};
  const deckName=((typeof EINF_DECKUNGEN==="object"&&EINF_DECKUNGEN[d.deckung])||{}).name||"–";
  const matName=esc((findMeasurementMaterial(d.material)||{}).name||"–");
  const dfaSkizze=titel=>{
   const h=rsSvg(m,titel);
   return h?`<div class="eb-diagram">${h}</div>`:"";
  };
  // v3.271, Ansage des Anwenders: "im pdf kannst du die tabelle stueckliste
  // entfernen, sie ist dasselbe wie zuschnitt aus rollenblech". Das Blatt zeigt
  // die Zuschnitte (Stueck x Laenge x Breite, mit Positionsnummern) im Abschnitt
  // "Zuschnitt aus Rollenblech". Nur wenn dieser fehlt - es wurde nie eine
  // Rolle gewaehlt - bleibt die Stueckliste als Rueckfall stehen, sonst haette
  // das Blatt gar keine Zuschnittmasse.
  const rollenHtml=zuDruckHtml(d.rollen,0,"Teil");
  const dfaSchnitt=dfaSkizze("Schnitt")+(d.getrennt?dfaSkizze("Schnitt rechts"):"");
  bodyHtml=`${kopfHtml}
<div class="eb-section-head">Angaben</div>
<table class="eb-info-table">
<tr>${cell("Deckungsmaterial",esc(deckName))}${cell("Material",matName)}</tr>
<tr>${cell("Länge Seitenteil"+seitenTxt,paar("laenge")+" mm")}${cell("Saum vorne",mm(d.saumVorne)+" mm")}</tr>
<tr>${cell("Aufbordungshöhe vorne",mm(hoehe("aufVorne"))+" mm")}${cell("Aufbordungshöhe hinten",mm(hoehe("aufHinten"))+" mm")}</tr>
<tr>${cell("Breite oben / unten (Trapez hinten)",mm(d.breiteOben)+" / "+mm(d.breiteUnten)+" mm")}${cell("Seitenteil",d.seitenteilArt==="knick"?"durchgehend mit Knick":"zwei separate Teile, Überlappung "+mm(d.ueberlappung)+" mm")}</tr>
<tr>${cell("Breite vorne / hinten",mm(d.breiteVorne)+" / "+mm(d.breiteHinten)+" mm")}${cell("Umschlag vorne / Seite",mm(d.umschlagVorne)+" / "+mm(d.umschlagSeite)+" mm")}</tr>
<tr>${d.flaeche_m2?cell("Blechfläche",esc(String(d.flaeche_m2).replace(".",","))+" m²"):"<td></td>"}${cell("Lattenabstand",d.lattenabstand?mm(d.lattenabstand)+" mm":"–")}</tr>
${d.ausfuehrung?`<tr>${cell("Ausführung",d.ausfuehrung==="gefalzt"?"gefalzt (senkrechter Falz)":"gepunktet (Seitenteile seitlich angepunktet)")}<td></td></tr>`:""}
</table>
${dfaSchnitt?`<div class="eb-section-head">Schnitt</div>${dfaSchnitt}`:""}
${(teile.length&&!rollenHtml)?`<div class="eb-section-head">Stückliste</div>
<table class="eb-cutlist">
<thead><tr><th>Nr.</th><th>Teil</th><th>Zuschnitt L × B (mm)</th><th>Abwicklung aus</th></tr></thead>
<tbody>${teile.map(t=>`<tr><td>${esc(t.nr)}</td><td>${esc(t.name)}${t.seite?" "+esc(t.seite):""}</td>
<td>${esc(pdfLxB(t.laenge,t.breite))}</td>
<td>${esc((t.teile||[]).filter(x=>Number(x.wert)>0).map(x=>x.name+" "+Math.round(Number(x.wert))).join(" + ")||"–")}</td></tr>`).join("")}</tbody>
</table>`:""}
${(Array.isArray(bl.zeilen)&&bl.zeilen.length&&bl.gesamt!==null&&bl.gesamt!==undefined)?`<div class="eb-section-head">Bleilappen</div>
<table class="eb-cutlist">
<thead><tr><th>Seitenteil</th><th>Länge (mm)</th><th>Bleilappen</th></tr></thead>
<tbody>${bl.zeilen.map(x=>`<tr><td>${esc(x.name)}</td><td>${mm(x.laenge)}</td><td>${x.anzahl===null?"–":esc(x.anzahl)}</td></tr>`).join("")}
<tr><td colspan="2">Gesamt</td><td>${esc(bl.gesamt)}</td></tr></tbody>
</table>
<div class="note" style="font-size:8pt;color:#68737d">Je Seitenteil abgerundet aus Länge ÷ Lattenabstand (${mm(bl.lattenabstand||d.lattenabstand)} mm).</div>`:""}
${rollenHtml}
${(Array.isArray(d.ausmass)&&d.ausmass.length)?`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td><td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`:""}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else if(m.type==="kehle"){
  // Ohne eigenen Zweig faende die Kehle in den allgemeinen Foto-Zweig
  // und wuerde ein Blatt ganz ohne Zahlen drucken. Deshalb hier eine
  // reine Ausgabe der bereits berechneten Werte - keine Aenderung an
  // einem der neun bestehenden Druckzweige.
  const d=m.data||{};
  const erg=kehleBerechnen(d);
  const wert=k=>{
   const v=(d[k]!==undefined&&d[k]!==null)?d[k]:(erg&&erg.ok?erg[k]:null);
   return esc(kehleWert(k,Number(v)));
  };
  const cell=(label,val)=>`<td><label>${esc(label)}</label><div class="val">${val}</div></td>`;
  // Ohne Firstgehrung gibt es keinen Winkel - dann stehen die drei
  // Winkelabschnitte gar nicht erst da, statt Striche zu drucken.
  const mitGehrung=(d.firstgehrung!==false);
  bodyHtml=`${kopfHtml}
${mitGehrung?`<div class="eb-section-head">Eingaben</div>
<table class="eb-info-table">
<tr>${cell("Neigung Hauptdach (NH)",esc(d.nh!==undefined&&d.nh!==null?d.nh+"\u00b0":"\u2013"))}${cell("Neigung Lukarne (NL)",esc(d.nl!==undefined&&d.nl!==null?d.nl+"\u00b0":"\u2013"))}${cell("Gef\u00e4llsl\u00e4nge Lukarne (GL)",esc(d.gl!==undefined&&d.gl!==null?d.gl+" mm":"\u2013"))}</tr>
</table>
<div class="eb-section-head">Hauptresultate</div>
<div class="kehle-print-haupt">
${["b","c","d"].map(k=>`<div><span class="bu">${k}</span><span class="wert">${wert(k)}</span><span class="txt">${esc(KEHLE_LABELS[k])}</span></div>`).join("")}
</div>
<div class="eb-section-head">Weitere Resultate</div>
<table class="eb-cutlist">
<thead><tr><th style="width:10%">Zeichen</th><th>Bezeichnung</th><th style="width:22%">Wert</th></tr></thead>
<tbody>${["A","e","f","g","h","i","k","l","m","n","o","p"].map(k=>`<tr><td>${k}</td><td>${esc(KEHLE_LABELS[k])}</td><td>${wert(k)}</td></tr>`).join("")}</tbody>
</table>`:`<div class="note">Ohne Firstgehrung \u2013 es wurde kein Winkel berechnet.</div>`}
${(()=>{
 // Alles Folgende steht nur, wenn es im Datensatz liegt: eine vor v2.83
 // gespeicherte Kehle druckt unveraendert ohne diese Abschnitte, und es
 // wird nichts nachgerechnet.
 const segs=Array.isArray(d.segmente)?d.segmente:[];
 const matName=(findMeasurementMaterial(d.material)||{}).name;
 const mr=d.mittelrippe==="mit"?"mit Mittelrippe":(d.mittelrippe==="ohne"?"ohne Mittelrippe":"");
 let h="";
 if(matName||d.abwicklung||mr){
  h+=`<div class="eb-section-head">Kehlblech</div>
<table class="eb-info-table"><tr>${cell("Material",esc(matName||"\u2013"))}${cell("Abwicklung",d.abwicklung?esc(d.abwicklung)+" mm":"\u2013")}${cell("Ausf\u00fchrung",esc(mr||"\u2013"))}</tr>
<tr>${cell("Firstgehrung",mitGehrung?"ja":"nein")}${cell("Traufst\u00fcck",Number(d.traufLaenge)>0?esc(Math.round(d.traufLaenge))+" mm":"\u2013")}${cell("Firstst\u00fcck",Number(d.firstLaenge)>0?esc(Math.round(d.firstLaenge))+" mm":"\u2013")}</tr></table>`;
 }
 if(segs.length){
  h+=`<div class="eb-section-head">Zuschnittliste</div>
<table class="eb-cutlist">
<thead><tr><th style="width:10%">Nr.</th><th>L\u00e4nge Stoss/Stoss (mm)</th><th>\u00dcberlappung (mm)</th><th>Zuschnitt L \u00d7 B (mm)</th></tr></thead>
<tbody>${segs.map((sg,i)=>{
   const rolle=sg.rolle==="trauf"?" \u00b7 Traufst\u00fcck":(sg.rolle==="first"?" \u00b7 Firstst\u00fcck":"");
   return `<tr><td>${i+1}${esc(rolle)}</td><td>${esc(Math.round(Number(sg.laenge)||0))}</td><td>${esc(Math.round(Number(sg.ueberlappung)||0))}</td><td>${esc(pdfLxB(sg.zuschnitt!=null?sg.zuschnitt:(Number(sg.laenge)||0)+(Number(sg.ueberlappung)||0),d.abwicklung))}</td></tr>`;
  }).join("")}</tbody>
</table>
<table class="eb-info-table" style="margin-top:2mm"><tr>${cell("Zuschnitt gesamt",esc(Math.round(Number(d.zuschnittSumme)||0))+" mm")}${d.flaeche_m2?cell("Blechfl\u00e4che",esc(Number(d.flaeche_m2).toFixed(2).replace(".",","))+" m\u00b2"):"<td></td>"}<td></td></tr></table>`;
 }
 if(Array.isArray(d.ausmass)&&d.ausmass.length){
  h+=`<div class="eb-section-head">Ausmass</div>
<table class="eb-cutlist">
<thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Einheit</th></tr></thead>
<tbody>${d.ausmass.map(z=>`<tr><td>${esc(z.pos)}</td><td>${esc(z.bezeichnung)}</td><td>${esc(z.menge)}</td><td>${esc(z.einheit)}</td></tr>`).join("")}</tbody>
</table>`;
 }
 h+=zuDruckHtml(d.rollen,d.abwicklung,"Stück");
 return h;
})()}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }else{
  const d=m.data||{};
  const matName=(findMeasurementMaterial(d.material)||{}).name;
  bodyHtml=`${kopfHtml}
${matName?`<div class="eb-section-head">Angaben</div>
<table class="eb-info-table"><tr>${cell2("Material",esc(matName))}<td></td></tr></table>`:""}
${m.note?`<div class="eb-section-head">Notiz</div>
<div class="note">${esc(m.note)}</div>`:""}`;
 }
 const koerperRoh=bodyHtml;
 // Materialliste und Kontrolle - zentral fuer JEDE Art (v3.04). Damit sind
 // die beiden Kategorien im Auswahldialog nicht mehr dauerhaft ausgegraut.
 // Beides kommt aus dem GESPEICHERTEN Datensatz, es wird nichts neu
 // gerechnet: ein einmal gedrucktes Blatt bleibt gleich.
 if(typeof blDruckHtml==="function"&&m.data&&m.data.bleilappenZuschnitt)bodyHtml+=blDruckHtml(m.data.bleilappenZuschnitt);   // v3.402
 bodyHtml+=pdfMateriallisteHtml(m);
 bodyHtml+=pdfKontrolleHtml(m);
 // Fotos und Skizzen haengen bei JEDER Art am Ende des Dokuments.
 bodyHtml+=medienHtml;

 // Gemeinsame Listenauswahl: nur ausgewählte UND vorhandene Abschnitte
 // werden erzeugt - nichts wird per CSS versteckt.
 return {bodyHtml,kopfHtml,koerper:koerperRoh.indexOf(kopfHtml)===0?koerperRoh.slice(kopfHtml.length):koerperRoh};
}

async function printMeasurement(m,opt){
 const proj=allProjects.find(p=>p.id===m.project_id);
 const typeLabels=MEAS_TYPE_LABELS;
 // Das Druckfenster wird erst NACH der Listenauswahl geöffnet - im
 // Klick-Handler von "PDF erstellen" (js/35). Das ist eine frische
 // Benutzeraktion, der Browser blockiert es deshalb nicht.
 // Bucket ist privat: Firmenlogo sowie Foto/Skizzen (nur beim Typ
 // "skizze_foto") brauchen eine signierte URL statt des gespeicherten Pfads.
 const logoSrc=await storageSignedUrl(logoUrl);
 // Seit v2.70 kann JEDE Art Fotos und Skizzen haben.
 // Aeltere Aufnahmen haben nur photo_path - sie drucken genau dieses eine
 // Foto, es wird keines erfunden.
 const photoQuellen=(m.photo_paths&&m.photo_paths.length)?m.photo_paths:(m.photo_path?[m.photo_path]:[]);
 const photoSrcs=(await Promise.all(photoQuellen.map(storageSignedUrl))).filter(Boolean);
 const sketchQuellen=(m.sketch_paths&&m.sketch_paths.length)?m.sketch_paths:(m.sketch_path?[m.sketch_path]:[]);
 const sketchSrcs=(await Promise.all(sketchQuellen.map(storageSignedUrl))).filter(Boolean);
 // Gemeinsamer Anhang fuer alle Fach-Arten: Fotos im Fluss, jede Skizze auf
 // einer eigenen Seite - dieselbe Darstellung wie bei "Skizze / Foto".
 const medienHtml=(photoSrcs.length||sketchSrcs.length)?`
${photoSrcs.map((f,i)=>`<div class="eb-section-head">Foto${photoSrcs.length>1?` ${i+1} von ${photoSrcs.length}`:""}</div>
<div class="pdf-bild"><img class="photo" src="${esc(f)}"></div>`).join("")}
${sketchSrcs.map((s2,i)=>`<div class="sketch-page"><div class="eb-section-head">Skizze${sketchSrcs.length>1?` ${i+1} von ${sketchSrcs.length}`:""}</div>
<div class="pdf-bild"><img class="sketch" src="${esc(s2)}"></div></div>`).join("")}`:"";
 const {bodyHtml}=measPdfAufbau(m,{logoSrc,medienHtml,photoSrcs,sketchSrcs});

 const vor=await pdfDruckVorbereiten(bodyHtml,"eb-section-head",opt);
 if(!vor)return;                       // abgebrochen
 const win=vor.win;
 win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(pdfDateiname(proj?proj.name:"",proj?proj.object:"",typeLabels[m.type]||m.type,m.title))}</title>
<style>
${PDF_LAYOUT_CSS}
</style></head><body>
${pdfZahlenRechts(vor.html)}
${pdfFooterHtml(m)}
</body></html>`);
 win.document.close();
 const doPrint=()=>{try{win.focus();win.print()}catch(e){}};
 win.onload=doPrint;
 setTimeout(doPrint,800);
}

$("closeMeasurements").onclick=()=>{$("measurementsModal").hidden=true};

// ---- Massaufnahme loeschen (v3.287) --------------------------------------
// Gefragt: "Wo habe ich die Moeglichkeit, eine Massaufnahme resp. einen
// Regierapport zu loeschen?" In der neuen Ansicht gab es sie nirgends: das X
// stand nur in den alten Listen. Jetzt hat das Formular selbst einen Knopf,
// sichtbar nur bei einer GESPEICHERTEN Massaufnahme. Was die Datenbank
// ablehnt (RLS meldet ein blockiertes DELETE nicht als Fehler, sondern trifft 0
// Zeilen), wird nicht als Erfolg gemeldet.
function measLoeschenKnopfAktualisieren(){
 const k=$("measDelete"); if(!k)return;
 k.hidden=!currentMeasurementId;
}
async function measLoeschenAusFormular(){
 const id=currentMeasurementId; if(!id)return;
 const frei=(typeof mwStand!=="undefined"&&mwStand&&mwStand.id===id&&mwStand.workflow_status&&mwStand.workflow_status!=="in_bearbeitung");
 if(!await eintragLoeschen("measurements",id,"Diese Massaufnahme wirklich löschen?"
   +(frei?"\n\nSie ist bereits freigegeben – auch Rüstliste, Zuschnitt und Aufgaben dazu fallen weg.":"")))return;
 isDirty=false; currentMeasurementId=null;
 $("measurementEditModal").hidden=true;
 await measEditZurueck();
}
(function measLoeschenBinden(){
 const k=$("measDelete"), m=$("measurementEditModal");
 if(!k||!m)return;
 k.addEventListener("click",measLoeschenAusFormular);
 if(window.MutationObserver)new MutationObserver(measLoeschenKnopfAktualisieren).observe(m,{attributes:true,attributeFilter:["hidden"]});
})();
