"""KYRONEXT By Manix - Windows desktop edition."""
import sys, os, re, unicodedata, json, threading, queue, pathlib, urllib.request, subprocess, shutil, tempfile
import tkinter as tk
from tkinter import ttk, messagebox, filedialog
import agent_voice
import winsound
import wave

def normalize(s):
    return " ".join(re.sub(r"[^a-z0-9 ]"," ",unicodedata.normalize("NFKD",s.lower()).encode("ascii","ignore").decode()).split())

def route(text):
    s=normalize(text)
    if not s or re.search(r"\b(?:ne pas|n ouvre pas|ne lance pas|ne demarre pas|n imprime pas|peux tu ne pas|sans ouvrir|pas besoin)\b",s): return ("chat",text)
    s=re.sub(r"^(?:kyronext )?(?:s il te plait )?(?:peux tu |pourrais tu |veux tu )?","",s)
    s=re.sub(r" (?:s il te plait|merci)$","",s)
    if re.fullmatch(r"(?:ouvre|ouvrir|lance|lancer|demarre|demarrer|affiche|afficher|execute|executer) (?:moi )?(?:la |le |l )?(?:calculatrice|calc)",s): return ("fixed","calc.exe")
    if re.fullmatch(r"(?:ouvre|ouvrir|lance|lancer|demarre|demarrer|affiche|afficher|execute|executer) (?:moi )?(?:le |la |l )?(?:bloc notes|notepad)",s): return ("fixed","notepad.exe")
    if re.fullmatch(r"(?:ouvre|ouvrir|lance|lancer|affiche|afficher) (?:moi )?(?:l )?(?:explorateur|explorateur de fichiers)",s): return ("fixed","explorer.exe")
    if re.match(r"^(?:imprime|imprimer|lance l impression|lance une impression)(?: |$)",s): return ("print","")
    found=re.fullmatch(r"(?:ouvre|ouvrir|lance|lancer|demarre|demarrer) (?:moi )?(?:le jeu |l application |le logiciel |le programme )?(.{2,80})",s)
    if found:
        name=found.group(1)
        if re.search(r"\b(?:powershell|cmd|terminal|registre|regedit|gestionnaire|admin|administrateur|script|installer|installe|supprime|format|shutdown|arrete|securite|antivirus|defender|controle|http|www|exe|bat|ps1)\b",name): return ("blocked","")
        return ("app",name)
    return ("chat",text)

def ollama_reply(text,model,history):
    body={"model":model,"messages":[{"role":"system","content":"Tu es KYRONEXT By Manix, assistant local en francais. Reponds brievement. Tu ne peux pas executer de commandes, acceder aux fichiers ou modifier le PC. Donne des conseils textuels seulement."},*history[-4:],{"role":"user","content":text}],"stream":False,"options":{"num_ctx":2048}}
    req=urllib.request.Request("http://127.0.0.1:11434/api/chat",data=json.dumps(body).encode(),headers={"Content-Type":"application/json"})
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(req,timeout=90) as response:
            result=json.load(response)["message"]["content"]
        history.extend([{"role":"user","content":text},{"role":"assistant","content":result}]); del history[:-4]
        return result
    except Exception:
        return "Le moteur local Ollama ou le modele est indisponible. Installe Ollama et le modele depuis les liens du guide."

def installed(name):
    dirs=[pathlib.Path(os.environ.get("APPDATA",""))/"Microsoft/Windows/Start Menu/Programs",pathlib.Path(os.environ.get("PROGRAMDATA",""))/"Microsoft/Windows/Start Menu/Programs"]
    matches=[]
    for base in dirs:
        if base.is_dir():
            for entry in base.rglob("*.lnk"):
                if normalize(entry.stem)==name: matches.append(entry)
    return matches

def selftest():
    cases=[("ouvre la calculatrice",("fixed","calc.exe")),("KYRONEXT peux-tu lancer le bloc-notes s'il te plaît",("fixed","notepad.exe")),("affiche l'explorateur de fichiers",("fixed","explorer.exe")),("lance le jeu Minecraft",("app","minecraft")),("imprime ce document",("print","")),("ne lance pas la calculatrice",("chat","ne lance pas la calculatrice")),("lance PowerShell",("blocked","")),("ouvre terminal",("blocked","")),("bonjour",("chat","bonjour"))]
    for inp,out in cases: assert route(inp)==out,(inp,route(inp),out)
    print("PASS",len(cases),"tests de routage; aucun microphone, lancement ou impression.")
    import agent_voice
    print("PASS adaptateur local Windows; interface Tk",tk.TkVersion)
    return 0

