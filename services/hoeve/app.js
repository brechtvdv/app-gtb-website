import { app, errorHandler } from 'mu';
import * as db from './databank.js';
import { controleerAanvraag, overlapt } from './validatie.js';
import { alleBezet, icalRoute, startAirbnb } from './agenda.js';
import { meldAanvraag } from './mail.js';
import { beheerRoutes } from './beheer.js';

const fout = (res, status, title) => res.status(status).json({ errors: [{ status: String(status), title }] });

// Publieke kalender: alleen datums, nooit namen of notities.
app.get('/bezet', async (req, res, next) => {
  try {
    const periodes = await alleBezet();
    res.set('Cache-Control', 'no-cache').json({
      data: periodes.map((p) => ({
        type: 'bezet', id: p.id, attributes: { van: p.van, tot: p.tot },
      })),
    });
  } catch (e) { next(e); }
});

// Rem op misbruik: hoogstens 20 aanvragen per uur voor de hele site.
const UUR = 3600000;
let recent = [];

app.post('/aanvragen', async (req, res, next) => {
  try {
    const invoer = req.body?.data?.attributes;
    if (!invoer) return fout(res, 400, 'De aanvraag is leeg.');
    if (invoer.website) return res.status(201).json({ data: { type: 'aanvragen', id: '0' } }); // lokveld voor bots
    const { aanvraag, fout: melding } = controleerAanvraag(invoer);
    if (melding) return fout(res, 422, melding);
    recent = recent.filter((t) => t > Date.now() - UUR);
    if (recent.length >= 20) return fout(res, 429, 'Er kwamen net veel aanvragen binnen. Probeer het over een uur opnieuw of mail ons.');
    const bezet = await alleBezet();
    if (bezet.some((p) => overlapt(p, aanvraag)))
      return fout(res, 409, 'Die periode is intussen bezet. Kies andere datums.');
    recent.push(Date.now());
    const id = await db.bewaarAanvraag(aanvraag);
    // De aanvraag is bewaard; een mislukte mail mag de gast geen fout geven.
    meldAanvraag(aanvraag).catch((e) => console.error('Mail versturen mislukt:', e.message));
    res.status(201).json({ data: { type: 'aanvragen', id } });
  } catch (e) { next(e); }
});

beheerRoutes(app);
icalRoute(app);
startAirbnb();

app.use((err, req, res, next) => {
  console.error(err);
  errorHandler({ status: 500, message: 'Er ging iets mis op de server.' }, req, res, next);
});
