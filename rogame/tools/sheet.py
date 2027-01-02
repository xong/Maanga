# Kontaktabzug: python3 -I tools/sheet.py aus.png breite spalten dateien…
import sys
from PIL import Image
out,w,n,fs=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4:]
im=[Image.open(f).convert('RGB') for f in fs]; im=[i.resize((w,round(i.height*w/i.width)),Image.LANCZOS) for i in im]
h=max(i.height for i in im); r=(len(im)+n-1)//n; s=Image.new('RGB',(n*(w+8),r*(h+8)),(120,120,120))
for k,i in enumerate(im): s.paste(i,(k%n*(w+8)+4,k//n*(h+8)+4))
s.save(out)
