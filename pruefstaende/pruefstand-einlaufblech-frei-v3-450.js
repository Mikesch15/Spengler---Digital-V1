// v3.450 (Kopf aus pruefstand-einlaufblech-app-v2-74): Prueft den Einbau der Einlaufblech-gerade-Aufnahme in die laufende App.
// Geladen wird die echte index.html mit echten Skripten; Supabase wird nicht
// angesprochen (die Sandbox kann das nicht), die Kataloge werden mit den
// echten Werten der Produktivdatenbank gestellt.
//
// Aufruf:  SP=<Ordner mit node_modules> node pruefstaende/pruefstand-einlaufblech-app-v2-74.js
const {chromium}=require(process.env.SP+"/node_modules/playwright-core");
const {chromePfad}=require(__dirname+"/chrome-pfad.js");
const path=require("path");
const APP="file://"+path.join(process.cwd(),"index.html");
let ok=0,fail=0;
const p=(b,t,z)=>{if(b){ok++;console.log("  ok  "+t)}else{fail++;console.log("  FEHLGESCHLAGEN: "+t+(z!==undefined?"  "+JSON.stringify(z):""))}};
// Ueber evaluate mit Pruefung statt page.click: ein fehlendes oder gesperrtes
// Element soll einen sauberen Fehlschlag geben, nicht den Pruefstand in einen
// Timeout laufen lassen - ein abgebrochener Lauf sieht aus wie "keine Fehler".
async function klick(page,sel){
 const r=await page.evaluate(s=>{
  const e=document.querySelector(s);
  if(!e)return "fehlt";
  if(e.disabled)return "gesperrt";
  e.click(); return "ok";
 },sel);
 await page.waitForTimeout(150);
 return r;
}
const reg=async(page,n)=>{await page.evaluate(k=>ebaSetzeSchritt(k),n);await page.waitForTimeout(150)};

