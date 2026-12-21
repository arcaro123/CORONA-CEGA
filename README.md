# Kronos

*Quatre hereus. Un rei. Cap certesa.*

[Jugar](https://arcaro123.github.io/CORONA-CEGA/)

## Versió 1.9

- Tauler neutre de 9 × 13, portes A7 i I7, murs simètrics.
- 14 fitxes per jugador: 4 Hereus, 3 Cavallers, 2 Espies, 4 Camperols i 1 Assassí.
- Desplegament lliure de les 14 fitxes a les tres files pròpies (27 caselles). No hi ha reserva inicial.
- Rei i Hereu: una casella ortogonal. Cavaller: una casella diagonal; no captura Hereus. Camperol: una casella en qualsevol direcció, incloses les diagonals. Assassí: una casella en qualsevol direcció. Espia: una casella en qualsevol direcció o dues ortogonals sense saltar; pot revelar la primera peça enemiga en línia recta, sense travessar murs ni fitxes, gastant un torn i revelant-se.
- Les captures segueixen la matriu del reglament integrat. Només la fitxa que té el torn pot capturar. Si no pot capturar l'objectiu, totes dues sobreviuen a les seves caselles i el torn acaba. El defensor pot contraatacar al torn següent si el moviment i la matriu ho permeten. L'Espia no pot capturar Reis, Hereus ni Camperols. El Camperol pot capturar Hereus i Espies, però no Reis. El Rei pot capturar el Rei rival. Les repeticions anteriors conserven les seves regles. En els enfrontaments i les inspeccions, les identitats es mostren temporalment; les peces supervivents tornen a quedar ocultes. Les capturades queden registrades.
- Coronació secreta d'un Hereu a la zona neutral, fora de tota la fila central 7, una vegada per partida.
- Fins a dues renúncies per convertir un Hereu en una categoria pròpia capturada, consumint una unitat de la reserva de captures. La renúncia és secreta: només s'anuncia que ha tingut lloc. No es pot renunciar a l'últim Hereu abans de coronar.
- Victòria per fugida del Rei, captura del Rei rival o eliminació de tots els Hereus rivals abans de coronar. Empat després de 60 torns sense captures.
- Modes contra el bot i dos jugadors locals. Sense anotacions d'identitats: cal recordar les peces observades. Historial sense identitats supervivents i reglament integrat.

Web estàtica sense dependències. GitHub Pages: branca `main`, carpeta `/(root)`.

Pendent d'equilibratge amb jugadors humans.

## Novetats 1.5

- IA amb memòria i deducció de categories compatibles amb els moviments observats. Les transformacions secretes tornen a introduir incertesa. Defensa de portes reforçada; encara és una IA heurística.
- Tutorial interactiu d'11 exercicis.
- Repeticions de fins a 20 partides completades al navegador, amb totes les identitats visibles només en les partides acabades.
- Entrenador: compara una decisió real amb una alternativa heurística calculada amb la informació disponible en aquell moment; permet provar l'alternativa i una resposta del bot.
- Estadístiques locals de resultats, captures i condicions de finalització. Animacions de desplaçament, revelació i coronació.
- Client de multijugador amb sales privades i cua competitiva; servidor WebSocket autoritatiu amb Elo inicialment provisional en memòria (substituït pel sistema de fitxer de la versió 1.9). No cal compte ni hi ha xat. Les sales es perden en reiniciar el servidor. Des de la versió 1.9 l'Elo es guarda en un fitxer; vegeu els requisits de persistència més avall. No hi ha reconnexió ni classificació persistent de moment.

## Activar multijugador per Internet

GitHub Pages només serveix la web estàtica. Per activar el multijugador cal allotjar el servidor Node.js en un servei que admeti WebSocket segur (WSS). El repositori no desplega automàticament cap servei extern.

Des de l'arrel del repositori:

```sh
cd server
npm install
npm start
```

El servidor escolta al port 8080 (o el valor de PORT). Per desplegar-lo, usa el repositori complet com a arrel, ordre de compilació `cd server && npm install`, ordre d'inici `node server/index.js` i comprovació de salut `/`. Configura HTTPS/WSS al servei d'allotjament. Obre el joc, selecciona En línia, introdueix l'adreça wss:// del servidor i crea una sala, entra amb un codi o busca rival a la cua.

Proves efectuades: motor i deducció, tutorial, arxiu i reconstrucció de partides, entrenador i estadístiques amb DOM simulat; protocol del servidor amb clients simulats. Pendent de prova visual real i connexió WSS en un servidor desplegat.

## Desplegament simplificat

[Desplegar a Render](https://render.com/deploy?repo=https://github.com/arcaro123/CORONA-CEGA)

El fitxer `render.yaml` configura un servei web de prova gratuït a Frankfurt. L'allotjament requereix un compte que compleixi els requisits del proveïdor i l'aprovació del responsable del compte. Després del desplegament, obre l'adreça HTTPS que indiqui el servei: serveix el joc complet i connecta automàticament al WebSocket `/ws`. La web de GitHub Pages continua disponible; des d'allà també pots introduir l'adreça HTTPS del servei al vestíbul (es converteix a WSS automàticament). La salut del servei es comprova a `/health`. No hi ha xat, i no cal compartir dades personals per jugar en una sala privada.

El pla gratuït pot suspendre el servei quan no hi ha trànsit i no garanteix persistència de les sales ni del fitxer d'Elo entre desplegaments. No és un servei de producció garantit.

## Provar amb dos dispositius a la mateixa Wi-Fi

Amb Node.js instal·lat, inicia el servidor local des de la carpeta del repositori (`cd server`, `npm install`, `npm start`). En el mateix ordinador obre `http://localhost:8080`. Per provar amb un altre dispositiu a la mateixa xarxa privada, obre al navegador l'adreça IP local de l'ordinador que executa el servidor, seguida de `:8080`. No cal obrir ports al router ni exposar el servidor a Internet. El mode en línia detecta el servidor i les sales es comparteixen per codi. La connexió HTTP local és només per a proves en una xarxa privada de confiança; per Internet utilitza HTTPS/WSS.

Prova addicional: rutes HTTP i partida privada completa amb dos clients simulats, validació de torns, ocultació d'identitats i confirmació de revelacions.

## Novetat 1.6

Les captures fallides revelen temporalment les identitats però no eliminen l'atacant. La IA i el tutorial segueixen la nova regla. Les repeticions antigues conserven el reglament de la partida original.

## Novetats 1.7

Redisseny visual de la cort reial: tauler neutre, fitxes amb revers uniforme, panell de bàndols i progrés, controls compactes i vestíbul multijugador integrat amb codi de sala destacat. Sense canvis al motor ni a les regles. Proves de transicions amb DOM i connexió simulats; pendent de revisió visual en navegador real.

## Novetats 1.8 — IA estratègica

Totes les accions legals s'avaluen en una, dues o tres hipòtesis d'identitats enemigues, segons dificultat. El nivell difícil explora les set millors accions amb cerca selectiva de tres torns (acció, resposta i rèplica), considerant material, amenaces, defensa dels accessos, rutes de fugida, inspeccions i renúncies. Les hipòtesis utilitzen les observacions, les captures públiques i les categories compatibles, no les identitats rivals reals. Les respostes simulades són aproximacions en posicions hipotètiques. Desplegament estratègic en dificultat normal i difícil. Penalització de moviments repetitius i plans per obrir accessos bloquejats. No es canvien les regles.

## Novetats 1.9

- Menú principal independent: partides contra la IA, local, en línia, tutorial, repeticions, entrenador, estadístiques i reglament. Durant la partida només es mostren l'estat i les accions disponibles per a la fitxa seleccionada. No es mostren accions impossibles; els intents de captura no pressuposen la identitat rival.
- Sis emblemes SVG originals amb abreviatura, i un revers uniforme per a totes les fitxes ocultes. Les regles no canvien.
- Competició: Elo inicial 1000, K=24, càlcul al servidor i rangs Bronze, Plata, Or, Platí, Diamant i Gran Mestre. El servidor emparella prioritzant Elo proper entre els rivals disponibles, tria aleatòriament el primer jugador i només puntua partides competitives. No es permet una segona sessió simultània del mateix perfil. Cada resultat és idempotent, les partides privades no puntuen i un màxim de tres partides puntuables entre els mateixos perfils en 24 hores limita la repetició. Els abandonaments després del desplegament complet són derrota; si hi ha menys de 10 torns, el guanyador no rep punts i el jugador que abandona perd fins a 8 Elo. No hi ha garantia contra comptes alternatius o col·lusió: el perfil és un identificador pseudònim guardat al navegador, no un compte verificat.
- Guardat atòmic de puntuacions i resultats al fitxer `server/data/ratings.json` per defecte. El fitxer no s'envia al client ni es versiona. En cas d'error d'escriptura no es concedeixen punts. Per a persistència real entre redesplegaments, cal un volum persistent i configurar `CC_RATING_FILE` amb una ruta dins d'aquest volum. Render gratuït no garanteix aquesta persistència; no s'ha contractat ni configurat cap servei de pagament. El servidor encara no té reconnexió a una partida interrompuda ni una classificació global.

### 100 partides de prova

Simulacions reproduïbles amb IA normal, dues formacions estratègiques i primer jugador alternat. Les 100 han acabat. 48 victòries blau, 37 granat i 15 empats; 50 captures del Rei, 34 fugides, 1 eliminació dels Hereus. Mitjana 66,87 torns, mediana 23,5; 13–338 torns. 382 captures, 546 inspeccions, 152 coronacions, 110 renúncies, 100 intents fallits. Resultats complets a `tests/results-*.json` i resum a `tests/summary-100.json`. Executa `node tests/benchmark.js 1 100 normal` per repetir la mostra. Motor de regles 1.8, que no ha canviat en 1.9. No són proves amb humans ni amb el nivell difícil.

Validacions 1.9: motor Elo (idempotència, parelles, abandonament inicial, recuperació i error de guardat), protocol competitiu amb una partida completa, ocultació de fitxes, menú principal i transicions amb DOM simulat. Pendent de revisió visual en navegador real i prova de desplegament WSS públic de la nova versió.

## Versió 2.0 — Atlas reial

Fons vectorial cartogràfic amb paisatge medieval, medallons originals de gran contrast (corona, flor de lis, cavall, ull, espiga i màscara), revers uniforme, menús més clars i tauler adaptatiu de 9 × 13. Els controls i el motor de regles es mantenen. El portal Tot enllaça a la mateixa web del joc, sense duplicar el motor.

## Versió 2.5 — Aprendre jugant

Tutorial de dotze passos curts, amb exercicis reals del motor, taulers reduïts, progrés, indicacions visuals i explicacions sense coordenades. El panell de la fitxa seleccionada mostra moviment, captures permeses i rol estratègic. Els moviments i intents de captura es fan directament al tauler; la inspecció de l'Espia té un selector i marques blaves. Les revelacions identifiquen explícitament l'atacant i el defensor i mostren un minimapa de les caselles afectades. Les marques públiques de l'última acció continuen visibles després d'ocultar les fitxes. L'avís central de coronació és visible per als dos bàndols sense mostrar la posició del Rei rival. Regles, IA i servidor competitiu sense modificacions. Proves dels dotze passos i de la interfície amb DOM i connexió simulats; pendent de prova visual en navegador real i WSS públic.

## Versió 3.0 — Escola i pràctica

- Consells opcionals contra la màquina, preferència local i pistes basades en el motor amb informació parcial. Les pistes no executen moviments ni garanteixen victòria. No estan disponibles en línia ni en mode local de dos jugadors.
- Primera partida assistida: partida completa amb les regles habituals, bot fàcil, consells contextuals i suggeriments opcionals. Mode de pràctica: es poden recuperar fins a 100 torns propis, incloent la resposta del bot, la posició, reserves, captures, coronacions i evidències. El jugador pot recordar les identitats vistes abans de desfer, per això la pràctica i l'assistida no es comptabilitzen en estadístiques o repeticions normals i no afecten Elo.
- Formacions personals: fins a 20 per navegador; guardar, carregar i eliminar durant un desplegament complet, amb validació del motor i rotació per bàndol. No disponibles en dos jugadors locals per protegir els desplegaments secrets; no es sincronitzen entre dispositius.
- IA Mestre: avalua totes les accions inicials en cinc hipòtesis; cerca selectiva de tres torns sobre deu alternatives i fins a cinc torns sobre quatre finalistes, amb límit de nodes, poda alfa-beta i valoració de la preparació de la coronació. S'executa en un Web Worker quan està disponible; si el navegador el bloqueja, utilitza el nivell difícil. No consulta les identitats ocultes reals. La cerca no és exhaustiva i no s'ha demostrat superioritat estadística sobre el nivell difícil.
- Proves: validesa de totes les puntuacions Mestre, independència de les identitats ocultes, victòria immediata, dues seqüències de 16 torns contra Difícil, i proves DOM simulades de pistes, assistència, formacions i recuperació de l'estat. Pendent de prova visual i Web Worker en navegadors reals i de rendiment en mòbil.

## Versió 3.1 — Tauler final

En acabar una partida, «Veure el tauler · Revelar fitxes» mostra totes les fitxes supervivents dels dos bàndols, també en derrota i empat. El servidor només envia el tauler complet després d'un resultat definitiu; per compatibilitat amb el servidor anterior es pot reconstruir el tauler final des de la repetició ja disponible. Desfer en pràctica restaura l'ocultació. Proves de protocol amb una partida completa i del renderitzat simulat; pendent de desplegament públic i prova visual real.

## Versió 3.2 — Revenja, desafiaments i temps

- Revenja en línia: acceptació dels dos jugadors, mateix codi, desplegament nou i primer torn alternat. Una revenja competitiva passa a privada si la parella ja no és elegible per puntuar. El tauler final es conserva si el rival marxa.
- Vuit desafiaments, sis d'una acció i dos de diverses accions amb respostes preparades; progrés local i pistes. Solucions validades pel motor. No afecten les estadístiques.
- Animacions de final diferenciades per sortida, captura del Rei, eliminació dels Hereus i temps. Respecten reducció de moviment del dispositiu.
- Rellotge: sense límit, 3, 5, 10, 15 o 20 minuts per jugador; el creador de la sala privada tria el temps. Competitiva: 10 minuts. Pausa en revelacions i canvis de jugador locals; no s'aplica en pràctica ni assistència. El servidor valida el temps en línia. La connexió en línia no s'ha verificat en un desplegament públic real.
- Banc de proves Mestre contra Difícil: `node tests/master-vs-hard.js 0 100` i workflow `Kronos - 100 partides IA` amb 10 lots; resultats a l'artefacte JSON i al resum de GitHub Actions. No s'ha afirmat cap superioritat abans de completar l'execució. Proves de protocol i DOM simulats superades; pendent revisió visual en mòbil i desplegament.
