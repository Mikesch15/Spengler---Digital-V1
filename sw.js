/* Service Worker für Spengler-DIGITAL
   Aufgabe: die App-Hülle (HTML, CSS, JS, Icons) offline verfügbar halten.
   Die Daten selbst kommen weiterhin live von Supabase.

   Der fetch-Handler unten fragt IMMER zuerst das Netz (cache: "reload") und
   greift nur ohne Verbindung auf den Zwischenspeicher zurück. Eine alte
   CACHE-Version liefert deshalb keine alte App aus. Sie wird trotzdem mit
   der sichtbaren Versionsnummer in index.html mitgezählt, damit der
   Offline-Bestand zur ausgelieferten Fassung passt. */

// Muss zur Versionsnummer auf dem Startbildschirm in index.html passen.
const CACHE = "spengler-digital-3.450";

const SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  // ?v=1 hier absichtlich, unabhaengig von der CACHE-Versionsnummer oben:
  // Chrome/Android prueft installierte PWAs nur gelegentlich auf ein
  // geaendertes Manifest und aktualisiert das Home-Bildschirm-Icon nur,
  // wenn sich die Icon-URL selbst eindeutig unterscheidet. Bei einem
  // erneuten Logo-Wechsel diese Zahl (hier UND in manifest.json UND in
  // index.html) einfach weiterzaehlen. Auf iOS greift das nicht - dort
  // wird ein einmal zum Home-Bildschirm hinzugefuegtes Icon nie neu
  // geladen, das lässt sich von der App-Seite aus nicht beeinflussen.
  "./icon-192.png?v=2",
  "./icon-512.png?v=2",
  "./css/01-basis.css",
  "./css/02-responsive.css",
  "./css/03-druck.css",
  "./css/04-rechte.css",
  "./css/05-ansicht2.css",
  "./js/01-basis.js",
  "./js/02-feedback.js",
  "./js/03-login.js",
  "./js/04-start-suche.js",
  "./js/05-daten-laden.js",
  "./js/05a-rechte.js",
  "./js/06-rapport.js",
  "./js/07-einstellungen.js",
  "./js/08-katalog-blitzschutz.js",
  "./js/09-projekte.js",
  "./js/10-massaufnahme.js",
  "./js/11-einlaufblech-gerade.js",
  "./js/12-rinne-halbrund.js",
  "./js/12b-mauerabdeckung.js",
  "./js/13-einlaufblech-konisch.js",
  "./js/14-freies-profil.js",
  "./js/15-einlaufblech-stueckliste.js",
  "./js/16-massaufnahme-formular.js",
  "./js/17-ausmass.js",
  "./js/18-app-start.js",
  "./js/19-lukarne.js",
  "./js/20-anschlussblech.js",
  "./js/21-einfassung-rund.js",
  "./js/22-system-admin.js",
  "./js/23-verlauf.js",
  "./js/24-projekt-cockpit.js",
  "./js/25-kehle.js",
  "./js/26-rinne.js",
  "./js/27-offline.js",
  "./js/28-rinne-aufnahme.js",
  "./js/29-einlaufblech-aufnahme.js",
  "./js/30-einlaufblech-konisch-aufnahme.js",
  "./js/31-freies-profil-aufnahme.js",
  "./js/32-mauerabdeckung-aufnahme.js",
  "./js/33-zuschnitt.js",
  "./js/34-kehle-aufnahme.js",
  "./js/35-pdf-listen.js",
  "./js/36-lukarne-aufnahme.js",
  "./js/37-kamin-aufnahme.js",
  "./js/38-einfassung-aufnahme.js",
  "./js/39-rinne-aufnahme.js",
  "./js/40-anschlussblech-aufnahme.js",
  "./js/41-hilfe.js",
  "./js/42-reste.js",
  "./js/43-warteschlange.js",
  "./js/44-workflow.js",
  "./js/45-aufgaben.js",
  "./js/46-admin-uebersicht.js",
  "./js/47-projektmodule.js",
  "./js/48-projekt-material.js",
  "./js/49-projekt-zuschnitt.js",
  "./js/50-reservierung.js",
  "./js/51-werkstatt.js",
  "./js/52-vorlagen.js",
  "./js/53-versionen.js",
  "./js/54-zurueck.js",
  "./js/55-winkel.js",
  "./js/56-material-zuschnitt.js",
  "./js/57-rapport-material.js",
  "./js/58-ruestliste.js",
  "./js/59-lagerbestand.js",
  "./js/60-ruestskizzen.js",
  "./js/61-materialstaerke.js",
  "./js/62-masse.js",
  "./js/63-angebote.js",
  "./js/64-ausfuehrung.js",
  "./js/65-leistungen.js",
  "./js/66-dachfenster-aufnahme.js",
  "./js/67-was-ist-neu.js",
  "./js/69-email-auth.js",
  "./js/70-ansicht2.js",
  "./js/71-zaehlwerk.js",
  "./js/72-zaehlwerk-uebersicht.js",
  "./js/73-einrichtung.js",
  "./js/74-beispielkatalog.js",
  "./js/75-kontrollen.js",
  "./js/76-kontowechsel.js",
  "./js/77-abwicklung.js",
  "./js/78-abwicklung-ui.js",
  "./js/79-offerte-erstellen.js",
  "./js/80-ruestblatt.js",
  "./js/81-fingerabdruck.js",
  "./js/82-lieferanten-lager.js",
  "./js/83-katalog-position.js",
  "./js/84-app-dialoge.js",
  "./js/85-komplettausmass.js",
  "./js/86-plausibilitaet.js",
  "./js/87-abacus-parser.js",
  "./js/88-nachkalkulation.js",
  "./js/89-dachrandblech.js",
  "./js/90-wetter.js",
  "./js/91-ics-parser.js",
  "./js/92-termine.js",
  "./js/93-zeitmessung.js",
  "./js/94-outlook.js",
  "./js/95-google-kalender.js",
  "./js/96-kalender-abo.js",
  "./js/97-massaufnahme-teilen.js",
  "./js/98-einstellungen-firma.js",
  "./js/99-metalldach.js",
  "./js/100-metalldach-aufnahme.js",
  "./js/101-bleilappen.js",
  "./js/102-ablaufrohr.js",
  "./js/103-ablaufrohr-aufnahme.js",
  "./js/104-cad-teile.js",
  "./js/105-zuschnittrechner.js",
  "./js/106-cad-senden.js",
  "./js/107-uebersicht.js",
  "./js/108-biegekern.js",
  "./js/109-biegemaschinen.js",
  "./js/110-biegeanalyse.js",
  "./js/111-einlaufblech-profil.js",
  "./img/startbanner.jpg",
  // v3.200: fest im Projekt statt vom CDN - sonst laesst sich eine Offerte
  // ohne Verbindung nicht erzeugen (siehe vendor/README.md).
  // v3.205: supabase-js gehoert in den Vorrat, nicht auf einen fremden
  // Server. Ohne diese Datei startet die App ueberhaupt nicht - und der
  // fetch-Handler unten gibt fremde Adressen unveraendert ans Netz weiter,
  // kann sie also gar nicht aufheben. Ob die App ohne Verbindung hochkam,
  // hing damit allein am Browser-Zwischenspeicher.
  //
  // xlsx.full.min.js steht ABSICHTLICH NICHT hier: 880 kB, die sonst jede
  // Installation bezahlen muesste, fuer zwei seltene Funktionen. Sie wird
  // bei Bedarf nachgeladen (xlsxLaden in js/01) und landet dann von selbst
  // im Zwischenspeicher - der fetch-Handler hebt jede Antwort aus dem
  // eigenen Haus auf.
  "./vendor/supabase.umd.min.js",
  "./vendor/jspdf.umd.min.js"
];

