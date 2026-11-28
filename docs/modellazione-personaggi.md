# Qweirol · Modellazione di personaggi per videogiochi

Qweirol è un modellatore generico di personaggi per videogiochi. Per ogni progetto l’utente scrive un prompt e il tool genera le immagini che guidano la costruzione 3D. Soggetto, anatomia, stile e proporzioni derivano da quel prompt e dalle sue reference. Il metodo comune consiste nel tradurre i volumi visibili in forme base modificabili e nel rifinirli fino alla mesh di gioco.

## Cosa offre il mercato

| Strumento | Come lavora l’artista | Cosa sperimentare in Qweirol |
| --- | --- | --- |
| Tripo Studio | Riceve da due a quattro viste coerenti. Offre un percorso per la fedeltà geometrica e Smart Mesh per controllare topologia e numero di poligoni. Il flusso comprende strumenti per segmentazione, UV, texture PBR e rigging. | Usare la stessa tavola per produrre una mesh di confronto. Misurare fedeltà laterale, separazione degli accessori, tempo di correzione e deformazione dei gomiti. [Guida multivista](https://www.tripo3d.ai/product-doc/model-generation/multi-view-to-3d) · [Smart Mesh](https://www.tripo3d.ai/features/smart-mesh) |
| Meshy | La sua API accetta da una a quattro immagini dello stesso soggetto e restituisce l’identificatore di un’elaborazione asincrona. | Confrontare una seconda ricostruzione a parità di immagini e contare i triangoli dopo l’esportazione. [API multi-image](https://docs.meshy.ai/en/api/multi-image-to-3d) |
| Maya | Si posizionano primitive poligonali, si modellano le superfici e si può disegnare una nuova topologia con Quad Draw, facendo aderire i vertici alla superficie scolpita con Make Live. | Conservare la scultura come riferimento e controllare a mano il percorso degli spigoli intorno alle articolazioni. [Primitive](https://help.autodesk.com/cloudhelp/2026/ENU/Maya-Modeling/files/GUID-6D21314A-54AD-41D4-AFC0-AAED13CD50A6.htm) · [Make Live](https://help.autodesk.com/cloudhelp/2026/ENU/Maya-Basics/files/GUID-EBF1E652-4DDD-423F-B42E-3BF85AE46A5D.htm) |
| 3ds Max | Edit Poly permette interventi sulla geometria. La pila dei modificatori applica le operazioni in ordine a partire dall’oggetto base e permette di disattivarle per vedere il loro effetto. | Conservare le primitive modificabili e mostrare quando una modifica a monte richiede di rigenerare la superficie. [Edit Poly](https://help.autodesk.com/cloudhelp/2026/ENU/3DSMax-Modeling/files/GUID-6055787D-E988-4C92-A568-85C317BF4F58.htm) · [Modifier stack](https://help.autodesk.com/cloudhelp/2024/ENU/3DSMax-Modifiers/files/GUID-911C535D-9003-4925-A064-52835C581DAA.htm) |

Sono funzionalità documentate dai produttori. Tempi, qualità e costi sul personaggio di Qweirol andranno rilevati sullo stesso caso di prova.

## Immagini da studiare

- **Silhouette dalla camera di gioco.** Nelle tavole illustrate di Valve osservare dove si aprono spazi fra braccio e busto, quanto è leggibile l’orientamento e quali masse restano riconoscibili a dimensione ridotta. Usare lo stesso confronto con un render nero del nostro blockout. [Valve, Dota 2 Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935)
- **Un personaggio con accessori riconoscibili.** Nelle immagini di Tracer osservare il profilo dei capelli, la massa degli avambracci e il dispositivo sul torace. Tradurre ciascun tratto in una forma semplice aiuta a capire quali dettagli devono cambiare il contorno. [Blizzard, Tracer](https://overwatch.blizzard.com/en-us/heroes/tracer/)
- **Dal personaggio al budget del singolo pezzo.** La scheda di Axe associa le parti del costume a vincoli diversi. Per esempio lo slot testa ha un limite di 3.000 triangoli a LOD0. Il valore riguarda quello slot in quel gioco. [Valve, requisiti di Axe](https://www.dota2.com/workshop/requirements/axe?l=english)

## Tecnica proposta · dalle primitive alla scultura

**Prima il personaggio intero, poi le singole aree.** Il primo risultato 3D è sempre una bozza completa e ruotabile. Ogni massa che definisce la silhouette del concept compare già come forma semplice, compresi appendici ed elementi asimmetrici. L’utente valuta l’ingombro complessivo, le proporzioni e gli spazi tra le parti da più angolazioni. Può chiedere correzioni a questa bozza prima di approvarla.

Dalla bozza approvata, l’utente indica quale area approfondire. Il modeler la rifinisce nel contesto del personaggio intero. A ogni revisione l’utente può passare dal dettaglio alla figura completa e verificare se la modifica si raccorda ai volumi vicini e conserva la silhouette desiderata. L’ordine delle aree dipende dal concept e dalle indicazioni dell’utente.

1. **Leggere le viste generate.** Allineare le immagini alla stessa scala e individuare punti riconoscibili in più viste, per esempio estremità, attacchi e cambi di sezione. Stabilire la simmetria solo dove il concept la mostra. Se due viste si contraddicono, correggere la reference prima di scolpire.
2. **Comporre le masse primarie.** Scomporre la silhouette in volumi e stimarne la profondità dal profilo. Usare ellissoidi per masse arrotondate, capsule rastremate per segmenti allungati e blocchi per elementi rigidi. Numero, disposizione e connessioni dipendono dalle immagini. Conservare le trasformazioni di ogni parte perché un prompt successivo possa modificare un volume specifico. Controllare la forma anche di tre quarti.
3. **Fondere una copia delle masse organiche.** Campionare l’unione dei volumi su una griglia voxel e ricostruire una superficie continua. Scegliere la risoluzione in base al minimo spazio da mantenere aperto, per esempio l’incavo dell’ascella. Tenere accessori rigidi, abiti a strati e dita ravvicinate in gruppi separati quando la fusione li salderebbe. Conservare una versione delle forme sorgente. [Blender, voxel remeshing](https://docs.blender.org/manual/en/5.3/modeling/meshes/retopology.html)
4. **Scolpire dal grande al piccolo.** Usare Move a grande raggio per correggere il contorno della mandibola o l’arco dorsale. Costruire zigomi, pettorali e pieghe portanti con Clay e Flatten. Usare Smooth sulle transizioni e maschere per proteggere i bordi. A silhouette approvata, aumentare la risoluzione per palpebre, cuciture e pieghe minute. Registrare una versione prima di ogni ricampionamento che cambia la topologia.
5. **Gestire una revisione tardiva.** Se il direttore artistico allarga le spalle, duplicare il blockout, cambiare posizione delle articolazioni e raccordare i volumi. Proiettare il dettaglio precedente solo dove le due superfici corrispondono. Segnalare le zone da riprendere e conservare la versione precedente. La prova decisiva è quanta parte di collo, costume e ascelle richiede ritocco.

## Input di progetto · Casi d’uso del personaggio

Accanto al prompt visivo, la scheda del personaggio offre il campo **«Cosa potrà fare nel gioco?»**. L’utente può descrivere più situazioni in linguaggio naturale, per esempio «durante l’esplorazione porta una lanterna alla cintura; al buio la prende in mano; può posarla sul terreno». Può iniziare dal comportamento complessivo e aggiungere indicazioni sui singoli pezzi dopo aver scelto il concept.

Prima di costruire la bozza, il tool mostra per ogni pezzo interessato il caso d’uso, la costruzione proposta e il motivo. Lo stesso pezzo può partecipare a più situazioni. L’utente può correggere l’interpretazione prima di accettarla.

| Specifica inserita | Conseguenza per il modeler |
| --- | --- |
| La lanterna passa dalla cintura alla mano e può essere appoggiata. | Costruirla come prop indipendente, predisporre gli attacchi alla cintura e all’impugnatura e modellare anche il lato normalmente nascosto. |
| La tunica fa parte del corpo base, ma sopra si possono indossare giacche diverse. | Valutare la tunica come superficie integrata. Tenere le giacche intercambiabili separate e conservare la tunica completa dove resta visibile cambiando giacca. |

Se dal concept si vede un oggetto alla cintura ma manca un’informazione decisiva, chiedere, per esempio, «si può prendere in mano?». L’utente può lasciare la scelta aperta. Se in seguito modifica un caso d’uso, riproporre le decisioni interessate alla revisione e conservare la bozza precedente.

## Input di progetto · Livello di dettaglio

Accanto al prompt e ai casi d’uso, l’utente sceglie **PS1**, **PS2** o **PS3** come riferimento alla resa visiva desiderata. Sono tre profili artistici di Qweirol, ispirati alle generazioni PlayStation. Si applicano allo stesso personaggio e conservano le caratteristiche distintive del concept.

| Profilo | Indicazione per il modeler | Esempio sullo stesso giaccone |
| --- | --- | --- |
| PS1 | Costruire il contorno con pochi piani evidenti. Usare texture a bassa risoluzione per descrivere i dettagli interni. | Sagomare il volume delle spalle e l’orlo. Dipingere tasche e pieghe nella texture. |
| PS2 | Addolcire i contorni e concentrare la geometria sui volumi riconoscibili dalla camera di gioco. | Dare spessore al collo e forma alle tasche sporgenti. Lasciare nella texture cuciture e pieghe minute. |
| PS3 | Rifinire i profili curvi e le zone che si deformano. Trasferire dalla scultura alla normal map il rilievo fine leggibile da vicino. | Modellare risvolti, apertura e pieghe principali. Usare le mappe per grinze e finitura del tessuto. |

Il profilo orienta già gli screenshot della galleria e la prima bozza 3D. Nella revisione della mesh da gioco mostrare il risultato dalla distanza prevista, con il conteggio effettivo dei triangoli e le dimensioni delle texture. I budget numerici si definiscono per progetto considerando camera, piattaforma e numero di personaggi in scena. Il comportamento richiesto dai casi d’uso vale a ogni livello: una tasca decorativa può essere dipinta, mentre un oggetto che il giocatore estrae deve poter essere separato anche nel profilo PS1.

## Vestiti e accessori

Nella prima bozza il personaggio appare già vestito come nel concept. Per ogni capo il modeler propone **integrato nel corpo** oppure **mesh separata**, con una breve motivazione. Valuta quanto il capo si stacca dal corpo, come deve deformarsi e se il gioco permette di toglierlo o sostituirlo. Quest’ultima informazione viene dal prompt o dall’utente. Durante la revisione della figura intera l’utente può selezionare un capo, correggere la proposta e salvare la scelta in quella revisione.

| Caso | Costruzione proposta | Verifica |
| --- | --- | --- |
| Maglietta aderente e permanente | Modellare il tessuto come superficie esterna del busto, con geometria continua alla pelle esposta su collo e braccia. Conservare una zona selezionabile per colore, rugosità e trama del tessuto. | Controllare che orlo e scollo restino leggibili e che il tessuto segua la spalla quando il braccio si solleva. |
| Cappello o zaino | Costruire una mesh distinta. Un cappello rigido può seguire la testa tramite un punto di attacco. Per uno zaino controllare anche il contatto degli spallacci con il torace. | Nascondere il pezzo e verificare che la superficie sottostante sia completa se il giocatore potrà rimuoverlo. |
| Giaccone voluminoso, anche permanente | Modellare un guscio separato con spazio per gli strati sottostanti. Dare spessore a collo, apertura e polsini dove il bordo interno può vedersi. Il capo può condividere lo scheletro del corpo. | Ruotare il modello e provare la flessione di braccia e busto per individuare compenetrazioni e aperture indesiderate. |

Una maglietta sostituibile può quindi richiedere una mesh separata anche se aderente. Conservare le forme sorgente rende possibile rivedere la scelta prima della retopologia e del baking. Se l’utente corregge la proposta, la memoria può associare la decisione al suo motivo, per esempio «questo capo fa parte di un costume intercambiabile».

## Progettare insieme giunture, topologia e texture

**Nella bozza intera**, identificare le parti mobili dai casi d’uso e segnare sul modello i centri di rotazione, le direzioni di movimento e le pose più impegnative. Per ogni raccordo il modeler propone una superficie continua, una costruzione a pezzi sovrapposti oppure una combinazione delle due. L’utente può correggere questa scelta prima della fusione dei volumi. Nello stesso passaggio individuare i motivi grafici che dovranno rimanere leggibili, come una striscia che attraversa spalla e manica.

| Costruzione | Come impostare la geometria | Cosa verificare |
| --- | --- | --- |
| Continua, come una spalla scoperta | Collegare braccio e busto con una superficie continua. Nella mesh destinata a deformarsi, guidare gli spigoli attorno al deltoide e sotto l’ascella e distribuire vertici anche sul lato che si distende. Regolare insieme centro articolare e transizione dei pesi. | Sollevare il braccio e portarlo in avanti. Osservare il volume della spalla, le pieghe dell’ascella e l’allungamento della texture. |
| A pezzi, come un braccio che entra nel busto | Conservare le due superfici distinte anche durante il remesh. Modellare la parte nascosta necessaria alla rotazione e provare il pivot nell’innesto. Per un pezzo rigido è sufficiente il collegamento al relativo osso. | Ruotare fino alle pose previste e controllare da più lati che il raccordo resti coperto e che le superfici visibili non si attraversino. |
| Mista, come una spallina rigida su una manica | Distribuire i pesi sulla manica e mantenere distinta la protezione. Provare posizione e attacco della spallina sopra il tessuto deformato. | Verificare nella stessa posa il contorno esterno, lo spazio fra gli strati e la continuità del disegno sulla manica. |

**Alla prima mesh di prova**, prima del dettaglio fine, verificare sulla zona il percorso degli spigoli, i tagli UV e un primo skinning. Posizionare le ossa secondo il movimento richiesto; disporre i vertici dove serve sostenere la piega. Scegliere le cuciture UV tenendo conto della visibilità e del disegno da applicare. Un taglio UV permette di aprire una superficie continua mantenendo saldata la geometria. Una scacchiera rivela stiramenti e variazioni di scala; una striscia o un motivo di prova rivela disallineamenti che la scacchiera può rendere poco evidenti.

**Nella revisione 3D**, proporre la stessa inquadratura in posa di riposo e nella posa di prova, con visualizzazione a scelta di spigoli, scacchiera, texture o pesi. Se il difetto compare già a riposo, verificare UV e geometria; se emerge piegando il pezzo, confrontare anche pivot, distribuzione dei vertici e pesi. Dopo modifiche di topologia ripetere le verifiche sulla nuova revisione prima del baking e della pesatura definitivi. Sono sufficienti pose statiche di prova.

## Revisione interattiva delle fasi 3D

Dopo la scelta del concept e delle guide tecniche, il modeler rende disponibili versioni 3D successive: composizione delle primitive, silhouette con i volumi raccordati, scultura dei dettagli e mesh da gioco. L’utente può aprire ciascuna versione, ruotarla liberamente, ingrandirla e spostare l’inquadratura. Passando da una versione all’altra può mantenere la stessa camera per giudicare cosa è cambiato.

Per chiedere un perfezionamento, l’utente ruota il modello fino a vedere la parte interessata, marca la zona sulla superficie e descrive la correzione. La selezione interessa la superficie visibile sotto il puntatore, anche quando un’altra parte è allineata dietro di essa. La nota conserva il riferimento alla versione e alla zona 3D durante la rotazione. Il modeler presenta il ritocco in una nuova versione, confrontabile con la precedente dalla stessa angolazione.

**Prova di utilizzo proposta.** Indicare una sporgenza dal retro, ruotare il modello, tornare alla nota e chiedere di ridurla. Confrontare le due versioni da dietro e di profilo per verificare che sia cambiata la parte indicata.

## Avanzamento e apprendimento dalle revisioni

**Fermarsi a ogni fase è il comportamento iniziale.** Il modeler salva la versione e aspetta. L’utente può ruotarla, chiedere un ritocco nella stessa fase oppure approvarla e avviare la successiva. Lo stato di attesa si conserva alla riapertura del progetto.

Quando l’utente si fida del risultato, può indicare un punto di arrivo, per esempio «procedi fino alla scultura dei dettagli». Il modeler conserva le versioni intermedie e si ferma al punto indicato. L’utente può interrompere prima e riprendere passo per passo. L’autorizzazione vale per quel tratto di lavoro; le fasi attraversate in automatico restano distinguibili dalle versioni approvate personalmente.

**Meccanismo proposto per la prima versione.** Usare una memoria persistente delle revisioni. Per ogni correzione conservare il contesto del prompt, la fase, la parte interessata, il confronto prima/dopo e l’esito della revisione. Il dato più utile è la sequenza completa: quale risultato ha richiesto un intervento, quale modifica è stata fatta e quale versione l’utente ha scelto.

Una correzione guida subito il personaggio corrente. Se correzioni simili ricorrono in più lavori, Qweirol può proporre una preferenza riutilizzabile, mostrarne gli esempi e lasciarne decidere l’ambito all’utente. Per esempio, se un accessorio viene spesso saldato al corpo e l’utente approva ogni volta la sua separazione, il modeler può proporre di mantenere distinti gli accessori rimovibili già nella fase delle primitive. Nei lavori successivi recupera la preferenza quando è pertinente al nuovo prompt e alle viste approvate. L’utente può modificarla o eliminarla. Prompt e reference correnti hanno precedenza sulle preferenze salvate.

**Come valutare il miglioramento.** Su nuovi personaggi confrontabili misurare, per fase, quante correzioni vengono ripetute e quanto tempo serve per arrivare a una versione approvata. Confrontare anche una serie di prove con e senza memoria sullo stesso brief. Registrare quando una preferenza viene accettata, corretta o scartata. Un calo dei ritocchi accompagnato da approvazioni esplicite può motivare il suggerimento di procedere per più fasi; il punto di arresto lo sceglie sempre l’utente.

## Dalla scultura alla mesh di gioco

**Ordine delle fasi nello studio.** La modellazione usa una finitura neutra uniforme per tutta la geometria, anche quando il concept o il modello sorgente sono colorati. Si anticipano le esigenze di giunture, deformazione e futuri tagli UV mentre si costruisce la topologia. La mappatura operativa parte dopo l’approvazione esplicita del modello: controllare la scacchiera e il layout delle isole. L’approvazione UV apre texture e shader. Riaprire la geometria richiede di approvare nuovamente modello e UV prima di tornare ai materiali. Le impostazioni già salvate restano disponibili per la verifica.

| Passaggio | Decisione e controllo pratico |
| --- | --- |
| Retopologia e polycount | Costruire la mesh da gioco sulla scultura, con anelli di spigoli intorno a bocca, spalle, gomiti e ginocchia se devono deformarsi. Contare i triangoli dell’asset esportato per parte e livello di dettaglio (LOD). Definire il budget in base a piattaforma, distanza della camera e personaggi simultanei. Confrontare i LOD alla loro distanza d’uso. |
| Mappatura UV | Aprire la superficie lungo cuciture poco visibili, distendere le isole UV e controllarle con una scacchiera. Una casella che si allunga rivela distorsione. Assegnare al viso la densità di texel necessaria alla camera e lasciare margini fra isole per i mipmap. |
| Texture e baking | Proiettare normali e occlusione dalla scultura sulla mesh da gioco. Conservare in geometria i dettagli che cambiano il contorno. Preparare colore base, rugosità e metallicità per i materiali che li richiedono. Ispezionare cuciture, proiezioni fra parti vicine e risposta del materiale nel motore alla luce radente. [Adobe, high-to-low e mesh maps](https://helpx.adobe.com/substance-3d-modeler/desktop/getting-started/glossary.html) |
| Predisposizione al rig | Stabilire scala, assi, posa di riposo e centri articolari. Legare una copia della mesh a uno scheletro di prova e controllare i pesi con gomito piegato, braccio sollevato e ginocchio flesso. Correggere pesi o disposizione degli spigoli dove si perde volume. Le clip Mixamo appartengono alla fase successiva. [Autodesk, verifica dei pesi](https://help.autodesk.com/cloudhelp/2025/ENU/Maya-CharacterAnimation/files/GUID-81A01C5A-646A-4386-BAFF-A561F52F845C.htm) |

## Collegamento previsto con GPT Image

**Uso nella GUI locale.** Il generatore predefinito è **Codex ImageGen · accesso ChatGPT**. «Genera» avvia dal server una sessione non interattiva della CLI Codex per immagine, usa il login ChatGPT dell’utente Windows e importa il PNG della sessione nella galleria SQLite. La CLI deve avere la funzione image_generation e risultare collegata con `codex login status`. Ogni richiesta usa una cartella temporanea, sandbox in sola lettura e il brief passato su stdin. Per le varianti e le viste si allega alla CLI il file dell’immagine scelta. I limiti di utilizzo sono quelli dell’account Codex.

Il percorso **OpenAI API · chiave personale** è disponibile nel selettore del generatore. In questa modalità la chiave può provenire da `OPENAI_API_KEY` oppure dalla GUI, in cui rimane nella memoria del processo. Il modello API predefinito è `gpt-image-2`, configurabile con `QWEIROL_IMAGE_MODEL`. Un errore del percorso Codex viene mostrato senza avviare richieste API a pagamento.

«Scegli come vincitore» registra la scelta e apre la fase Reference. Qui si possono generare fronte, profilo sinistro e retro, insieme o una vista alla volta. Ogni vista usa come input il file del vincitore. Cambiare vincitore richiede un nuovo set di viste. Dopo l’approvazione le tre immagini sono consultabili nella vista di modellazione. Il database locale conserva i file e la provenienza delle immagini generate.

Il punto di ingresso per il modellatore è un **set di reference approvato**. Può arrivare dall’API immagini di OpenAI oppure dall’importazione di tavole preparate con un GPT esistente. La scelta del servizio preciso è aperta. [Guida OpenAI alla generazione e modifica di immagini](https://developers.openai.com/api/docs/guides/image-generation)

**1. Scegliere il personaggio.** Dal prompt generare una galleria di screenshot di concept con `POST /v1/images/generations`. Ogni immagine presenta una possibile interpretazione del personaggio. Posa e inquadratura sono libere e servono a far leggere aspetto, proporzioni e stile. La selezione esplicita di un’immagine vincitrice apre la fase tecnica. Se l’utente la ritocca con un prompt, può scegliere la revisione che farà da guida.

**2. Preparare le guide per il modeler.** A partire dal vincitore, proporre le viste utili per ricostruirne i volumi. Fronte, profilo e retro sono un punto di partenza; un secondo profilo chiarisce un’asimmetria, una vista dall’alto può rivelare la disposizione delle parti e un dettaglio può spiegare come si innesta un accessorio. Per ogni vista indicare cosa aiuta a modellare. Generare le tavole dal medesimo concept con `POST /v1/images/edits`, mantenendo posa, scala e orientamento coerenti tra le proiezioni. Passare al modeler il set approvato con le viste etichettate e il riferimento al concept vincitore. Il servizio custodisce la chiave API fuori dal repository. Il progetto registra modello usato, prompt, vista, revisione del concept e immagine risultante.

**Esempio di richiesta per un profilo.** «Usa il concept allegato. Mostra l’intero soggetto dal lato sinistro, nella stessa posa e alla stessa scala della vista frontale. Conserva il numero delle parti, i loro punti di attacco, le asimmetrie e i materiali. Sfondo uniforme, luce diffusa, prospettiva minima.»

**Uso nel modellatore.** Etichettare ogni immagine con vista e lato anatomico. Regolare scala e traslazione sui punti di riferimento. L’utente può sovrapporre contorno e render con opacità variabile, rigenerare una sola vista incoerente e approvare il set. Le immagini generate possono divergere su profondità e parti nascoste. Se il profilo contraddice il fronte, decide l’artista e si salva la correzione nella tavola. Una vista generata non equivale a una proiezione calibrata del modello.

**Varianti nella galleria.** Prima di dichiarare il vincitore, l’utente può selezionare uno screenshot e chiedere altre proposte in quella direzione, anche specificando cosa cambiare. Le nuove immagini si affiancano alle precedenti. Il ciclo può ripetersi e ciascuna proposta resta selezionabile come vincitrice.

## Primo esperimento e decisioni aperte

Eseguire lo stesso flusso con due prompt che descrivono strutture diverse. Generare le viste per ciascuno e costruire le masse primarie. Verificare che numero e disposizione delle parti seguano le immagini. Per ogni soggetto confrontare il blockout a primitive con una mesh generata dalle stesse viste. Richiedere poi la modifica di un volume identificabile e misurare fedeltà della silhouette, tempo di correzione e ritocchi sulle parti vicine. I soggetti usati per la prova sono dati di test.

## Linguaggio ed esecuzione della prima versione

La prima versione proposta è una web app locale su Windows. Un unico avvio di Qweirol apre nel browser il progetto, con prompt, galleria, viste tecniche, revisione 3D e cronologia. Usiamo TypeScript e Three.js per l’interfaccia e la vista interattiva. Godot rimane una possibile destinazione per collaudare il personaggio in gioco.

Un servizio Node.js in ascolto sull’indirizzo di loopback gestisce SQLite, i file del progetto e le richieste a GPT Image. Le credenziali API rimangono nel servizio locale. Per ciascuna fase confermata, il servizio avvia Blender in background e passa i parametri a uno script Python del progetto. Lo script usa bpy per modificare la scena, salva la revisione modificabile in formato .blend e ne esporta un’anteprima GLB. Una fase completata viene resa disponibile per la revisione secondo il punto di arresto scelto. Se l’elaborazione fallisce, l’utente può ripartire dall’ultima versione completata. [Blender CLI](https://docs.blender.org/manual/en/latest/advanced/command_line/arguments.html)

Nel browser l’utente ruota il GLB e indica un punto o un’area della superficie. Qweirol registra l’identificativo della revisione e della parte e la posizione locale del segno per riportare la richiesta nella scena sorgente. La nuova anteprima si confronta dalla stessa camera. Scene, immagini e memoria restano sul disco locale. [Three.js Raycaster](https://threejs.org/docs/#api/en/core/Raycaster)

### Prima bozza Blender dalle viste approvate

In **Reference**, «Approva le viste e genera la bozza 3D» diventa disponibile quando il vincitore ha fronte, profilo sinistro e retro. Si possono usare anche immagini importate. La conferma invia il brief e le quattro immagini a Codex tramite il login ChatGPT della CLI locale. Occorre una connessione per questa lettura. Codex stima posizione, orientamento e dimensioni delle masse visibili. Profondità e parti nascoste sono interpretazioni da controllare nella revisione.

Blender lavora in background e costruisce tutto il personaggio con volumi nominati e separati. Il profilo PS1, PS2 o PS3 regola la suddivisione delle forme arrotondate. Il servizio cerca Blender 5.2 nella posizione standard di Windows oppure il comando `blender` nel PATH. Per scegliere un altro eseguibile, impostare `QWEIROL_BLENDER` prima di avviare il server.

La cartella `blockouts/<id>/` nell’archivio locale conserva le immagini utilizzate, la descrizione dei volumi in `plan.json`, la scena modificabile `blockout.blend` e l’anteprima `blockout.glb`. Il progetto si apre in **Modellazione**, sulla figura intera in grigio. Qui si possono confrontare le viste, ruotare la bozza, annotare una superficie e applicare ritocchi. Il passaggio alla mappatura richiede «Approva modello e passa alle UV». I ritocchi del browser sono registrati nel progetto e riapplicati sul GLB quando lo si riapre.
