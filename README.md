# app-gtb-website

Backend van de website van 't Goed tussen Beken, op [semantic.works](https://semantic.works)
(mu.semte.ch). De EmberJS-frontend staat in [frontend-gtb](https://github.com/brechtvdv/frontend-gtb).

    bezoeker > caddy (HTTPS) > frontend (Ember)
                             > identifier > dispatcher > resource (nieuws, geschiedenis, honing, toekomst, tips)
                                                       > hoeve    (kalender, aanvragen)
                             > hoeve (/beheer, iCal)
    resource en hoeve > database (sparql-parser, toegangsregels) > triplestore (Virtuoso)

## Online zetten op een Hetzner CX23

1. **Server.** Kies Ubuntu LTS en geef je SSH-sleutel mee. Zet in de Hetzner-firewall poort 22, 80 en 443 (tcp) en 443 (udp) open.
   Voeg 2 GB swap toe; het bouwen van de frontend heeft even meer geheugen nodig:

       fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
       echo '/swapfile none swap sw 0 0' >> /etc/fstab

   Installeer Docker volgens https://docs.docker.com/engine/install/ubuntu/

2. **Domein bij Openprovider.** Registreer het domein met de nameservers van Openprovider en maak in de DNS-zone:

   | Type | Naam | Waarde |
   | --- | --- | --- |
   | A | (leeg) | IPv4 van de server |
   | A | www | IPv4 van de server |
   | AAAA | (leeg) | IPv6 van de server |
   | AAAA | www | IPv6 van de server |

   Laat AAAA weg als je geen IPv6 gebruikt. Cloudflare is niet nodig: Caddy haalt zelf certificaten op.

3. **Starten.**

       git clone https://github.com/brechtvdv/app-gtb-website.git /opt/app-gtb-website
       cd /opt/app-gtb-website
       cp .env.example .env && chmod 600 .env && nano .env
       docker compose up -d --build
       docker compose logs -f migrations caddy

   Vul eerst de inhoud in `config/migrations/` in: die wordt een keer ingeladen.

4. **Airbnb koppelen.** Vul `AIRBNB_ICAL_URL` en `ICAL_SLEUTEL` in `.env` in en importeer
   `https://DOMEIN/kalender/SLEUTEL.ics` in Airbnb. De site leest Airbnb elk halfuur; Airbnb leest de site
   op zijn eigen tempo. Kijk dus altijd Airbnb na voor je een aanvraag bevestigt.

5. **Mail.** Gebruik een SMTP-dienst op poort 587; Hetzner blokkeert poort 25 en 465 op nieuwe accounts.
   Zet de SPF- en DKIM-records van die dienst in de DNS-zone.

6. **Back-up.** Zet `scripts/backup.sh` in cron en bewaar kopies buiten de server.

## Dagelijks gebruik

Op `/beheer` bevestig of weiger je aanvragen, blokkeer je periodes en plaats je nieuws.
Gasten krijgen geen automatische mail; je antwoordt zelf via de link bij de aanvraag.

## Bijwerken

    git pull && docker compose up -d
    docker compose build --no-cache frontend && docker compose up -d frontend   # nieuwe versie van de site

## Geschiedenis, honing, toekomst of tips wijzigen

Voor de eerste start pas je `config/migrations/20261222150000-startinhoud.ttl` aan. Daarna voeg je een nieuwe
migratie toe, bv. `config/migrations/20270201120000-prijs-honing.sparql`:

    PREFIX schema: <http://schema.org/>
    DELETE { GRAPH <http://mu.semte.ch/graphs/public> { ?p schema:price ?oud } }
    INSERT { GRAPH <http://mu.semte.ch/graphs/public> { ?p schema:price "8 euro" } }
    WHERE  { GRAPH <http://mu.semte.ch/graphs/public> { ?p a schema:Product ; schema:name "Honing" ; schema:price ?oud } }

    docker compose restart migrations

## Testen

    cd services/hoeve && npm test
