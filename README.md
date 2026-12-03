# CORONA CEGA

*Quatre hereus. Un rei. Cap certesa.*

[Jugar](https://arcaro123.github.io/CORONA-CEGA/)

## Versió 1.8

- Tauler neutre de 9 × 13, portes A7 i I7, murs simètrics.
- 14 fitxes per jugador: 4 Hereus, 3 Cavallers, 2 Espies, 4 Camperols i 1 Assassí.
- Desplegament lliure de les 14 fitxes a les tres files pròpies (27 caselles). No hi ha reserva inicial.
- Rei i Hereu: una casella ortogonal. Cavaller: una casella diagonal; no captura Hereus. Camperol: una casella en qualsevol direcció, incloses les diagonals. Assassí: una casella en qualsevol direcció. Espia: una casella en qualsevol direcció o dues ortogonals sense saltar; pot revelar la primera peça enemiga en línia recta, sense travessar murs ni fitxes, gastant un torn i revelant-se.
- Les captures segueixen la matriu del reglament integrat. Només la fitxa que té el torn pot capturar. Si no pot capturar l'objectiu, totes dues sobreviuen a les seves caselles i el torn acaba. El defensor pot contraatacar al torn següent si el moviment i la matriu ho permeten. L'Espia no pot capturar Reis ni Hereus; el Camperol pot capturar Hereus però no Reis. En els enfrontaments i les inspeccions, les identitats es mostren temporalment; les peces supervivents tornen a quedar ocultes. Les capturades queden registrades.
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
- Client de multijugador amb sales privades i cua competitiva; servidor WebSocket autoritatiu amb Elo provisional en memòria. No cal compte ni hi ha xat. Les sales i l'Elo es perden en reiniciar el servidor. No hi ha reconnexió ni classificació persistent de moment.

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

El pla gratuït pot suspendre el servei quan no hi ha trànsit i no ofereix persistència de les sales ni de l'Elo. No és un servei de producció garantit.

## Provar amb dos dispositius a la mateixa Wi-Fi

Amb Node.js instal·lat, inicia el servidor local des de la carpeta del repositori (`cd server`, `npm install`, `npm start`). En el mateix ordinador obre `http://localhost:8080`. Per provar amb un altre dispositiu a la mateixa xarxa privada, obre al navegador l'adreça IP local de l'ordinador que executa el servidor, seguida de `:8080`. No cal obrir ports al router ni exposar el servidor a Internet. El mode en línia detecta el servidor i les sales es comparteixen per codi. La connexió HTTP local és només per a proves en una xarxa privada de confiança; per Internet utilitza HTTPS/WSS.

Prova addicional: rutes HTTP i partida privada completa amb dos clients simulats, validació de torns, ocultació d'identitats i confirmació de revelacions.

## Novetat 1.6

Les captures fallides revelen temporalment les identitats però no eliminen l'atacant. La IA i el tutorial segueixen la nova regla. Les repeticions antigues conserven el reglament de la partida original.

## Novetats 1.7

Redisseny visual de la cort reial: tauler neutre, fitxes amb revers uniforme, panell de bàndols i progrés, controls compactes i vestíbul multijugador integrat amb codi de sala destacat. Sense canvis al motor ni a les regles. Proves de transicions amb DOM i connexió simulats; pendent de revisió visual en navegador real.

## Novetats 1.8 — IA estratègica

Totes les accions legals s'avaluen en una, dues o tres hipòtesis d'identitats enemigues, segons dificultat. El nivell difícil explora les set millors accions amb cerca selectiva de tres torns (acció, resposta i rèplica), considerant material, amenaces, defensa dels accessos, rutes de fugida, inspeccions i renúncies. Les hipòtesis utilitzen les observacions, les captures públiques i les categories compatibles, no les identitats rivals reals. Les respostes simulades són aproximacions en posicions hipotètiques. Desplegament estratègic en dificultat normal i difícil. Penalització de moviments repetitius i plans per obrir accessos bloquejats. No es canvien les regles.
