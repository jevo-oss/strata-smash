from PIL import Image, ImageDraw, ImageFilter
import math
S=1024
im=Image.new('RGB',(S,S),'#140d09'); d=ImageDraw.Draw(im)
bands=['#3b2a20','#5a3a26','#7a5236','#a0604a','#5b5f66','#3f4e7a','#24527a','#3a2a5e','#6a1f1f']
h=S/len(bands)
for i,c in enumerate(bands):
    y=i*h
    pts=[(x, y+math.sin(x/90+i)*18) for x in range(0,S+40,40)]
    d.polygon(pts+[(S,S),(0,S)],fill=c)
# glow
gl=Image.new('RGBA',(S,S),(0,0,0,0)); g=ImageDraw.Draw(gl)
g.ellipse((200,220,824,844),fill=(255,170,60,140)); gl=gl.filter(ImageFilter.GaussianBlur(90)); im.paste(gl,(0,0),gl)
d=ImageDraw.Draw(im)
# rock block
cx,cy,R=512,560,300
verts=[]
for i in range(9):
    a=i/9*math.tau-math.pi/2; r=R*(0.9+0.1*math.sin(i*2.7))
    verts.append((cx+math.cos(a)*r, cy+math.sin(a)*r*0.92))
d.polygon(verts,fill='#8a5a3b',outline='#2a170c',width=18)
d.polygon([verts[8],verts[0],verts[1],(cx,cy-40)],fill='#a8754f')
d.polygon([verts[3],verts[4],verts[5],(cx+30,cy+60)],fill='#5e3b24')
for (x,y,s,c) in [(420,520,46,'#ffcf4a'),(600,640,38,'#8fe3ff'),(540,460,30,'#ff9a3c'),(380,680,34,'#c38bff'),(660,500,26,'#7dff9a')]:
    d.polygon([(x,y-s),(x+s,y),(x,y+s),(x-s,y)],fill=c,outline='#1b120c',width=6)
# cracks
for pts in [[(512,560),(470,610),(480,680),(430,730)],[(512,560),(580,540),(640,580),(700,560)],[(512,560),(520,470),(470,420)]]:
    d.line(pts,fill='#140a05',width=14,joint='curve')
# pickaxe
def rot(p,a,o):
    x,y=p; return (o[0]+x*math.cos(a)-y*math.sin(a), o[1]+x*math.sin(a)+y*math.cos(a))
o=(700,300); a=math.radians(-35)
handle=[(-22,0),(22,0),(22,430),(-22,430)]
d.polygon([rot(p,a,o) for p in handle],fill='#7a4a28',outline='#2a170c')
head=[]
for t in range(0,41):
    u=t/40; x=-230+460*u; y=40-120*math.sin(u*math.pi)
    head.append((x,y))
for t in range(40,-1,-1):
    u=t/40; x=-230+460*u; y=40-50*math.sin(u*math.pi)
    head.append((x,y))
d.polygon([rot(p,a,o) for p in head],fill='#d8e2ea',outline='#1b120c',width=14)
im.save('/tmp/icon1024.png')
for s in (180,192,512):
    im.resize((s,s),Image.LANCZOS).save(f'icons/icon-{s}.png')
# maskable variant w/ padding
m=Image.new('RGB',(512,512),'#140d09'); m.paste(im.resize((410,410),Image.LANCZOS),(51,51)); m.save('icons/icon-maskable-512.png')
