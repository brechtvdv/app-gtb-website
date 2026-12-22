import nodemailer from 'nodemailer';
import { nachten } from './validatie.js';

const { SMTP_HOST, SMTP_PORT = '587', SMTP_USER, SMTP_PASS, MAIL_VAN, MAIL_NAAR, SITE_URL = '' } = process.env;

const transport = SMTP_HOST && MAIL_NAAR
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT),
      secure: Number(SMTP_PORT) === 465,
      requireTLS: Number(SMTP_PORT) === 587,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
      connectionTimeout: 10000,
    })
  : null;

if (!transport) console.warn('SMTP is niet ingesteld: nieuwe aanvragen verschijnen alleen in /beheer.');

export async function meldAanvraag(a) {
  if (!transport) return;
  await transport.sendMail({
    from: MAIL_VAN || MAIL_NAAR,
    to: MAIL_NAAR,
    replyTo: { name: a.naam, address: a.email },
    subject: `Aanvraag gîte: ${a.van} tot ${a.tot}, ${a.naam}`,
    text: [
      `Aankomst: ${a.van}`, `Vertrek: ${a.tot} (${nachten(a.van, a.tot)} nachten)`,
      `Personen: ${a.personen}`, `Naam: ${a.naam}`, `E-mail: ${a.email}`,
      `Telefoon: ${a.telefoon || '-'}`, '', a.bericht || '(geen bericht)', '',
      `Bevestigen of weigeren: ${SITE_URL}/beheer`, 'Antwoorden op deze mail gaat naar de gast.',
    ].join('\n'),
  });
}
