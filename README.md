# Pronostici (app)

Pagina statica (nessuna build) che legge dal repository privato GitHub in cui la VM `betting_max` pubblica:

- `sezioni.json` e `report/*.html`: i report del mattino (solo oggi e domani)
- `pronostici_leggero.json`: bollette, esiti e rendimento, senza le singole scelte dei mercati calcolati
- `pronostici.json`: lo stesso, completo (diversi MB): si legge solo aprendo lo Storico o per l'esito di una bolletta salvata
- `live_volley.json`: set e punti della pallavolo, ogni 5 minuti mentre gioca una partita scommessa o di un piano di prova (`betting_max/volleybet/live.py`)
- `live.json`: punteggio e minuto delle partite di calcio di oggi, ogni 5 minuti dalle 12:00 alle 23:55 (`betting_max/core/live.py`)
- `richieste/<id>.json`: richieste di analisi scritte dall'app ed evase dalla VM ogni 2 minuti

L'app scrive nello stesso repository `bollette_salvate.json`, `alias_squadre.json` e `masaniello.json`.

## Installazione

L'app è una PWA: apri https://sbarbaorama.github.io/pronos_code/ e installala.

- **Chrome/Edge su PC e Android**: icona nella barra degli indirizzi, oppure **Impostazioni → Installa l'app**.
- **iPhone/iPad (Safari)**: Condividi → **Aggiungi alla schermata Home**.

Per provarla in locale serve un piccolo server (i moduli ES non partono da `file://`): `python -m http.server 8080` nella cartella
dell'app, poi http://localhost:8080.

Al primo avvio, in **Impostazioni**, inserisci utente, repository, ramo e un token GitHub limitato a quel
repository con il solo permesso sui contenuti. **Verifica la connessione** dice subito se qualcosa non va. Il token resta solo
nel `localStorage` del browser.

## Uso

- **Strategia** (barra in alto in Oggi, nelle sezioni e in Crea bolletta): probabilità, quota, valore, accordo tra sezioni,
  contrasti e tipi di scommessa per sport. Si salvano con un nome e valgono ovunque: consigli di Oggi, elenco e Bolletta
  automatica di Crea bolletta, sezioni con «Filtra questa sezione», simulazione nello Storico.

