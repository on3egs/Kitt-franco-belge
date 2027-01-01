"""Local-only Windows hardware detection; no network or elevated permissions."""
import os,sys,platform,ctypes,ctypes.wintypes,shutil,subprocess,json,csv,io,pathlib,urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[1]
GIB=1024**3
MODELS={"qwen2.5:0.5b":0.398,"qwen2.5:1.5b":0.986,"qwen2.5:7b":4.7,"qwen2.5:14b":9.0}
def run(argv,timeout=8):
    try:
        p=subprocess.run([str(x) for x in argv],capture_output=True,encoding="utf-8",errors="replace",timeout=timeout,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),shell=False)
        return p.stdout if p.returncode==0 else ""
    except (OSError,subprocess.TimeoutExpired):return ""
def ram_info():
    class M(ctypes.Structure):
        _fields_=[("length",ctypes.c_ulong),("load",ctypes.c_ulong),("total",ctypes.c_ulonglong),("avail",ctypes.c_ulonglong),("page_total",ctypes.c_ulonglong),("page_avail",ctypes.c_ulonglong),("virt_total",ctypes.c_ulonglong),("virt_avail",ctypes.c_ulonglong),("ext",ctypes.c_ulonglong)]
    m=M();m.length=ctypes.sizeof(M)
    if os.name!="nt" or not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)):return {"total_gib":None,"available_gib":None}
    return {"total_gib":round(m.total/GIB,2),"available_gib":round(m.avail/GIB,2)}
def disk_info(path):
    candidate=pathlib.Path(path).expanduser()
    while not candidate.exists() and candidate.parent!=candidate:candidate=candidate.parent
    try:
        d=shutil.disk_usage(candidate)
        return {"drive":candidate.anchor,"total_gib":round(d.total/GIB,2),"free_gib":round(d.free/GIB,2)}
    except OSError:return {"drive":candidate.anchor,"total_gib":None,"free_gib":None}
def wmi():
    ps=pathlib.Path(os.environ.get("SystemRoot",r"C:\Windows"))/"System32/WindowsPowerShell/v1.0/powershell.exe"
    code="$ErrorActionPreference='SilentlyContinue'; [Console]::OutputEncoding=[Text.UTF8Encoding]::new(); $c=@(Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,NumberOfLogicalProcessors); $g=@(Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion); @{cpu=$c;gpu=$g}|ConvertTo-Json -Compress -Depth 4"
    raw=run([ps,"-NoProfile","-NonInteractive","-Command",code],10)
    try:return json.loads(raw)
    except (ValueError,TypeError):return {}
def number(s):
    try:return float(s)
    except (ValueError,TypeError):return None
def driver_version(s):
    try:
        a,b=str(s).strip().split(".")[:2];return int(a),int(b)
    except (ValueError,TypeError):return None
def parse_nvidia(raw,has_cc=True):
    rows=[]
    for row in csv.reader(io.StringIO(raw)):
        row=[x.strip() for x in row]
        if len(row)!=(5 if has_cc else 4):continue
        total,free=number(row[1]),number(row[2]); cc=number(row[3]) if has_cc else None
        rows.append({"name":row[0],"vram_gib":round(total/1024,2) if total is not None else None,
                     "free_vram_gib":round(free/1024,2) if free is not None else None,"compute_capability":cc,
                     "driver":row[4] if has_cc else row[3],"source":"nvidia-smi","vram_verified":total is not None and free is not None})
    return rows
def nvidia():
    paths=[pathlib.Path(os.environ.get("SystemRoot",r"C:\Windows"))/"System32/nvidia-smi.exe",
           pathlib.Path(os.environ.get("ProgramFiles",r"C:\Program Files"))/"NVIDIA Corporation/NVSMI/nvidia-smi.exe"]
    binary=next((x for x in paths if x.is_file()),None)
    if binary is None:return []
    for fields,cc in [("name,memory.total,memory.free,compute_cap,driver_version",True),("name,memory.total,memory.free,driver_version",False)]:
        result=parse_nvidia(run([binary,"--query-gpu="+fields,"--format=csv,noheader,nounits"]),cc)
        if result:return result
    return []
