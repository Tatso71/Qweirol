# Qweirol · Modellazione di personaggi per videogiochi

Appunti tecnici di ricerca, 28 novembre 2026. La prima decisione riguarda chi dà forma al personaggio e come può correggerlo. Il prodotto deve partire da forme semplici, usare immagini come guida e portare la scultura fino a un asset adatto al gioco. Il personaggio campione, la piattaforma e il grado di automazione sono ancora da scegliere.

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

1. **Fissare proporzioni e posa.** Scegliere altezza, pavimento e asse di simmetria. Per un bipede, importare fronte, profilo e retro su piani ortogonali. Allineare sommità del capo, mento, spalle, bacino, ginocchia e suole. Quando due viste si contraddicono, correggere la guida prima di scolpire.
2. **Comporre le masse primarie.** Per un umanoide usare un ellissoide per il cranio, un cuneo per la mandibola, due volumi distinti per torace e bacino e capsule rastremate per gli arti. Collegare le parti a punti articolari e specchiare la coppia destra/sinistra. L’artista regola lunghezza, spessore, inclinazione e posizione. Conservare questi parametri insieme alla posa. Confrontare fronte e profilo senza materiali, poi ruotare di tre quarti per scoprire una gabbia toracica troppo piatta.
3. **Fondere una copia delle masse organiche.** Campionare l’unione dei volumi su una griglia voxel e ricostruire una superficie continua. Scegliere la risoluzione in base al minimo spazio da mantenere aperto, per esempio l’incavo dell’ascella. Tenere accessori rigidi, abiti a strati e dita ravvicinate in gruppi separati quando la fusione li salderebbe. Conservare una versione delle forme sorgente. [Blender, voxel remeshing](https://docs.blender.org/manual/en/5.3/modeling/meshes/retopology.html)
4. **Scolpire dal grande al piccolo.** Usare Move a grande raggio per correggere il contorno della mandibola o l’arco dorsale. Costruire zigomi, pettorali e pieghe portanti con Clay e Flatten. Usare Smooth sulle transizioni e maschere per proteggere i bordi. A silhouette approvata, aumentare la risoluzione per palpebre, cuciture e pieghe minute. Registrare una versione prima di ogni ricampionamento che cambia la topologia.
5. **Gestire una revisione tardiva.** Se il direttore artistico allarga le spalle, duplicare il blockout, cambiare posizione delle articolazioni e raccordare i volumi. Proiettare il dettaglio precedente solo dove le due superfici corrispondono. Segnalare le zone da riprendere e conservare la versione precedente. La prova decisiva è quanta parte di collo, costume e ascelle richiede ritocco.

## Dalla scultura alla mesh di gioco

| Passaggio | Decisione e controllo pratico |
| --- | --- |
| Retopologia e polycount | Costruire la mesh da gioco sulla scultura, con anelli di spigoli intorno a bocca, spalle, gomiti e ginocchia se devono deformarsi. Contare i triangoli dell’asset esportato per parte e livello di dettaglio (LOD). Definire il budget in base a piattaforma, distanza della camera e personaggi simultanei. Confrontare i LOD alla loro distanza d’uso. |
| Mappatura UV | Aprire la superficie lungo cuciture poco visibili, distendere le isole UV e controllarle con una scacchiera. Una casella che si allunga rivela distorsione. Assegnare al viso la densità di texel necessaria alla camera e lasciare margini fra isole per i mipmap. |
| Texture e baking | Proiettare normali e occlusione dalla scultura sulla mesh da gioco. Conservare in geometria i dettagli che cambiano il contorno. Preparare colore base, rugosità e metallicità per i materiali che li richiedono. Ispezionare cuciture, proiezioni fra parti vicine e risposta del materiale nel motore alla luce radente. [Adobe, high-to-low e mesh maps](https://helpx.adobe.com/substance-3d-modeler/desktop/getting-started/glossary.html) |
| Predisposizione al rig | Stabilire scala, assi, posa di riposo e centri articolari. Legare una copia della mesh a uno scheletro di prova e controllare i pesi con gomito piegato, braccio sollevato e ginocchio flesso. Correggere pesi o disposizione degli spigoli dove si perde volume. Le clip Mixamo appartengono alla fase successiva. [Autodesk, verifica dei pesi](https://help.autodesk.com/cloudhelp/2025/ENU/Maya-CharacterAnimation/files/GUID-81A01C5A-646A-4386-BAFF-A561F52F845C.htm) |

## Collegamento previsto con GPT Image

Il punto di ingresso per il modellatore è un **set di reference approvato**. Può arrivare dall’API immagini di OpenAI oppure dall’importazione di tavole preparate con un GPT esistente. La scelta del servizio preciso è aperta. [Guida OpenAI alla generazione e modifica di immagini](https://developers.openai.com/api/docs/guides/image-generation)

**Flusso API proposto.** Dal brief generare un concept principale con `POST /v1/images/generations`. Dopo la scelta artistica, inviare il concept come riferimento a `POST /v1/images/edits` per ciascuna vista. Per soggetti asimmetrici includere entrambi i profili. Aggiungere un tre quarti per leggere i volumi e dettagli ingranditi di volto, mani, costume e materiali secondo necessità. Il servizio che invoca l’API custodisce la chiave fuori dal repository. Il progetto registra modello usato, prompt, vista, versione del concept e immagine risultante.

**Esempio di richiesta per un profilo.** «Usa il concept allegato. Mostra il lato sinistro del personaggio a figura intera in posa A, stessa altezza in quadro e piedi alla stessa quota della vista frontale. Mantieni i volumi del costume, il lato degli accessori e la palette. Sfondo uniforme, luce diffusa, camera all’altezza del bacino, prospettiva minima.»

**Uso nel modellatore.** Etichettare ogni immagine con vista e lato anatomico. Regolare scala e traslazione sui punti di riferimento. L’utente può sovrapporre contorno e render con opacità variabile, rigenerare una sola vista incoerente e approvare il set. Le immagini generate possono divergere su profondità e parti nascoste. Se il profilo contraddice il fronte, decide l’artista e si salva la correzione nella tavola. Una vista generata non equivale a una proiezione calibrata del modello.

## Primo esperimento e decisioni aperte

Scegliere un personaggio e un tratto distintivo visibile di profilo. Preparare le sue reference e realizzare solo le masse primarie. Confrontare due percorsi sullo stesso brief: primitive guidate e mesh multivista generata. Per entrambi conservare un render frontale, laterale e dalla camera di gioco. Cronometrare il lavoro fino alla prima silhouette accettata e la successiva modifica delle spalle. Annotare scarti rispetto ai punti anatomici, parti fuse per errore e interventi manuali. Questi dati guideranno la scelta fra scultura manuale assistita, blockout automatico correggibile e generazione diretta.

Prima di fissare l’architettura servono il personaggio campione, il ruolo dell’artista, l’identità del servizio immagini e la destinazione dell’asset. Anche la scelta fra estensione di un modellatore esistente e applicazione autonoma dipende da chi userà il primo prototipo.
