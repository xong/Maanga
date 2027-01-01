# Erzeugt src/data/words.json (gültige Wörter, nach Länge) und prüft die Lösungswörter aus src/data/vocab.ts.
# Quelle: npm-Paket all-the-german-words (MIT, aus dem deutschen Wiktionary). Aufruf: python3 -I tools/words.py pfad/zu/woerter.json
import json,re,sys
L=set()
for x in json.load(open(sys.argv[1])):
    y=x.lower().replace('ß','ss')
    if re.fullmatch('[a-zäöü]{3,7}',y) and not(len(y)==3 and x.isupper()) and not (x.isupper() and len(x)<6): L.add(y)
o={str(n):''.join(sorted(x for x in L if len(x)==n)) for n in range(4,8)}
json.dump(o,open('src/data/words.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
v=open('src/data/vocab.ts',encoding='utf8').read()
for w in sorted(set(re.findall(r'\b[a-zäöü]{4,7}\b',' '.join(re.findall(r"`([^`]*)`",v))))):
    if w not in L: print('unbekannt:',w)
print({n:len(s)//int(n) for n,s in o.items()})