def detect():
    sysinfo=platform.win32_ver()
    win=sys.getwindowsversion() if os.name=="nt" else None
    hw=wmi() if os.name=="nt" else {}
    cpus=hw.get("cpu",[]) or [];cpus=[cpus] if isinstance(cpus,dict) else cpus
    cpu={"names":[x.get("Name") for x in cpus if x.get("Name")],"physical_cores":sum(x.get("NumberOfCores") or 0 for x in cpus) or None,"logical_cores":os.cpu_count()}
    if not cpu["names"]:cpu["names"]=[platform.processor() or platform.machine()]
    gpus=nvidia()
    fallback=hw.get("gpu",[]) or [];fallback=[fallback] if isinstance(fallback,dict) else fallback
    for data in fallback:
        name=data.get("Name") or "GPU non identifie"
        if any(name.casefold()==x["name"].casefold() for x in gpus):continue
        # Win32_VideoController.AdapterRAM is 32-bit and may wrap; never use its
        # value as a capacity guarantee or a model sizing input.
        raw=data.get("AdapterRAM")
        gpus.append({"name":name,"vram_gib":round(raw/GIB,2) if isinstance(raw,int) and 0<raw<4*GIB else None,
                     "free_vram_gib":None,"compute_capability":None,"driver":data.get("DriverVersion"),"source":"WMI (VRAM indicative seulement)","vram_verified":False})
    models=os.environ.get("OLLAMA_MODELS",str(pathlib.Path.home()/".ollama"/"models"))
    return {"os":{"name":platform.system(),"release":platform.release(),"build":win.build if win else None,"architecture":platform.machine(),"ollama_supported":bool(win and win.build>=19045 and platform.machine().lower() in {"amd64","x86_64"})},
            "cpu":cpu,"ram":ram_info(),"install_disk":disk_info(ROOT),"home_disk":disk_info(pathlib.Path.home()),"model_disk":disk_info(models),"gpus":gpus}
def verified_gpus(h):
    compatible=[]
    for gpu in h.get("gpus",[]):
        cc=gpu.get("compute_capability"); dr=driver_version(gpu.get("driver")); free=gpu.get("free_vram_gib")
        if gpu.get("source")=="nvidia-smi" and gpu.get("vram_verified") and isinstance(cc,(float,int)) and cc>=5 and dr and dr>=(551,61) and isinstance(free,(float,int)):
            compatible.append(gpu)
    return compatible

def compatible_model(h,model,device):
    if model not in MODELS:return False
    ram=h.get("ram",{}).get("available_gib") or 0
    need=MODELS[model]*1.3+1
    gpu=max((x["free_vram_gib"] for x in verified_gpus(h)),default=0)
    if device=="GPU":return gpu>=need and ram>=3
    if device=="CPU":return ram>=need+1
    return (gpu>=need and ram>=3) or ram>=need+1

def recommend(h):
    ram=h.get("ram",{}).get("available_gib"); disk=h.get("model_disk",{}).get("free_gib")
    best=max(verified_gpus(h),key=lambda g:g["free_vram_gib"],default=None)
    # Keep memory headroom for Windows, context and the optional voice modules.
    cpu_ok=ram is not None and ram>=2
    gpu_ok=best is not None and best["free_vram_gib"]>=1.5 and ram is not None and ram>=3
    if not h.get("os",{}).get("ollama_supported"):return {"model":None,"device":"Windows seulement","voice_cuda":False,"reason":"Windows 10 22H2/11 x64 requis par Ollama."}
    if not cpu_ok or disk is None or disk<1.5:return {"model":None,"device":"Windows seulement","voice_cuda":False,"reason":"RAM disponible ou espace disque insuffisant/non verifie. Commandes Windows toujours utilisables."}
    if gpu_ok:
        free=best["free_vram_gib"]
        choice="qwen2.5:7b" if free>=7.5 and ram>=6 else "qwen2.5:1.5b" if free>=2.5 else "qwen2.5:0.5b"
        device="Auto GPU possible"; reason="GPU NVIDIA mesure, pilote et compute capability compatibles selon documentation Ollama; acceleration effective a verifier apres chargement."
    else:
        cores=h.get("cpu",{}).get("logical_cores") or 0
        choice="qwen2.5:1.5b" if ram>=3 and cores>=2 else "qwen2.5:0.5b"
        device="CPU conseille";reason="Pas de GPU NVIDIA verifie avec VRAM libre/pilote compatibles; les autres backends demandent un test reel."
    ordered=list(MODELS)
    while disk<required_disk(choice) or not compatible_model(h,choice,"GPU" if gpu_ok else "CPU"):
        idx=ordered.index(choice)
        if idx==0:return {"model":None,"device":"Windows seulement","voice_cuda":False,"reason":"Espace modele insuffisant, aucun telechargement recommande."}
        choice=ordered[idx-1]
    neural=bool(best and best.get("compute_capability",0)>=7.5 and best.get("free_vram_gib",0)>=3)
    if best and best["compute_capability"]<7.5:reason+=" GPU ancien (Maxwell/Pascal/Volta possible) : CUDA 13 ne compile plus ces architectures; voix CUDA moderne non garantie, voix CPU conseillee."
    return {"model":choice,"device":device,"voice_cuda":neural,"reason":reason,"download_gb":MODELS[choice],"required_disk_gib":required_disk(choice)}
