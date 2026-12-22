// Kalenderkoppeling met Airbnb (iCal), in beide richtingen.
import { bezettePeriodes } from './databank.js';
import { isDatum, vandaag } from './validatie.js';

const { AIRBNB_ICAL_URL = '', ICAL_SLEUTEL = '' } = process.env;
const HALFUUR = 30 * 60 * 1000;

let extern = [];
export const airbnb = { ingesteld: Boolean(AIRBNB_ICAL_URL), bijgewerkt: null, fout: null };

export function leesIcal(tekst) {
  const regels = tekst.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const uit = [];
  let e = null;
  for (const r of regels) {
    if (r === 'BEGIN:VEVENT') e = {};
    else if (r === 'END:VEVENT') {
      if (e && isDatum(e.van) && isDatum(e.tot) && e.van < e.tot)
        uit.push({ id: `airbnb-${e.van}-${e.tot}`, van: e.van, tot: e.tot, soort: 'airbnb' });
      e = null;
    } else if (e) {
      const m = /^(DTSTART|DTEND)[^:]*:(\d{4})(\d{2})(\d{2})/.exec(r);
      if (m) e[m[1] === 'DTSTART' ? 'van' : 'tot'] = `${m[2]}-${m[3]}-${m[4]}`;
    }
  }
  return uit;
}

export async function haalAirbnb() {
  if (!AIRBNB_ICAL_URL) return;
  try {
    const r = await fetch(AIRBNB_ICAL_URL, { signal: AbortSignal.timeout(15000) });
    const tekst = await r.text();
    if (!r.ok || !tekst.includes('BEGIN:VCALENDAR')) throw new Error(`geen geldige kalender (HTTP ${r.status})`);
    extern = leesIcal(tekst);
    airbnb.bijgewerkt = new Date();
    airbnb.fout = null;
  } catch (e) {
    // De vorige gegevens blijven gelden; de fout staat zichtbaar in /beheer.
    airbnb.fout = e.message;
    console.error('Airbnb-kalender ophalen mislukt:', e.message);
  }
}

export function startAirbnb() {
  haalAirbnb();
  setInterval(haalAirbnb, HALFUUR).unref();
}

export async function alleBezet() {
  const dag = vandaag();
  const eigen = (await bezettePeriodes(dag)).map((p) => ({ ...p, van: p.van.slice(0, 10), tot: p.tot.slice(0, 10) }));
  return [...eigen, ...extern.filter((p) => p.tot >= dag)].sort((a, b) => a.van.localeCompare(b.van));
}

export function icalRoute(app) {
  app.get('/kalender/:bestand', async (req, res, next) => {
    if (ICAL_SLEUTEL.length < 16 || req.params.bestand !== `${ICAL_SLEUTEL}.ics`)
      return res.status(404).json({ errors: [{ title: 'Niet gevonden' }] });
    try {
      const nu = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
      const kort = (d) => d.slice(0, 10).replaceAll('-', '');
      // Airbnb-periodes gaan niet terug naar Airbnb.
      const events = (await bezettePeriodes(vandaag())).flatMap((p) => ['BEGIN:VEVENT', `UID:${p.id}@goedtussenbeken`,
        `DTSTAMP:${nu}`, `DTSTART;VALUE=DATE:${kort(p.van)}`, `DTEND;VALUE=DATE:${kort(p.tot)}`, 'SUMMARY:Bezet', 'END:VEVENT']);
      res.type('text/calendar').send(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Goed tussen Beken//NL', ...events, 'END:VCALENDAR', ''].join('\r\n'));
    } catch (e) { next(e); }
  });
}