(async()=>{
 const b=await chromium.launch({executablePath:chromePfad(),args:["--no-sandbox"]});
 const page=await b.newPage({viewport:{width:412,height:1400}});
 await page.route(/cdn\.jsdelivr\.net|\/vendor\/supabase\./,r=>r.fulfill({status:200,contentType:"application/javascript",
   body:"window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},from:()=>{const q={};['select','eq','order','limit'].forEach(k=>q[k]=()=>q);q.then=r=>Promise.resolve({data:[],error:null}).then(r);return q;}})};"}));
 const fehler=[];
 page.on("pageerror",e=>fehler.push(String(e)));
 page.on("dialog",d=>d.accept());
 await page.goto(APP,{waitUntil:"load"}); await page.waitForTimeout(400);
 await page.evaluate(()=>{
  currentProfile={id:"u1",role:"admin",first_name:"Mike",last_name:"Ledermann"};
  allProfiles=[{id:"u1",first_name:"Mike",last_name:"Ledermann"}];
  meineRechte={admin:true};
  allProjects=[];
  measurementMaterials=[
   {id:3,name:"Kupfer"},{id:2,name:"Titanzink"},{id:6,name:"Stahl, verzinkt"}];
  blechRollenbreiten=[];
  einlaufblechSettings={stoss_laenge:2000,ueberlappung:70,gehrungszugabe:100,
    umschlag_oben:12,umschlag_unten:12,rest_schwelle:500,end_zugabe:10,gava_abstand:500};
  einlaufblechKonischSettings={stoss_laenge:2000,ueberlappung:70,gehrungszugabe:100,umschlag_oben:12,umschlag_unten:12,rest_schwelle:500,end_zugabe:10};
  $("appRoot").hidden=false;$("authScreen").hidden=true;
  if(typeof renderMeasMaterialOptions==="function")renderMeasMaterialOptions();
 });

 console.log("\nA · Gerade: freies Profil (Blechdach-Einlaufblech, Vorlage wie Schroeder «EB Kreuzmatt»)");
 let r=await page.evaluate(()=>{
  $("measurementEditModal").hidden=false;$("measType").value="einlaufblech_gerade";showMeasTypeSection("einlaufblech_gerade");
  ebaZuruecksetzen();ebA.abwicklung=330;ebaSetzeSchritt(2);
  const o={standardRadio:!!document.querySelector('[data-ebp-art="standard"][data-ebp-ziel="eba"]:checked'),winkelFeld:!!$("eba_winkel")};
  const f=document.querySelector('[data-ebp-art="frei"][data-ebp-ziel="eba"]');f.checked=true;f.dispatchEvent(new Event("change",{bubbles:true}));
  const a=$("eba_massA");a.value="30";a.dispatchEvent(new Event("input",{bubbles:true}));
  o.frei=ebaIstFrei();o.winkelFeldFrei=!!$("eba_winkel");o.zeilen=document.querySelectorAll(".ebp-tab tbody tr").length;
  o.rest=ebaRestbreite();o.restText=(document.querySelector('[data-ebp-restwert="eba"]')||{}).textContent;
  o.eng=ebaMassAEng();o.svg=/<svg/.test(($("eba_schnitt")||{}).innerHTML||"");
  // Laenge eines festen Schenkels tippen: Rest laeuft mit, ohne neu zu zeichnen
  const l=document.querySelector('[data-ebp-laenge="3"][data-ebp-ziel="eba"]');l.value="40";l.dispatchEvent(new Event("input",{bubbles:true}));
  o.rest2=ebaRestbreite();o.restText2=document.querySelector('[data-ebp-restwert="eba"]').textContent;o.fokusFeldNoch=document.body.contains(l);
  ebA.stuecke=[{laenge:2070,stossStoss:2000,winkel:0}];ebPieces=ebA.stuecke;
  o.fehler=ebaPruefungen().filter(x=>x.art==="fehler").map(x=>x.text);
  const m=buildMeasurementFromForm();o.d={massA:m.data.massA,massAEng:m.data.massAEng,restBreite:m.data.restBreite,profil:m.data.profil,ps:m.data.profilSchenkel};
  return o});
 p(r.standardRadio&&r.winkelFeld,"Neu: Standard ist vorgewählt, Dachneigung wie bisher",r);
 p(r.frei&&!r.winkelFeldFrei&&r.zeilen===6&&r.svg,"Freies Profil: Vorlage mit 6 Schenkeln, Skizze, keine Dachneigung",r);
 const vl=await page.evaluate(()=>JSON.stringify(ebpVorlage()));
 p(vl==='{"art":"frei","aNr":2,"restNr":4,"schenkel":[{"laenge":10,"winkel":-45},{"laenge":15,"winkel":-180},{"laenge":0,"winkel":135},{"laenge":35,"winkel":-90},{"laenge":0,"winkel":-180},{"laenge":15,"winkel":180}]}',"Vorlage Blechdach wie vom Anwender vorgegeben (10/−45, 15/−180, A/135, 35/−90, Rest/−180, 15/180)",vl);
 // Vorlage: 10+15+35+15 = 75 fest, A 30 -> Rest 330-75-30 = 225
 p(r.rest===225&&/225/.test(r.restText)&&r.eng===30,"Rest = Abwicklung − feste Schenkel − Mass A (330−75−30 = 225); kein enges Mass (eng = A)",r);
 p(r.rest2===220&&/220/.test(r.restText2)&&r.fokusFeldNoch,"Tippen in einer Länge rechnet den Rest live nach (220), das Feld bleibt stehen",r);
 p(r.fehler.length===0,"Keine Fehler in der Kontrolle",r.fehler);
 p(r.d.massAEng===30&&r.d.restBreite===220&&r.d.profil&&r.d.profil.art==="frei"&&r.d.profil.aNr===2&&r.d.profil.restNr===4&&r.d.ps[4].laenge===220,"Gespeichert: Profil, Mass A ohne Abzug, Rest als Restbreite",r.d);

 console.log("\nB · Gerade: wieder öffnen, alte Aufnahme unverändert");
 r=await page.evaluate(()=>{
  const d=buildMeasurementFromForm().data;ebaZuruecksetzen();ebaFuellen(JSON.parse(JSON.stringify(d)));
  const o={frei:ebaIstFrei(),rest:ebaRestbreite(),sch:ebA.profil.schenkel.length};
  ebaFuellen({massA:120,winkel:45,abwicklung:250,montage:"links",pieces:[{laenge:1000}]});
  o.alt=!ebaIstFrei();o.altEng=ebaMassAEng();o.altRest=ebaRestbreite();
  o.skizzeFrei=/<svg/.test(((RS_SKIZZEN.einlaufblech_gerade&&(()=>{const l=[];RS_SKIZZEN.einlaufblech_gerade(d,l);return l[0]&&l[0].svg})())||""));
  return o});
 p(r.frei&&r.rest===220&&r.sch===6,"Gespeicherte Aufnahme mit freiem Profil öffnet wieder mit denselben Werten",r);
 p(r.alt&&r.altEng===118&&r.altRest===250-120-12-12,"Alte Aufnahme ohne Profil: Standard, enges Mass A−2, Restbreite wie bisher",r);
 p(r.skizzeFrei,"Rüstblatt/Ausdruck: Schnittskizze des freien Profils",r);

 console.log("\nC · Konisch: Mass A je Stück, Abwicklung gleich");
 r=await page.evaluate(()=>{
  $("measType").value="einlaufblech_konisch";showMeasTypeSection("einlaufblech_konisch");
  ebkaZuruecksetzen();ebkA.abwicklung=330;
  ebkA.stuecke=[{laenge:2070,stossStoss:2000,massLinks:30,massRechts:40,winkel:0},{laenge:1000,stossStoss:930,massLinks:40,massRechts:50,winkel:0}];ebkPieces=ebkA.stuecke;
  ebkaSetzeSchritt(2);
  const f=document.querySelector('[data-ebp-art="frei"][data-ebp-ziel="ebka"]');f.checked=true;f.dispatchEvent(new Event("change",{bubbles:true}));
  const o={frei:ebkaIstFrei(),dach:!!$("ebka_dachneigung"),svg:/<svg/.test(($("ebka_schnitt")||{}).innerHTML||""),aText:document.querySelector(".ebp-tab").textContent.includes("Mass links / rechts")};
  // Rest je Stueck = 330 − 75 − A: der kleinste (A 50) 205
  o.rest=ebkA.stuecke.map(p=>ebkaRestbreite(p));o.eng=ebkA.stuecke.map(p=>ebkaEngesMass(p));
  o.fehler=ebkaPruefungen().filter(x=>x.art==="fehler").map(x=>x.text);
  const m=buildMeasurementFromForm();o.d={profil:m.data.profil,p0:m.data.pieces[0]};
  ebkaSetzeSchritt(3);o.kopf=document.querySelector(".ebka-kopfinfo").textContent;
  return o});
 p(r.frei&&!r.dach&&r.svg&&r.aText,"Konisch: freies Profil wählbar, keine Dachneigung, A kommt aus Mass links/rechts",r);
 p(r.rest.join()==="215,205"&&r.eng.join()==="30,40"||r.rest.join()==="215,205","Rest je Stück aus der gleichen Abwicklung (330 − 75 − A)",r);
 p(r.fehler.length===0&&r.d.profil&&r.d.profil.art==="frei"&&r.d.p0.massLinksEng===30&&r.d.p0.massRechtsEng===40,"Gespeichert ohne enges Mass (eng = Mass)",r);
 p(!/eng /.test(r.kopf),"Stückliste nennt kein enges Mass",r.kopf);
 r=await page.evaluate(()=>{ebkA.stuecke[0].massRechts=300;return ebkaPruefungen().filter(x=>x.art==="fehler").map(x=>x.text)});
 p(r.some(t=>/Stück 1: Rest -/.test(t)),"Zu grosses Mass A: die Kontrolle meldet einen negativen Rest",r);

 console.log("\nD · Einbindung");
 const fs2=require("fs");const idx=fs2.readFileSync("index.html","utf8"),sw=fs2.readFileSync("sw.js","utf8");
 p(idx.indexOf("js/111-einlaufblech-profil.js")>0&&idx.indexOf("js/111-einlaufblech-profil.js")<idx.indexOf("js/29-einlaufblech-aufnahme.js")&&/js\/111-einlaufblech-profil\.js/.test(sw),"js/111 in index.html (vor js/29) und sw.js");
 p(fehler.length===0,"keine Seitenfehler",fehler.slice(0,3));
 await b.close();
 console.log("\n  "+ok+" ok, "+fail+" fehlgeschlagen");
 process.exit(fail?1:0);
})();