- **Menù laterale** (`js/menu.js`): quattro palloni (calcio, basket, pallavolo, bollette) e, sotto, le sezioni di quello sport a gruppi; quelle senza pronostici sono raccolte in una riga in fondo. «Riduci il menù» lascia solo i palloni e si ricorda sul dispositivo. Una sezione nuova della VM va in «Altre» finché non è in `SCHEDA`.
- **Loghi delle squadre** (`js/loghi.js`): accanto ai nomi; chi non ce l'ha ha una maglia neutra. Vengono da FootyLogos.com, sono dei club e servono solo a riconoscere le squadre: non sono in questo repository, che è pubblico, ma in `loghi.json` nel repository privato. Si rifanno a inizio stagione con `strumenti/loghi.py`.
- **Oggi**: in alto il primo consiglio in grande, poi i consigli della strategia, uno per partita, con bollini (molto probabile, valore, sezioni d'accordo) e
  l'andamento storico della stessa fascia di probabilità; a lato prossime partite, preferiti e contrasti. «Esporta CSV» scarica tutto.
  «Risultati di oggi» ha il punteggio e il minuto delle partite di calcio iniziate, anche con «Senza in corso» acceso: prima quelle in gioco, poi le finite. Lo stesso risultato è in «Tutte le partite» e nella scheda della partita.
  Se un risultato è fermo da più di 15 minuti, al posto del minuto c'è l'ora dell'ultimo dato. Non cambia i pronostici né gli esiti.
- **Sezioni** (colonna a sinistra): tabelle ordinabili su PC, con colonne ridimensionabili trascinando il bordo
  dell'intestazione (doppio clic: adatta al nome più lungo), schede su telefono. Le partite iniziate sono nascoste: «Senza in corso» le mostra, segnate «in corso», per 2 ore dall'inizio. «Over / Under» riunisce
  Over 1.5, Over 2.5 / 3.5 e Under, più l'Over 3.5 dal 50%, con i pulsanti per vedere un solo lato. I pulsanti di una linea (per esempio «Over 2.5») mostrano invece tutte le partite dalla più probabile, in tre fasce con quante volte sono uscite finora; TOP segna il 20% più alto della linea in tutto il report (non cambia con il giorno scelto), da almeno il 50% (non nell'Over 1.5 e nel Multigol 2-4, dove finora non faceva differenza). Multigol, Goal / No Goal e Corner hanno la stessa vista; nei corner TOP segna invece le partite con almeno il 75%, uguale in ogni linea e modificabile dal campo «TOP dal» (resta nel browser); per i corner (Over da 4.5 a 11.5, Under da 7.5 a 13.5; la VM pubblica solo 8.5, 9.5 e 10.5, le altre linee si ricavano da quelle) e per i multigol 1-4 e 2-5 quante volte sono uscite si ricava dalle scelte che la VM registra sulla stessa partita (`js/linee.js`).
  Risultati in set e quote basse della pallavolo, handicap, punti squadra e linee alternative del basket non sono nel menu: si aggiungono da «Colonne» in «Tutte le partite». La Bolletta automatica non le usa.
  «Risultato esatto multi esiti» sono i cinque mercati a gruppi di punteggi di Sisal: una riga per partita con il gruppo più probabile fra tutti e cinque o del mercato scelto, quota equa, secondo e terzo da «Colonne» e, in «Dettagli», tutti
  i gruppi con la quota equa da confrontare con quella del bookmaker.
  `×3` vuol dire che tre sezioni contengono la stessa scelta, `⚠` che un'altra scelta sulla stessa partita la contraddice
  (entrambe con probabilità di almeno il 50%, o senza probabilità).
  «Corner» mostra anche i corner fatti e subiti a partita da ognuna delle due squadre (ultime 15 partite, almeno 5): si tolgono da «Colonne»; sul telefono sono nella scheda della partita.
  «Cartellini» (in prova, Inghilterra e Scozia) ha i cartellini attesi calcolati dalla VM da arbitro designato, squadre ed equilibrio della partita (`core/cartellini.py` di betting_max): giallo 1, rosso 2. Consigli, Bolletta automatica e Masaniello non li propongono; i primi due li usano solo se «Cartellini» è scelto fra i tipi della strategia (`IN_PROVA` in `js/tipi.js`). Dove la quota Bet365 manca, la tabella mostra quella calcolata (`quotaOEqua`), che non entra in «Valore» né nella multipla.
- **Scheda partita**: clic sul nome di una squadra. Riunisce pronostici, classifica, forma e gol; le stelle segnano i preferiti.
  «Il commento» (`js/commento.js`), sotto il meteo, racconta la partita in poche frasi: classifica, serie aperta, rendimento in casa o fuori, precedenti, assenti e marcatori, gol o punti attesi. Le frasi le scrive l'app dai dati, niente è inventato; serie, precedenti, assenti e marcatori arrivano dalla sezione `forma` della VM (`core/forma.py`) e, se mancano, restano le altre frasi. Assenti e marcatori: nella NBA da ESPN, nel calcio da Golviva con il valore delle rose, solo nei 27 campionati che prevede (`core/presenze.py`).
  «Statistiche» (`js/statistiche.js`, solo calcio): punti e gol a partita, Over 1.5 e 2.5, Goal, porta inviolata, «ha segnato», la squadra di casa nelle partite in casa e l'ospite in quelle fuori, accanto alla media del campionato; poi i punti nelle ultime 8 e i corner. Servono almeno 5 partite per squadra. I calcoli li fa l'app dai risultati della sezione `forma`.
  Il consiglio è quello della strategia attiva, lo stesso di «Oggi»; se nessuna scelta la rispetta, è la più probabile fra i mercati semplici (almeno 60%, quota da 1,20), con la quota giusta da confrontare. «Più rischioso» è una seconda scelta a quota da 1,60 che rende almeno il giusto. Sotto il 60% non consiglia niente.
