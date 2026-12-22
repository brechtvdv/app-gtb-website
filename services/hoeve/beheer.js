import { timingSafeEqual, createHash } from 'crypto';
import * as db from './databank.js';
import { airbnb, alleBezet } from './agenda.js';
import { controleerPeriode, isDatum, nachten, overlapt, vandaag } from './validatie.js';

const { BEHEER_GEBRUIKER = 'hoeve', BEHEER_WACHTWOORD = '' } = process.env;

const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const toon = (d) => new Intl.DateTimeFormat('nl-BE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${d.slice(0, 10)}T00:00:00Z`));
const hash = (v) => createHash('sha256').update(v).digest();

function toegang(req, res, next) {
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
  if (BEHEER_WACHTWOORD.length < 12)
    return res.status(503).type('text/plain').send('Stel BEHEER_WACHTWOORD in (minstens 12 tekens) in het .env-bestand.');
  const [soort, code] = (req.get('authorization') || '').split(' ');
  const gegeven = soort === 'Basic' ? Buffer.from(code || '', 'base64').toString() : '';
  if (!timingSafeEqual(hash(gegeven), hash(`${BEHEER_GEBRUIKER}:${BEHEER_WACHTWOORD}`)))
    return res.status(401).set('WWW-Authenticate', 'Basic realm="Beheer", charset="UTF-8"').type('text/plain').send('Aanmelden is nodig.');
  // Formulieren mogen alleen vanaf deze pagina zelf komen (CSRF).
  if (req.method === 'POST') {
    let host = null;
    try { host = new URL(req.get('origin')).host; } catch { /* geen geldige origin */ }
    if (!host || host !== req.get('host')) return res.status(403).type('text/plain').send('Formulier geweigerd: andere herkomst.');
  }
  next();
}

const knop = (pad, tekst, klasse = '', vraag = '') =>
  `<form method="post" action="/beheer/${pad}"><button class="${klasse}"${vraag ? ` data-vraag="${h(vraag)}"` : ''}>${tekst}</button></form>`;

function airbnbRegel() {
  if (!airbnb.ingesteld) return '<p>De Airbnb-kalender is niet gekoppeld (AIRBNB_ICAL_URL in .env).</p>';
  const tijd = airbnb.bijgewerkt?.toLocaleString('nl-BE', { timeZone: 'Europe/Brussels' });
  return airbnb.fout
    ? `<p class="fout">Airbnb-kalender ophalen mislukt: ${h(airbnb.fout)}. ${tijd ? `Laatste gegevens van ${tijd}.` : 'Controleer Airbnb zelf voor je bevestigt.'}</p>`
    : `<p>Airbnb-kalender bijgewerkt: ${tijd || 'bezig'}.</p>`;
}

function pagina({ aanvragen, periodes, nieuws, melding }) {
  const kaart = (a) => {
    const van = a.van.slice(0, 10), tot = a.tot.slice(0, 10);
    const botst = a.status === 'nieuw' && periodes.some((b) => overlapt(b, { van, tot }));
    const mail = `mailto:${encodeURIComponent(a.email)}?subject=${encodeURIComponent(`Je aanvraag voor 't Goed tussen Beken (${van} tot ${tot})`)}`;
    return `<li><h3>${toon(van)} tot ${toon(tot)}</h3>
      <p>${nachten(van, tot)} nachten, ${h(a.personen)} personen. Status: <strong>${h(a.status)}</strong></p>
      ${botst ? '<p class="fout">Overlapt met een bezette periode.</p>' : ''}
      <p>${h(a.naam)}, <a href="${h(mail)}">${h(a.email)}</a>${a.telefoon ? `, ${h(a.telefoon)}` : ''}</p>
      ${a.bericht ? `<blockquote>${h(a.bericht)}</blockquote>` : ''}
      <div class="knoppen">
        ${a.status !== 'bevestigd' ? knop(`aanvragen/${h(a.id)}/bevestigd`, 'Bevestigen') : ''}
        ${a.status !== 'geweigerd' ? knop(`aanvragen/${h(a.id)}/geweigerd`, a.status === 'bevestigd' ? 'Annuleren' : 'Weigeren', 'stil') : ''}
        ${knop(`verwijder/${h(a.id)}`, 'Verwijderen', 'stil', 'Deze aanvraag en de gegevens van de gast definitief verwijderen?')}
      </div></li>`;
  };
  return `<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Beheer | 't Goed tussen Beken</title><style>
body{font:17px/1.5 Georgia,serif;background:#fbfaf4;color:#1b3247;max-width:46rem;margin:2rem auto;padding:0 1.2rem}
h1,h2{font-weight:500}h2{margin-top:3rem;border-top:2px solid;padding-top:1rem}h3{margin:0}p{margin:.2rem 0}
ul{list-style:none;padding:0}li{padding:1rem 0;border-bottom:1px solid #c9b98a}blockquote{margin:.6rem 0;padding-left:1rem;border-left:3px solid #c9b98a;white-space:pre-wrap}
label{display:block;margin:.8rem 0}input,textarea{display:block;width:100%;box-sizing:border-box;font:inherit;padding:.5rem;border:1px solid #1b3247;background:#fff}
button{font:inherit;padding:.45rem 1rem;background:#1b3247;color:#fbfaf4;border:1px solid #1b3247;cursor:pointer}.stil{background:none;color:inherit}
.knoppen{display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.7rem}.twee{display:grid;grid-template-columns:1fr 1fr;gap:1rem}
.melding{background:#c9b98a;padding:.7rem 1rem}.fout{color:#9b2c1f;font-weight:bold}</style>
<h1>Beheer</h1>${melding ? `<p class="melding" role="status">${h(melding)}</p>` : ''}
<h2>Aanvragen</h2><p>De gast krijgt geen automatische mail. Klik op het e-mailadres om te antwoorden.</p>
<ul>${aanvragen.map(kaart).join('') || '<li>Nog geen aanvragen.</li>'}</ul>
<h2>Bezette periodes</h2>
${airbnbRegel()}
<ul>${periodes.map((p) => `<li><h3>${toon(p.van)} tot ${toon(p.tot)}</h3><p>${p.soort === 'bevestigd' ? 'Bevestigd verblijf' : p.soort === 'airbnb' ? 'Airbnb' : `Geblokkeerd${p.notitie ? `: ${h(p.notitie)}` : ''}`}</p>
${p.soort === 'geblokkeerd' ? `<div class="knoppen">${knop(`verwijder/${h(p.id)}`, 'Vrijgeven', 'stil')}</div>` : ''}</li>`).join('') || '<li>Alles is vrij.</li>'}</ul>
<form method="post" action="/beheer/blokkeer"><h3>Periode blokkeren</h3><div class="twee">
<label>Eerste nacht<input type="date" name="van" required></label><label>Weer vrij vanaf<input type="date" name="tot" required></label></div>
<label>Notitie, alleen hier zichtbaar<input name="notitie" maxlength="200"></label><button>Blokkeren</button></form>
<h2>Nieuws</h2>
<form method="post" action="/beheer/nieuws"><label>Titel<input name="titel" required maxlength="160"></label>
<label>Bericht, laat een lege regel tussen alinea's<textarea name="inhoud" rows="7" required maxlength="8000"></textarea></label>
<label>Datum<input type="date" name="datum" value="${vandaag()}" required></label><button>Plaatsen</button></form>
<ul>${nieuws.map((n) => `<li><h3>${h(n.titel)}</h3><p>${toon(n.datum)}</p><div class="knoppen">${knop(`nieuws/${h(n.id)}/verwijder`, 'Verwijderen', 'stil', 'Dit bericht verwijderen?')}</div></li>`).join('') || '<li>Nog geen berichten.</li>'}</ul>
<script>document.addEventListener('submit',e=>{const v=e.submitter?.dataset.vraag;if(v&&!confirm(v))e.preventDefault()})</script></html>`;
}

async function toonBeheer(res, melding, status = 200) {
  const [aanvragen, periodes, nieuws] = [await db.aanvragen(), await alleBezet(), await db.nieuws()];
  res.status(status).type('text/html').send(pagina({ aanvragen, periodes, nieuws, melding }));
}

const veilig = (f) => async (req, res) => {
  try { await f(req, res); } catch (e) {
    console.error(e);
    res.status(500).type('text/plain').send('Er ging iets mis met de databank. Probeer opnieuw.');
  }
};

export function beheerRoutes(app) {
  app.use('/beheer', toegang);
  const MELDING = { ok: 'Bewaard.', nieuws: 'Bericht geplaatst.', weg: 'Verwijderd.', blok: 'Periode geblokkeerd.' };
  const klaar = (res, m) => res.redirect(303, `/beheer?m=${m}`);

  app.get('/beheer', veilig((req, res) => toonBeheer(res, MELDING[req.query.m])));

  app.post('/beheer/aanvragen/:id/:status', veilig(async (req, res) => {
    const { id, status } = req.params;
    if (!['bevestigd', 'geweigerd'].includes(status)) return toonBeheer(res, 'Onbekende status.', 400);
    if (status === 'bevestigd') {
      const a = (await db.aanvragen()).find((x) => x.id === id);
      if (!a) return toonBeheer(res, 'Die aanvraag bestaat niet meer.', 404);
      const botst = (await alleBezet()).some((p) => p.id !== id && overlapt(p, { van: a.van.slice(0, 10), tot: a.tot.slice(0, 10) }));
      if (botst) return toonBeheer(res, 'Niet bevestigd: die periode is al bezet.', 409);
    }
    await db.zetStatus(id, status);
    klaar(res, 'ok');
  }));

  app.post('/beheer/blokkeer', veilig(async (req, res) => {
    const { van, tot, notitie = '' } = req.body;
    const fout = controleerPeriode(van, tot);
    if (fout) return toonBeheer(res, fout, 400);
    await db.blokkeer(van, tot, String(notitie).slice(0, 200));
    klaar(res, 'blok');
  }));

  app.post('/beheer/verwijder/:id', veilig(async (req, res) => { await db.verwijderPrivaat(req.params.id); klaar(res, 'weg'); }));

  app.post('/beheer/nieuws', veilig(async (req, res) => {
    const titel = String(req.body.titel || '').trim(), inhoud = String(req.body.inhoud || '').trim();
    if (!titel || !inhoud || !isDatum(req.body.datum)) return toonBeheer(res, 'Vul titel, bericht en datum in.', 400);
    await db.plaatsNieuws(titel.slice(0, 160), inhoud.slice(0, 8000).replace(/\r\n/g, '\n'), req.body.datum);
    klaar(res, 'nieuws');
  }));

  app.post('/beheer/nieuws/:id/verwijder', veilig(async (req, res) => { await db.verwijderNieuws(req.params.id); klaar(res, 'weg'); }));
}
