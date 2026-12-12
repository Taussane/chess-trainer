# Builds the site's plain pages, in English, French, German, Spanish and Italian (the last three's text in guides_more.py): the guides (one page per exercise, and their index with the
# FAQ), privacy and terms (their text in scripts/pages/), all in one frame, and the sitemap. For search engines, and
# for anyone who wants to know what an exercise trains before trying it. Plain pages, no script.
# Run by scripts/build-site.py (so `build-site.py --check` covers them too); the text lives here.
# The pictures (learn/img/) are the app's own screens on master positions, as a new visitor gets them (-fr: in French; -land, -desk:
# held sideways, on a desktop, shown on such screens).
import pathlib, json, html, re
root = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://chessstrategy.org/'
LANGS = ['en', 'fr', 'de', 'es', 'it']
NAMES = { 'en':'English', 'fr':'Français', 'de':'Deutsch', 'es':'Español', 'it':'Italiano' }
LOCALES = { 'en':'en_GB', 'fr':'fr_FR', 'de':'de_DE', 'es':'es_ES', 'it':'it_IT' }
HUB = { 'en': 'learn/', 'fr': 'fr/guides/', 'de': 'de/anleitungen/', 'es': 'es/guias/', 'it': 'it/guide/' }   # each language's guides (as the app's FAQ_PATH)

