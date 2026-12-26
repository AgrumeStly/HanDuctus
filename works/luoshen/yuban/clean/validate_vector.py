"""Independent cross-check of evenodd SVG against supersampled raster using librsvg/cairo."""
import ctypes as c, json, pathlib, numpy as np
from PIL import Image
P=pathlib.Path(__file__).resolve().parent
P=P/'package' if (P/'package').is_dir() else P
C=c.CDLL('libcairo.so.2');R=c.CDLL('librsvg-2.so.2');G=c.CDLL('libgobject-2.0.so.0')
def fn(lib,n,args,ret):
 f=getattr(lib,n);f.argtypes=args;f.restype=ret;return f
VP=c.c_void_p; I=c.c_int; D=c.c_double
create=fn(C,'cairo_image_surface_create',[I,I,I],VP)
context=fn(C,'cairo_create',[VP],VP)
flush=fn(C,'cairo_surface_flush',[VP],None)
data=fn(C,'cairo_image_surface_get_data',[VP],c.POINTER(c.c_uint8))
stride=fn(C,'cairo_image_surface_get_stride',[VP],I)
delctx=fn(C,'cairo_destroy',[VP],None);delsurf=fn(C,'cairo_surface_destroy',[VP],None)
new=fn(R,'rsvg_handle_new_from_data',[c.c_char_p,c.c_size_t,VP],VP)
class Rect(c.Structure): _fields_=[('x',D),('y',D),('width',D),('height',D)]
render=fn(R,'rsvg_handle_render_document',[VP,VP,c.POINTER(Rect),VP],I)
unref=fn(G,'g_object_unref',[VP],None)
results=[]
for k,g in json.loads((P/'glyphs.json').read_text())['glyphs'].items():
 if not g['d']:continue
 x,y,w,h=g['box']; b=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{x} {y} {w} {h}"><path fill="black" fill-rule="evenodd" d="{g["d"]}"/></svg>'.encode()
 handle=new(b,len(b),None);assert handle,k
 sf=create(0,w,h);cr=context(sf); assert render(handle,cr,c.byref(Rect(0,0,w,h)),None),k
 flush(sf); arr=np.ctypeslib.as_array(data(sf),shape=(h*stride(sf),)).reshape(h,-1)[:,:w*4].reshape(h,w,4).copy()
 assert not arr[:,:,:3].any(),k
 ref=np.array(Image.open(P/'glyphs'/f'{k}.png').getchannel('A'))
 a=arr[:,:,3];v=a>=128;rw=ref>=128
 iou=(v&rw).sum()/(v|rw).sum()
 results.append({'id':k,'iou':float(iou),'meanAbsAlphaError':float(np.mean(abs(a.astype(float)-ref)))})
 delctx(cr);delsurf(sf);unref(handle)
results.sort(key=lambda v:v['iou'])
assert len(results)==243
print('independent SVG raster ',len(results),'min',results[:3],'median',results[len(results)//2])
assert all(r['iou']>=.95 for r in results),results[:5]
(P/'vector-validation.json').write_text(json.dumps({'renderer':'librsvg/cairo','count':len(results),'minIoU':results[0]['iou'],'medianIoU':results[len(results)//2]['iou'],'results':results},indent=1))