ROOT=pathlib.Path(__file__).resolve().parents[1]
def neural_call(action,mode,text="",out=None):
    executable=ROOT/"runtime"/"python.exe"
    args=[str(executable),str(ROOT/"app"/"neural_voice.py"),action,mode]
    if out is not None: args.extend(["--out",str(out)])
    env={**os.environ,"PYTHONUTF8":"1","PYTHONNOUSERSITE":"1"}
    result=subprocess.run(args,input=text,capture_output=True,encoding="utf-8",timeout=120,creationflags=subprocess.CREATE_NO_WINDOW,env=env)
    try: data=json.loads(result.stdout.strip().splitlines()[-1])
    except Exception: raise RuntimeError("Moteur neural indisponible : "+result.stderr[-300:])
    if result.returncode or data.get("error"): raise RuntimeError(data.get("error","Erreur du moteur neural."))
    return data

def run():
    window=tk.Tk(); window.title("KYRONEXT By Manix"); window.geometry("760x570"); window.configure(bg="#10141b")
    style=ttk.Style(window); style.theme_use("clam")
    style.configure("TButton",font=("Segoe UI",11),padding=9,background="#293646",foreground="white")
    title=tk.Label(window,text="KYRONEXT",font=("Segoe UI",30,"bold"),fg="#ff4352",bg="#10141b"); title.pack(pady=(15,0))
    tk.Label(window,text="BY MANIX  |  ASSISTANT LOCAL WINDOWS",fg="#a9b8cb",bg="#10141b",font=("Segoe UI",12)).pack()
    txt=tk.Text(window,bg="#182331",fg="#e3edf8",font=("Segoe UI",12),padx=12,pady=12,wrap="word",state="disabled"); txt.pack(fill="both",expand=True,padx=15,pady=12)
    model=tk.StringVar(value="qwen2.5:3b"); voice=tk.BooleanVar(value=True); mode=tk.StringVar(value="Windows"); busy=False; events=queue.Queue(); history=[]
    bar=tk.Frame(window,bg="#10141b"); bar.pack(fill="x",padx=15)
    tk.Label(bar,text="Modele Ollama local",fg="#c7d4e5",bg="#10141b").pack(side="left")
    ttk.Entry(bar,textvariable=model,width=22).pack(side="left",padx=5)
    ttk.Checkbutton(bar,text="Voix locale",variable=voice).pack(side="right")
    setupbar=tk.Frame(window,bg="#10141b"); setupbar.pack(fill="x",padx=15,pady=4)
    tk.Label(setupbar,text="Moteur vocal",fg="#c7d4e5",bg="#10141b").pack(side="left")
    ttk.Combobox(setupbar,textvariable=mode,state="readonly",values=["Windows","IA CPU","IA CUDA"],width=12).pack(side="left",padx=5)
    def selected_mode(): return {"Windows":"windows","IA CPU":"cpu","IA CUDA":"cuda"}[mode.get()]
    def install_voice():
        selected=selected_mode()
        if selected=="windows": messagebox.showinfo("Voix locale","Choisis IA CPU ou IA CUDA pour installer les modules."); return
        if messagebox.askyesno("Modules locaux","Telecharger volontairement les composants publics Piper/Whisper depuis PyPI et Hugging Face ? Plusieurs centaines de Mo, connexion Internet necessaire uniquement pour installer. Licence Piper GPL et voix SIWIS CC-BY 4.0."):
            subprocess.Popen([str(ROOT/"runtime"/"python.exe"),str(ROOT/"app"/"install_neural.py"),selected],creationflags=subprocess.CREATE_NEW_CONSOLE)
    def diagnose():
        selected=selected_mode()
        if selected=="windows": messagebox.showinfo("Diagnostic","Windows Speech : langue et reconnaissance francaises requises. Mode CPU, pas de GPU."); return
        def worker():
            try: events.put(("note","Diagnostic IA : "+json.dumps(neural_call("diagnostic",selected),ensure_ascii=False)))
            except Exception as e: events.put(("note","Diagnostic echoue : "+str(e)))
        threading.Thread(target=worker,daemon=True).start()
    ttk.Button(setupbar,text="Installer voix IA",command=install_voice).pack(side="left",padx=5)
    ttk.Button(setupbar,text="Diagnostic (sans micro)",command=diagnose).pack(side="left")
    controls=tk.Frame(window,bg="#10141b"); controls.pack(fill="x",padx=15,pady=12)
    entry=ttk.Entry(controls,font=("Segoe UI",13)); entry.pack(side="left",fill="x",expand=True)
    def log(who,text):
        txt.configure(state="normal"); txt.insert("end",who+" : "+text+"\n\n"); txt.configure(state="disabled"); txt.see("end")
    def say(text,selected):
        try:
            if selected=="windows":
                result=agent_voice.windows_speech("speak",text[:1600])
                file=pathlib.Path(result["audio"])
            else:
                file=pathlib.Path(tempfile.mkdtemp(prefix="kyronext-voice-"))/"response.wav"
                neural_call("speak",selected,text[:1600],file)
            try: winsound.PlaySound(str(file),winsound.SND_FILENAME)
            finally: file.unlink(missing_ok=True); file.parent.rmdir()
        except Exception as e: events.put(("note","Synthese indisponible : "+str(e)))
    def answer(text):
        log("KYRONEXT",text)
        if voice.get(): threading.Thread(target=say,args=(text,selected_mode()),daemon=True).start()
    def submit(text):
        nonlocal busy
        if busy or not text.strip(): return
        log("Toi",text); kind,value=route(text)
        if kind=="fixed":
            try: subprocess.Popen([str(pathlib.Path(os.environ["SystemRoot"])/"System32"/value)],shell=False); answer("Application ouverte.")
            except OSError: answer("Impossible de lancer cette application.")
        elif kind=="blocked": answer("Cette action Windows sensible n'est pas prise en charge.")
        elif kind=="app":
            matches=installed(value)
            if len(matches)!=1: answer("Aucun raccourci unique utilise. Ouvre le menu Demarrer pour choisir le jeu ou l'application."); return
            p=matches[0]
            try:
                import win32com.client
                lnk=win32com.client.Dispatch("WScript.Shell").CreateShortcut(str(p))
                target=pathlib.Path(lnk.TargetPath)
                deny={"cmd","powershell","pwsh","wscript","cscript","mshta","rundll32","regedit","mmc","msiexec","schtasks","taskmgr","control","reg","net","netsh"}
                if not target.is_absolute() or not target.is_file() or target.suffix.lower()!=".exe" or target.stem.lower() in deny or lnk.Arguments.strip() or str(target).startswith("\\\\"):
                    answer("Ce raccourci ne peut pas etre lance automatiquement."); return
            except Exception: answer("Impossible de verifier ce raccourci."); return
            if messagebox.askyesno("Confirmer","Ouvrir cette application ?\n"+str(target)):
                try: subprocess.Popen([str(target)],shell=False); answer("Application lancee.")
                except OSError: answer("Impossible de demarrer ce raccourci.")
        elif kind=="print":
            file=filedialog.askopenfilename(title="Choisir le fichier a imprimer",filetypes=[("Documents et images","*.pdf *.txt *.docx *.png *.jpg")])
            if file and pathlib.Path(file).suffix.lower() in {".pdf",".txt",".docx",".png",".jpg"} and messagebox.askyesno("Confirmer l'impression","Envoyer a l'imprimante associee ?\n"+file):
                try: os.startfile(file,"print"); answer("Demande d'impression transmise; verifie l'imprimante.")
                except OSError: answer("Aucun programme d'impression associe a ce fichier.")
        else:
            busy=True
            selected=model.get().strip()
            if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,100}",selected): busy=False; answer("Nom de modele invalide."); return
            threading.Thread(target=lambda: events.put(("answer",ollama_reply(text,selected,history))),daemon=True).start()
    def send():
        value=entry.get(); entry.delete(0,"end"); submit(value)
    def listen():
        nonlocal busy
        if busy: return
        busy=True; selected=selected_mode(); log("Systeme","Microphone actif pour une demande (15 secondes maximum).")
        def w():
            try:
                if selected=="windows":
                    result=agent_voice.windows_speech("listen-mic","")
                    heard=result.get("text","") if result.get("confidence",0)>=.64 else ""
                else:
                    heard=neural_call("listen",selected).get("text","")
                events.put(("heard",heard))
            except Exception as e: events.put(("heard","")); events.put(("note","Reconnaissance indisponible : "+str(e)))
        threading.Thread(target=w,daemon=True).start()
    def tick():
        nonlocal busy
        try:
            while True:
                k,v=events.get_nowait()
                if k=="answer": busy=False; answer(v)
                elif k=="heard": busy=False; submit(v) if v else log("Systeme","Demande non reconnue; verifie le micro et la langue francaise.")
                else: log("Systeme",v)
        except queue.Empty: pass
        window.after(100,tick)
    ttk.Button(controls,text="Envoyer",command=send).pack(side="left",padx=5)
    ttk.Button(controls,text="Parler",command=listen).pack(side="left")
    entry.bind("<Return>",lambda _:send()); log("Systeme","Bonjour. Ecris ou clique sur Parler. Le microphone ne s'active jamais au demarrage.")
    tick(); window.mainloop()

if __name__=="__main__":
    if "--selftest" in sys.argv: sys.exit(selftest())
    run()
