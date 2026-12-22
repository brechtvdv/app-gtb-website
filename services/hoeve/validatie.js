// Regels voor een verblijfsaanvraag. Datums zijn altijd 'JJJJ-MM-DD'.
export const MAX_PERSONEN = 4;
export const MAX_NACHTEN = 28;

export function isDatum(waarde) {
  if (typeof waarde !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(waarde)) return false;
  const d = new Date(`${waarde}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === waarde;
}

export function nachten(van, tot) {
  return Math.round((Date.parse(tot) - Date.parse(van)) / 86400000);
}

// Vertrekdag van de ene gast mag aankomstdag van de volgende zijn.
export function overlapt(a, b) {
  return a.van < b.tot && b.van < a.tot;
}

export function vandaag() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
}

const tekst = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const regel = (v, max) => tekst(v, max).replace(/[\r\n]+/g, ' ');

export function controleerPeriode(van, tot) {
  if (!isDatum(van) || !isDatum(tot)) return 'Kies een aankomst- en vertrekdatum.';
  if (tot <= van) return 'De vertrekdatum moet na de aankomstdatum liggen.';
  return null;
}

export function controleerAanvraag(invoer) {
  const a = {
    van: invoer?.van,
    tot: invoer?.tot,
    personen: Number(invoer?.personen),
    naam: regel(invoer?.naam, 120),
    email: regel(invoer?.email, 200),
    telefoon: regel(invoer?.telefoon, 40),
    bericht: tekst(invoer?.bericht, 2000),
  };
  let fout = controleerPeriode(a.van, a.tot);
  if (!fout && a.van < vandaag()) fout = 'De aankomstdatum ligt in het verleden.';
  if (!fout && nachten(a.van, a.tot) > MAX_NACHTEN) fout = `Een verblijf duurt hoogstens ${MAX_NACHTEN} nachten.`;
  if (!fout && !(Number.isInteger(a.personen) && a.personen >= 1 && a.personen <= MAX_PERSONEN))
    fout = `De gîte is er voor 1 tot ${MAX_PERSONEN} personen.`;
  if (!fout && !a.naam) fout = 'Vul je naam in.';
  if (!fout && !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(a.email)) fout = 'Vul een geldig e-mailadres in.';
  return { aanvraag: a, fout };
}