# ---------------------------------------------------------------- the guides
# Each: the exercise it opens (?play=; tool: the explorer and the Opening trainer, under their own heading), its picture, and per language its address (HUB + slug), name and text (HTML).
GUIDES = [
  dict(play='imbalances', img='imbalance-reading', tool=True,   # (the imbalances: read in the Strategy explorer)
    en=dict(slug='chess-imbalances', name='Imbalances', sub='Learn to read a position',
      title='Chess imbalances: learn to read a position',
      desc='What chess imbalances are (material, pawns, space, activity, king safety, threats), how to weigh them, and a free explorer that reads them in any position, on master games and your own games.',
      lead="Every position is a set of differences between the two sides. Strong players spot the few that decide the game, and plan around them: an idea made famous by Jeremy Silman.",
      alt='Strategy explorer on a 1929 World Championship position: Activity and Pawns to White, Space to Black; Material, King safety and Other threats balanced',
      caption="Activity and Pawns to White, Space to Black, Material balanced: the explorer reads them at every move of the game.",
      body="""
<h2>The six imbalances</h2>
<ul>
  <li><strong>Material</strong>: pawn 1, knight and bishop 3, rook 5, queen 9; the bishop pair adds half a pawn.</li>
  <li><strong>Pawns</strong>: passed and connected pawns, more as they advance; isolated, doubled and backward pawns count against.</li>
  <li><strong>Space</strong>: pawns and the safe squares behind them in the centre.</li>
  <li><strong>Activity</strong>: the safe squares your pieces reach, outposts, open files. Early on, <strong>Development</strong> instead.</li>
  <li><strong>King safety</strong>: the pawn shelter against attacking pieces. Without queens, <strong>King activity</strong> instead.</li>
  <li><strong>Other threats</strong>: material you can win right now, and threats for the next move, like a pawn push that attacks a piece.</li>
</ul>
<p>Material, Pawns and Space are <em>static</em>: they tend to last. The others are <em>dynamic</em>: use them before they fade.</p>

<h2>In the app</h2>
<p>The Strategy explorer reads them in any position: play moves or load a game, and each imbalance shows who has the edge and its size: <strong>=</strong> balanced; <strong>+</strong> or <strong>++</strong> a small or big edge for White, <strong>−</strong> or <strong>−−</strong> for Black. Tap one to see what it counts and the plans it suggests.</p>
<p>Find the ++ first. One big imbalance can outweigh several small ones, and tactics beat them all.</p>
"""),
    fr=dict(slug='desequilibres-aux-echecs', name='Déséquilibres', sub='Apprendre à lire une position',
      title='Les déséquilibres aux échecs : apprendre à lire une position',
      desc="Ce que sont les déséquilibres aux échecs (matériel, pions, espace, activité, sécurité du roi, menaces), comment les peser, et un explorateur gratuit qui les lit dans n'importe quelle position, sur des parties de maîtres et vos propres parties.",
      lead="Chaque position est un ensemble de différences entre les deux camps. Les joueurs forts repèrent les quelques-unes qui décident de la partie, et bâtissent leur plan autour : une idée rendue célèbre par Jeremy Silman.",
      alt="Explorateur stratégique sur une position du championnat du monde 1929 : Activité et Pions aux Blancs, Espace aux Noirs ; Matériel, Sécurité du roi et Menaces équilibrés",
      caption="Activité et Pions aux Blancs, Espace aux Noirs, Matériel équilibré : l'explorateur les lit à chaque coup de la partie.",
      body="""
<h2>Les six déséquilibres</h2>
<ul>
  <li><strong>Matériel</strong> : pion 1, cavalier et fou 3, tour 5, dame 9 ; la paire de fous ajoute un demi-pion.</li>
  <li><strong>Pions</strong> : pions passés et liés, d'autant plus qu'ils sont avancés ; les pions isolés, doublés et arriérés comptent contre.</li>
  <li><strong>Espace</strong> : les pions et les cases sûres derrière eux au centre.</li>
  <li><strong>Activité</strong> : les cases sûres qu'atteignent vos pièces, les avant-postes, les colonnes ouvertes. En début de partie, le <strong>Développement</strong> à la place.</li>
  <li><strong>Sécurité du roi</strong> : l'abri de pions face aux pièces qui attaquent. Sans les dames, l'<strong>Activité du roi</strong> à la place.</li>
  <li><strong>Menaces</strong> : le matériel que vous pouvez gagner tout de suite, et les menaces pour le coup suivant, comme une poussée de pion qui attaque une pièce.</li>
</ul>
<p>Matériel, Pions et Espace sont <em>statiques</em> : ils ont tendance à durer. Les autres sont <em>dynamiques</em> : servez-vous-en avant qu'ils ne s'effacent.</p>

<h2>Dans l'application</h2>
<p>L'Explorateur stratégique les lit dans n'importe quelle position : jouez des coups ou chargez une partie, et chaque déséquilibre montre qui a l'avantage, et de combien : <strong>=</strong> équilibré ; <strong>+</strong> ou <strong>++</strong> un petit ou un gros avantage pour les Blancs, <strong>−</strong> ou <strong>−−</strong> pour les Noirs. Touchez-en un pour voir ce qu'il compte et les plans qu'il suggère.</p>
<p>Cherchez d'abord les ++. Un gros déséquilibre peut l'emporter sur plusieurs petits, et la tactique prime sur tout.</p>
""")),

  dict(play='candidates', img='candidate-moves',
    en=dict(slug='candidate-moves', name='Candidate moves', sub='Find one or more good moves',
      title='Candidate moves in chess: find more than one good move',
      desc='What candidate moves are, how to find them (checks, captures and threats, then your imbalances), and a free exercise grading your picks with Stockfish on master games and your own games.',
      lead="Most mistakes come from playing the first move that looks good. Alexander Kotov's advice: list a few serious options first, then choose.",
      alt="Candidate moves review on a 2024 World Championship position: bxa3 and Qa5, the engine's top two, then h5, an inaccuracy; the engine's own 3rd move is an inaccuracy too",
      caption="Only two moves hold here, bxa3 and Qa5, and both were found. The third pick should have been skipped though.",
      body="""
<h2>How to find them</h2>
<ul>
  <li><strong>Forcing moves first</strong>: checks, captures and threats, for both sides.</li>
  <li><strong>Then moves that use the imbalances</strong>: they make the most of your most decisive <a href="../chess-imbalances/">imbalances</a>, or reduce your opponent's.</li>
  <li><strong>Keep the game phase in mind</strong>, especially in a quiet position: in the opening, develop and get your king safe; in the middlegame, find better squares for your pieces and fix your weaknesses; in the endgame, bring your king in and push your passed pawns.</li>
</ul>

<h2>The exercise</h2>
<p>Pick 1 to 3 strong moves. Stockfish grades each against its best move: Best, Good, Ok, Inaccuracy, Mistake or Blunder. An inaccuracy or worse scores zero: when unsure, pick fewer.</p>
"""),
    fr=dict(slug='coups-candidats', name='Coups candidats', sub='Trouver un ou plusieurs bons coups',
      title="Les coups candidats aux échecs : trouver plus d'un bon coup",
      desc="Ce que sont les coups candidats, comment les trouver (échecs, prises et menaces, puis vos déséquilibres), et un exercice gratuit qui note vos choix avec Stockfish sur des parties de maîtres et vos propres parties.",
      lead="La plupart des erreurs viennent du premier coup qui a l'air bon. Le conseil d'Alexandre Kotov : dresser d'abord la liste de quelques options sérieuses, puis choisir.",
      alt="Correction de Coups candidats sur une position du championnat du monde 2024 : bxa3 et Qa5, les deux meilleurs coups du moteur, puis h5, une imprécision ; le 3e coup du moteur lui-même est une imprécision",
      caption="Seuls deux coups tiennent ici, bxa3 et Qa5, et les deux ont été trouvés. Le troisième choix aurait pourtant dû être évité.",
      body="""
<h2>Comment les trouver</h2>
<ul>
  <li><strong>Les coups forcés d'abord</strong> : échecs, prises et menaces, des deux côtés.</li>
  <li><strong>Puis les coups qui exploitent les déséquilibres</strong> : ils tirent le meilleur de vos <a href="../desequilibres-aux-echecs/">déséquilibres</a> les plus décisifs, ou réduisent ceux de l'adversaire.</li>
  <li><strong>Gardez en tête la phase de la partie</strong>, surtout dans une position calme : dans l'ouverture, développez et mettez votre roi à l'abri ; en milieu de partie, trouvez de meilleures cases pour vos pièces et corrigez vos faiblesses ; en finale, activez votre roi et poussez vos pions passés.</li>
</ul>

<h2>L'exercice</h2>
<p>Choisissez 1 à 3 bons coups. Stockfish note chacun par rapport à son meilleur coup : Meilleur, Bon, Correct, Imprécision, Erreur ou Gaffe. Une imprécision ou pire ne rapporte rien : dans le doute, choisissez-en moins.</p>
""")),

  dict(play='final', img='move-selection',
    en=dict(slug='move-selection', name='Move selection', sub='How to choose the best move',
      title='How to choose the best move in chess',
      desc='How to choose between good-looking moves in chess: find the best one, then check what each move allows. A free exercise ranking four moves from master games and your own games.',
      lead="Several moves may look fine, but only one is best. Once exploring <a href=\"../candidate-moves/\">candidate moves</a> has given you a few serious options, the last step is choosing between them, and that's where many games are lost.",
      alt='Move selection review on a 1963 World Championship position: four moves ranked, the game move Nxe4 best, two inaccuracies',
      caption='The game move Nxe4 is best and was found. Qh2, the only other good move, should have come 2nd.',
      body="""
<h2>Ranking your options</h2>
<ul>
  <li><strong>Check each move for a blunder</strong>: look at your opponent's checks, captures and threats after it. A move that drops material or exposes your king generally goes down, however menacing it looks.</li>
  <li><strong>Compare the positions you reach</strong>: prefer moves that make the most of your advantages, or reduce your opponent's, as your plan requires.</li>
  <li><strong>When two moves look equal</strong>, don't spend too long on them: if they really are close in strength, the choice won't change much.</li>
</ul>

<h2>The exercise</h2>
<p>Rank four moves, from best to worst. One was played in the game. In your own games, your mistakes come first: a second chance at a decision you got wrong.</p>
<p>Finding the best move is half the score: 1st place counts for 50%, 2nd for 30%, 3rd for 20%, each compared with the best move left.</p>
"""),
    fr=dict(slug='choisir-le-meilleur-coup', name='Choix du coup', sub='Comment choisir le meilleur coup',
      title='Comment choisir le meilleur coup aux échecs',
      desc="Comment choisir entre des coups qui ont l'air bons : trouver le meilleur, puis vérifier ce que chaque coup permet. Un exercice gratuit qui fait classer quatre coups, tirés de parties de maîtres et de vos propres parties.",
      lead="Plusieurs coups peuvent avoir l'air bien, mais un seul est le meilleur. Une fois que l'exploration des <a href=\"../coups-candidats/\">coups candidats</a> vous a donné quelques options sérieuses, reste à choisir entre elles, et c'est là que beaucoup de parties se perdent.",
      alt="Correction de Choix du coup sur une position du championnat du monde 1963 : quatre coups classés, le coup joué Nxe4 est le meilleur, deux imprécisions",
      caption="Le coup joué Nxe4 est le meilleur et a été trouvé. Qh2, le seul autre coup valable, aurait dû être 2e.",
      body="""
<h2>Classer vos options</h2>
<ul>
  <li><strong>Vérifiez que chaque coup n'est pas une gaffe</strong> : regardez les échecs, prises et menaces de l'adversaire après lui. Un coup qui perd du matériel ou expose votre roi descend généralement dans le classement, aussi menaçant qu'il paraisse.</li>
  <li><strong>Comparez les positions obtenues</strong> : préférez les coups qui tirent le meilleur de vos avantages, ou réduisent ceux de l'adversaire, comme le demande votre plan.</li>
  <li><strong>Quand deux coups se valent</strong>, n'y passez pas trop de temps : s'ils sont vraiment proches, le choix ne changera pas grand-chose.</li>
</ul>

<h2>L'exercice</h2>
<p>Classez quatre coups, du meilleur au pire. L'un d'eux a été joué dans la partie. Dans vos parties, vos erreurs passent en premier : une deuxième chance sur une décision manquée.</p>
<p>Trouver le meilleur coup, c'est la moitié du score : la 1re place compte pour 50 %, la 2e pour 30 %, la 3e pour 20 %, chacune comparée au meilleur coup restant.</p>
""")),
  dict(play='repertoire', img='opening-trainer', tool=True,
    en=dict(slug='chess-opening-trainer', name='Opening trainer', sub='Learn your repertoire line by line',
      title='Chess opening trainer: learn your repertoire line by line',
      desc='A free chess opening trainer: build your repertoire from your Lichess studies, your games or the book, then drill each line, graded by Stockfish, until it sticks.',
      lead='Knowing an opening means playing its moves without hesitating, and knowing why. The trainer brings each line of your repertoire back just before you would forget it.',
      alt='Opening trainer on an Italian Game line: a move not in the line, graded a Blunder, with its refutation',
      caption='Not the move: Stockfish grades it, then try again or see the move.',
      body="""
<h2>Build your repertoire</h2>
<ul>
  <li><strong>Your Lichess studies</strong>: import their chapters. Your repertoire is kept in a study of its own on your Lichess account, in sync both ways.</li>
  <li><strong>Your games</strong>: the openings you play with no line yet, from your Lichess or Chess.com games, ready to add.</li>
  <li><strong>The book</strong>: the named openings, the most played first.</li>
</ul>

<h2>The drill</h2>
<p>A line runs from your first move to its end. You play your moves, and your opponent's are played for you. A wrong move is graded by Stockfish: try again, or see the move.</p>
<p>A line played without a slip comes back later each time: after 1 day, then 3, 7, 14, 30 and more. A retry or a move shown brings it back sooner. Every line comes once before any comes back.</p>

<h2>Your games</h2>
<p>Your games are compared with your repertoire, and what they find is proposed under Repertoire, each case with its move to add:</p>
<ul>
  <li><strong>New answer</strong>: a reply you have no line for, that your games show you missed, or that you'll likely meet: the engine's best or the most played (signed in with Lichess). Add plans your reply.</li>
  <li><strong>Alternative</strong>: you played a good move of your own instead of your line's. Add keeps it as a second choice; your line stays the main one.</li>
  <li><strong>Off your line</strong>: you left your line with a weaker move. Your line's move is the one to remember: nothing to add.</li>
</ul>
<p>A reply you already answer well in your games isn't proposed.</p>
<p>Not for you? Skip it: it leaves Repertoire for Import › Games, under Skipped, and comes back if more games meet it.</p>

<h2>Tips</h2>
<ul>
  <li>Read the comments: a move you understand stays longer than one you memorised.</li>
  <li>Start small: a few lines per colour, extended where your games leave them.</li>
</ul>
"""),
    fr=dict(slug='entrainement-aux-ouvertures', name='Ouvertures', sub='Apprendre son répertoire ligne par ligne',
      title='Entraînement aux ouvertures : apprendre son répertoire ligne par ligne',
      desc="Un entraînement gratuit aux ouvertures : construisez votre répertoire à partir de vos études Lichess, de vos parties ou de la théorie, puis révisez chaque ligne, notée par Stockfish, jusqu'à la retenir.",
      lead="Connaître une ouverture, c'est jouer ses coups sans hésiter, et savoir pourquoi. L'entraînement ramène chaque ligne de votre répertoire juste avant que vous ne l'oubliiez.",
      alt='Entraînement aux ouvertures sur une ligne de la partie italienne : un coup hors de la ligne, noté Gaffe, avec sa réfutation',
      caption='Pas le coup : Stockfish le note, puis réessayez ou voyez le coup.',
      body="""
<h2>Construire votre répertoire</h2>
<ul>
  <li><strong>Vos études Lichess</strong> : importez leurs chapitres. Votre répertoire est gardé dans une étude à part sur votre compte Lichess, synchronisée dans les deux sens.</li>
  <li><strong>Vos parties</strong> : les ouvertures que vous jouez sans ligne pour l'instant, tirées de vos parties Lichess ou Chess.com, prêtes à ajouter.</li>
  <li><strong>La théorie</strong> : les ouvertures nommées, les plus jouées d'abord.</li>
</ul>

<h2>La révision</h2>
<p>Une ligne va de votre premier coup à sa fin. Vous jouez vos coups, ceux de l'adversaire sont joués pour vous. Un mauvais coup est noté par Stockfish : réessayez, ou voyez le coup.</p>
<p>Une ligne jouée sans faute revient de plus en plus tard : après 1 jour, puis 3, 7, 14, 30 et plus. Un nouvel essai ou un coup montré la fait revenir plus tôt. Chaque ligne passe une fois avant qu'une autre ne revienne.</p>

<h2>Vos parties</h2>
<p>Vos parties sont comparées à votre répertoire, et ce qu'elles révèlent est proposé dans Répertoire, chaque cas avec son coup à ajouter :</p>
<ul>
  <li><strong>Nouvelle réponse</strong> : une réponse sans ligne dans votre répertoire, que vos parties montrent mal jouée, ou que vous rencontrerez probablement : le meilleur coup du moteur ou le plus joué (connecté avec Lichess). Ajouter prévoit votre réponse.</li>
  <li><strong>Alternative</strong> : vous avez joué un bon coup à vous au lieu de celui de votre ligne. Ajouter le garde comme second choix ; votre ligne reste la principale.</li>
  <li><strong>Hors de votre ligne</strong> : vous avez quitté votre ligne avec un coup plus faible. C'est le coup de votre ligne à retenir : rien à ajouter.</li>
</ul>
<p>Une réponse que vous jouez déjà bien dans vos parties n'est pas proposée.</p>
<p>Pas pour vous ? Ignorez-la : elle quitte Répertoire pour Importer › Parties, dans Ignorées, et revient si elle apparaît dans d'autres parties.</p>

<h2>Conseils</h2>
<ul>
  <li>Lisez les commentaires : un coup compris se retient mieux qu'un coup appris par cœur.</li>
  <li>Commencez petit : quelques lignes par couleur, prolongées là où vos parties les quittent.</li>
</ul>
""")),
  dict(play='explorer', img='strategy-explorer', tool=True,
    en=dict(slug='strategy-explorer', name='Strategy explorer', sub='Analyse any position or game',
      title='Chess analysis: imbalances, evaluation and game review',
      desc="A free chess analysis board that reads the imbalances as you play, with Stockfish's evaluation and best move, and a review of master games and your own Lichess and Chess.com games.",
      lead='The exercises ask one question at a time. The explorer shows all the answers on any position: play moves and watch the imbalances, the evaluation and the best move follow.',
      alt='Strategy explorer on a 1963 World Championship game, Botvinnik against Petrosian: King safety ++ for White, drawn on the board',
      caption='Tap an imbalance: what it counts is drawn on the board.',
      body="""
<h2>What it shows</h2>
<ul>
  <li><strong>Imbalances</strong>: the six, sized from = to ++ for each side, updated after every move. Tap one to see it on the board.</li>
  <li><strong>Evaluation</strong>: Stockfish's bar, and its best move as an arrow. Tap the depth to switch the engine off.</li>
  <li><strong>Game</strong>: load a master game or one of yours. Each move gets its grade, and a chart shows where the game turned.</li>
  <li><strong>Statistics</strong>: each player's accuracy, and how many moves got each grade.</li>
</ul>

<h2>Tips</h2>
<ul>
  <li>Play your own move instead of the game's: it gets its grade too.</li>
  <li>Engine off first: read the imbalances, choose your move, then switch it back on to check.</li>
</ul>
"""),
    fr=dict(slug='explorateur-strategique', name='Explorateur stratégique', sub='Analyser une position ou une partie',
      title='Analyse aux échecs : déséquilibres, évaluation et revue de partie',
      desc="Un échiquier d'analyse gratuit qui lit les déséquilibres au fil des coups, avec l'évaluation et le meilleur coup de Stockfish, et la revue de parties de maîtres et de vos parties Lichess et Chess.com.",
      lead="Les exercices posent une question à la fois. L'explorateur montre toutes les réponses sur n'importe quelle position : jouez des coups et suivez les déséquilibres, l'évaluation et le meilleur coup.",
      alt="Explorateur stratégique sur une partie du championnat du monde 1963, Botvinnik contre Petrosian : Sécurité du roi ++ pour les Blancs, dessinée sur l'échiquier",
      caption="Touchez un déséquilibre : ce qu'il compte est dessiné sur l'échiquier.",
      body="""
<h2>Ce qu'il montre</h2>
<ul>
  <li><strong>Déséquilibres</strong> : les six, de = à ++ pour chaque camp, mis à jour à chaque coup. Touchez-en un pour le voir sur l'échiquier.</li>
  <li><strong>Évaluation</strong> : la barre de Stockfish, et son meilleur coup en flèche. Touchez la profondeur pour arrêter le moteur.</li>
  <li><strong>Partie</strong> : chargez une partie de maître ou l'une des vôtres. Chaque coup reçoit sa note, et un graphique montre où la partie a basculé.</li>
  <li><strong>Statistiques</strong> : la précision de chaque joueur, et le nombre de coups par note.</li>
</ul>

<h2>Conseils</h2>
<ul>
  <li>Jouez votre propre coup à la place de celui de la partie : il reçoit aussi sa note.</li>
  <li>D'abord sans moteur : lisez les déséquilibres, choisissez votre coup, puis rallumez-le pour vérifier.</li>
</ul>
"""))
]

