import subprocess, tempfile, pathlib
from PIL import Image, ImageDraw, ImageFont
W,H=720,1280
OUT=pathlib.Path("marketing/2026-12-04")
OUT.mkdir(parents=True,exist_ok=True)
FONT="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
campaigns=[
("pet","Seu pet no WhatsApp","Adote, cuide e acompanhe.",".adotarpet gato Luna","Luna chegou!","Alimente e dê água.",".alimentarpet / .aguapet","Não deixe seu pet passar fome."),
("termo","Você acerta a palavra?","Cinco letras. Seis tentativas.",".termo","T E R M O","Verde: posição certa","Amarelo: letra em outra posição","Desafie os amigos do grupo."),
("aura","Quem tem mais Aura?","Dispute pontos no seu grupo.",".aura","Seu saldo de Aura",".rankaura","Veja o ranking do grupo.","Ative o modo resenha para jogar."),
("moderacao","Chega de spam no grupo","Moderação automática.",".antilink on","Bloqueia links proibidos.",".antiflood on","Combate o excesso de mensagens.","Links de figurinha válidos são permitidos."),
("corte","Figurinha com som","Escolha o trecho do vídeo.",".figaudio link 25","25s até 35s","TikTok, Instagram e mais","Copie o link e escolha o segundo.","Transforme o melhor trecho em figurinha.")
]
def font(n,bold=False):return ImageFont.truetype(BOLD if bold else FONT,n)
def text(d,s,x,y,n=34,color="#EAF4EC",bold=False):
    f=font(n,bold)
    while d.textlength(s,font=f)>W-96 and n>17:
        n-=1;f=font(n,bold)
    d.text((x,y),s,font=f,fill=color)
def card(item,scene,file):
    slug,title,sub,cmd,reply,cmd2,reply2,close=item
    im=Image.new("RGB",(W,H),"#101816");d=ImageDraw.Draw(im)
    for y in range(H):
        d.line((0,y,W,y),fill=(12+int(y*8/H),22+int(y*8/H),19+int(y*7/H)))
    d.rounded_rectangle((48,90,116,158),radius=19,fill="#B9FF63")
    d.text((67,98),"P",font=font(46,True),fill="#142219")
    text(d,"BOT PANELEIRO",136,101,30,bold=True)
    text(d,"WHATSAPP  /  DEMONSTRAÇÃO",48,210,22,"#9CB5A3",True)
    text(d,title,48,275,48,"#B9FF63",True)
    text(d,sub,48,350,30)
    d.rounded_rectangle((48,445,672,900),radius=32,fill="#1D2B25",outline="#45594D",width=2)
    text(d,"CONVERSA ILUSTRATIVA",76,470,20,"#A3B7A9",True)
    d.rounded_rectangle((100,535,644,620),radius=18,fill="#155B42")
    text(d,cmd,120,555,33,bold=True)
    d.rounded_rectangle((76,648,615,738),radius=18,fill="#33473C")
    text(d,reply,96,670,30)
    if scene>=1:
        text(d,cmd2,76,775,30,"#B9FF63",True)
        text(d,reply2,76,827,25)
    text(d,close,48,960,30,"#EAF4EC",True)
    if scene==2:
        d.rounded_rectangle((48,1040,672,1135),radius=22,fill="#B9FF63")
        text(d,"TESTE O BOT • LINK NA BIO",80,1070,31,"#142219",True)
    else:
        text(d,"Conheça o Paneleiro",48,1070,34,"#B9FF63",True)
    text(d,"site-bot-kappa.vercel.app",48,1180,24,"#A3B7A9")
    im.save(file)
for item in campaigns:
    with tempfile.TemporaryDirectory() as tmp:
        tmp=pathlib.Path(tmp);parts=[]
        for i in range(3):
            png=tmp/f"{i}.png";mp4=tmp/f"{i}.mp4";card(item,i,png)
            subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-loop","1","-i",str(png),"-f","lavfi","-i","anullsrc=r=44100:cl=stereo","-t","5","-vf","scale=720:1280,fade=t=in:st=0:d=0.18","-af","volume=0.08,afade=t=in:st=0:d=0.15,afade=t=out:st=4.7:d=0.3","-c:v","libx264","-threads","2","-preset","ultrafast","-crf","22","-pix_fmt","yuv420p","-r","24","-c:a","aac","-b:a","64k",str(mp4)],check=True)
            parts.append(mp4)
        listing=tmp/"list.txt";listing.write_text("".join(f"file '{p}'\n" for p in parts))
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-f","concat","-safe","0","-i",str(listing),"-c","copy","-movflags","+faststart",str(OUT/(item[0]+".mp4"))],check=True)
