
import sys,pathlib,threading
sys.path.insert(0,str(pathlib.Path(__file__).parent/"portable"/"app"))
import public_app as a
real=a.tk.Tk
def hidden(*args,**kwargs):
 w=real(*args,**kwargs);w.withdraw()
 def check():
  w.update_idletasks()
  def allwidgets(p):return [x for c in p.winfo_children() for x in [c,*allwidgets(c)]]
  widgets=allwidgets(w)
  assert len(widgets)>=25,len(widgets)
  assert any("Config." in str(getattr(x,"cget",lambda _: "")("text")) for x in widgets if x.winfo_class()=="TButton")
  assert any("Telecharger Qwen" in str(x.cget("text")) for x in widgets if x.winfo_class()=="TButton")
  print("PASS hidden GUI",len(widgets),"widgets, requested width",w.winfo_reqwidth())
  w.destroy()
 w.mainloop=check
 return w
a.tk.Tk=hidden
threading.Thread.start=lambda self:None
a.run()
