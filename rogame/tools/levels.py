# Fasst vorberechnete Level zusammen: python3 -I tools/levels.py ordner
import json,sys,glob
d=sys.argv[1];o=[]
for k,name in (('unblock','PARK'),('sokoban','SOKO')):
    a=[]
    for i in range(4):
        L=[]
        for f in sorted(glob.glob(f'{d}/{k}{i}*.txt')): L+=[x.rstrip('\n') for x in open(f) if x.strip()]
        L=list(dict.fromkeys(L)); 
        if k=='unblock': L.sort(key=lambda x:int(x.split('=')[1]))
        a.append(L); print(k,i,len(L))
    o.append(f'export const {name}: string[][] = '+json.dumps(a,ensure_ascii=False,separators=(',',':'))+';\n')
open('src/data/levels.ts','w').write('/** Vorberechnete Level, erzeugt mit tools/bake.ts und tools/levels.py. Veröffentlichte Reihenfolge nicht ändern. */\n'+''.join(o))
