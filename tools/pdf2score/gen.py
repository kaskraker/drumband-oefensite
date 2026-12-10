import sys,warnings,json; warnings.filterwarnings('ignore')
MARK="if __name__=="+"'__main__':"
exec(open('full.py').read().split(MARK)[0]); exec(open('parts.py').read().split(MARK)[0])
FILES={'Snare drum':'snare-drum','Doffe drum':'doffe-drum',"Bongo's":'bongo-s','Tim Toms':'tim-toms','Tamboerijn':'tamboerijn','Bekken':'bekken','Tenor drum':'tenor-drum','Bassdrum':'bassdrum'}
VOICE={'Snare drum':'snare','Doffe drum':'doffe',"Bongo's":'bongo','Tim Toms':'tim','Tamboerijn':'tamb','Bekken':'bekken','Tenor drum':'tenor','Bassdrum':'bas'}
VEL={'p':.4,'mp':.5,'mf':.62,'f':.78,'ff':.92}
pages,M=build()
# dynamiek per notenbalk, in volgorde van de partituur
def dyns(P,top,a,b):
    gl=sorted([g for g in P['G'] if g[0] in (0xe520,0xe521,0xe522) and top+18<g[2]<top+52 and a-6<g[1]<b],key=lambda g:g[1])
    words=[];
    for g in gl:
        ch={0xe520:'p',0xe521:'m',0xe522:'f'}[g[0]]
        if words and g[1]-words[-1][1]<9: words[-1]=(words[-1][0]+ch,g[1],words[-1][2])
        else: words.append((ch,g[1],g[1]))
    return [(w[2],w[0]) for w in words if w[0] in VEL]
# ---- dynamiek, crescendo/decrescendo en accenten, per notenbalk in volgorde van de partituur ----
def hairpins(P,top,sysx):
    L=[]
    for d in P['pg'].get_drawings():
        k=''.join(i[0] for i in d['items']); r=d['rect']
        if d['type']=='s' and k=='l' and r.width>15 and 0.3<r.height<12 and top+16<r.y0<top+58:
            it=d['items'][0]; L.append((it[1].x,it[1].y,it[2].x,it[2].y))
    out=[]; L.sort()
    while L:
        a=L.pop(0); mate=[b for b in L if abs(b[0]-a[0])<1 and abs(b[2]-a[2])<1]
        if not mate: continue
        b=mate[0]; L.remove(b)
        gl=abs(a[1]-b[1]); gr=abs(a[3]-b[3])
        out.append((a[0],a[2],1 if gl<gr else -1))
    return out
def key(m,x): return (m['page'],m['sys'],x)
parts={v:[] for v in VOICE.values()}; stats={}
CTL={v:[] for v in VOICE.values()}; NOTES={v:[] for v in VOICE.values()}
done_sys=set()
for mi,m in enumerate(M):
    P=pages[m['page']]
    tops=sorted(set(round(r.y0,1) for r in P['segs']))
    st=[t for t in tops if m['y0']-1<=t<=m['y1']]
    for k,(name,v) in enumerate(VOICE.items()):
        top=st[k]
        for dx,w in dyns(P,top,m['x0'],m['x1']): CTL[v].append((key(m,dx-4),'dyn',VEL[w]))
        if (m['page'],m['sys'],k) not in done_sys:
            done_sys.add((m['page'],m['sys'],k))
            for x0,x1,dr in hairpins(P,top,None): CTL[v].append((key(m,x0),'hp',(key(m,x1),dr)))
        for n in m['staves'][name]['notes']: NOTES[v].append((key(m,n['x']),mi,n))
def level_fn(v):
    ctl=sorted(CTL[v],key=lambda c:c[0])
    def at(kk):
        L=VEL['mf']; hp=None
        for c in ctl:
            if c[0]>kk: break
            if c[1]=='dyn': L=c[2]; hp=None
            else:
                end,dr=c[2]
                nxt=[d for d in ctl if d[1]=='dyn' and d[0]>c[0] and d[0][:2]==end[:2] and d[0][2]<=end[2]+30]
                T=nxt[0][2] if nxt else min(1,max(.25,L+dr*.25))
                hp=(c[0],end,L,T)
                if kk>=end: L=T; hp=None
        if hp and hp[0]<=kk<hp[1]:
            s,e,L0,T=hp; f=(kk[2]-s[2])/max(1,(e[2]-s[2])); return L0+(T-L0)*f
        return L
    return at
for name,v in VOICE.items():
    at=level_fn(v); per=[[] for _ in M]
    by=[[] for _ in M]
    for kk,mi,n in NOTES[v]: by[mi].append((kk,n))
    for mi,lst in enumerate(by):
        lst.sort(key=lambda q:(q[1]['time'],q[1]['x']))
        onsets=sorted(set(n['time'] for _,n in lst if not n['grace']))
        out=[]
        for kk,n in lst:
            base=at(kk); acc=1 if n['acc'] else 0
            vel=min(1,base+(.2 if acc else 0))
            kind='s'
            if n['kind']=='x': kind='r'
            elif v=='bongo': kind='h' if n['dy']<2 else 'l'
            elif v=='tim': kind='h' if n['dy']<5 else ('m' if n['dy']<10 else 'l')
            if n['grace']:
                out.append([round(n['time']-.07,4),round(vel*.6,2),kind,0]); continue
            out.append([round(n['time'],4),round(vel,2),kind,acc])
            if n['trem']:
                # gesloten roffel: dichte, wat onregelmatige slagen die naar de volgende noot toe groeien
                nxt=[o for o in onsets if o>n['time']+1e-6]; end=nxt[0] if nxt else 2.0
                step=1/16; t=n['time']+step; i=0
                while t<end-1e-6:
                    fr=(t-n['time'])/max(step,end-n['time'])
                    out.append([round(t,4),round(base*(.62+.18*fr)*(1 if i%2 else .9),2),kind,0]); t+=step; i+=1
            stats[(v,kind)]=stats.get((v,kind),0)+1
        out.sort(key=lambda x:x[0]); parts[v].append(out)
marks={2:'1',11:'2',20:'3',29:'4',38:'5',47:'6'}
measures=[dict(len=2.0,**({'mark':marks[i+1]} if i+1 in marks else {})) for i in range(len(M))]
seq=[0]
for s in (2,11,20,29,38,47):
    body=list(range(s,s+7))   # 7 gemeenschappelijke maten (1-gebaseerd s..s+6), dan volta 1 / volta 2
    seq+= [b-1 for b in body]+[s+7-1]+[b-1 for b in body]+[s+8-1]
boxes={}
for name,f in FILES.items():
    S=part_segments('/home/claude/drumband-oefensite/files/jungle-express/'+f+'.pdf'); assert len(S)==55
    boxes['files/jungle-express/'+f+'.pdf']=[s['box'] for s in S]
json.dump(dict(measures=measures,seq=seq,parts=parts,boxes=boxes),open('/home/claude/drumband-oefensite/score/jungle-express.json','w'),separators=(',',':'))
print(len(seq),'maten gespeeld', sum(measures[i]['len'] for i in seq)*60/108,'s'); print(stats)