/* v3.449: Die Installation legt jede Datei einzeln ab und uebergeht dabei Fehler (siehe unten). Bei schwachem Netz fehlte
   so eine einzelne Datei im Zwischenspeicher - ohne Netz kam sie dann gar nicht, und die App meldete z. B.
   "einfFormularFuellen is not defined" (js/21 fehlte, keine Massaufnahme liess sich mehr oeffnen). Nach jedem
   erfolgreichen Laden der Seite holt shellErgaenzen deshalb nach, was in DIESER Fassung noch fehlt. */
function shellErgaenzen() {
  return caches.open(CACHE).then(cache => Promise.all(SHELL.map(url =>
    cache.match(url).then(da => da ? null :
      fetch(new Request(url, { cache: "reload" }))
        .then(res => res.ok ? cache.put(url, res) : null)
        .catch(() => null)))))
    .catch(() => null);
}

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      // einzeln ablegen: eine fehlende Datei bricht nicht die ganze Installation ab
      .then(cache => Promise.all(SHELL.map(url =>
        fetch(new Request(url, { cache: "reload" }))
          .then(res => res.ok ? cache.put(url, res) : null)
          .catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(namen => Promise.all(namen.filter(n => n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

/* Zuerst Netz, dann Cache. So sieht man Änderungen sofort und die App
   funktioniert trotzdem, wenn das Handy gerade kein Netz hat.

   v3.219, ECHTER FEHLER - so ist er aufgetreten: Nach der Umstellung auf
   v3.218 meldete die App beim Öffnen "Fehler (unerledigt): Cannot set
   properties of null (setting 'textContent')" und liess niemanden mehr
   hinein. Ursache war KEIN Fehler in v3.218, sondern eine GEMISCHTE
   App-Hülle auf dem Gerät: das neue index.html zusammen mit dem alten
   js/03-login.js aus dem Zwischenspeicher. Das alte Login setzte dort eine
   Zeile ("Angemeldet als ..."), die es im neuen index.html nicht mehr gibt.

   Möglich war das an zwei Stellen:

   1. caches.match(req) ohne Cache-Namen durchsucht ALLE Zwischenspeicher,
      auch den der Vorversion. Schlägt beim Aktualisieren eine einzige
      Anfrage fehl (wackliges Netz auf der Baustelle), kam genau diese eine
      Datei aus der alten Fassung - und passte nicht mehr zum Rest. Gesucht
      wird deshalb nur noch im Zwischenspeicher DIESER Fassung.

   2. Der Rückfall auf ./index.html galt für jede Anfrage. Eine fehlende
      .js-Datei bekam damit HTML geliefert; der Browser versuchte, es als
      Programm auszuführen. Das gilt jetzt nur noch für eine echte
      Seitennavigation.

   Eine Datei, die weder aus dem Netz noch aus dieser Fassung kommt, wird
   jetzt als Fehler gemeldet statt falsch beantwortet. Lieber eine Datei,
   die fehlt, als eine, die nicht zum Rest passt. */
/* v3.377: Antippen der Benachrichtigung "Zeit laeuft" (js/93) oeffnet die App bzw. holt sie nach vorn. */
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      for (const c of list) { if ("focus" in c) return c.focus(); }
      return self.clients.openWindow ? self.clients.openWindow("./") : null;
    })
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== self.location.origin) return;

  // cache: "reload" umgeht den Zwischenspeicher des Browsers. Ohne das
  // liefert GitHub Pages bis zu zehn Minuten lang die alte Fassung einer
  // gerade hochgeladenen Datei.
  event.respondWith(
    fetch(new Request(req, { cache: "reload" }))
      .then(res => {
        // v3.318: nur ERFOLGREICHE Antworten aufheben. Bis v3.317 landete auch ein 404/500 im Zwischenspeicher und
        // ueberschrieb dort die gute Kopie derselben Datei - ohne Verbindung kam dann die Fehlerseite statt der App.
        if (res.ok) {
          const kopie = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, kopie)).catch(() => {});
          // v3.449: nach dem Laden der Seite fehlende Dateien der App-Huelle nachholen (siehe shellErgaenzen)
          if (req.mode === "navigate" && event.waitUntil) event.waitUntil(shellErgaenzen());
          return res;
        }
        // v3.449: Fehlerantwort (404/500, z. B. waehrend GitHub Pages neu ausliefert) - lieber die gute Kopie
        // DIESER Fassung als gar keine Datei. Ohne Kopie bleibt es bei der Fehlerantwort.
        return caches.open(CACHE).then(cache => cache.match(req)).then(treffer => treffer || res).catch(() => res);
      })
      .catch(() => caches.open(CACHE).then(cache =>
        cache.match(req).then(treffer => {
          if (treffer) return treffer;
          // Nur eine echte Seitennavigation darf auf die Startseite ausweichen.
          if (req.mode === "navigate") return cache.match("./index.html");
          return Response.error();
        })
      ))
  );
});
