# The test's puzzles: each move confirmed by a deeper search and the app's engine; every legal move graded.
import chess,chess.engine,json,sys,math
import rule
SH=int(sys.argv[1]);R='/home/claude/chess-trainer/'
D=rule.rule(10,5,-150)[SH::2]
def win(s):
    s=s.relative
    return (100. if s.mate()>0 else 0.) if s.is_mate() else 100/(1+math.exp(-0.00368208*s.score()))
def val(s):
    s=s.relative
    return 'm%d'%s.mate() if s.is_mate() else s.score()
N=chess.engine.SimpleEngine.popen_uci(R+'engine/stockfish');N.configure({'Hash':256})
A=chess.engine.SimpleEngine.popen_uci(['node',R+'vendor/stockfish/stockfish-19-lite-single.js'])
def look(e,b,nodes,n): return sorted([(x['pv'][0],win(x['score']),val(x['score'])) for x in e.analyse(b,chess.engine.Limit(nodes=nodes),multipv=n,game=object())],key=lambda t:-t[1])
L=lambda d:'g' if d<2.5 else 'o' if d<5 else 'i' if d<10 else 'm' if d<15 else 'b'
for r in D:
    b=chess.Board(r['fen']);out=[];back=None;why=''
    while len(out)<6:
        n=b.legal_moves.count()
        if n<2: why='forced';break
        need=5 if out else 10
        d=look(N,b,5000000,2)
        if d[0][1]-d[1][1]<need or (out and d[0][1]<37): why='others fine';break
        a=look(A,b,1000000,2)
        if a[0][0]!=d[0][0] or a[0][1]-a[1][1]<need*.8: why='app differs';break
        m=d[0][0]
        if back and (m.from_square,m.to_square)==(back.to_square,back.from_square): why='shuffle';break
        al=look(N,b,3000000,n);g={x[0].uci():L(d[0][1]-x[1]) for x in al}
        for u in g:
            if g[u] in ('go' if out else 'goi'): g[u]='i' if out else 'm'
        g[d[1][0].uci()]=L(d[0][1]-d[1][1]);g[m.uci()]='*'
        san=b.san(m);b.push(m);step=[m.uci(),''.join(g[u] for u in sorted(g)),d[0][2],d[1][2],san];out.append(step);back=m
        if b.is_game_over(): why='over';break
        rep=look(N,b,2000000,1)[0][0];step.append(rep.uci());b.push(rep)
        if b.is_game_over() or b.is_repetition(2): why='over';break
    if out:
        if len(out[-1])>5: out[-1].pop()
    print(json.dumps(dict(g=r['g'],k=r['k'],fen=r['fen'],fd=r['fd'],game=r['game'],kind=rule.an.kind(r),nonp=r['nonp'],quiet=not(r['cap'] or r['giv']),was=len(r['line']),why=why,line=out)),flush=True)
N.quit();A.quit()
