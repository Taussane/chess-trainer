# The guides, the FAQ and the words around them in German, Spanish and Italian (build-pages.py merges them with
# its English and French). Same order and keys as there.

GUIDES_MORE = {
'imbalances': dict(
  de=dict(slug='ungleichgewichte-im-schach', name='Ungleichgewichte', sub='Lerne, eine Stellung zu lesen',
    title='Ungleichgewichte im Schach: lerne, eine Stellung zu lesen',
    desc='Was Ungleichgewichte im Schach sind (Material, Bauern, Raum, Aktivität, Königssicherheit, Drohungen), wie man sie abwägt, und eine kostenlose Übung, um sie an Meisterpartien und deinen eigenen Partien zu lesen.',
    lead='Jede Stellung ist eine Reihe von Unterschieden zwischen beiden Seiten. Starke Spieler erkennen die wenigen, die die Partie entscheiden, und planen danach: eine Idee, die Jeremy Silman bekannt gemacht hat.',
    alt='Auswertung der Übung Ungleichgewichte in einer WM-Stellung von 1929: Aktivität und Bauern für Weiß richtig, Material für Schwarz gewählt, obwohl ausgeglichen, Raum für Schwarz verpasst',
    caption='Aktivität und Bauern für Weiß: richtig. Material wurde Schwarz gegeben, ist aber ausgeglichen: Raum war die richtige Wahl.',
    body="""
<h2>Die sechs Ungleichgewichte</h2>
<ul>
  <li><strong>Material</strong>: Bauer 1, Springer und Läufer 3, Turm 5, Dame 9; das Läuferpaar zählt einen halben Bauern extra.</li>
  <li><strong>Bauern</strong>: Frei- und verbundene Bauern, umso mehr, je weiter sie vorgerückt sind; isolierte, doppelte und rückständige Bauern zählen dagegen.</li>
  <li><strong>Raum</strong>: die Bauern und die sicheren Felder dahinter im Zentrum.</li>
  <li><strong>Aktivität</strong>: die sicheren Felder, die deine Figuren erreichen, Vorposten, offene Linien. Zu Partiebeginn stattdessen die <strong>Entwicklung</strong>.</li>
  <li><strong>Königssicherheit</strong>: der Bauernschutz gegen angreifende Figuren. Ohne Damen stattdessen die <strong>Königsaktivität</strong>.</li>
  <li><strong>Drohungen</strong>: Material, das du sofort gewinnen kannst, und Drohungen für den nächsten Zug, etwa ein Bauernzug, der eine Figur angreift.</li>
</ul>
<p>Material, Bauern und Raum sind <em>statisch</em>: Sie bleiben meist bestehen. Die anderen sind <em>dynamisch</em>: Nutze sie, bevor sie verblassen.</p>

<h2>Die Übung</h2>
<p>Wähle 3 der Ungleichgewichte, die die Stellung entscheiden (es können mehr als 3 sein), und wer den Vorteil hat. Die Auswertung zeigt die Größe jedes einzelnen: <strong>=</strong> ausgeglichen; <strong>+</strong> oder <strong>++</strong> ein kleiner oder großer Vorteil für Weiß, <strong>−</strong> oder <strong>−−</strong> für Schwarz. Eine Wahl unter den 3 größten Vorteilen, auf der richtigen Seite, bringt volle Punkte; ein kleinerer Vorteil die Hälfte; ein ausgeglichener oder die falsche Seite nichts.</p>
<p>Suche zuerst die ++. Ein großes Ungleichgewicht kann mehrere kleine aufwiegen, und Taktik schlägt sie alle.</p>
"""),
  es=dict(slug='desequilibrios-en-ajedrez', name='Desequilibrios', sub='Aprende a leer una posición',
    title='Los desequilibrios en ajedrez: aprende a leer una posición',
    desc='Qué son los desequilibrios en ajedrez (material, peones, espacio, actividad, seguridad del rey, amenazas), cómo sopesarlos, y un ejercicio gratuito para practicar su lectura en partidas de maestros y en tus propias partidas.',
    lead='Cada posición es un conjunto de diferencias entre los dos bandos. Los jugadores fuertes detectan las pocas que deciden la partida y planifican en torno a ellas: una idea que hizo famosa Jeremy Silman.',
    alt='Corrección de Desequilibrios en una posición del Campeonato del Mundo de 1929: Actividad y Peones para las blancas, correctos; Material dado a las negras aunque está equilibrado; Espacio para las negras, olvidado',
    caption='Actividad y Peones para las blancas: correcto. El Material se dio a las negras, pero está equilibrado: había que elegir el Espacio.',
    body="""
<h2>Los seis desequilibrios</h2>
<ul>
  <li><strong>Material</strong>: peón 1, caballo y alfil 3, torre 5, dama 9; la pareja de alfiles suma medio peón.</li>
  <li><strong>Peones</strong>: peones pasados y ligados, más cuanto más avanzados; los peones aislados, doblados y retrasados cuentan en contra.</li>
  <li><strong>Espacio</strong>: los peones y las casillas seguras detrás de ellos en el centro.</li>
  <li><strong>Actividad</strong>: las casillas seguras que alcanzan tus piezas, los puestos avanzados, las columnas abiertas. Al principio de la partida, el <strong>Desarrollo</strong> en su lugar.</li>
  <li><strong>Seguridad del rey</strong>: el refugio de peones frente a las piezas atacantes. Sin damas, la <strong>Actividad del rey</strong> en su lugar.</li>
  <li><strong>Amenazas</strong>: el material que puedes ganar ya, y las amenazas para la siguiente jugada, como un avance de peón que ataca una pieza.</li>
</ul>
<p>Material, Peones y Espacio son <em>estáticos</em>: tienden a durar. Los demás son <em>dinámicos</em>: úsalos antes de que se desvanezcan.</p>

<h2>El ejercicio</h2>
<p>Elige 3 de los desequilibrios que deciden la posición (puede haber más de 3) y quién tiene la ventaja. La corrección muestra el tamaño de cada uno: <strong>=</strong> equilibrado; <strong>+</strong> o <strong>++</strong> una ventaja pequeña o grande para las blancas, <strong>−</strong> o <strong>−−</strong> para las negras. Una elección entre las 3 mayores ventajas, del bando correcto, suma todos los puntos; una ventaja menor, la mitad; uno equilibrado o del bando equivocado, nada.</p>
<p>Busca primero los ++. Un gran desequilibrio puede pesar más que varios pequeños, y la táctica les gana a todos.</p>
"""),
  it=dict(slug='squilibri-negli-scacchi', name='Squilibri', sub='Impara a leggere una posizione',
    title='Gli squilibri negli scacchi: impara a leggere una posizione',
    desc='Cosa sono gli squilibri negli scacchi (materiale, pedoni, spazio, attività, sicurezza del re, minacce), come valutarli, e un esercizio gratuito per allenarti a leggerli su partite di maestri e sulle tue partite.',
    lead='Ogni posizione è un insieme di differenze tra i due lati. I giocatori forti individuano le poche che decidono la partita e ci costruiscono il piano attorno: un\'idea resa celebre da Jeremy Silman.',
    alt='Correzione di Squilibri su una posizione del Campionato del mondo 1929: Attività e Pedoni al Bianco giusti, Materiale dato al Nero anche se equilibrato, Spazio al Nero mancato',
    caption='Attività e Pedoni al Bianco: giusto. Il Materiale è stato dato al Nero, ma è equilibrato: andava scelto lo Spazio.',
    body="""
<h2>I sei squilibri</h2>
<ul>
  <li><strong>Materiale</strong>: pedone 1, cavallo e alfiere 3, torre 5, donna 9; la coppia degli alfieri aggiunge mezzo pedone.</li>
  <li><strong>Pedoni</strong>: pedoni passati e collegati, tanto più quanto sono avanzati; i pedoni isolati, doppiati e arretrati contano contro.</li>
  <li><strong>Spazio</strong>: i pedoni e le case sicure dietro di loro al centro.</li>
  <li><strong>Attività</strong>: le case sicure che raggiungono i tuoi pezzi, gli avamposti, le colonne aperte. All'inizio della partita, lo <strong>Sviluppo</strong> al suo posto.</li>
  <li><strong>Sicurezza del re</strong>: il riparo di pedoni contro i pezzi che attaccano. Senza donne, l'<strong>Attività del re</strong> al suo posto.</li>
  <li><strong>Minacce</strong>: il materiale che puoi vincere subito, e le minacce per la mossa successiva, come una spinta di pedone che attacca un pezzo.</li>
</ul>
<p>Materiale, Pedoni e Spazio sono <em>statici</em>: tendono a durare. Gli altri sono <em>dinamici</em>: usali prima che svaniscano.</p>

<h2>L'esercizio</h2>
<p>Scegli 3 degli squilibri che decidono la posizione (possono essere più di 3) e chi ha il vantaggio. La correzione mostra la misura di ciascuno: <strong>=</strong> equilibrato; <strong>+</strong> o <strong>++</strong> un vantaggio piccolo o grande per il Bianco, <strong>−</strong> o <strong>−−</strong> per il Nero. Una scelta tra i 3 vantaggi più grandi, dal lato giusto, vale tutti i punti; un vantaggio più piccolo, metà; uno equilibrato o dal lato sbagliato, niente.</p>
<p>Cerca prima i ++. Un grande squilibrio può pesare più di diversi piccoli, e la tattica batte tutti.</p>
""")),

'candidates': dict(
  de=dict(slug='kandidatenzuege', name='Kandidatenzüge', sub='Einen oder mehrere gute Züge finden',
    title='Kandidatenzüge im Schach: mehr als einen guten Zug finden',
    desc='Was Kandidatenzüge sind, wie man sie findet (Schachs, Schlagzüge und Drohungen, dann deine Ungleichgewichte), und eine kostenlose Übung, die deine Wahl mit Stockfish bewertet, an Meisterpartien und deinen eigenen Partien.',
    lead='Die meisten Fehler entstehen, wenn man den ersten Zug spielt, der gut aussieht. Alexander Kotows Rat: zuerst einige ernsthafte Optionen auflisten, dann wählen.',
    alt='Auswertung der Kandidatenzüge in einer WM-Stellung von 2024: bxa3 und Qa5, die beiden besten Züge der Engine, dann h5, eine Ungenauigkeit; auch der dritte Zug der Engine ist eine Ungenauigkeit',
    caption='Hier halten nur zwei Züge, bxa3 und Qa5, und beide wurden gefunden. Die dritte Wahl hätte man aber weglassen sollen.',
    body="""
<h2>Wie man sie findet</h2>
<ul>
  <li><strong>Zuerst forcierende Züge</strong>: Schachs, Schlagzüge und Drohungen, für beide Seiten.</li>
  <li><strong>Dann Züge, die die Ungleichgewichte nutzen</strong>: Sie holen das Beste aus deinen entscheidendsten <a href="../ungleichgewichte-im-schach/">Ungleichgewichten</a> heraus oder verringern die des Gegners.</li>
  <li><strong>Denk an die Partiephase</strong>, besonders in einer ruhigen Stellung: In der Eröffnung entwickeln und den König in Sicherheit bringen; im Mittelspiel bessere Felder für deine Figuren finden und deine Schwächen beheben; im Endspiel den König aktivieren und deine Freibauern vorschieben.</li>
</ul>

<h2>Die Übung</h2>
<p>Wähle 1 bis 3 starke Züge. Stockfish bewertet jeden im Vergleich zu seinem besten Zug: Bester, Gut, Ok, Ungenauigkeit, Fehler oder Patzer. Eine Ungenauigkeit oder schlechter bringt nichts: Im Zweifel lieber weniger wählen.</p>
"""),
  es=dict(slug='jugadas-candidatas', name='Jugadas candidatas', sub='Encuentra una o más buenas jugadas',
    title='Jugadas candidatas en ajedrez: encuentra más de una buena jugada',
    desc='Qué son las jugadas candidatas, cómo encontrarlas (jaques, capturas y amenazas, luego tus desequilibrios), y un ejercicio gratuito que califica tus elecciones con Stockfish en partidas de maestros y en tus propias partidas.',
    lead='La mayoría de los errores vienen de jugar la primera jugada que parece buena. El consejo de Alexander Kotov: haz primero una lista de algunas opciones serias, luego elige.',
    alt='Corrección de Jugadas candidatas en una posición del Campeonato del Mundo de 2024: bxa3 y Qa5, las dos mejores del motor, luego h5, una imprecisión; la propia 3.ª jugada del motor también es una imprecisión',
    caption='Aquí solo aguantan dos jugadas, bxa3 y Qa5, y se encontraron las dos. Pero la tercera elección debía haberse evitado.',
    body="""
<h2>Cómo encontrarlas</h2>
<ul>
  <li><strong>Primero las jugadas forzantes</strong>: jaques, capturas y amenazas, de ambos bandos.</li>
  <li><strong>Luego las jugadas que aprovechan los desequilibrios</strong>: sacan el máximo de tus <a href="../desequilibrios-en-ajedrez/">desequilibrios</a> más decisivos, o reducen los del rival.</li>
  <li><strong>Ten en cuenta la fase de la partida</strong>, sobre todo en una posición tranquila: en la apertura, desarrolla y pon a salvo tu rey; en el medio juego, busca mejores casillas para tus piezas y corrige tus debilidades; en el final, activa tu rey y avanza tus peones pasados.</li>
</ul>

<h2>El ejercicio</h2>
<p>Elige de 1 a 3 jugadas fuertes. Stockfish califica cada una frente a su mejor jugada: Mejor, Buena, Aceptable, Imprecisión, Error o Error grave. Una imprecisión o peor no suma nada: ante la duda, elige menos.</p>
"""),
  it=dict(slug='mosse-candidate', name='Mosse candidate', sub='Trova una o più buone mosse',
    title='Le mosse candidate negli scacchi: trova più di una buona mossa',
    desc='Cosa sono le mosse candidate, come trovarle (scacchi, catture e minacce, poi i tuoi squilibri), e un esercizio gratuito che valuta le tue scelte con Stockfish su partite di maestri e sulle tue partite.',
    lead='La maggior parte degli errori nasce dal giocare la prima mossa che sembra buona. Il consiglio di Aleksandr Kotov: elenca prima alcune opzioni serie, poi scegli.',
    alt='Correzione di Mosse candidate su una posizione del Campionato del mondo 2024: bxa3 e Qa5, le due migliori del motore, poi h5, un\'imprecisione; anche la 3ª mossa del motore è un\'imprecisione',
    caption='Qui reggono solo due mosse, bxa3 e Qa5, e sono state trovate entrambe. La terza scelta però andava evitata.',
    body="""
<h2>Come trovarle</h2>
<ul>
  <li><strong>Prima le mosse forzanti</strong>: scacchi, catture e minacce, per entrambi i lati.</li>
  <li><strong>Poi le mosse che usano gli squilibri</strong>: sfruttano al meglio i tuoi <a href="../squilibri-negli-scacchi/">squilibri</a> più decisivi, o riducono quelli dell'avversario.</li>
  <li><strong>Tieni presente la fase della partita</strong>, soprattutto in una posizione tranquilla: in apertura sviluppa e metti al sicuro il re; nel mediogioco trova case migliori per i tuoi pezzi e correggi le tue debolezze; nel finale attiva il re e spingi i tuoi pedoni passati.</li>
</ul>

<h2>L'esercizio</h2>
<p>Scegli da 1 a 3 mosse forti. Stockfish valuta ciascuna rispetto alla sua mossa migliore: Migliore, Buona, Accettabile, Imprecisione, Errore o Errore grave. Un'imprecisione o peggio non vale niente: nel dubbio, scegline meno.</p>
""")),

'final': dict(
  de=dict(slug='besten-zug-waehlen', name='Zugwahl', sub='Wie man den besten Zug wählt',
    title='Wie man im Schach den besten Zug wählt',
    desc='Wie man im Schach zwischen gut aussehenden Zügen wählt: den besten finden, dann prüfen, was jeder Zug zulässt. Eine kostenlose Übung, in der du vier Züge aus Meisterpartien und deinen eigenen Partien ordnest.',
    lead='Mehrere Züge mögen gut aussehen, aber nur einer ist der beste. Wenn das Erkunden der <a href="../kandidatenzuege/">Kandidatenzüge</a> dir einige ernsthafte Optionen gegeben hat, bleibt als letzter Schritt die Wahl zwischen ihnen, und genau dort gehen viele Partien verloren.',
    alt='Auswertung der Zugwahl in einer WM-Stellung von 1963: vier Züge geordnet, der Partiezug Nxe4 ist der beste, zwei Ungenauigkeiten',
    caption='Der Partiezug Nxe4 ist der beste und wurde gefunden. Qh2, der einzige andere spielbare Zug, hätte auf Platz 2 gehört.',
    body="""
<h2>Deine Optionen ordnen</h2>
<ul>
  <li><strong>Prüfe jeden Zug auf einen Patzer</strong>: Schau dir die Schachs, Schlagzüge und Drohungen des Gegners danach an. Ein Zug, der Material verliert oder deinen König entblößt, rutscht meist nach unten, so bedrohlich er auch aussieht.</li>
  <li><strong>Vergleiche die entstehenden Stellungen</strong>: Bevorzuge Züge, die das Beste aus deinen Vorteilen machen oder die des Gegners verringern, wie es dein Plan verlangt.</li>
  <li><strong>Wenn zwei Züge gleich aussehen</strong>, verliere nicht zu viel Zeit damit: Wenn sie wirklich gleich stark sind, ändert die Wahl wenig.</li>
</ul>

<h2>Die Übung</h2>
<p>Ordne vier Züge vom besten zum schlechtesten. Einer wurde in der Partie gespielt. In deinen eigenen Partien kommen deine Fehler zuerst: eine zweite Chance bei einer Entscheidung, die schiefging.</p>
<p>Den besten Zug zu finden ist die halbe Wertung: Platz 1 zählt 50 %, Platz 2 30 %, Platz 3 20 %, jeweils im Vergleich zum besten verbleibenden Zug.</p>
"""),
  es=dict(slug='elegir-la-mejor-jugada', name='Elección de jugada', sub='Cómo elegir la mejor jugada',
    title='Cómo elegir la mejor jugada en ajedrez',
    desc='Cómo elegir entre jugadas que parecen buenas: encontrar la mejor y comprobar lo que permite cada una. Un ejercicio gratuito en el que ordenas cuatro jugadas de partidas de maestros y de tus propias partidas.',
    lead='Varias jugadas pueden parecer buenas, pero solo una es la mejor. Cuando explorar las <a href="../jugadas-candidatas/">jugadas candidatas</a> te ha dado algunas opciones serias, queda el último paso: elegir entre ellas, y ahí es donde se pierden muchas partidas.',
    alt='Corrección de Elección de jugada en una posición del Campeonato del Mundo de 1963: cuatro jugadas ordenadas, la jugada de la partida Nxe4 es la mejor, dos imprecisiones',
    caption='La jugada de la partida, Nxe4, es la mejor y se encontró. Qh2, la única otra jugada jugable, debía ir 2.ª.',
    body="""
<h2>Ordenar tus opciones</h2>
<ul>
  <li><strong>Comprueba que ninguna jugada sea un error grave</strong>: mira los jaques, capturas y amenazas del rival después de ella. Una jugada que pierde material o expone tu rey suele bajar en la lista, por amenazante que parezca.</li>
  <li><strong>Compara las posiciones a las que llegas</strong>: prefiere las jugadas que sacan el máximo de tus ventajas o reducen las del rival, como pide tu plan.</li>
  <li><strong>Cuando dos jugadas parecen iguales</strong>, no les dediques demasiado tiempo: si de verdad tienen una fuerza parecida, la elección no cambiará mucho.</li>
</ul>

<h2>El ejercicio</h2>
<p>Ordena cuatro jugadas de la mejor a la peor. Una se jugó en la partida. En tus propias partidas, tus errores van primero: una segunda oportunidad en una decisión que salió mal.</p>
<p>Encontrar la mejor jugada es la mitad de la puntuación: el 1.er puesto vale el 50 %, el 2.º el 30 %, el 3.º el 20 %, cada uno comparado con la mejor jugada restante.</p>
"""),
  it=dict(slug='scegliere-la-mossa-migliore', name='Scelta della mossa', sub='Come scegliere la mossa migliore',
    title='Come scegliere la mossa migliore negli scacchi',
    desc='Come scegliere tra mosse che sembrano buone: trovare la migliore, poi verificare cosa concede ogni mossa. Un esercizio gratuito in cui ordini quattro mosse da partite di maestri e dalle tue partite.',
    lead='Diverse mosse possono sembrare buone, ma solo una è la migliore. Quando l\'esplorazione delle <a href="../mosse-candidate/">mosse candidate</a> ti ha dato alcune opzioni serie, resta l\'ultimo passo: scegliere tra loro, ed è lì che si perdono molte partite.',
    alt='Correzione di Scelta della mossa su una posizione del Campionato del mondo 1963: quattro mosse ordinate, la mossa della partita Nxe4 è la migliore, due imprecisioni',
    caption='La mossa della partita, Nxe4, è la migliore ed è stata trovata. Qh2, l\'unica altra mossa giocabile, andava messa 2ª.',
    body="""
<h2>Ordinare le opzioni</h2>
<ul>
  <li><strong>Verifica che nessuna mossa sia un errore grave</strong>: guarda gli scacchi, le catture e le minacce dell'avversario dopo di essa. Una mossa che perde materiale o espone il re di solito scende in classifica, per quanto minacciosa sembri.</li>
  <li><strong>Confronta le posizioni che ottieni</strong>: preferisci le mosse che sfruttano al meglio i tuoi vantaggi o riducono quelli dell'avversario, come chiede il tuo piano.</li>
  <li><strong>Quando due mosse sembrano equivalenti</strong>, non perderci troppo tempo: se hanno davvero una forza simile, la scelta non cambierà molto.</li>
</ul>

<h2>L'esercizio</h2>
<p>Ordina quattro mosse dalla migliore alla peggiore. Una è stata giocata nella partita. Nelle tue partite i tuoi errori vengono prima: una seconda possibilità su una decisione andata male.</p>
<p>Trovare la mossa migliore vale metà del punteggio: il 1º posto conta il 50%, il 2º il 30%, il 3º il 20%, ciascuno confrontato con la migliore mossa rimasta.</p>
""")),
'repertoire': dict(
  de=dict(slug='eroeffnungstraining', name='Eröffnungen', sub='Lerne dein Repertoire Linie für Linie',
    title='Eröffnungstraining im Schach: lerne dein Repertoire Linie für Linie',
    desc='Ein kostenloses Eröffnungstraining: Bau dein Repertoire aus deinen Lichess-Studien, deinen Partien oder der Theorie auf, dann wiederhole jede Linie, bewertet von Stockfish, bis sie sitzt.',
    lead='Eine Eröffnung zu kennen heißt, ihre Züge ohne Zögern zu spielen, und zu wissen, warum. Das Training bringt jede Linie deines Repertoires zurück, kurz bevor du sie vergessen würdest.',
    alt='Eröffnungstraining auf einer Linie der Italienischen Partie: ein Zug außerhalb der Linie, als Patzer bewertet, mit seiner Widerlegung',
    caption='Nicht der Zug: Stockfish bewertet ihn, dann versuch es erneut oder lass dir den Zug zeigen.',
    body="""
<h2>Dein Repertoire aufbauen</h2>
<ul>
  <li><strong>Deine Lichess-Studien</strong>: Importiere ihre Kapitel. Dein Repertoire liegt in einer eigenen Studie in deinem Lichess-Konto, in beide Richtungen synchron.</li>
  <li><strong>Deine Partien</strong>: die Eröffnungen, die du ohne Linie spielst, aus deinen Lichess- oder Chess.com-Partien, bereit zum Hinzufügen.</li>
  <li><strong>Die Theorie</strong>: die benannten Eröffnungen, die meistgespielten zuerst.</li>
</ul>

<h2>Das Training</h2>
<p>Eine Linie geht von deinem ersten Zug bis zu ihrem Ende. Du spielst deine Züge, die des Gegners werden für dich gespielt. Ein falscher Zug wird von Stockfish bewertet: Versuch es erneut oder lass dir den Zug zeigen.</p>
<p>Eine fehlerfrei gespielte Linie kommt jedes Mal später zurück: nach 1 Tag, dann nach 3, 7, 14, 30 und mehr. Ein neuer Versuch oder ein gezeigter Zug holt sie früher zurück. Jede Linie kommt einmal dran, bevor eine zurückkommt.</p>

<h2>Deine Partien</h2>
<p>Deine Partien werden mit deinem Repertoire verglichen, und was sie zeigen, wird unter Repertoire vorgeschlagen, jeder Fall mit seinem Zug zum Hinzufügen:</p>
<ul>
  <li><strong>Neue Antwort</strong>: eine Antwort ohne Linie, die du laut deinen Partien verfehlt hast oder der du wahrscheinlich begegnest: der beste Zug der Engine oder der meistgespielte (mit Lichess angemeldet). Hinzufügen plant deine Antwort.</li>
  <li><strong>Alternative</strong>: Du hast statt des Zugs deiner Linie einen eigenen guten Zug gespielt. Hinzufügen behält ihn als zweite Wahl; deine Linie bleibt die Hauptlinie.</li>
  <li><strong>Abseits deiner Linie</strong>: Du hast deine Linie mit einem schwächeren Zug verlassen. Der Zug deiner Linie ist der, den du dir merken solltest: nichts hinzuzufügen.</li>
</ul>
<p>Eine Antwort, die du in deinen Partien schon gut beantwortest, wird nicht vorgeschlagen.</p>
<p>Nichts für dich? Überspringe ihn: Er wandert von Repertoire nach Importieren › Partien, unter Übersprungen, und kommt zurück, wenn er in weiteren Partien vorkommt.</p>

<h2>Tipps</h2>
<ul>
  <li>Lies die Kommentare: Ein verstandener Zug bleibt länger als ein auswendig gelernter.</li>
  <li>Fang klein an: ein paar Linien pro Farbe, verlängert dort, wo deine Partien sie verlassen.</li>
</ul>
"""),
  es=dict(slug='entrenamiento-de-aperturas', name='Aperturas', sub='Aprende tu repertorio línea a línea',
    title='Entrenamiento de aperturas de ajedrez: aprende tu repertorio línea a línea',
    desc='Un entrenamiento de aperturas gratuito: construye tu repertorio a partir de tus estudios de Lichess, tus partidas o la teoría, y repasa cada línea, evaluada por Stockfish, hasta dominarla.',
    lead='Conocer una apertura es jugar sus jugadas sin dudar, y saber por qué. El entrenamiento te trae cada línea de tu repertorio justo antes de que la olvides.',
    alt='Entrenamiento de aperturas en una línea de la Apertura italiana: una jugada fuera de la línea, evaluada como error grave, con su refutación',
    caption='No es la jugada: Stockfish la evalúa; luego reintenta o mira la jugada.',
    body="""
<h2>Construye tu repertorio</h2>
<ul>
  <li><strong>Tus estudios de Lichess</strong>: importa sus capítulos. Tu repertorio se guarda en un estudio propio en tu cuenta de Lichess, sincronizado en ambos sentidos.</li>
  <li><strong>Tus partidas</strong>: las aperturas que juegas sin línea todavía, de tus partidas de Lichess o Chess.com, listas para añadir.</li>
  <li><strong>La teoría</strong>: las aperturas con nombre, las más jugadas primero.</li>
</ul>

<h2>El repaso</h2>
<p>Una línea va de tu primera jugada hasta su final. Tú haces tus jugadas, y las del rival se juegan por ti. Una jugada equivocada la evalúa Stockfish: reintenta, o mira la jugada.</p>
<p>Una línea jugada sin fallos vuelve cada vez más tarde: tras 1 día, luego 3, 7, 14, 30 y más. Un reintento o una jugada mostrada la hace volver antes. Cada línea sale una vez antes de que vuelva otra.</p>

<h2>Tus partidas</h2>
<p>Tus partidas se comparan con tu repertorio, y lo que revelan se propone en Repertorio, cada caso con su jugada para añadir:</p>
<ul>
  <li><strong>Respuesta nueva</strong>: una respuesta sin línea, que tus partidas muestran que fallaste o que probablemente encontrarás: la mejor jugada del motor o la más jugada (con sesión de Lichess). Añadir planea tu respuesta.</li>
  <li><strong>Alternativa</strong>: jugaste una buena jugada propia en lugar de la de tu línea. Añadir la guarda como segunda opción; tu línea sigue siendo la principal.</li>
  <li><strong>Fuera de tu línea</strong>: dejaste tu línea con una jugada más débil. La jugada de tu línea es la que debes recordar: nada que añadir.</li>
</ul>
<p>Una respuesta que ya contestas bien en tus partidas no se propone.</p>
<p>¿No es para ti? Omítela: pasa de Repertorio a Importar › Partidas, en Omitidas, y vuelve si aparece en más partidas.</p>

<h2>Consejos</h2>
<ul>
  <li>Lee los comentarios: una jugada que entiendes se queda más que una memorizada.</li>
  <li>Empieza poco a poco: unas pocas líneas por color, alargadas donde tus partidas las dejan.</li>
</ul>
"""),
  it=dict(slug='allenamento-sulle-aperture', name='Aperture', sub='Impara il tuo repertorio linea per linea',
    title='Allenamento sulle aperture: impara il tuo repertorio linea per linea',
    desc='Un allenamento gratuito sulle aperture: costruisci il tuo repertorio dai tuoi studi Lichess, dalle tue partite o dalla teoria, poi ripassa ogni linea, valutata da Stockfish, finché non la sai.',
    lead="Conoscere un'apertura significa giocarne le mosse senza esitare, e sapere perché. L'allenamento ti ripropone ogni linea del tuo repertorio poco prima che tu la dimentichi.",
    alt='Allenamento sulle aperture su una linea della Partita italiana: una mossa fuori dalla linea, valutata errore grave, con la sua confutazione',
    caption='Non è la mossa: Stockfish la valuta, poi riprova o guarda la mossa.',
    body="""
<h2>Costruisci il tuo repertorio</h2>
<ul>
  <li><strong>I tuoi studi Lichess</strong>: importane i capitoli. Il tuo repertorio è tenuto in uno studio a parte sul tuo account Lichess, sincronizzato nei due sensi.</li>
  <li><strong>Le tue partite</strong>: le aperture che giochi senza ancora una linea, dalle tue partite Lichess o Chess.com, pronte da aggiungere.</li>
  <li><strong>La teoria</strong>: le aperture con nome, le più giocate per prime.</li>
</ul>

<h2>Il ripasso</h2>
<p>Una linea va dalla tua prima mossa alla sua fine. Tu giochi le tue mosse, quelle dell'avversario vengono giocate per te. Una mossa sbagliata viene valutata da Stockfish: riprova, o guarda la mossa.</p>
<p>Una linea giocata senza errori torna ogni volta più tardi: dopo 1 giorno, poi 3, 7, 14, 30 e oltre. Un nuovo tentativo o una mossa mostrata la fa tornare prima. Ogni linea passa una volta prima che un'altra torni.</p>

<h2>Le tue partite</h2>
<p>Le tue partite vengono confrontate con il tuo repertorio, e ciò che rivelano viene proposto in Repertorio, ogni caso con la sua mossa da aggiungere:</p>
<ul>
  <li><strong>Nuova risposta</strong>: una risposta senza linea, che le tue partite mostrano sbagliata o che probabilmente incontrerai: la mossa migliore del motore o la più giocata (con accesso a Lichess). Aggiungi pianifica la tua risposta.</li>
  <li><strong>Alternativa</strong>: hai giocato una tua buona mossa invece di quella della tua linea. Aggiungi la tiene come seconda scelta; la tua linea resta la principale.</li>
  <li><strong>Fuori dalla tua linea</strong>: hai lasciato la tua linea con una mossa più debole. È la mossa della tua linea da ricordare: niente da aggiungere.</li>
</ul>
<p>Una risposta a cui rispondi già bene nelle tue partite non viene proposta.</p>
<p>Non fa per te? Saltala: passa da Repertorio a Importa › Partite, in Saltate, e torna se compare in altre partite.</p>

<h2>Consigli</h2>
<ul>
  <li>Leggi i commenti: una mossa capita resta più a lungo di una imparata a memoria.</li>
  <li>Parti in piccolo: poche linee per colore, allungate dove le tue partite le lasciano.</li>
</ul>
""")),
'explorer': dict(
  de=dict(slug='strategie-explorer', name='Strategie-Explorer', sub='Jede Stellung oder Partie analysieren',
    title='Schachanalyse: Ungleichgewichte, Bewertung und Partieanalyse',
    desc='Ein kostenloses Analysebrett, das beim Spielen die Ungleichgewichte liest, mit Bewertung und bestem Zug von Stockfish, und die Analyse von Meisterpartien und deinen eigenen Lichess- und Chess.com-Partien.',
    lead='Die Übungen stellen eine Frage nach der anderen. Der Explorer zeigt alle Antworten, in jeder Stellung: Spiel Züge und verfolge Ungleichgewichte, Bewertung und besten Zug.',
    alt='Strategie-Explorer in einer WM-Partie von 1963, Botwinnik gegen Petrosjan: Königssicherheit ++ für Weiß, auf dem Brett eingezeichnet',
    caption='Tippe auf ein Ungleichgewicht: Was es zählt, wird auf dem Brett eingezeichnet.',
    body="""
<h2>Was er zeigt</h2>
<ul>
  <li><strong>Ungleichgewichte</strong>: alle sechs, von = bis ++ für jede Seite, nach jedem Zug aktualisiert. Tippe auf eines, um es auf dem Brett zu sehen.</li>
  <li><strong>Bewertung</strong>: der Balken von Stockfish und sein bester Zug als Pfeil. Tippe auf die Tiefe, um die Engine auszuschalten.</li>
  <li><strong>Partie</strong>: Lade eine Meisterpartie oder eine deiner Partien. Jeder Zug bekommt seine Note, und ein Diagramm zeigt, wo die Partie kippte.</li>
  <li><strong>Statistik</strong>: die Genauigkeit jedes Spielers und wie viele Züge welche Note bekamen.</li>
</ul>

<h2>Tipps</h2>
<ul>
  <li>Spiel deinen eigenen Zug statt dem der Partie: Er bekommt auch seine Note.</li>
  <li>Zuerst ohne Engine: Lies die Ungleichgewichte, wähle deinen Zug und schalte sie dann zum Prüfen wieder ein.</li>
</ul>
"""),
  es=dict(slug='explorador-estrategico', name='Explorador estratégico', sub='Analiza cualquier posición o partida',
    title='Análisis de ajedrez: desequilibrios, evaluación y revisión de partidas',
    desc='Un tablero de análisis gratuito que lee los desequilibrios mientras juegas, con la evaluación y la mejor jugada de Stockfish, y la revisión de partidas de maestros y de tus partidas de Lichess y Chess.com.',
    lead='Los ejercicios hacen una pregunta cada vez. El explorador muestra todas las respuestas en cualquier posición: haz jugadas y sigue los desequilibrios, la evaluación y la mejor jugada.',
    alt='Explorador estratégico en una partida del Campeonato del Mundo de 1963, Botvínnik contra Petrosián: seguridad del rey ++ para las blancas, dibujada en el tablero',
    caption='Toca un desequilibrio: lo que cuenta se dibuja en el tablero.',
    body="""
<h2>Qué muestra</h2>
<ul>
  <li><strong>Desequilibrios</strong>: los seis, de = a ++ para cada bando, actualizados tras cada jugada. Toca uno para verlo en el tablero.</li>
  <li><strong>Evaluación</strong>: la barra de Stockfish y su mejor jugada como flecha. Toca la profundidad para apagar el motor.</li>
  <li><strong>Partida</strong>: carga una partida de maestros o una tuya. Cada jugada recibe su nota, y un gráfico muestra dónde cambió la partida.</li>
  <li><strong>Estadísticas</strong>: la precisión de cada jugador y cuántas jugadas recibieron cada nota.</li>
</ul>

<h2>Consejos</h2>
<ul>
  <li>Haz tu propia jugada en lugar de la de la partida: también recibe su nota.</li>
  <li>Primero sin motor: lee los desequilibrios, elige tu jugada y luego enciéndelo para comprobar.</li>
</ul>
"""),
  it=dict(slug='esploratore-strategico', name='Esploratore strategico', sub='Analizza qualsiasi posizione o partita',
    title='Analisi scacchistica: squilibri, valutazione e analisi della partita',
    desc="Una scacchiera di analisi gratuita che legge gli squilibri mentre giochi, con la valutazione e la mossa migliore di Stockfish, e l'analisi di partite di maestri e delle tue partite Lichess e Chess.com.",
    lead="Gli esercizi pongono una domanda alla volta. L'esploratore mostra tutte le risposte, su qualsiasi posizione: gioca delle mosse e segui gli squilibri, la valutazione e la mossa migliore.",
    alt='Esploratore strategico su una partita del Campionato del mondo 1963, Botvinnik contro Petrosjan: sicurezza del re ++ per il Bianco, disegnata sulla scacchiera',
    caption='Tocca uno squilibrio: ciò che conta viene disegnato sulla scacchiera.',
    body="""
<h2>Cosa mostra</h2>
<ul>
  <li><strong>Squilibri</strong>: tutti e sei, da = a ++ per ciascun lato, aggiornati a ogni mossa. Toccane uno per vederlo sulla scacchiera.</li>
  <li><strong>Valutazione</strong>: la barra di Stockfish e la sua mossa migliore come freccia. Tocca la profondità per spegnere il motore.</li>
  <li><strong>Partita</strong>: carica una partita di maestri o una delle tue. Ogni mossa riceve il suo giudizio, e un grafico mostra dove la partita è girata.</li>
  <li><strong>Statistiche</strong>: la precisione di ciascun giocatore e quante mosse hanno ricevuto ciascun giudizio.</li>
</ul>

<h2>Consigli</h2>
<ul>
  <li>Gioca la tua mossa invece di quella della partita: riceve anch'essa il suo giudizio.</li>
  <li>Prima senza motore: leggi gli squilibri, scegli la tua mossa, poi riaccendilo per verificare.</li>
</ul>
""")),
}

