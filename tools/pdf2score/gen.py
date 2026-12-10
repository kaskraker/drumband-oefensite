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
parts={v:[] for v in VOICE.values()}; cur={v:'mf' for v in VOICE.values()}; stats={}
for mi,m in enumerate(M):
    P=pages[m['page']]
    tops=sorted(set(round(r.y0,1) for r in P['segs']))
    st=[t for t in tops if m['y0']-1<=t<=m['y1']]
    for k,(name,v) in enumerate(VOICE.items()):
        top=st[k]; D=dyns(P,top,m['x0'],m['x1'])
        notes=sorted([n for n in m['staves'][name]['notes']],key=lambda n:(n['time'],n['x']))
        onsets=sorted(set(n['time'] for n in notes if not n['grace']))
        out=[]
        for n in notes:
            for dx,w in D:
                if dx<=n['x']+4: cur[v]=w
            vel=VEL[cur[v]]; acc=1 if n['acc'] else 0
            if 'marc' in n['acc']: vel+=.14
            elif acc: vel+=.1
            vel=min(1,vel)
            kind='s'
            if n['kind']=='x': kind='r'
            elif v=='bongo': kind='h' if n['dy']<2 else 'l'
            elif v=='tim': kind='h' if n['dy']<5 else ('m' if n['dy']<10 else 'l')
            if n['grace']:
                out.append([round(n['time']-.07,4),round(vel*.55,2),kind,0]); continue
            out.append([round(n['time'],4),round(vel,2),kind,acc])
            if n['trem']:
                nxt=[o for o in onsets if o>n['time']+1e-6]; end=nxt[0] if nxt else 2.0
                step=.125 if n['trem']>=2 else .25; t=n['time']+step
                while t<end-1e-6: out.append([round(t,4),round(vel*.55,2),kind,0]); t+=step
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
