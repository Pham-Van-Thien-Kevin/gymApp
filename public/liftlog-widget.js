// icon-color: blue; icon-glyph: dumbbell;
// Liftlog-widget voor Scriptable (iPhone). Kopieer dit script via Liftlog → iPhone-widget:
// daar worden de drie waarden hieronder ingevuld.
//
// Hoe het werkt: je logt één keer in. Je wachtwoord gaat rechtstreeks naar de
// inlogserver en wordt niet bewaard; enkel de sessie staat in de Keychain (de versleutelde
// opslag van iOS). Daarna haalt de widget je cijfers op. Het script verandert nooit gegevens.

const APP = "__APP_URL__";
const SUPABASE = "__SUPABASE_URL__";
const KEY = "__SUPABASE_KEY__"; // de publieke sleutel, dezelfde als in de app

const SESSION = "liftlog-session";
const LAST_DATA = "liftlog-data";

// De donkere kleuren van Liftlog.
const TEXT = new Color("#eaeef6");
const MUTED = new Color("#a3abba");
const CARD = new Color("#1a2230");
const RINGS = ["#7aa5ff", "#b69cff", "#5fd6b4"]; // van buiten naar binnen

const read = (name) => (Keychain.contains(name) ? JSON.parse(Keychain.get(name)) : null);
const write = (name, value) => Keychain.set(name, JSON.stringify(value));
const forget = (name) => Keychain.contains(name) && Keychain.remove(name);
const now = () => Math.floor(Date.now() / 1000);

// --- Inloggen -------------------------------------------------------------------

async function requestSession(grant, body) {
  const request = new Request(`${SUPABASE}/auth/v1/token?grant_type=${grant}`);
  request.method = "POST";
  request.headers = { apikey: KEY, "Content-Type": "application/json" };
  request.body = JSON.stringify(body);
  const json = await request.loadJSON();
  const status = request.response.statusCode;
  if (status !== 200) return { status };
  const session = { access_token: json.access_token, refresh_token: json.refresh_token, expires_at: now() + json.expires_in };
  write(SESSION, session);
  return { status, session };
}

/** Een geldige sessie, of null als je (opnieuw) moet inloggen. */
async function getSession() {
  const session = read(SESSION);
  if (!session) return null;
  // Een sessie is een uur geldig. Bijna voorbij → een nieuwe vragen.
  if (session.expires_at - now() > 300) return session;
  const result = await requestSession("refresh_token", { refresh_token: session.refresh_token });
  if (result.session) return result.session;
  // 400, 401 of 403: de sessie bestaat niet meer. Een andere fout (server even weg) is tijdelijk.
  if (![400, 401, 403].includes(result.status)) throw new Error("Server niet bereikbaar");
  forget(SESSION);
  return null;
}

async function login() {
  const alert = new Alert();
  alert.title = "Inloggen bij Liftlog";
  alert.message = "Je wachtwoord wordt niet bewaard.";
  alert.addTextField("E-mailadres").setEmailAddressKeyboard();
  alert.addSecureTextField("Wachtwoord");
  alert.addAction("Inloggen");
  alert.addCancelAction("Annuleren");
  if ((await alert.present()) === -1) return null;
  const { session } = await requestSession("password", { email: alert.textFieldValue(0).trim(), password: alert.textFieldValue(1) });
  if (!session) await say("Inloggen mislukt", "Controleer je e-mailadres en wachtwoord.");
  return session ?? null;
}

async function logout() {
  const session = read(SESSION);
  forget(SESSION);
  forget(LAST_DATA);
  if (!session) return;
  try {
    const request = new Request(`${SUPABASE}/auth/v1/logout?scope=local`);
    request.method = "POST";
    request.headers = { apikey: KEY, Authorization: `Bearer ${session.access_token}` };
    await request.load();
  } catch {
    // Geen verbinding: op deze iPhone ben je in elk geval uitgelogd.
  }
}

