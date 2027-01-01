"""User-initiated installation from official model/package providers."""
from pathlib import Path
import os, sys, subprocess, argparse, json, shutil
ROOT=Path(__file__).resolve().parents[1]
def run(mode):
    base=ROOT/'neural'; base.mkdir(exist_ok=True)
    target=base/mode
    if target.exists():
        raise RuntimeError("Ce dossier existe deja. Conservez-le ou retirez-le manuellement avant de relancer.")
    env={**os.environ,"PYTHONNOUSERSITE":"1","PIP_NO_CACHE_DIR":"1","HF_HOME":str(base/'cache'),"HF_HUB_DISABLE_TELEMETRY":"1"}
    print("Installation volontaire des moteurs et modeles publics. Aucun modele personnel.")
    print("Sources : PyPI, https://huggingface.co/Systran/faster-whisper-tiny, https://huggingface.co/rhasspy/piper-voices")
    print("Piper : GPL-3.0; Whisper : MIT; voix SIWIS : fiche CC-BY 4.0.")
    if input("Acceptez le telechargement (plusieurs centaines de Mo) ? Tapez OUI : ").strip().upper()!="OUI": return
    target.mkdir()
    os.environ.update({"HF_HOME":str(base/"cache"),"HF_HUB_DISABLE_TELEMETRY":"1"})
    subprocess.run([sys.executable,"-m","ensurepip","--upgrade"],env=env,check=True)
    packages=["faster-whisper==1.2.1","ctranslate2==4.9.1","piper-tts==1.8.0","sounddevice==0.5.6","huggingface-hub"]
    subprocess.run([sys.executable,"-m","pip","install","--index-url","https://pypi.org/simple","--no-cache-dir","--only-binary=:all:","--target",str(target),*packages],env=env,check=True)
    if mode=="cuda":
        # Separate provider directory to avoid overwriting the CPU environment.
        gpu=target/'gpu-provider'; gpu.mkdir()
        subprocess.run([sys.executable,"-m","pip","install","--index-url","https://pypi.org/simple","--no-cache-dir","--only-binary=:all:","--target",str(gpu),"onnxruntime-gpu"],env=env,check=True)
    sys.path.insert(0,str(target))
    from huggingface_hub import snapshot_download, hf_hub_download
    models=base/'models'; models.mkdir(exist_ok=True)
    snapshot_download(repo_id="Systran/faster-whisper-tiny",local_dir=str(models/'whisper-tiny'),allow_patterns=["config.json","model.bin","tokenizer.json","vocabulary.txt","preprocessor_config.json","README.md"])
    voice=models/'siwis'; voice.mkdir(exist_ok=True)
    for name in ["fr_FR-siwis-medium.onnx","fr_FR-siwis-medium.onnx.json","MODEL_CARD"]:
        source=hf_hub_download(repo_id="rhasspy/piper-voices",filename="fr/fr_FR/siwis/medium/"+name)
        shutil.copy2(source,voice/name)
    (target/'installed.json').write_text(json.dumps({"mode":mode,"sources":["https://huggingface.co/Systran/faster-whisper-tiny","https://huggingface.co/rhasspy/piper-voices/tree/main/fr/fr_FR/siwis/medium"],"piper":"1.8.0","faster-whisper":"1.2.1"}),encoding="utf-8")
    print("Installation terminee. Dans KYRONEXT, selectionne Voix IA CPU ou CUDA et lance Diagnostic.")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("mode",choices=["cpu","cuda"]); args=p.parse_args()
    try: run(args.mode)
    except Exception as e: print("Installation interrompue :",e); sys.exit(1)
    finally:
        try: input("Entree pour fermer.")
        except EOFError: pass
