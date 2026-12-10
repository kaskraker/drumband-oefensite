import fitz,warnings,json,sys
warnings.filterwarnings('ignore')
PHEADS={0xe12d,0xe13b}; PRESTS={0xe107,0xe109,0xe100,0xe102}
def part_segments(path):
    doc=fitz.open(path); out=[]
    for pi,pg in enumerate(doc):
        W,H=pg.rect.width,pg.rect.height
        G=[(ch[0],ch[2][0],ch[2][1],sp['font'],sp['size']) for sp in pg.get_texttrace() for ch in sp['chars']]
        segs=[d['rect'] for d in pg.get_drawings() if d['type']=='s' and ''.join(i[0] for i in d['items'])=='lllll']
        for top in sorted(set(round(r.y0,1) for r in segs)):
            xs=sorted(set((round(r.x0,1),round(r.x1,1)) for r in segs if abs(r.y0-top)<1))
            ms=[]
            for a,b in xs:
                if ms and (b-a<8 or ms[-1][1]-ms[-1][0]<8): ms[-1]=(ms[-1][0],b)
                else: ms.append((a,b))
            for a,b in ms:
                inn=lambda g: a+1<g[1]<b-1 and top-14<g[2]<top+34
                heads=sum(1 for g in G if g[0] in PHEADS and inn(g))
                rests=sum(1 for g in G if g[0] in PRESTS and inn(g))
                # meermaatsrust: getal boven de balk (MScore-cijfers)
                num=''.join(chr(g[0]-0xe080+48) if 0xe080<=g[0]<=0xe089 else '' for g in sorted([g for g in G if a<g[1]<b and top-22<g[2]<top+2 and 0xe080<=g[0]<=0xe089],key=lambda g:g[1]))
                out.append(dict(page=pi,x0=a,x1=b,top=top,heads=heads,rests=rests,multi=int(num) if num else 0,box=[pi,round(a/W,4),round((top-26)/H,4),round(b/W,4),round((top+38)/H,4)]))
    return out
if __name__=='__main__':
    for s in part_segments(sys.argv[1]): print(s['page'],round(s['x0']),round(s['x1']),s['heads'],s['rests'],s['multi'])
