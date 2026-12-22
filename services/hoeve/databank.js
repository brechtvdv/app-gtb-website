import { query, update, uuid, sparqlEscapeString as str, sparqlEscapeInt as int,
  sparqlEscapeDate as datum, sparqlEscapeDateTime as tijd, sparqlEscapeUri as uri } from 'mu';

const PRIVAAT = '<http://mu.semte.ch/graphs/private>';
const PUBLIEK = '<http://mu.semte.ch/graphs/public>';
const BASIS = 'http://data.goedtussenbeken.be/';
const SUDO = { sudo: true };
const PREFIXES = `
PREFIX mu: <http://mu.semte.ch/vocabularies/core/>
PREFIX ext: <http://mu.semte.ch/vocabularies/ext/>
PREFIX schema: <http://schema.org/>
PREFIX dct: <http://purl.org/dc/terms/>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
`;

async function rijen(q) {
  const antwoord = await query(PREFIXES + q, SUDO);
  if (!antwoord?.results) throw new Error('De databank gaf geen geldig antwoord');
  return antwoord.results.bindings.map((b) =>
    Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
}

// Een periode is een bevestigd verblijf of een zelf geblokkeerde periode.
export async function bezettePeriodes(vanaf) {
  return rijen(`SELECT ?id ?van ?tot ?soort ?notitie WHERE {
    GRAPH ${PRIVAAT} {
      ?p mu:uuid ?id ; ext:status ?soort ; schema:startDate ?van ; schema:endDate ?tot .
      VALUES ?soort { "bevestigd" "geblokkeerd" }
      OPTIONAL { ?p ext:notitie ?notitie }
      FILTER(?tot >= ${datum(vanaf)})
    } } ORDER BY ?van`);
}

export async function bewaarAanvraag(a) {
  const id = uuid();
  await update(`${PREFIXES} INSERT DATA { GRAPH ${PRIVAAT} {
    ${uri(`${BASIS}aanvragen/${id}`)} a ext:Verblijfsaanvraag ;
      mu:uuid ${str(id)} ;
      ext:status "nieuw" ;
      dct:created ${tijd(new Date())} ;
      schema:startDate ${datum(a.van)} ;
      schema:endDate ${datum(a.tot)} ;
      ext:personen ${int(a.personen)} ;
      schema:name ${str(a.naam)} ;
      schema:email ${str(a.email)} ;
      schema:telephone ${str(a.telefoon)} ;
      ext:bericht ${str(a.bericht)} .
  } }`, SUDO);
  return id;
}

export async function aanvragen() {
  return rijen(`SELECT ?id ?status ?van ?tot ?personen ?naam ?email ?telefoon ?bericht ?gemaakt WHERE {
    GRAPH ${PRIVAAT} {
      ?a a ext:Verblijfsaanvraag ; mu:uuid ?id ; ext:status ?status ; dct:created ?gemaakt ;
        schema:startDate ?van ; schema:endDate ?tot ; ext:personen ?personen ;
        schema:name ?naam ; schema:email ?email ; schema:telephone ?telefoon ; ext:bericht ?bericht .
    } } ORDER BY DESC(?gemaakt) LIMIT 200`);
}

export async function zetStatus(id, status) {
  await update(`${PREFIXES} 
    DELETE { GRAPH ${PRIVAAT} { ?a ext:status ?oud } }
    INSERT { GRAPH ${PRIVAAT} { ?a ext:status ${str(status)} } }
    WHERE { GRAPH ${PRIVAAT} { ?a a ext:Verblijfsaanvraag ; mu:uuid ${str(id)} ; ext:status ?oud } }`, SUDO);
}

export async function blokkeer(van, tot, notitie) {
  const id = uuid();
  await update(`${PREFIXES} INSERT DATA { GRAPH ${PRIVAAT} {
    ${uri(`${BASIS}blokkeringen/${id}`)} a ext:Blokkering ;
      mu:uuid ${str(id)} ; ext:status "geblokkeerd" ;
      schema:startDate ${datum(van)} ; schema:endDate ${datum(tot)} ;
      ext:notitie ${str(notitie)} .
  } }`, SUDO);
}

export async function verwijderPrivaat(id) {
  await update(`${PREFIXES} DELETE { GRAPH ${PRIVAAT} { ?s ?p ?o } }
    WHERE { GRAPH ${PRIVAAT} { ?s mu:uuid ${str(id)} ; ?p ?o } }`, SUDO);
}

export async function nieuws() {
  return rijen(`SELECT ?id ?titel ?datum WHERE { GRAPH ${PUBLIEK} {
    ?n a schema:BlogPosting ; mu:uuid ?id ; schema:headline ?titel ; schema:datePublished ?datum .
  } } ORDER BY DESC(?datum)`);
}

export async function plaatsNieuws(titel, inhoud, dag) {
  const id = uuid();
  await update(`${PREFIXES} INSERT DATA { GRAPH ${PUBLIEK} {
    ${uri(`${BASIS}news-items/${id}`)} a schema:BlogPosting ;
      mu:uuid ${str(id)} ; schema:headline ${str(titel)} ;
      schema:articleBody ${str(inhoud)} ; schema:datePublished ${datum(dag)} .
  } }`, SUDO);
}

export async function verwijderNieuws(id) {
  await update(`${PREFIXES} DELETE { GRAPH ${PUBLIEK} { ?s ?p ?o } }
    WHERE { GRAPH ${PUBLIEK} { ?s a schema:BlogPosting ; mu:uuid ${str(id)} ; ?p ?o } }`, SUDO);
}