FAQ_MORE = {
'de': [
  ('Über die App', [
    ('Was trainiert sie?', 'Strategie: was in einer ruhigen Stellung zu tun ist, wenn es keine Taktik zu finden gibt. Taktik-Apps trainieren Taktik sehr gut, aber die meisten Partien entscheiden sich in Stellungen, in denen die Frage nicht „Was gewinnt?“ lautet, sondern „Was ist los, und worauf sollte ich hinarbeiten?“.'),
    ('Für wen ist sie?', 'Für Vereinsspieler, die ihre Taktik schon kennen und nicht weiterwissen, wenn die Stellung ruhig ist: kein Plan, oder ein Plan, der nicht zur Stellung passt.'),
    ('Wie lehrt sie?', 'Durch Übung an echten Stellungen, mit einer Auswertung nach jeder Antwort. Jede Idee wird konkret: Ein Ungleichgewicht ist eine Zählung von Dingen auf dem Brett, die beim Antippen eingezeichnet wird, und jede Antwort wird von einer Engine oder einer gezählten Regel geprüft. Die Übungen folgen der Reihenfolge der Fragen, die sich starke Spieler stellen.'),
    ('Woher kommen die Ideen?', 'Aus den klassischen Strategiebüchern (Steinitz, Nimzowitsch, Capablanca, Kotow, Silman, Dworezki, Aagaard, Schereschewski) und aus der früheren Bewertung von Stockfish, die dieselben Dinge auf ihre Weise zählt.'),
    ('Warum ist das Repertoire eine Lichess-Studie?', 'Dein Repertoire bleibt deins: Du kannst es auf Lichess bearbeiten, und jede Änderung wird in beide Richtungen synchronisiert.'),
  ]),
  ('Der Denkprozess', [
    ('Gibt es eine Reihenfolge, über eine Stellung nachzudenken?', 'Ja. Die Bücher sind sich einig, und die Übungen folgen ihr:<ol><li><b>Etwas Dringendes?</b> Schachs, Schlagzüge und Drohungen, für beide Seiten.</li><li><b>Was unterscheidet die beiden Seiten?</b> Die Ungleichgewichte (Übung Ungleichgewichte).</li><li><b>Wer steht besser?</b> Die zusammen abgewogenen Ungleichgewichte bestimmen deine Haltung: Die Seite mit dem Vorteil spielt, um ihn zu nutzen, die andere verteidigt.</li><li><b>Welcher Plan?</b> Tauschen oder Figuren behalten; öffnen und angreifen, oder geschlossen halten und verbessern.</li><li><b>Welche Züge?</b> Kandidatenzüge, die dem Plan dienen, dann die Wahl, jeden auf einen Patzer geprüft (Kandidatenzüge, Zugwahl).</li></ol>'),
    ('Warum getrennte Übungen und nicht eine Stellung von Anfang bis Ende?', 'Jeder Schritt bekommt sofort seine eigene Auswertung. Bei einer einzigen Stellung würde die Auswertung eines Schritts den nächsten verraten, und eine lange Kette macht jede Runde langsam. Die tägliche Routine geht die Schritte der Reihe nach durch, jeden an seiner eigenen Stellung.'),
    ('Und der Plan des Gegners?', 'Die Schachs, Schlagzüge und Drohungen des Gegners zu prüfen (Schritt 1) ist der erste Teil der Prophylaxe. Die ganze Frage, „Was will mein Gegner?“, kann später eine eigene Übung werden.'),
  ]),
  ('Wertungen und Fortschritt', [
    ('Was ist mein Durchschnitt?', 'Deine Genauigkeit in einer Übung, geglättet über die letzten Stellungen: zuerst ein einfacher Durchschnitt, dann verschiebt ihn jede neue Stellung um 15 % in Richtung ihrer Wertung. Eine schlechte Stellung kostet wenig; eine Serie guter hebt ihn stetig.'),
    ('Was ist die tägliche Routine?', 'Drei Stellungen jeder Übung am Tag, in so vielen Sitzungen, wie du magst, in der Reihenfolge des Denkprozesses.'),
    ('Was sind verpasste Stellungen?', 'Stellungen, in denen du unter deinem damaligen Durchschnitt lagst. Wiederholen spielt sie erneut; mindestens deinen Durchschnitt zu erreichen, nimmt eine von der Liste. Eine heute gespielte Stellung wartet bis morgen.'),
    ('Wo wird mein Fortschritt gespeichert?', 'In deinem Browser, und in deinem Konto, wenn du angemeldet bist, damit er dich auf jedem Gerät begleitet.'),
  ]),
  ('Stellungen und Engine', [
    ('Woher kommen die Stellungen?', 'Aus WM-Partien und, sobald du verbunden bist, aus deinen eigenen Lichess- und Chess.com-Partien. In deinen Partien sucht die App zuerst deine Fehler, dann weitere Stellungen, wie in Meisterpartien.'),
    ('Wie werden die Stellungen ausgewählt?', 'Nach Regeln, mit Stockfish geprüft: ruhige Stellungen, in denen Strategie zählt, über die Partie verteilt, nicht zu nah beieinander, und für jede Übung ein Grund, die Frage zu stellen. Remispartien liefern nur ihre unausgeglichenen Stellungen.'),
    ('Welche Engine?', 'Stockfish 19 (seine „Lite“-Version), die in deinem Browser läuft, sodass nichts irgendwohin geschickt wird: Jede Stellung wird bis Tiefe 20 berechnet, in höchstens ein paar Sekunden. Meisterstellungen kommen außerdem mit ihrer vorab berechneten Bewertung.'),
  ]),
  ('Quellen und Lesetipps', [
    ('Woher kommen die Klänge?', 'Die Zug- und Schlaggeräusche sind zwei Klänge, die aus <a href="https://freesound.org/s/792572/">„chess piece“ von imrius</a> (freesound.org) geschnitten wurden, lizenziert unter <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Änderungen: geschnitten, Hintergrundrauschen reduziert, Lautstärke angeglichen.'),
    ('Welche Bücher stehen hinter der App?', '<ul><li><b>Jeremy Silman, <i>How to Reassess Your Chess</i>:</b> Ungleichgewichte und wie sie zu einem Plan führen.</li><li><b>Aron Nimzowitsch, <i>Mein System</i>:</b> offene Linien, Vorposten, Bauernketten, Blockade, Prophylaxe.</li><li><b>José Raúl Capablanca, <i>Grundzüge der Schachstrategie</i>:</b> die Grundlagen jeder Phase.</li><li><b>Alexander Kotow, <i>Denke wie ein Großmeister</i>:</b> Kandidatenzüge und die Reihenfolge des Denkens.</li><li><b>Mark Dworezki und Artur Jussupow, <i>Positionelles Spiel</i>:</b> prophylaktisches Denken.</li><li><b>Jacob Aagaard, <i>Grandmaster Preparation: Positional Play</i>:</b> drei Fragen für jede ruhige Stellung.</li><li><b>Michail Schereschewski, <i>Endspielstrategie</i>:</b> der König, die zwei Schwächen und keine Eile.</li></ul>'),
  ]),
],
'es': [
  ('Sobre la app', [
    ('¿Qué entrena?', 'La estrategia: qué hacer en una posición tranquila, cuando no hay táctica que encontrar. Las apps de problemas entrenan muy bien la táctica, pero la mayoría de las partidas se deciden en posiciones donde la pregunta no es «¿qué gana?» sino «¿qué está pasando y a qué debo apuntar?».'),
    ('¿Para quién es?', 'Para jugadores de club que ya conocen su táctica y se sienten perdidos cuando la posición está tranquila: sin plan, o con un plan que no encaja con la posición.'),
    ('¿Cómo enseña?', 'Con práctica sobre posiciones reales, con una corrección tras cada respuesta. Cada idea se vuelve concreta: un desequilibrio es un recuento de cosas en el tablero, que se dibuja al tocarlo, y cada respuesta la comprueba un motor o una regla contada. Los ejercicios siguen el orden de las preguntas que se hacen los jugadores fuertes.'),
    ('¿De dónde salen las ideas?', 'De los libros clásicos de estrategia (Steinitz, Nimzowitsch, Capablanca, Kotov, Silman, Dvoretsky, Aagaard, Shereshevsky) y de la antigua evaluación de Stockfish, que cuenta lo mismo a su manera.'),
    ('¿Por qué el repertorio es un estudio de Lichess?', 'Tu repertorio sigue siendo tuyo: puedes editarlo en Lichess, y cada cambio se sincroniza en ambos sentidos.'),
  ]),
  ('El proceso de pensamiento', [
    ('¿Hay un orden para pensar una posición?', 'Sí. Los libros coinciden en uno, y los ejercicios lo siguen:<ol><li><b>¿Algo urgente?</b> Jaques, capturas y amenazas, de ambos bandos.</li><li><b>¿Qué diferencia a los dos bandos?</b> Los desequilibrios (ejercicio Desequilibrios).</li><li><b>¿Quién está mejor?</b> Los desequilibrios sopesados juntos deciden tu actitud: el bando con ventaja juega para aprovecharla, el otro defiende.</li><li><b>¿Qué plan?</b> Cambiar o mantener las piezas; abrir y atacar, o mantener cerrado y mejorar.</li><li><b>¿Qué jugadas?</b> Jugadas candidatas que sirvan al plan, y luego la elección, comprobando que ninguna sea un error grave (Jugadas candidatas, Elección de jugada).</li></ol>'),
    ('¿Por qué ejercicios separados y no una posición de principio a fin?', 'Cada paso tiene su corrección enseguida. En una sola posición, la corrección de un paso delataría el siguiente, y una cadena larga hace lenta cada ronda. La rutina diaria recorre los pasos en orden, cada uno en su propia posición.'),
    ('¿Y el plan del rival?', 'Comprobar los jaques, capturas y amenazas del rival (paso 1) es la primera parte de la profilaxis. La pregunta completa, «¿qué quiere mi rival?», podrá ser un ejercicio propio más adelante.'),
  ]),
  ('Puntuaciones y progreso', [
    ('¿Qué es mi media?', 'Tu precisión en un ejercicio, suavizada sobre las posiciones recientes: al principio una media simple, luego cada nueva posición la mueve un 15 % hacia su puntuación. Una mala posición cuesta poco; una serie de buenas la sube de forma constante.'),
    ('¿Qué es la rutina diaria?', 'Tres posiciones de cada ejercicio al día, en tantas sesiones como quieras, en el orden del pensamiento.'),
    ('¿Qué son las posiciones falladas?', 'Las posiciones en las que sacaste menos que tu media del momento. Repetir las vuelve a jugar; llegar al menos a tu media quita una de la lista. Una posición jugada hoy espera hasta mañana.'),
    ('¿Dónde se guarda mi progreso?', 'En tu navegador, y en tu cuenta cuando has iniciado sesión, para que te acompañe en todos tus dispositivos.'),
  ]),
  ('Las posiciones y el motor', [
    ('¿De dónde salen las posiciones?', 'De partidas del Campeonato del Mundo y, una vez conectado, de tus propias partidas de Lichess y Chess.com. En tus partidas, la app busca primero tus errores y luego otras posiciones, como en las partidas de maestros.'),
    ('¿Cómo se eligen las posiciones?', 'Con reglas, comprobadas con Stockfish: posiciones tranquilas donde la estrategia importa, repartidas por la partida, no demasiado cercanas entre sí, y para cada ejercicio un motivo para preguntar. Las partidas tablas solo aportan sus posiciones desequilibradas.'),
    ('¿Qué motor?', 'Stockfish 19 (su versión «lite»), que funciona en tu navegador, así que no se envía nada a ninguna parte: cada posición se analiza hasta la profundidad 20, en unos segundos como mucho. Las posiciones de maestros también traen su evaluación calculada de antemano.'),
  ]),
  ('Créditos y lecturas', [
    ('¿De dónde salen los sonidos?', 'Los sonidos de jugada y de captura son dos sonidos recortados de <a href="https://freesound.org/s/792572/">«chess piece» de imrius</a> (freesound.org), con licencia <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Cambios: recorte, ruido de fondo reducido, volumen igualado.'),
    ('¿Qué libros hay detrás de la app?', '<ul><li><b>Jeremy Silman, <i>Cómo reevaluar su ajedrez</i>:</b> los desequilibrios y cómo llevan a un plan.</li><li><b>Aron Nimzowitsch, <i>Mi sistema</i>:</b> columnas abiertas, puestos avanzados, cadenas de peones, bloqueo, profilaxis.</li><li><b>José Raúl Capablanca, <i>Fundamentos del ajedrez</i>:</b> las bases de cada fase.</li><li><b>Alexander Kotov, <i>Piense como un gran maestro</i>:</b> las jugadas candidatas y el orden del pensamiento.</li><li><b>Mark Dvoretsky y Artur Yusupov, <i>Positional Play</i>:</b> el pensamiento profiláctico.</li><li><b>Jacob Aagaard, <i>Grandmaster Preparation: Positional Play</i>:</b> tres preguntas para cualquier posición tranquila.</li><li><b>Mijaíl Shereshevsky, <i>Estrategia de finales</i>:</b> el rey, las dos debilidades y no tener prisa.</li></ul>'),
  ]),
],
'it': [
  ("Sull'app", [
    ('Cosa allena?', 'La strategia: cosa fare in una posizione tranquilla, quando non c\'è una tattica da trovare. Le app di problemi allenano molto bene la tattica, ma la maggior parte delle partite si decide in posizioni dove la domanda non è «cosa vince?» ma «cosa sta succedendo, e a cosa devo puntare?».'),
    ('A chi è rivolta?', 'Ai giocatori di club che conoscono già la tattica e si sentono persi quando la posizione è tranquilla: nessun piano, o un piano che non si adatta alla posizione.'),
    ('Come insegna?', 'Con la pratica su posizioni reali, con una correzione dopo ogni risposta. Ogni idea diventa concreta: uno squilibrio è un conteggio di cose sulla scacchiera, disegnato quando lo tocchi, e ogni risposta è verificata da un motore o da una regola di calcolo. Gli esercizi seguono l\'ordine delle domande che si pongono i giocatori forti.'),
    ('Da dove vengono le idee?', 'Dai libri classici di strategia (Steinitz, Nimzowitsch, Capablanca, Kotov, Silman, Dvoretsky, Aagaard, Shereshevsky) e dalla vecchia valutazione di Stockfish, che conta le stesse cose a modo suo.'),
    ('Perché il repertorio è uno studio Lichess?', 'Il tuo repertorio resta tuo: puoi modificarlo su Lichess, e ogni modifica viene sincronizzata nei due sensi.'),
  ]),
  ('Il processo di pensiero', [
    ("C'è un ordine per pensare a una posizione?", 'Sì. I libri concordano su uno, e gli esercizi lo seguono:<ol><li><b>Qualcosa di urgente?</b> Scacchi, catture e minacce, per entrambi i lati.</li><li><b>Cosa distingue i due lati?</b> Gli squilibri (esercizio Squilibri).</li><li><b>Chi sta meglio?</b> Gli squilibri valutati insieme decidono il tuo atteggiamento: il lato in vantaggio gioca per sfruttarlo, l\'altro si difende.</li><li><b>Quale piano?</b> Cambiare o tenere i pezzi; aprire e attaccare, o tenere chiuso e migliorare.</li><li><b>Quali mosse?</b> Mosse candidate che servono il piano, poi la scelta, verificando che nessuna sia un errore grave (Mosse candidate, Scelta della mossa).</li></ol>'),
    ('Perché esercizi separati e non una posizione dall\'inizio alla fine?', 'Ogni passo ha subito la sua correzione. Su una sola posizione, la correzione di un passo svelerebbe il successivo, e una catena lunga rende lento ogni giro. La routine quotidiana percorre i passi in ordine, ciascuno sulla sua posizione.'),
    ("E il piano dell'avversario?", 'Verificare scacchi, catture e minacce dell\'avversario (passo 1) è la prima parte della profilassi. La domanda completa, «cosa vuole il mio avversario?», potrà diventare un esercizio a sé più avanti.'),
  ]),
  ('Punteggi e progressi', [
    ("Cos'è la mia media?", 'La tua precisione in un esercizio, livellata sulle posizioni recenti: all\'inizio una media semplice, poi ogni nuova posizione la sposta del 15% verso il suo punteggio. Una posizione andata male costa poco; una serie di buone la alza con costanza.'),
    ("Cos'è la routine quotidiana?", 'Tre posizioni di ogni esercizio al giorno, in quante sessioni vuoi, nell\'ordine del ragionamento.'),
    ('Cosa sono le posizioni sbagliate?', 'Le posizioni in cui hai fatto meno della tua media di allora. Ripeti le rigioca; raggiungere almeno la tua media ne toglie una dall\'elenco. Una posizione giocata oggi aspetta fino a domani.'),
    ('Dove sono conservati i miei progressi?', 'Nel tuo browser, e nel tuo account quando hai effettuato l\'accesso, così ti seguono su tutti i dispositivi.'),
  ]),
  ('Le posizioni e il motore', [
    ('Da dove vengono le posizioni?', 'Da partite del Campionato del mondo e, una volta collegato, dalle tue partite su Lichess e Chess.com. Nelle tue partite l\'app cerca prima i tuoi errori, poi altre posizioni, come nelle partite di maestri.'),
    ('Come vengono scelte le posizioni?', 'Con delle regole, verificate con Stockfish: posizioni tranquille in cui la strategia conta, distribuite lungo la partita, non troppo vicine tra loro, e per ogni esercizio un motivo per porre la domanda. Le partite patte danno solo le loro posizioni squilibrate.'),
    ('Quale motore?', 'Stockfish 19 (la sua versione «lite»), che gira nel tuo browser, quindi nulla viene inviato altrove: ogni posizione è analizzata fino alla profondità 20, in pochi secondi al massimo. Le posizioni dei maestri arrivano anche con la loro valutazione calcolata in anticipo.'),
  ]),
  ('Crediti e letture', [
    ('Da dove vengono i suoni?', 'I suoni di mossa e di cattura sono due suoni tagliati da <a href="https://freesound.org/s/792572/">«chess piece» di imrius</a> (freesound.org), con licenza <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Modifiche: taglio, rumore di fondo ridotto, volume uniformato.'),
    ("Quali libri ci sono dietro l'app?", '<ul><li><b>Jeremy Silman, <i>How to Reassess Your Chess</i>:</b> gli squilibri, e come portano a un piano.</li><li><b>Aron Nimzowitsch, <i>Il mio sistema</i>:</b> colonne aperte, avamposti, catene di pedoni, blocco, profilassi.</li><li><b>José Raúl Capablanca, <i>Fondamenti degli scacchi</i>:</b> le basi di ogni fase.</li><li><b>Aleksandr Kotov, <i>Pensa come un grande maestro</i>:</b> le mosse candidate e l\'ordine del ragionamento.</li><li><b>Mark Dvoretsky e Artur Jusupov, <i>Positional Play</i>:</b> il pensiero profilattico.</li><li><b>Jacob Aagaard, <i>Grandmaster Preparation: Positional Play</i>:</b> tre domande per ogni posizione tranquilla.</li><li><b>Michail Shereshevsky, <i>Endgame Strategy</i>:</b> il re, le due debolezze, e non avere fretta.</li></ul>'),
  ]),
],
}