# Guides removed: (language, slug)
GONE = [('en', 'chess-plans'), ('fr', 'trouver-un-plan-aux-echecs'), ('de', 'schachplan-finden'), ('es', 'como-hacer-un-plan-en-ajedrez'), ('it', 'trovare-un-piano-negli-scacchi')]

# ---------------------------------------------------------------- the FAQ
# At the bottom of each language's guides index: what the guides don't already say. Answers are HTML; the
# structured data (FAQPage) gets them as plain text.
FAQ = {
'en': [
  ('About the app', [
    ('What does it train?', "Strategy: what to do in a quiet position, when there's no tactic to find. Puzzle apps train tactics very well, but most games are decided in positions where the question isn't \"what wins?\" but \"what's going on, and what should I aim for?\"."),
    ('Who is it for?', "Club players who already know their tactics and feel stuck when the position is quiet: no plan, or a plan that doesn't fit the position."),
    ('How does it teach?', "By practice on real positions, with a review after each answer. Every idea is made concrete: an imbalance is a count of things on the board, drawn when you tap it, and every answer is checked by an engine or by a counted rule. The exercises follow the order of questions strong players ask."),
    ('Where do the ideas come from?', "From the classic books on strategy (Steinitz, Nimzowitsch, Capablanca, Kotov, Silman, Dvoretsky, Aagaard, Shereshevsky) and from Stockfish's former evaluation, which counts the same things in its own way."),
    ('Why is the repertoire a Lichess study?', 'Your repertoire stays yours: you can edit it on Lichess, and every change is synced both ways.'),
  ]),
  ('The thinking process', [
    ('Is there an order to thinking about a position?', "Yes. The books agree on one, and the exercises follow it:<ol><li><b>Is anything urgent?</b> Checks, captures and threats, for both sides.</li><li><b>What's different between the two sides?</b> The imbalances (the Strategy explorer shows them).</li><li><b>Who's better?</b> The imbalances weighed together decide your attitude: the side with the edge plays to use it, the other defends.</li><li><b>What's the plan?</b> Trade or keep pieces; open and attack, or keep it closed and improve.</li><li><b>Which moves?</b> Candidate moves that serve the plan, then the choice, checking each for a blunder (Candidate moves, Move selection).</li></ol>"),
    ('Why separate exercises, not one position from start to finish?', "Each step gets its own review right away. On a single position, the review of one step would give away the next, and a long chain makes each round slow."),
    ("What about the opponent's plan?", "Checking the opponent's checks, captures and threats (step 1) is the first part of prophylaxis. The full question, \"what does my opponent want?\", may become an exercise of its own later."),
  ]),
  ('Scores and progress', [
    ("What's my average?", "Your accuracy in an exercise, smoothed over recent positions: at first a plain average, then each new position moves it 15% of the way toward its score. One bad position costs a little; a run of good ones lifts it steadily."),
    ("What's the position of the day?", "One position a day, the same for everyone on the same date: Candidate moves and Move selection in turn, from a World Championship game where the champion found the engine's best move. Once it's done, you can share your score."),
    ('What are missed positions?', "Positions you scored below your average at the time. Replay plays them again; scoring at or above your average takes one off the list. A position played today waits until tomorrow."),
    ('Where is my progress kept?', "In your browser, and in your account when you're logged in, so it follows you on every device."),
  ]),
  ('Positions and the engine', [
    ('Where do the positions come from?', "From World Championship games and, once connected, from your own Lichess and Chess.com games. In your games, the app looks for your mistakes first, then other positions, as in master games."),
    ('How are the positions picked?', "By rules, checked with Stockfish: quiet positions where strategy matters, spread across the game, not too close to each other, and for each exercise a reason to ask. Drawn games only give their unbalanced positions."),
    ('Which engine?', "Stockfish 19 (its \"lite\" version), running in your browser, so nothing is sent anywhere: each position is searched to depth 20, a few seconds at most. Master positions also come with their evaluation computed in advance."),
  ]),
  ('Credits and further reading', [
    ('Where do the sounds come from?', "The move and capture sounds are two sounds cut from <a href=\"https://freesound.org/s/792572/\">\"chess piece\" by imrius</a> (freesound.org), licensed under <a href=\"https://creativecommons.org/licenses/by/4.0/\">CC BY 4.0</a>. Changes: cut, background noise reduced, volume evened out."),
    ('Which books are behind the app?', "<ul><li><b>Jeremy Silman, <i>How to Reassess Your Chess</i>:</b> imbalances, and how they lead to a plan.</li><li><b>Aron Nimzowitsch, <i>My System</i>:</b> open files, outposts, pawn chains, blockade, prophylaxis.</li><li><b>José Raúl Capablanca, <i>Chess Fundamentals</i>:</b> the basics of every phase.</li><li><b>Alexander Kotov, <i>Think Like a Grandmaster</i>:</b> candidate moves and the order of thinking.</li><li><b>Mark Dvoretsky and Artur Yusupov, <i>Positional Play</i>:</b> prophylactic thinking.</li><li><b>Jacob Aagaard, <i>Grandmaster Preparation: Positional Play</i>:</b> three questions for any quiet position.</li><li><b>Mikhail Shereshevsky, <i>Endgame Strategy</i>:</b> the king, two weaknesses, and not hurrying.</li></ul>"),
  ]),
],
'fr': [
  ("À propos de l'application", [
    ("Qu'est-ce qu'elle entraîne ?", "La stratégie : que faire dans une position calme, quand il n'y a pas de tactique à trouver. Les applications de puzzles entraînent très bien la tactique, mais la plupart des parties se décident dans des positions où la question n'est pas « qu'est-ce qui gagne ? » mais « que se passe-t-il, et que dois-je viser ? »."),
    ("À qui s'adresse-t-elle ?", "Aux joueurs de club qui connaissent déjà leur tactique et se sentent perdus quand la position est calme : pas de plan, ou un plan qui ne colle pas à la position."),
    ("Comment enseigne-t-elle ?", "Par la pratique sur de vraies positions, avec une correction après chaque réponse. Chaque idée est rendue concrète : un déséquilibre est un compte de choses sur l'échiquier, dessiné quand vous le touchez, et chaque réponse est vérifiée par un moteur ou par une règle de calcul. Les exercices suivent l'ordre des questions que se posent les joueurs forts."),
    ("D'où viennent les idées ?", "Des livres classiques de stratégie (Steinitz, Nimzowitsch, Capablanca, Kotov, Silman, Dvoretsky, Aagaard, Shereshevsky) et de l'ancienne évaluation de Stockfish, qui compte les mêmes choses à sa façon."),
    ('Pourquoi le répertoire est-il une étude Lichess ?', 'Votre répertoire reste le vôtre : vous pouvez le modifier sur Lichess, et chaque changement est synchronisé dans les deux sens.'),
  ]),
  ("La démarche de réflexion", [
    ("Y a-t-il un ordre pour réfléchir à une position ?", "Oui. Les livres s'accordent sur un ordre, et les exercices le suivent :<ol><li><b>Une urgence ?</b> Échecs, prises et menaces, des deux côtés.</li><li><b>Qu'est-ce qui diffère entre les deux camps ?</b> Les déséquilibres (l'Explorateur stratégique les montre).</li><li><b>Qui est mieux ?</b> Les déséquilibres pesés ensemble décident de votre attitude : le camp qui a l'avantage joue pour s'en servir, l'autre se défend.</li><li><b>Quel plan ?</b> Échanger ou garder les pièces ; ouvrir et attaquer, ou garder fermé et améliorer.</li><li><b>Quels coups ?</b> Des coups candidats qui servent le plan, puis le choix, en vérifiant chacun contre la gaffe (Coups candidats, Choix du coup).</li></ol>"),
    ("Pourquoi des exercices séparés, et pas une position du début à la fin ?", "Chaque étape a sa correction tout de suite. Sur une seule position, la correction d'une étape trahirait la suivante, et une longue chaîne rend chaque tour lent."),
    ("Et le plan de l'adversaire ?", "Vérifier les échecs, prises et menaces de l'adversaire (étape 1) est la première partie de la prophylaxie. La question complète, « que veut mon adversaire ? », pourra devenir un exercice à part plus tard."),
  ]),
  ("Scores et progrès", [
    ("Qu'est-ce que ma moyenne ?", "Votre précision dans un exercice, lissée sur les positions récentes : d'abord une simple moyenne, puis chaque nouvelle position la déplace de 15 % vers son score. Une mauvaise position coûte peu ; une série de bonnes la fait monter régulièrement."),
    ("Qu'est-ce que la position du jour ?", "Une position par jour, la même pour tous à la même date : Coups candidats et Choix du coup à tour de rôle, tirée d'une partie de championnat du monde où le champion a trouvé le meilleur coup du moteur. Une fois faite, vous pouvez partager votre score."),
    ("Que sont les positions manquées ?", "Les positions où vous avez fait moins que votre moyenne du moment. Revoir les rejoue ; faire au moins votre moyenne en retire une de la liste. Une position jouée aujourd'hui attend demain."),
    ("Où sont gardés mes progrès ?", "Dans votre navigateur, et dans votre compte quand vous êtes connecté, pour qu'ils vous suivent sur tous vos appareils."),
  ]),
  ("Les positions et le moteur", [
    ("D'où viennent les positions ?", "Des parties de championnat du monde et, une fois connecté, de vos propres parties Lichess et Chess.com. Dans vos parties, l'application cherche d'abord vos erreurs, puis d'autres positions, comme dans les parties de maîtres."),
    ("Comment les positions sont-elles choisies ?", "Par des règles, vérifiées avec Stockfish : des positions calmes où la stratégie compte, réparties sur la partie, pas trop proches les unes des autres, et pour chaque exercice une raison de poser la question. Les parties nulles ne donnent que leurs positions déséquilibrées."),
    ("Quel moteur ?", "Stockfish 19 (sa version « lite »), qui tourne dans votre navigateur, si bien que rien n'est envoyé nulle part : chaque position est analysée à la profondeur 20, en quelques secondes au plus. Les positions de maîtres viennent aussi avec leur évaluation calculée à l'avance."),
  ]),
  ("Crédits et lectures", [
    ("D'où viennent les sons ?", "Les sons de coup et de prise sont deux sons découpés dans <a href=\"https://freesound.org/s/792572/\">« chess piece » par imrius</a> (freesound.org), sous licence <a href=\"https://creativecommons.org/licenses/by/4.0/\">CC BY 4.0</a>. Modifications : découpe, bruit de fond réduit, volume égalisé."),
    ("Quels livres sont derrière l'application ?", "<ul><li><b>Jeremy Silman, <i>How to Reassess Your Chess</i> :</b> les déséquilibres, et comment ils mènent à un plan.</li><li><b>Aron Nimzowitsch, <i>Mon système</i> :</b> colonnes ouvertes, avant-postes, chaînes de pions, blocus, prophylaxie.</li><li><b>José Raúl Capablanca, <i>Principes fondamentaux des échecs</i> :</b> les bases de chaque phase.</li><li><b>Alexandre Kotov, <i>Pensez comme un grand maître</i> :</b> les coups candidats et l'ordre de la réflexion.</li><li><b>Mark Dvoretsky et Artur Youssoupov, <i>Positional Play</i> :</b> la pensée prophylactique.</li><li><b>Jacob Aagaard, <i>Grandmaster Preparation: Positional Play</i> :</b> trois questions pour toute position calme.</li><li><b>Mikhaïl Chérechevski, <i>Endgame Strategy</i> :</b> le roi, les deux faiblesses, et ne pas se presser.</li></ul>"),
  ]),
],
}

