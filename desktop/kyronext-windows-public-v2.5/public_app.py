"""KYRONEXT By Manix - Windows desktop edition."""
import sys, os, re, unicodedata, json, threading, queue, pathlib, urllib.request, subprocess, shutil, tempfile
import tkinter as tk
from tkinter import ttk, messagebox, filedialog
import agent_voice
import winsound
import wave
import hardware_probe as hardware
import webbrowser
import ollama_setup as official_setup
import time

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

def ollama_reply(text,model,history,device="auto"):
    if model not in hardware.MODELS or model not in hardware.local_models():
        return "Modele local non installe ou Ollama non disponible. Utilise Materiel puis Telecharger Qwen. Les commandes Windows restent utilisables."
    body={"model":model,"messages":[{"role":"system","content":"Tu es KYRONEXT By Manix, assistant local en francais. Reponds brievement. Tu ne peux pas executer de commandes, acceder aux fichiers ou modifier le PC. Donne des conseils textuels seulement."},*history[-4:],{"role":"user","content":text}],"stream":False,"options":{"num_ctx":2048}}
    if device=="cpu": body["options"]["num_gpu"]=0
    elif device=="gpu": body["options"]["num_gpu"]=999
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
    window=tk.Tk(); window.title("KYRONEXT By Manix"); window.geometry("870x690"); window.configure(bg="#10141b")
    style=ttk.Style(window); style.theme_use("clam")
    style.configure("TButton",font=("Segoe UI",11),padding=9,background="#293646",foreground="white")
    brand=tk.Frame(window,bg="#10141b");brand.pack(pady=(12,0))
    title=tk.Label(brand,text="KYRONEXT",font=("Segoe UI",30,"bold"),fg="#ff4352",bg="#10141b");title.pack(side="left",padx=12)
    brain=tk.Canvas(brand,width=120,height=58,bg="#10141b",highlightthickness=0);brain.pack(side="left")
    for points in [(12,30,9,16,24,7,41,10,47,19,49,42,38,52,24,47,18,40,12,30),(57,19,64,10,80,7,98,17,101,31,96,44,80,52,65,47,58,39,57,19)]:
        brain.create_line(*points,fill="#ff4352",width=2,smooth=True)
    for coords in [(20,20,36,14,39,36,24,43),(65,14,87,20,82,43,66,35)]:
        brain.create_line(*coords,fill="#ff4352",width=2)
        for x,y in zip(coords[::2],coords[1::2]):brain.create_oval(x-3,y-3,x+3,y+3,fill="#ff7581",outline="")
    for i in range(6):brain.create_rectangle(12+i*15,54,24+i*15,57,fill="#ff4352" if i<3 else "#51242d",outline="")
    tk.Label(window,text="BY MANIX  |  ASSISTANT LOCAL WINDOWS",fg="#a9b8cb",bg="#10141b",font=("Segoe UI",12)).pack()
    txt=tk.Text(window,bg="#182331",fg="#e3edf8",font=("Segoe UI",12),padx=12,pady=12,wrap="word",state="disabled"); txt.pack(fill="both",expand=True,padx=15,pady=12)
    model=tk.StringVar(value="qwen2.5:1.5b"); placement=tk.StringVar(value="Auto"); hw_state={}; prefs={}; first_setup={"shown":False}; voice=tk.BooleanVar(value=True); mode=tk.StringVar(value="Windows"); busy=False; events=queue.Queue(); history=[]
    bar=tk.Frame(window,bg="#10141b"); bar.pack(fill="x",padx=15)
    tk.Label(bar,text="Modele Ollama local",fg="#c7d4e5",bg="#10141b").pack(side="left")
    ttk.Combobox(bar,textvariable=model,values=list(hardware.MODELS),width=17,state="readonly").pack(side="left",padx=5)
    ttk.Combobox(bar,textvariable=placement,values=["Auto","CPU","GPU"],width=7,state="readonly").pack(side="left",padx=4)
    ttk.Checkbutton(bar,text="Voix locale",variable=voice).pack(side="right")
    setupbar=tk.Frame(window,bg="#10141b"); setupbar.pack(fill="x",padx=15,pady=4)
    tk.Label(setupbar,text="Moteur vocal",fg="#c7d4e5",bg="#10141b").pack(side="left")
    ttk.Combobox(setupbar,textvariable=mode,state="readonly",values=["Windows","IA CPU","IA CUDA"],width=12).pack(side="left",padx=5)
    def selected_mode(): return {"Windows":"windows","IA CPU":"cpu","IA CUDA":"cuda"}[mode.get()]
    def install_voice():
        selected=selected_mode()
        if selected=="windows": messagebox.showinfo("Voix locale","Choisis IA CPU ou IA CUDA pour installer les modules."); return
        if selected=="cuda":
            data=hw_state.get("data")
            if not data or not hardware.recommend(data)["voice_cuda"]:
                messagebox.showwarning("Voix CUDA","CUDA moderne non verifie ou architecture trop ancienne. Choisis IA CPU. Le mode CUDA n'est pas propose automatiquement.");return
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
    provision=tk.Frame(window,bg="#10141b"); provision.pack(fill="x",padx=15,pady=4)
    prefs_path=ROOT/"setup-preference.json"
    try:
        prefs=json.loads(prefs_path.read_text(encoding="utf-8"))
        if prefs.get("model") in hardware.MODELS:model.set(prefs["model"])
        if prefs.get("placement") in {"Auto","CPU","GPU"}:placement.set(prefs["placement"])
    except (OSError,ValueError,TypeError):prefs={}
    def save_preferences(done=False):
        prefs.update({"model":model.get(),"placement":placement.get(),"setup_done":bool(done or prefs.get("setup_done"))})
        try:prefs_path.write_text(json.dumps(prefs),encoding="utf-8")
        except OSError:pass
    def refresh_hardware():
        def worker():
            try: events.put(("hardware",hardware.detect()))
            except Exception as e: events.put(("note","Detection materielle incomplete : "+str(e)))
        threading.Thread(target=worker,daemon=True).start()
    download_state={"active":False,"verified":None}
    setup_download_dir=ROOT/"downloads"
    installer_manifest=setup_download_dir/"verified-installer.json"
    try:download_state["verified"]=json.loads(installer_manifest.read_text(encoding="utf-8"))
    except (OSError,ValueError,TypeError):pass
    progress_var=tk.DoubleVar(value=0)
    progress_text=tk.StringVar(value="")
    progress_row=tk.Frame(window,bg="#10141b");progress_row.pack(fill="x",padx=15)
    download_bar=ttk.Progressbar(progress_row,mode="determinate",variable=progress_var,length=110)
    download_label=tk.Label(progress_row,textvariable=progress_text,fg="#a9b8cb",bg="#10141b")
    download_label.pack(side="left",fill="x",expand=True)
    def fallback_browser():
        if messagebox.askyesno("Page officielle","Ouvrir la page officielle de telechargement Ollama dans le navigateur ?"):
            webbrowser.open(official_setup.BROWSER_URL)
    def install_ollama():
        if download_state["active"]:messagebox.showinfo("Ollama","Une installation est deja en cours.");return
        if hardware.ollama_ready() or hardware.ollama_binary() is not None:
            messagebox.showinfo("Ollama","Ollama est deja detecte. Choisis Telecharger Qwen ou Verifier.");return
        data=hw_state.get("data")
        if data and not data["os"]["ollama_supported"]:
            messagebox.showwarning("Compatibilite","Ollama exige Windows 10 22H2 ou Windows 11 x64.");return
        if data and (data["home_disk"]["free_gib"] is None or data["home_disk"]["free_gib"]<4):
            messagebox.showwarning("Espace disque","Ollama demande au moins 4 Go pour l'application. Le volume utilisateur manque de place. Choisis un autre emplacement via la page officielle.");fallback_browser();return
        previous=download_state.get("verified")
        if isinstance(previous,dict) and official_setup.verified_for_launch(previous,setup_download_dir):
            if messagebox.askyesno("Installateur deja telecharge","Reutiliser l'installateur officiel signe deja disponible ?"):
                download_state["active"]=True;launch_verified(previous);return
        if not messagebox.askyesno("Telecharger Ollama","Telecharger automatiquement l'installateur Windows officiel depuis ollama.com ? La taille reelle sera affichee. Internet requis pour ce telechargement. Windows verifiera la signature de l'editeur Ollama Inc. Aucun lancement avant une seconde confirmation."):
            return
        download_state["active"]=True;progress_var.set(0);progress_text.set("Connexion au fournisseur officiel...");download_bar.pack(side="left",padx=4)
        def worker():
            try:
                info=official_setup.download(setup_download_dir,lambda done,total:events.put(("download_progress",(done,total))))
                events.put(("installer_downloaded",info))
            except Exception as e:events.put(("installer_error",str(e)))
        threading.Thread(target=worker,daemon=True).start()
    def launch_verified(info):
        if not messagebox.askyesno("Installateur Ollama signe","Signature Windows valide : Ollama Inc.\nTaille : "+str(round(info["bytes"]/1024**2,1))+" Mio\nSHA-256 : "+info["sha256"]+"\n\nLancer l'installateur officiel en mode normal ? Confirme toi-meme les demandes de Windows."):
            download_state["active"]=False;progress_text.set("Installateur signe disponible; lancement annule.");return
        progress_text.set("Verification finale et ouverture de l'installateur officiel...")
        def worker():
            try:
                proc=official_setup.launch(info,setup_download_dir)
                try:code=proc.wait(timeout=900)
                except subprocess.TimeoutExpired:
                    events.put(("installer_pending","L'installateur est encore ouvert. Termine-le puis clique Verifier; aucun processus n'a ete arrete."));return
                ready=False
                for _ in range(60):
                    if hardware.ollama_ready():ready=True;break
                    if code!=0 and hardware.ollama_binary() is None:break
                    time.sleep(2)
                if ready:events.put(("ollama_installed",True))
                elif hardware.ollama_binary() is not None:events.put(("ollama_installed",False))
                else:events.put(("installer_error","Installation non confirmee; verifie les messages de Windows."))
            except Exception as e:events.put(("installer_error",str(e)))
        threading.Thread(target=worker,daemon=True).start()
    def pull_model():
        bin=hardware.ollama_binary()
        selected=model.get()
        if selected not in hardware.MODELS:return
        if selected in hardware.local_models():
            save_preferences(True)
            messagebox.showinfo("Modele local","Ce modele est deja installe. Tu peux discuter hors ligne.");return
        if bin is None and not hardware.ollama_ready():messagebox.showinfo("Ollama absent","Installe Ollama via le bouton officiel, puis relance/actualise.");return
        data=hw_state.get("data")
        if not data or not data["os"]["ollama_supported"]:messagebox.showinfo("Materiel","Actualise la detection avant le telechargement.");return
        if not hardware.compatible_model(data,selected,placement.get()):
            messagebox.showwarning("Memoire insuffisante","Ce modele ne tient pas de facon prudente dans la memoire disponible du mode choisi. Choisis un modele plus petit ou actualise le materiel.");return
        # Recheck free model storage at the moment of explicit consent.
        disk=hardware.disk_info(os.environ.get("OLLAMA_MODELS",str(pathlib.Path.home()/".ollama"/"models")))
        if disk["free_gib"] is None or disk["free_gib"]<hardware.required_disk(selected):
            messagebox.showwarning("Espace modele","Pas assez d'espace libre sur le volume modele detecte.");return
        if not messagebox.askyesno("Telecharger le modele local",f"Telecharger {selected} depuis le catalogue officiel Ollama ? Environ {hardware.MODELS[selected]} Go. Aucun compte ni modele cloud. Le modele restera sur ton PC."):
            return
        def worker():
            try:
                if bin is not None:
                    proc=subprocess.Popen([str(bin),"pull",selected],creationflags=subprocess.CREATE_NEW_CONSOLE)
                    code=proc.wait()
                else:
                    code=0 if hardware.pull_local_api(selected) else 1
                ok=code==0 and selected in hardware.local_models()
                events.put(("provisioned",selected) if ok else ("note","Telechargement non confirme; verifie la fenetre Ollama."))
            except OSError as e:events.put(("note","Telechargement indisponible : "+str(e)))
        threading.Thread(target=worker,daemon=True).start()
    ttk.Button(provision,text="Materiel / conseil",command=refresh_hardware).pack(side="left",padx=3)
    ttk.Button(provision,text="Installer Ollama",command=install_ollama).pack(side="left",padx=3)
    ttk.Button(provision,text="Site officiel",command=fallback_browser).pack(side="left",padx=3)
    ttk.Button(provision,text="Telecharger Qwen",command=pull_model).pack(side="left",padx=3)
    def guided_setup():
        data=hw_state.get("data")
        if not data:messagebox.showinfo("Configuration","La detection n'est pas encore terminee.");return
        rec=hardware.recommend(data)
        if not rec["model"]:messagebox.showwarning("Configuration",rec["reason"]);return
        chooser=tk.Toplevel(window);chooser.title("Choisir le moteur local");chooser.configure(bg="#182331");chooser.geometry("560x260");chooser.transient(window);chooser.grab_set()
        tk.Label(chooser,text="1. Choisir le mode de calcul",fg="#ff4352",bg="#182331",font=("Segoe UI",18,"bold")).pack(pady=12)
        tk.Label(chooser,text=rec["reason"],wraplength=510,justify="left",fg="#e3edf8",bg="#182331").pack(padx=16)
        modes=tk.Frame(chooser,bg="#182331");modes.pack(pady=15)
        def selected_mode(mode):
            model.set(rec["model"])
            if mode=="CPU":
                # Conservative downgrade if memory cannot fit the GPU-oriented recommendation.
                while not hardware.compatible_model(data,model.get(),"CPU"):
                    choices=list(hardware.MODELS); idx=choices.index(model.get())
                    if idx==0:messagebox.showwarning("RAM","Memoire insuffisante pour un modele local.",parent=chooser);return
                    model.set(choices[idx-1])
            if not hardware.compatible_model(data,model.get(),mode):
                messagebox.showwarning("Memoire","Ce mode n'est pas confirme par les mesures disponibles.",parent=chooser);return
            placement.set(mode);save_preferences(False);chooser.destroy()
            if hardware.ollama_binary() is None and not hardware.ollama_ready():install_ollama()
            else:pull_model()
        ttk.Button(modes,text="Auto (conseille)",command=lambda:selected_mode("Auto")).pack(side="left",padx=5)
        ttk.Button(modes,text="CPU",command=lambda:selected_mode("CPU")).pack(side="left",padx=5)
        gpu_button=ttk.Button(modes,text="GPU (test)",command=lambda:selected_mode("GPU"))
        if not hardware.compatible_model(data,rec["model"],"GPU"):gpu_button.state(["disabled"])
        gpu_button.pack(side="left",padx=5)
        tk.Label(chooser,text="2. Installer Ollama si necessaire. 3. Confirmer le telechargement Qwen.",fg="#a9b8cb",bg="#182331").pack(pady=8)
    def verify_local():
        log("Systeme","Modeles Qwen locaux : "+(", ".join(sorted(hardware.local_models())) or "aucun confirme"))
        log("Systeme",hardware.loaded_backend(model.get()))
    ttk.Button(provision,text="Verifier",command=verify_local).pack(side="left",padx=3)
    ttk.Button(provision,text="Config. guidee",command=guided_setup).pack(side="left",padx=3)
    social=tk.Frame(window,bg="#10141b");social.pack(fill="x",padx=15,pady=3)
    tk.Label(social,text="BY MANIX  |  KITT FRANCO-BELGE",fg="#a9b8cb",bg="#10141b",font=("Segoe UI",10,"bold")).pack(side="left")
    def open_site(url,caption):
        if messagebox.askyesno(caption,"Ouvrir cette page officielle dans le navigateur ?\n"+url):webbrowser.open(url)
    ttk.Button(social,text="Soutenir Manix (don facultatif)",command=lambda:open_site("https://kitt-franco-belge.be/","Soutenir Manix")).pack(side="right",padx=3)
    ttk.Button(social,text="KITT Franco-Belge / reseaux",command=lambda:open_site("https://kitt-franco-belge.be/liens/","Liens officiels")).pack(side="right",padx=3)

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
            data=hw_state.get("data")
            if placement.get()=="GPU" and (not data or not hardware.compatible_model(data,selected,"GPU")):
                busy=False;answer("GPU insuffisant ou non verifie. Choisis Auto ou CPU.");return
            device={"CPU":"cpu","GPU":"gpu"}.get(placement.get(),"auto")
            threading.Thread(target=lambda: events.put(("answer",ollama_reply(text,selected,history,device))),daemon=True).start()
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
                elif k=="hardware":
                    hw_state["data"]=v
                    recommendation=hardware.recommend(v)
                    if recommendation["model"] and prefs.get("model") not in hardware.MODELS:model.set(recommendation["model"])
                    if prefs.get("placement") not in {"Auto","CPU","GPU"}:placement.set("CPU" if recommendation["device"]=="CPU conseille" else "Auto")
                    log("Materiel",hardware.summary(v))
                    if not first_setup["shown"] and not prefs.get("setup_done") and recommendation["model"]:
                        first_setup["shown"]=True
                        window.after(100,guided_setup)
                elif k=="provisioned":
                    model.set(v);save_preferences(True);log("Systeme","Modele local confirme : "+v+". Demarre la conversation; aucun Internet requis par KYRONEXT.")
                elif k=="download_progress":
                    done,total=v
                    progress_var.set(round(done*100/total,1) if total else 0)
                    progress_text.set(f"Ollama : {done/1024**2:.1f} Mio"+(f" / {total/1024**2:.1f} Mio" if total else " (taille totale non communiquee)"))
                elif k=="installer_downloaded":
                    download_state["verified"]=v
                    try:installer_manifest.write_text(json.dumps(v),encoding="utf-8")
                    except OSError:pass
                    progress_var.set(100);progress_text.set("Installateur telecharge et signature verifiee.");launch_verified(v)
                elif k=="installer_error":
                    download_state["active"]=False;download_bar.pack_forget();progress_text.set("Installation non confirmee.")
                    log("Systeme","Ollama : "+v);fallback_browser()
                elif k=="installer_pending":
                    download_state["active"]=False;download_bar.pack_forget();progress_text.set(v)
                elif k=="ollama_installed":
                    download_state["active"]=False;download_bar.pack_forget()
                    if v:
                        progress_text.set("Ollama local pret. Choisis le modele.")
                        pull_model()
                    else:progress_text.set("Ollama installe mais moteur local non detecte. Ouvre Ollama puis Verifier.")
                else: log("Systeme",v)
        except queue.Empty: pass
        window.after(100,tick)
    ttk.Button(controls,text="Envoyer",command=send).pack(side="left",padx=5)
    ttk.Button(controls,text="Parler",command=listen).pack(side="left")
    entry.bind("<Return>",lambda _:send()); log("Systeme","Bonjour. Ecris ou clique sur Parler. Le microphone ne s'active jamais au demarrage.")
    tick(); refresh_hardware(); window.mainloop()

if __name__=="__main__":
    if "--selftest" in sys.argv: sys.exit(selftest())
    run()