def required_disk(model):
    # Conservative headroom, model sizes from official Ollama catalog.
    return round(MODELS[model]*1.3+1,2)
def ollama_binary():
    paths=[pathlib.Path(os.environ.get("LOCALAPPDATA",""))/"Programs/Ollama/ollama.exe",pathlib.Path(os.environ.get("ProgramFiles",r"C:\Program Files"))/"Ollama/ollama.exe"]
    known=next((p for p in paths if p.is_file()),None)
    if known:return known
    raw=shutil.which("ollama.exe")
    if raw:
        path=pathlib.Path(raw).resolve()
        if path.is_file() and path.name.lower()=="ollama.exe" and not str(path).startswith("\\\\"):
            return path
    return None

def ollama_ready():
    try:
        opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open("http://127.0.0.1:11434/api/version",timeout=2) as res:
            return isinstance(json.load(res).get("version"),str)
    except (OSError,ValueError,TypeError):return False

def pull_local_api(model):
    if model not in MODELS:return False
    req=urllib.request.Request("http://127.0.0.1:11434/api/pull",data=json.dumps({"model":model,"stream":False}).encode(),headers={"Content-Type":"application/json"})
    try:
        opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open(req,timeout=3600) as res:result=json.load(res)
        return result.get("status")=="success"
    except (OSError,ValueError,TypeError):return False

def local_models():
    try:
        opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open("http://127.0.0.1:11434/api/tags",timeout=2) as res:
            data=json.load(res)
        return {x.get("name") for x in data.get("models",[]) if x.get("name") in MODELS}
    except (OSError,ValueError,TypeError):return set()
def loaded_backend(model):
    try:
        opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open("http://127.0.0.1:11434/api/ps",timeout=2) as res:
            data=json.load(res)
        for x in data.get("models",[]):
            if x.get("name")!=model and x.get("model")!=model:continue
            size=x.get("size");vram=x.get("size_vram")
            if isinstance(size,(int,float)) and isinstance(vram,(int,float)) and size>0:
                return f"Modele charge : {round(vram/GIB,2)} Gio VRAM sur {round(size/GIB,2)} Gio rapportes par Ollama (pas un benchmark)."
        return "Modele selectionne non charge; lance une conversation locale avant de verifier."
    except (OSError,ValueError,TypeError):return "Ollama local indisponible."
def summary(h):
    r=recommend(h); o=h["os"];c=h["cpu"];ram=h["ram"];d=h["model_disk"]; ins=h["install_disk"]
    lines=[f"Windows {o['release']} build {o['build']} ({o['architecture']})",
           "CPU : "+", ".join(c["names"])+f", {c['physical_cores'] or '?'} coeurs / {c['logical_cores'] or '?'} threads",
           f"RAM : {ram['available_gib']} Gio libres / {ram['total_gib']} Gio",
           f"Disque installation {ins['drive']} : {ins['free_gib']} Gio libres; disque modeles {d['drive']} : {d['free_gib']} Gio libres"]
    for gpu in h["gpus"]:
        v=f"{gpu['free_vram_gib']} / {gpu['vram_gib']} Gio VRAM" if gpu["vram_verified"] else f"VRAM non verifiee ({gpu['source']})"
        lines.append(f"GPU : {gpu['name']} — {v}; CC {gpu['compute_capability'] or '?'}; pilote {gpu['driver'] or '?'}")
    if not h["gpus"]:lines.append("GPU : non identifie; CPU conseille.")
    lines.append(f"Conseil : {r['model'] or 'aucun modele'} — {r['device']}. "+r["reason"])
    if r["model"]:lines.append(f"Modele : environ {r['download_gb']} Go; espace recommande {r['required_disk_gib']} Gio.")
    lines.append("Voix IA : CUDA candidate (diagnostic obligatoire)." if r["voice_cuda"] else "Voix IA : CPU conseille ou voix Windows.")
    return "\n".join(lines)
if __name__=="__main__":
    h=detect()
    print(summary(h) if "--summary" in sys.argv else json.dumps({"hardware":h,"recommendation":recommend(h)},ensure_ascii=True))