async function say(title, message) {
  const alert = new Alert();
  alert.title = title;
  alert.message = message;
  alert.addAction("OK");
  await alert.present();
}

// --- Gegevens -------------------------------------------------------------------

/** De app leest je sessie uit een cookie, net als in de browser. Wij maken die cookie na. */
function sessionCookie(session) {
  const project = SUPABASE.replace(/^https?:\/\//, "").split(/[.:/]/)[0];
  // Geen echte refresh token meesturen: enkel dit script vernieuwt de sessie.
  const value = JSON.stringify({ access_token: session.access_token, refresh_token: "widget", expires_at: session.expires_at, token_type: "bearer" });
  const base64 = Data.fromString(value).toBase64String().replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `sb-${project}-auth-token=base64-${base64}`;
}

/** Geeft { data, old } terug. Zonder internet krijg je de vorige gegevens (old: true). */
async function getData() {
  try {
    const session = await getSession();
    if (!session) return { data: null };
    const request = new Request(`${APP}/widget-data`);
    request.headers = { Cookie: sessionCookie(session) };
    const data = await request.loadJSON();
    if (request.response.statusCode !== 200) throw new Error("Geen gegevens");
    write(LAST_DATA, data);
    return { data, old: false };
  } catch {
    return { data: read(LAST_DATA), old: true };
  }
}

// --- Tekenen --------------------------------------------------------------------

function addText(stack, text, size, { color = TEXT, bold = false, lines = 1 } = {}) {
  const item = stack.addText(text);
  item.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  item.textColor = color;
  item.lineLimit = lines;
  item.minimumScaleFactor = 0.8;
  return item;
}

const score = ({ value, total }) => (total > 0 ? `${value}/${total}` : String(value));

/** Zeven tekens voor ma t/m zo: gevuld = getraind, open = gepland, streepje = niets. */
const weekDots = (data) => data.days.map((day) => ({ gedaan: "●", gepland: "○", leeg: "–" })[day.state]).join(" ");

/** Welke stukken van de boog (270°) teken je? Zelfde regels als ringArcs() in de app. */
function ringArcs({ value, total }, radius) {
  if (total < 2 || total > 8) {
    const fraction = total > 0 ? Math.min(1, value / total) : 0;
    return { track: [[0, 270]], fill: fraction > 0 ? [[0, 270 * fraction]] : [] };
  }
  const gap = (3 / radius) * (180 / Math.PI);
  const size = (270 - gap * (total - 1)) / total;
  const track = Array.from({ length: total }, (_, i) => [i * (size + gap), i * (size + gap) + size]);
  return { track, fill: track.slice(0, value) };
}

/** De weekschijf als afbeelding. white: voor het toegangsscherm, waar iOS de kleur kiest. */
function drawRings(rings, size, white = false) {
  const context = new DrawContext();
  context.size = new Size(size, size);
  context.opaque = false;
  context.respectScreenScale = true;
  context.setLineWidth(size * 0.09);

  // Scriptable kan geen boog tekenen, dus maken we er korte rechte lijntjes van (3° per stuk).
  const drawArc = ([from, to], radius) => {
    const path = new Path();
    const steps = Math.max(1, Math.ceil((to - from) / 3));
    for (let step = 0; step <= steps; step++) {
      const angle = ((from + ((to - from) * step) / steps + 135) * Math.PI) / 180; // 0° = links onderaan
      const point = new Point(size * (0.5 + (radius / 100) * Math.cos(angle)), size * (0.5 + (radius / 100) * Math.sin(angle)));
      if (step === 0) path.move(point);
      else path.addLine(point);
    }
    context.addPath(path);
    context.strokePath();
  };

  rings.forEach((ring, index) => {
    const radius = 42 - index * 12;
    const color = white ? "#ffffff" : RINGS[index];
    const { track, fill } = ringArcs(ring, radius);
    context.setStrokeColor(new Color(color, 0.25));
    track.forEach((arc) => drawArc(arc, radius));
    context.setStrokeColor(new Color(color));
    fill.forEach((arc) => drawArc(arc, radius));
  });
  return context.getImage();
}

function addRings(stack, rings, size, white) {
  stack.addImage(drawRings(rings, size, white)).imageSize = new Size(size, size);
}

/** Per ring een regel: "2/4 Trainingen", met het cijfer in de kleur van de boog. */
function addScores(stack, rings, size) {
  rings.forEach((ring, index) => {
    const line = stack.addStack();
    line.centerAlignContent();
    addText(line, score(ring), size, { color: new Color(RINGS[index]), bold: true });
    line.addSpacer(4);
    addText(line, ring.label, size - 2, { color: MUTED });
  });
}

function buildWidget({ data, old }, family) {
  const widget = new ListWidget();
  widget.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

  if (!data) {
    // Geen sessie: een tik opent dit script, en dat vraagt je om in te loggen.
    widget.url = `scriptable:///run/${encodeURIComponent(Script.name())}`;
    addText(widget, "Liftlog", 14, { bold: true });
    addText(widget, old ? "Geen verbinding" : "Tik om in te loggen", 12, { color: MUTED, lines: 2 });
    return widget;
  }
  widget.url = APP + data.path;

  // Toegangsscherm: weinig plaats, en iOS kiest zelf de kleur.
  if (family === "accessoryInline") {
    widget.addText(`${score(data.rings[0])} · ${data.title}`);
    return widget;
  }
  if (family === "accessoryCircular") {
    addRings(widget, data.rings, 58, true);
    return widget;
  }
  if (family === "accessoryRectangular") {
    widget.addText(`${score(data.rings[0])} deze week`).font = Font.boldSystemFont(14);
    widget.addText(data.title).font = Font.systemFont(12);
    widget.addText(weekDots(data)).font = Font.systemFont(12);
    return widget;
  }

  widget.backgroundColor = CARD;
  if (family === "small") {
    addRings(widget, data.rings, 66);
    widget.addSpacer(6);
    addScores(widget, data.rings, 13);
  } else {
    const row = widget.addStack();
    row.centerAlignContent();
    addRings(row, data.rings, 116);
    row.addSpacer(16);
    const right = row.addStack();
    right.layoutVertically();
    addText(right, data.title, 14, { bold: true });
    right.addSpacer(4);
    addScores(right, data.rings, 14);
    right.addSpacer(4);
    for (const line of data.lines.slice(0, family === "large" ? 4 : 2)) addText(right, `${line.text} · ${line.detail}`, 11, { color: MUTED });
    row.addSpacer();
  }
  if (old) addText(widget, "Geen verbinding: vorige gegevens", 9, { color: MUTED });
  return widget;
}

// --- Start ----------------------------------------------------------------------

async function main() {
  // Als widget: tekenen en klaar.
  if (config.runsInWidget || config.runsInAccessoryWidget) {
    Script.setWidget(buildWidget(await getData(), config.widgetFamily));
    return;
  }
  // Zelf uitgevoerd in Scriptable: inloggen, een voorbeeld zien of uitloggen.
  if (!read(SESSION) && !(await login())) return;
  const menu = new Alert();
  menu.title = "Liftlog";
  menu.message = "Je bent ingelogd. Voeg nu een Scriptable-widget toe aan je beginscherm.";
  menu.addAction("Voorbeeld klein");
  menu.addAction("Voorbeeld middelgroot");
  menu.addDestructiveAction("Uitloggen");
  menu.addCancelAction("Sluiten");
  const choice = await menu.presentSheet();
  if (choice === 0) await buildWidget(await getData(), "small").presentSmall();
  if (choice === 1) await buildWidget(await getData(), "medium").presentMedium();
  if (choice === 2) await logout();
}

try {
  await main();
} catch {
  if (!config.runsInWidget && !config.runsInAccessoryWidget) await say("Geen verbinding", "Controleer je internet en probeer opnieuw.");
}
Script.complete();
