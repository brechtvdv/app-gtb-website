import test from 'node:test';
import assert from 'node:assert/strict';
import { controleerAanvraag, isDatum, overlapt } from '../validatie.js';

const over = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const goed = { van: over(10), tot: over(13), personen: 4, naam: 'An', email: 'an@example.be' };

test('geldige aanvraag', () => assert.equal(controleerAanvraag(goed).fout, null));
test('ongeldige aanvragen', () => {
  for (const x of [{ personen: 5 }, { personen: 0 }, { tot: goed.van }, { van: over(-3) }, { tot: over(60) },
    { email: 'an@' }, { email: 'a@b.be,c@d.be' }, { naam: ' ' }, { van: '2027-02-30' }])
    assert.ok(controleerAanvraag({ ...goed, ...x }).fout, JSON.stringify(x));
});
test('regeleindes in naam worden verwijderd', () =>
  assert.equal(controleerAanvraag({ ...goed, naam: 'An\r\nBcc: x' }).aanvraag.naam, 'An Bcc: x'));
test('datums', () => { assert.ok(isDatum('2028-02-29')); assert.ok(!isDatum('2027-02-29')); });
test('wisseldag telt niet als overlap', () => {
  assert.ok(!overlapt({ van: '2027-01-01', tot: '2027-01-03' }, { van: '2027-01-03', tot: '2027-01-05' }));
  assert.ok(overlapt({ van: '2027-01-01', tot: '2027-01-04' }, { van: '2027-01-03', tot: '2027-01-05' }));
});