W_MORE = {
  'de': dict(guide='Anleitung', guide_title='Schachstrategie: Anleitung und häufige Fragen', faq='Häufige Fragen', exercises='Übungen', tools='Werkzeuge',
    intro='Taktikaufgaben haben immer genau eine richtige Antwort. Echte Partien nicht. ChessStrategy.org trainiert, was vor dem Zug kommt: die Stellung lesen, gute Züge finden und den besten auswählen.',
    faq_desc='Wie ChessStrategy.org funktioniert: seine drei Schachstrategie-Übungen (Ungleichgewichte, Kandidatenzüge, Zugwahl), Wertungen, Stellungen und die Engine.'),
  'es': dict(guide='Guía', guide_title='Guía de estrategia de ajedrez y preguntas frecuentes', faq='Preguntas frecuentes', exercises='Ejercicios', tools='Herramientas',
    intro='Los problemas de táctica siempre tienen una única respuesta correcta. Las partidas reales, no. ChessStrategy.org entrena lo que viene antes de la jugada: leer la posición, encontrar buenas jugadas y escoger la mejor.',
    faq_desc='Cómo funciona ChessStrategy.org: sus tres ejercicios de estrategia de ajedrez (desequilibrios, jugadas candidatas, elección de jugada), puntuaciones, posiciones y el motor.'),
  'it': dict(guide='Guida', guide_title='Guida alla strategia negli scacchi e domande frequenti', faq='Domande frequenti', exercises='Esercizi', tools='Strumenti',
    intro='I problemi di tattica hanno sempre una sola risposta giusta. Le partite vere no. ChessStrategy.org allena ciò che viene prima della mossa: leggere la posizione, trovare buone mosse e sceglierne la migliore.',
    faq_desc='Come funziona ChessStrategy.org: i suoi tre esercizi di strategia scacchistica (squilibri, mosse candidate, scelta della mossa), punteggi, posizioni e il motore.'),
}

LEGAL_MORE = [
  ('de', 'Datenschutz', 'Was ChessStrategy.org über dich speichert, wo, und wie du es löschst.', "Nutzungsbedingungen", 'Die Nutzungsbedingungen von ChessStrategy.org, kostenloses Open-Source-Schachstrategie-Training.'),
  ('es', 'Privacidad', 'Qué guarda ChessStrategy.org sobre ti, dónde, y cómo borrarlo.', 'Condiciones de uso', 'Las condiciones de uso de ChessStrategy.org, entrenamiento de estrategia de ajedrez gratuito y de código abierto.'),
  ('it', 'Privacy', 'Cosa conserva ChessStrategy.org su di te, dove, e come cancellarlo.', "Termini d'uso", "I termini d'uso di ChessStrategy.org, allenamento di strategia scacchistica gratuito e open source."),
]
