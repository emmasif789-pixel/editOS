import glob; from PIL import Image
out=[]
for f in sorted(glob.glob('/tmp/t/g_*.png')):
    im=Image.open(f).convert('RGB'); r,g,b=im.getpixel((im.width//2,im.height//2))
    out.append('D' if max(r,g,b)<90 else 'R' if r>200 and g<80 else 'G' if g>150 and r<100 else 'Y' if r>200 and g>200 and b<100 else '~')
print("  colours every 0.25s:", ' '.join(out), "| green frames:", out.count('G'))