# ---------------------------------------------------------------- German, Spanish, Italian
import sys; sys.path.insert(0, str(root / 'scripts'))
from guides_more import GUIDES_MORE, FAQ_MORE, W_MORE, LEGAL_MORE
for g in GUIDES: g.update(GUIDES_MORE[g['play']])
FAQ.update(FAQ_MORE)

# ---------------------------------------------------------------- the words around the text
W = {
  'en': dict(other='Lire en français', guide='Guide', guide_title='Chess strategy guide and FAQ', faq='Frequently asked questions', exercises='Exercises', tools='Tools',
    intro="Tactics puzzles always have one right answer. Real games don't. ChessStrategy.org trains what comes before the move: reading the position, finding good moves, and picking the best one.",
    faq_desc='How ChessStrategy.org works: the position of the day, its chess strategy exercises (candidate moves, move selection), the imbalances, scores, positions and the engine.'),
  'fr': dict(other='Read in English', guide='Guide', guide_title='Guide de stratégie aux échecs et questions fréquentes', faq='Questions fréquentes', exercises='Exercices', tools='Outils',
    intro="Les puzzles de tactique ont toujours une seule bonne réponse. Les vraies parties, non. ChessStrategy.org entraîne ce qui vient avant le coup : lire la position, trouver de bons coups, et choisir le meilleur.",
    faq_desc="Comment fonctionne ChessStrategy.org : la position du jour, ses exercices de stratégie aux échecs (coups candidats, choix du coup), les déséquilibres, les scores, les positions et le moteur."),
}
W.update(W_MORE)
LANG_LABEL = 'Language · Langue · Sprache · Idioma · Lingua'