- **Archivio** (solo su PC e tablet): i pronostici passati con l'esito, dallo stesso `pronostici.json` dello Storico (circa 30 giorni); in alto a destra si sceglie un mese passato o tutto lo storico (`storico/AAAA-MM.json` della VM, scaricati solo quando servono). le partite di calcio finite oggi hanno già l'esito, dai risultati live. «Per partita»: una riga per partita e una
  colonna per tipo, verde centrato e rosso sbagliato; un clic apre quote, multi esiti e giocate. «Per tipo di pronostico»: centrati contro previsti e l'elenco delle partite. Per ogni tipo conta solo il
  pronostico più probabile; il segno 1X2 è ricavato dalle tre doppie chance. Le partite seguite solo per i corner restano fuori.
- **Crea bolletta**: tipi di scommessa per sport (per esempio solo 1X2 nel calcio e testa a testa nella pallavolo), filtri (salvabili con un nome) su tutte le scelte e **Bolletta automatica** a partire da una quota.
- **Crea bolletta, scheda «Sistema»**: più pronostici per ogni partita di calcio, una colonna per combinazione. «Escono insieme», «Con copertura» e «Probabile + quota alta» partono da una proposta, «Da zero» lascia scegliere
  partite e pronostici; per i pronostici scelti l'app suggerisce una copertura, solo se uscendo da sola ridà almeno quanto giocato sulla partita (quota pari o superiore al numero di esiti), con la precedenza a chi copre il risultato scoperto più probabile.
  In «Da zero» una partita spuntata resta chiusa e ha i suoi comandi: con o senza copertura, 2 o 3 pronostici, «Suggerisci» e «Fissa». «Suggerisci per tutte» riempie insieme le partite spuntate. I pronostici sono 2 o 3, con la copertura (compresa nel numero) o senza: gli stessi di «Con copertura», e senza copertura il terzo è un segno, una doppia chance o un pronostico sui gol che può uscire insieme agli altri due. Le partite impostate una per una, scelte a mano o fisse restano come sono. Nessuna proposta copre quasi tutti i risultati (come Goal e No Goal): ne resta fuori sempre almeno il 10% dei casi.
  «Con copertura» sceglie, partita per partita, un pronostico sui gol, multigol compreso, affidabile (almeno 50%, quota da 1,50) e un gruppo multi esiti a quota alta (da 3,50; da 2,50 solo se non ce n'è). Il pronostico sui gol è il più probabile. Restano fuori i pronostici con probabilità × quota sopra 1,25, dove la stima è quasi sempre troppo ottimista.
  In tutti i modi i pronostici proposti (corner e coperture a parte) vanno d'accordo con il risultato esatto previsto; in «Escono insieme» quello sui gol ha almeno il 50%, altrimenti la partita non si propone. Il multi esiti proposto contiene il risultato esatto previsto, lo stesso della sezione «Risultato esatto», scritto nei dettagli della partita. In «Con copertura», «Probabile + quota alta» e «Da zero» è il gruppo più probabile fra quelli che lo contengono, nei limiti di quota; in «Escono insieme» quello che ha più probabilità di uscire con gli altri due. La copertura invece prende i risultati lasciati scoperti.
  «Probabile + quota alta» cerca la grossa vincita: per ogni partita un pronostico probabile (gol, segno o over corner, almeno 65%, quota da 1,25) e un multi esiti a quota da 3,5 a 6,5 che possa uscire insieme a lui. Il probabile è quello con la probabilità più alta; fra corner e gol sceglie la coppia di cui esce più spesso almeno un pronostico. Al posto del probabile ne propone altri da scambiare con un tocco.
  Da 4 a 8 partite, fino a 4 delle quali fisse: un solo pronostico, il più probabile fra segni, doppie chance, gol, multigol e corner (almeno 65%, quota da 1,25). In ogni partita propone anche un multigol e un corner alternativi. I corner usano le quote Bet365 e le loro probabilità, e si considerano indipendenti dai gol. Le quote di multi esiti e multigol sono stimate da quelle Bet365: quelle di Sisal si scrivono nella partita.
  «Invia a BankBet» apre il sistema come una scommessa sola, con tutti i pronostici e le quote di ogni partita e la puntata a colonna; le quote stimate arrivano segnalate, da correggere con quelle di Sisal.
  Su PC e tablet ogni partita è una riga di tabella, con pronostici, copertura, percentuali e quote in colonna: la freccia apre sotto la riga i dettagli (risultati scoperti, coperture, alternative, quote di Sisal, altri pronostici). Sul telefono ogni partita è una scheda.
- **Crea bolletta, scheda «Girevole»**: più bollette sulle stesse partite (da 6 a 9, di partenza 7), con i pronostici che girano. Consiglia le favorite più probabili con quota fra 1,20 e 1,65; si possono togliere, aggiungere altre partite dall'elenco (con la ricerca) o ripartire da zero, fino a 9. «Da zero» fa girare 4, 5 o 6 tipi di pronostico scelti da te, uno per colonna: il numero di schedine consigliato si adatta a quanti sono e alle partite (da 4 a 9), e ogni casella si cambia a mano.
- **Crea bolletta, scheda «Multi esiti»**: da 3 a 8 partite (di partenza 5, consigliate), con una o due scelte di soli multi esiti. La prima è il gruppo col risultato esatto previsto che ha più punteggi d'accordo con segno e Over/Under; la seconda copre altri risultati: è il gruppo di almeno 3 punteggi che ne aggiunge di più e, se possibile, contiene il risultato più probabile. Con una scelta è una multipla, con due un sistema: il riepilogo, qui e in «Sistema», dice anche quanto si vince con una sola colonna, dalla peggiore alla migliore. Con il pareggio probabile (X almeno al 30%) le due scelte sono 0-0 / 1-1 / 0-1 / 1-0 e 1-1 / 2-1 / 1-2 / 2-2.
- **Calcio → Squadra segna** e **Combo e handicap**: casa o ospite segna almeno 1 o 2 gol; favorita (o X) con Over 1.5, favorita di 2 o più gol, rimborso se pari. Dalla stessa griglia del risultato esatto, con la quota Bet365 dove c'è e quella equa; con i pulsanti si vede una scommessa sola su tutte le partite.
- **Pallavolo → Favorite convenienti** (`js/favorite.js`): la favorita vincente con almeno l'80% per il modello, quota fino a 1,45 e probabilità × quota di almeno 1, prima quella che rende di più, con la quota minima da non accettare più bassa. In alto il conto delle partite dal 30/12/2026, separato da quello dei dati con cui è stata scelta la regola.
- **Crea bolletta, «Puntata consigliata»**: in ogni scheda, una riga per ogni conto di BankBet (`bankbet.json`, solo letto; un conto nuovo compare da solo dopo il primo deposito). Di base l'1% del saldo per giocata, la metà se probabilità × quota è sotto 1 o non si conosce, almeno il minimo del bookmaker e al massimo il 5% del saldo al giorno, contando le scommesse già registrate. «Usa» scrive la puntata e manda a BankBet il conto scelto. Le regole sono in `js/cassa.js`.
- **Crea bolletta, scheda «Favorite»**: le favorite di pallavolo dello stesso giorno che passano il filtro (di base almeno il 75%, quota fino a 1,60 e probabilità × quota di almeno 0,97; tre filtri pronti e tutti i valori modificabili) in 1, 2 o 3 bollette da 2 a 5 partite (`js/combinate.js`). Il numero di partite consigliato è quello che serve per arrivare alla quota da raggiungere (di base 1,40, modificabile). In alto le partite da giocare, sotto le altre: con le spunte si aggiungono e si tolgono, e le quote si possono riscrivere. In fondo «Da guardare per la classifica»: le partite fuori dal filtro in cui la favorita è fra le prime e l'altra fra le ultime, o ha molti più punti a partita (numeri modificabili, almeno 5 partite giocate); non entrano da sole in bolletta.
- **Crea bolletta, scheda «Set»**: 3 o 4 partite di pallavolo del giorno con il 3-0 (0-3 se gioca fuori) della favorita almeno al 45%, a coppie. Prima quelle con la favorita fra 1,10 e 1,30, poi quelle sotto 1,10. Accanto a ogni risultato c'è la quota minima da accettare (1 / probabilità); la quota vera si scrive a mano, perché nessuna fonte la dà. Il 3-1 prende il posto del 3-0 solo se la sua quota scritta conviene di più.
- **Crea bolletta, scheda «Pareggi»**: da 3 a 8 partite del giorno (di partenza 4) con la X più probabile, almeno al 28%, giocate in tutti i gruppi possibili di 2, 3, 4 o 5 («Per colonna»). Mostra spesa, incasso e probabilità secondo quanti pareggi escono e ritorno medio; «Invia a BankBet» registra tutte le colonne in una scommessa sola. Se le partite adatte sono meno di 3 consiglia di non giocare.
  «Originale» è il metodo delle 12 bollette: segno, doppia chance, Over 2.5, No Goal, pari e X; in ogni gruppo di quattro la prima bolletta è tutta di favorite.
  «Su misura» non usa la doppia chance e ha cinque pronostici per partita: segno, il più probabile fra Over 2.5 e No Goal, due multigol e una quota alta. Le schedine vanno da 4 a 16: di partenza sono quelle consigliate, cioè il numero minore entro un punto dalla probabilità più alta di riprendere la spesa, calcolato sulle partite scelte. Da 5 schedine in su ogni partita li ha tutti e cinque, con la quota alta una volta sola; le quote alte stanno insieme in 3 schedine. Con 4 schedine ogni partita ha quattro pronostici diversi e la quota alta entra solo in due partite. Due scelte: la quota alta, X o multi esiti (il gruppo più probabile con il risultato esatto previsto e quota da 3,50); e, al posto del primo multigol, il No Goal (l'Over 2.5 dove il No Goal gira già) o l'Over corner (il più probabile con quota da 1,40). Se in una partita mancano multi esiti o corner adatti restano X e multigol.
  Ogni pronostico di ogni bolletta si cambia toccandolo: probabilità e vincite si ricalcolano, «Annulla» riporta le bollette a quelle calcolate.
  Le probabilità sono quelle di tutta l'app: nel calcio, la media fra i modelli della VM e le quote Bet365 tolto il margine (`modelloCalcio` in `js/mercati.js`, stesse regole in `betting_max/core/mercati.py`). Restano della VM la «Finale %» di Favorita e Segni, che è già una media con le quote, e le scelte del piano. Pari (≈1,85), multigol e multi esiti hanno quote stimate: quelle di Sisal si scrivono nella partita. Le bollette non sono un sistema: si mandano a BankBet una per una, e quelle già inviate restano segnate.
- **Live**: le partite delle scommesse registrate in BankBet (`bankbet.json`) con punteggio, minuto e come sta andando ogni pronostico, la stessa pagina di BankBet; in più le giocate dei piani «per prova» del Masaniello e dei cicli, segnate a parte e fuori dai totali in euro. Calcio e NBA da ESPN, letto dal browser ogni 20 secondi (pubblico, senza chiave, non documentato), pallavolo e campionati che ESPN non ha dalla VM. I file di `js/bankbet/` sono copie di `bankbet/js` (`diretta`, `live`, `calc`, `sistema`): si modificano là e si ricopiano; `js/ui/live.js` li collega a questa app. «Tutte le partite» mostra invece ogni partita di oggi, scommessa o no: in gioco, da giocare e finite, per campionato e per sport, con il segno «giocata» su quelle scommesse (calcio e NBA da ESPN, altri campionati e pallavolo dalla VM, la pallavolo solo per le partite giocate).
- **Masaniello**: fino a 6 piani aperti, con un nome scelto da te, ognuno con la sua cassa, anche solo «per prova». «Normale» ha un obiettivo solo (N eventi, K prese). «Ciclo progressivo» (`js/cicli.js`) ha gli stessi cicli di BankBet: Scalata, Fibonacci, D'Alembert e Labouchère, con puntata base, puntata massima, obiettivo e quote loro (consigliate 1,50-1,70 per la Scalata, 1,90-2,20 per gli altri), e una tabella con la riuscita a ogni quota; per la Scalata c'è anche la tabella step per step (puntata, incasso e probabilità di arrivarci, 1/quota a passo); si ferma da solo quando la puntata supera il massimo o la cassa, e si può ricominciare. «Con Salvagente» è un piano solo: un obiettivo (di partenza 7 prese su 12) e, con meno prese (6), il ritorno
  della cassa o di una sua parte. «A cassetti» divide la cassa in 2-4 piani corti e separati (3 prese su 5), ognuno con il suo tipo di pronostico: si giocano anche insieme e un cassetto finito si riapre.
  Ogni giocata è di una partita o di 2-3 partite sommate con le regole delle bollette del mattino (quote da 1,08 a 1,45, la più alta al massimo 1,25 volte la più bassa), con la quota totale nei limiti del piano (di partenza 1,50–1,90): si propongono
  le più probabili del giorno, senza primo tempo, risultati esatti, contrasti e pronostici con probabilità × quota sopra 1,25; i corner solo in un cassetto «Corner». La puntata si calcola sulla quota scritta, è arrotondata a 5 centesimi e si può
  cambiare. Le probabilità di riuscita partono dalla quota media, più prudenti di quelle dei pronostici. Gli esiti arrivano da soli come nell'Archivio, o si segnano a mano. I piani con soldi veri vanno da soli in BankBet (`js/registro.js`): ogni giocata diventa una scommessa sul conto scelto, e BankBet tiene cassa e risultati, che il piano rilegge (esito, puntata, quota, incasso; una scommessa eliminata là sparisce anche dal piano). I piani «per prova» restano solo qui. Le partite scelte in qualsiasi punto dell'app entrano come una giocata sola dal riquadro «Aggiungi a un Masaniello o a un ciclo» della multipla. I piani stanno in `masaniello.json` nel repository dei dati.
- **Multipla** (colonna a destra, si apre da sola alla prima spunta e resta chiusa se è vuota): quote modificabili, puntata, probabilità combinata, valore, vincita e avvisi.
  BankBet riceve una singola se c'è un evento solo e legge al massimo 20 eventi.
- **Storico**: rendimento dei progetti, probabilità prevista e reale, bilancio delle bollette inviate. Gli esiti sono automatici
  quando la VM chiude lo stesso pronostico, altrimenti si segnano in **Salvate**, dove le bollette sono divise in da giocare o in corso, esito da segnare e chiuse.
- **Telefono**: i campionati si scelgono dalla bandierina in alto; in Sistema e Girevole le impostazioni sono in una riga, «Cambia» le apre.
- **Classifiche → Pallavolo**: le squadre scritte in modo diverso dalle fonti («Suhl W») si abbinano da sole quando il
  risultato è unico nello stesso campionato; i casi probabili sono da confermare, gli altri da abbinare a mano. Gli
  abbinamenti fatti a mano vincono sempre; «Non è giusto» toglie un abbinamento automatico.
- **Calcio → Meteo**: il meteo previsto di ogni partita e la città da cui viene. Le città che la VM non trova si scelgono qui
  («Cambia» corregge quelle sbagliate): l'abbinamento resta in `luoghi_squadre.json` nel repository dei dati e la VM lo usa
  dal suo aggiornamento successivo.
- **Cerca** (tasto `/`): partite e squadre ovunque.
- Senza rete l'app mostra gli ultimi dati letti.

## Codice

- `js/*.js`: logica senza interfaccia, coperta dai test. `js/ui/*.js`: disegno delle viste. `js/app.js`: avvio ed eventi.
- Un file nuovo in `js/` va aggiunto all'elenco in `sw.js` (c'è un test che lo controlla); a ogni pubblicazione si alza il numero
  in `CACHE`.
- I report HTML si aprono in un riquadro isolato e non possono leggere il token.
- `old/` e `docs/` restano solo sul PC: sono esclusi da git e non vanno pubblicati.

## Test

```
node --test
```
