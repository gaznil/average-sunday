# Puts the pictures of menu-look and menu-views on sheets: python tools/menu-sheet.py
from PIL import Image
import os
def sheet(names,w,h,cols,out):
    names=[n for n in names if os.path.exists(f'captures/{n}.png')]
    if not names: return
    s=Image.new('RGB',(w*cols,h*((len(names)+cols-1)//cols)))
    for i,n in enumerate(names): s.paste(Image.open(f'captures/{n}.png').convert('RGB').resize((w,h),Image.LANCZOS),(i%cols*w,i//cols*h))
    s.save(f'captures/{out}.jpg',quality=90)
sheet([f'hill-{k}{x}' for k in ['sunny','evening','rain'] for x in ['','-front']],960,540,2,'hill')
sheet(['view-side-'+b for b in ['home','character','top','hair','settings']],844,390,2,'v-side')
sheet(['view-phone-'+b for b in ['home','character','top','hair','settings']],390,844,5,'v-phone')
sheet(['view-desk-friends','view-desk-settings','view-desk-character','view-desk-top','view-laptop-home','view-laptop-hair'],960,540,2,'v-desk')