def nbsp(t):
  # French typography: a non-breaking space before : ; ? ! and inside « », outside tags
  parts = re.split(r'(<[^>]+>)', t)
  for i, p in enumerate(parts):
    if not p.startswith('<'):
      p = re.sub(r' ([:;?!»])', '\u00a0\\1', p); p = p.replace('« ', '«\u00a0'); p = re.sub(r'(\d) %', '\\1\u00a0%', p)
      parts[i] = p
  return ''.join(parts)

STYLE = """
  /* the app's look: Inter (kept on the site), titles in Inter Display; panels told apart by shade, no outlines */
  @font-face{ font-family:"Inter"; font-weight:400; font-display:swap; src:url(/vendor/fonts/inter/Inter-Regular.woff2) format("woff2"); }
  @font-face{ font-family:"Inter"; font-weight:600; font-display:swap; src:url(/vendor/fonts/inter/Inter-SemiBold.woff2) format("woff2"); }
  @font-face{ font-family:"Inter"; font-weight:700; font-display:swap; src:url(/vendor/fonts/inter/Inter-Bold.woff2) format("woff2"); }
  @font-face{ font-family:"Inter Display"; font-weight:700; font-display:swap; src:url(/vendor/fonts/inter/InterDisplay-Bold.woff2) format("woff2"); }
  :root{ color-scheme: dark; --bg:#12161B; --panel:#1B2129; --border:#2E3742; --line:#2A313A; --text:#EDE7DC; --mute:#9A9488; --accent:#C9A227; }
  *{ box-sizing:border-box; }
  body{ background:var(--bg); color:var(--text); margin:0; font:16px/1.6 "Inter", system-ui, -apple-system, "Segoe UI", sans-serif; }
  header, main{ max-width:760px; margin:0 auto; padding:0 16px; }
  header{ display:flex; align-items:center; justify-content:space-between; padding-top:16px; padding-bottom:8px; }
  .brand{ display:flex; align-items:center; gap:10px; font-weight:600; color:var(--text); text-decoration:none; } .brand img{ width:28px; height:28px; border-radius:7px; }
  /* the language, as the app's Settings show it: the current one in a chip, a tap for the other */
  .lang{ display:inline-flex; align-items:center; background:#222A33; border:0; color:var(--text); border-radius:999px; padding:6px 14px; font-size:.86rem; font-weight:600; text-decoration:none; white-space:nowrap; }
  .langs{ position:relative; } .langs{ border:0; } .langs summary.lang{ list-style:none; cursor:pointer; padding:6px 14px; display:inline-flex; font-weight:600; } .langs summary::after{ content:none !important; } .langs summary::-webkit-details-marker{ display:none; }
  .langs .list{ position:absolute; right:0; top:calc(100% + 6px); z-index:5; display:flex; flex-direction:column; min-width:150px; padding:6px; background:var(--panel); border:0; border-radius:12px; box-shadow:0 8px 24px rgba(0,0,0,.35); }
  .langs .list a{ display:flex; gap:10px; padding:8px 12px; border-radius:8px; color:var(--text); text-decoration:none; } .langs .list a b{ width:22px; color:var(--mute); font-weight:600; font-size:.85rem; }
  .langs .list a:hover{ background:#222A33; } .langs .list a.on, .langs .list a.on b{ color:var(--accent); }
  main{ padding-bottom:56px; }
  h1{ font-size:1.9rem; line-height:1.2; margin:20px 0 10px; font-family:"Inter Display", "Inter", system-ui, sans-serif; font-weight:700; letter-spacing:-0.02em; }
  .back{ margin:12px 0 0; font-size:.95rem; } .back a{ color:var(--mute); text-decoration:none; } h1 + .sub{ margin:-4px 0 14px; color:var(--mute); font-size:1.08rem; }
  h2{ font-size:1.25rem; margin:32px 0 8px; letter-spacing:-0.01em; } h3{ font-size:1.05rem; margin:20px 0 4px; }
  .lead{ font-size:1.08rem; } p, li{ color:var(--text); } .mute{ color:var(--mute); } a{ color:var(--accent); }
  ul, ol{ padding-left:22px; } li{ margin:4px 0; }
  .cta{ display:inline-block; background:var(--accent); color:#12161B; font-weight:700; text-decoration:none; padding:12px 22px; border-radius:10px; margin:8px 0 4px; }
  figure{ margin:24px 0; text-align:center; } figure img{ width:100%; max-width:360px; height:auto; border-radius:14px; box-shadow:0 6px 18px rgba(0,0,0,.25); } @media (min-aspect-ratio: 6/5){ figure img{ max-width:100%; } }
  figcaption{ color:var(--mute); font-size:.92rem; max-width:520px; margin:8px auto 0; }
  .cards{ display:grid; gap:12px; grid-template-columns:1fr; margin:20px 0; } @media (min-width:640px){ .cards{ grid-template-columns:1fr 1fr; } }
  .card{ display:block; background:var(--panel); border-radius:14px; padding:14px 16px; text-decoration:none; box-shadow:0 6px 18px rgba(0,0,0,.18); } .card:hover{ background:#222A33; }
  .card strong{ color:var(--text); display:block; margin-bottom:2px; } .card span{ color:var(--mute); font-size:.95rem; }
  .faq-h{ font-size:1rem; color:var(--mute); text-transform:uppercase; letter-spacing:.06em; margin:28px 0 6px; }
  main details{ background:var(--panel); border-radius:12px; padding:0 16px; margin:0 0 8px; } details summary{ cursor:pointer; padding:12px 0; font-weight:600; list-style:none; display:flex; justify-content:space-between; gap:12px; }
  details summary::-webkit-details-marker{ display:none; } details summary::after{ content:'+'; color:var(--mute); font-weight:400; } details[open] summary::after{ content:'−'; }
  details .a{ padding:0 0 12px; color:var(--mute); } details .a b{ color:var(--text); } details .a ol, details .a ul{ margin:6px 0 0; }
"""

# Every page the same frame: the logo (back to the app) and the language chip (the same page in the other language).
def page(path, lang, title, desc, body, alts, ld=None, kind='article'):
  # alts: each language's version of this page ({ lang: path }); the chip opens the list (no script: a <details>)
  up = '../' * path.count('/')
  url = lambda p: SITE + p.removesuffix('index.html')
  items = ''.join(f'<a href="{up}{alts[l].removesuffix("index.html")}" hreflang="{l}" lang="{l}"{" class=\"on\"" if l==lang else ""}><b>{l.upper()}</b>{NAMES[l]}</a>' for l in LANGS)
  chip = f'<details class="langs"><summary class="lang" aria-label="{LANG_LABEL}" title="{LANG_LABEL}">{lang.upper()}</summary><div class="list">{items}</div></details>'
  hreflangs = '\n'.join(f'<link rel="alternate" hreflang="{l}" href="{url(alts[l])}">' for l in LANGS) + f'\n<link rel="alternate" hreflang="x-default" href="{url(alts["en"])}">'
  return f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)} · ChessStrategy.org</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{url(path)}">
{hreflangs}
<meta property="og:type" content="{kind}">
<meta property="og:site_name" content="ChessStrategy.org">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{url(path)}">
<meta property="og:image" content="{SITE}icons/og-image.png">
<meta property="og:locale" content="{LOCALES[lang]}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#12161B">
<link rel="icon" type="image/svg+xml" href="{up}icons/icon.svg">
{f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>' if ld else ''}
<style>{STYLE}</style>
<!-- Built by scripts/build-pages.py: edit the script (or scripts/pages/), not this file. -->
</head>
<body>
<header><a class="brand" href="{up}"><img src="{up}icons/icon.svg" alt="">ChessStrategy.org</a>{chip}</header>
<main>
{body}
</main>
</body>
</html>
"""

# Privacy and terms: their text in scripts/pages/, this frame around it.
LEGAL_TEXT = [
  ('en', 'Privacy', 'What ChessStrategy.org keeps about you, where, and how to delete it.', 'Terms of use', 'The terms of use of ChessStrategy.org, free and open-source chess strategy training.'),
  ('fr', 'Confidentialité', 'Ce que ChessStrategy.org conserve à votre sujet, où, et comment le supprimer.', "Conditions d'utilisation", "Les conditions d'utilisation de ChessStrategy.org, entraînement à la stratégie aux échecs, gratuit et libre."),
] + LEGAL_MORE
legal = lambda k, l: f'{k}{"" if l=="en" else "-" + l}.html'
LEGAL = [(legal(k, l), l, t, d, k) for l, pt, pd, tt, td in LEGAL_TEXT for k, t, d in (('privacy', pt, pd), ('terms', tt, td))]

# The guides' pictures as the reader's screen shows the app: a phone held sideways, a desktop (the phone held upright: the <img> itself)
SHOTS = [('land', '(min-aspect-ratio: 6/5) and (max-height: 600px)', 1688, 780), ('desk', '(min-aspect-ratio: 6/5)', 1520, 1163)]

def crumbs(*items):
  return { '@type': 'BreadcrumbList', 'itemListElement': [{ '@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + u } for i, (n, u) in enumerate(items)] }

def build(extra=None):   # extra: pages built elsewhere, {path: text} (the app's index.html, from build-site.py), for their sitemap dates
  out, urls = {}, ['']
  # Guides gone (the Plan finder's): their address sends to the guides of its language, not indexed, not in the sitemap
  for lang, slug in GONE:
    out[f'{HUB[lang]}{slug}/index.html'] = (f'<!doctype html>\n<html lang="{lang}">\n<head>\n<meta charset="utf-8">\n<title>ChessStrategy.org</title>\n'
      f'<meta name="robots" content="noindex">\n<link rel="canonical" href="{SITE}{HUB[lang]}">\n<meta http-equiv="refresh" content="0; url=../">\n</head>\n'
      f'<body><p><a href="../">ChessStrategy.org</a></p></body>\n</html>\n')
  for lang in LANGS:
    w, fix = W[lang], (nbsp if lang=='fr' else (lambda t: t))
    for g in GUIDES:
      t = g[lang]; path = f'{HUB[lang]}{t["slug"]}/index.html'; alts = { l: f'{HUB[l]}{g[l]["slug"]}/index.html' for l in LANGS }
      img = f'{g["img"]}{"" if lang=="en" else "-" + lang}.webp'
      up = '../' * path.count('/'); pic = lambda k: f'{g["img"]}-{k}{"" if lang=="en" else "-" + lang}.webp'   # (the same screen held sideways, and on a desktop: SHOTS)
      # heading as on the FAQ's card (name, subtitle); the search-friendly title stays in <title>
      body = fix(f"""<p class="back"><a href="../">‹ {w['guide']}</a></p>
<h1>{html.escape(t['name'])}</h1>
<p class="sub">{html.escape(t.get('sub', t['title']))}</p>
<p class="lead">{t['lead']}</p>
<figure><picture>{''.join(f'<source media="{m}" srcset="{up}learn/img/{pic(k)}" width="{w}" height="{h}">' for k, m, w, h in SHOTS)}<img src="{up}learn/img/{img}" width="390" height="844" alt="{html.escape(t['alt'])}" loading="lazy"></picture><figcaption>{t['caption']}</figcaption></figure>
{t['body'].strip()}""")
      ld = [{ '@context': 'https://schema.org', '@type': 'Article', 'headline': t['title'], 'description': t['desc'], 'inLanguage': lang,
              'image': SITE + f'learn/img/{img}', 'url': SITE + path.removesuffix('index.html'),
              'publisher': { '@type': 'Organization', 'name': 'ChessStrategy.org', 'url': SITE } },
            { '@context': 'https://schema.org', **crumbs((W[lang]['guide'], HUB[lang]), (t['name'], path.removesuffix('index.html'))) }]
      out[path] = page(path, lang, t['title'], t['desc'], body, alts, ld)
      urls.append(path.removesuffix('index.html'))
    # the index: the guides, then the FAQ
    path = HUB[lang] + 'index.html'
    cards = lambda tool: ''.join(f'<a class="card" href="{g[lang]["slug"]}/"><strong>{g[lang]["name"]}</strong><span>{html.escape(g[lang].get("sub", g[lang]["title"]))}</span></a>' for g in GUIDES if bool(g.get('tool'))==tool)
    faq = ''.join(f'<h2 class="faq-h">{html.escape(sec)}</h2>' + ''.join(f'<details><summary>{html.escape(q)}</summary><div class="a">{a}</div></details>' for q, a in qs) for sec, qs in FAQ[lang])
    hub = fix(f"""<h1>{w['guide']}</h1>
<p class="mute">{w['intro']}</p>
<h2 class="faq-h">{w['exercises']}</h2>
<div class="cards">{cards(False)}</div>
<h2 class="faq-h">{w['tools']}</h2>
<div class="cards">{cards(True)}</div>
{faq}""")
    plain = lambda h: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', fix(h)))).strip()
    ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', 'name': w['guide_title'], 'url': SITE + HUB[lang], 'inLanguage': lang,
            'hasPart': [{ '@type': 'Article', 'headline': g[lang]['title'], 'url': SITE + HUB[lang] + g[lang]['slug'] + '/' } for g in GUIDES] },
          { '@context': 'https://schema.org', '@type': 'FAQPage', 'inLanguage': lang,
            'mainEntity': [{ '@type': 'Question', 'name': plain(q), 'acceptedAnswer': { '@type': 'Answer', 'text': plain(a) } } for _, qs in FAQ[lang] for q, a in qs] }]
    out[path] = page(path, lang, w['guide_title'], w['faq_desc'], hub, { l: HUB[l] + 'index.html' for l in LANGS }, ld, kind='website')
    urls.append(HUB[lang])
  for f, lang, title, desc, k in LEGAL:
    out[f] = page(f, lang, title, desc, (root / 'scripts' / 'pages' / f).read_text(encoding='utf-8').strip(), { l: legal(k, l) for l in LANGS }, kind='website')
    urls.append(f)
  # Each page's last change (lastmod, for search engines' recrawls): kept from the current sitemap while the page is
  # unchanged, today's date when it changes (or is new). Pages not given here (the app, when run on its own) keep theirs.
  sm = root / 'sitemap.xml'
  old = dict(re.findall(r'<loc>' + re.escape(SITE) + r'([^<]*)</loc><lastmod>([^<]+)</lastmod>', sm.read_text(encoding='utf-8'))) if sm.exists() else {}
  import datetime; today = datetime.date.today().isoformat(); pages = { **(extra or {}), **out }
  def lastmod(u):
    f = u + 'index.html' if u == '' or u.endswith('/') else u
    if f not in pages: return old.get(u, today)
    cur = root / f
    return old[u] if u in old and cur.exists() and cur.read_text(encoding='utf-8') == pages[f] else today
  out['sitemap.xml'] = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                        + ''.join(f'  <url><loc>{SITE}{u}</loc><lastmod>{lastmod(u)}</lastmod></url>\n' for u in urls) + '</urlset>\n')
  return { root / k: v for k, v in out.items() }

if __name__ == '__main__':
  for f, t in build().items():
    f.parent.mkdir(parents=True, exist_ok=True); f.write_text(t, encoding='utf-8')
  print('pages built')
