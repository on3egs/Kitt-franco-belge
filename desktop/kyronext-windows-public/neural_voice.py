"""Isolated optional voice runtime; microphone opt-in, local model paths."""
import argparse, os, sys, json, subprocess, tempfile, pathlib, wave, queue, time
ROOT=pathlib.Path(__file__).resolve().parents[1]
def configure(mode):
    target=ROOT/'neural'/mode
    if not (target/'installed.json').is_file(): raise RuntimeError("Modules neuronaux non installes.")
    sys.path.insert(0,str(target))
    if mode=="cuda": sys.path.insert(0,str(target/'gpu-provider'))
    return target
def models():
    return ROOT/'neural'/'models'/'whisper-tiny',ROOT/'neural'/'models'/'siwis'/'fr_FR-siwis-medium.onnx'
def recognizer(path,mode):
    from faster_whisper import WhisperModel
    if not (path/'model.bin').is_file(): raise RuntimeError("Modele Whisper absent.")
    return WhisperModel(str(path),device="cuda" if mode=="cuda" else "cpu",compute_type="int8_float32" if mode=="cuda" else "int8",cpu_threads=4,local_files_only=True)
def transcribe(path,model,mode):
    import numpy as np
    # Feed the recognizer normalized mono PCM directly; no FFmpeg/PyAV file decoder involved.
    with wave.open(str(path),"rb") as wav:
        if wav.getsampwidth()!=2: raise ValueError("Format PCM 16 bits attendu.")
        rate=wav.getframerate(); channels=wav.getnchannels()
        samples=np.frombuffer(wav.readframes(wav.getnframes()),dtype="<i2").astype(np.float32)/32768
    if channels>1: samples=samples.reshape((-1,channels)).mean(axis=1)
    if rate!=16000:
        samples=np.interp(np.arange(int(len(samples)*16000/rate))*rate/16000,np.arange(len(samples)),samples).astype(np.float32)
    segments,_=recognizer(model,mode).transcribe(samples,language="fr",beam_size=1,vad_filter=False)
    return " ".join(x.text.strip() for x in segments).strip()
def synthesize(text,voice,out,mode,target=None):
    if not voice.is_file() or not pathlib.Path(str(voice)+".json").is_file(): raise RuntimeError("Voix Piper absente.")
    env={**os.environ,"PYTHONNOUSERSITE":"1"}
    if target is not None:
        env["PYTHONPATH"]=os.pathsep.join(str(x) for x in ([target/'gpu-provider',target] if mode=="cuda" else [target]))
    command=[sys.executable,"-m","piper","-m",str(voice),"-f",str(out)]
    if mode=="cuda": command.append("--cuda")
    subprocess.run(command,input=text+"\n",encoding="utf-8",env=env,capture_output=True,check=True,timeout=60)
    with wave.open(str(out),"rb") as wav:
        if wav.getnframes()<100: raise RuntimeError("Synthese vide.")
def capture(path):
    import numpy as np
    import sounddevice as sd
    q=queue.Queue(); blocks=[]; spoken=False; silent=0
    def callback(indata,frames,t,status): q.put(bytes(indata))
    with sd.RawInputStream(samplerate=16000,channels=1,dtype="int16",blocksize=1600,callback=callback):
        for i in range(150):
            raw=q.get(timeout=3)
            pcm=np.frombuffer(raw,dtype=np.int16).astype(np.float32)
            rms=float(np.sqrt(np.mean(pcm*pcm)))
            if rms>250: spoken=True;silent=0
            elif spoken: silent+=1
            if spoken or i<4: blocks.append(raw)
            if spoken and silent>=9: break
            if not spoken and i>=80: break
    if not spoken: return False
    with wave.open(str(path),"wb") as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000);w.writeframes(b"".join(blocks))
    return True
def diagnostic(mode):
    import ctranslate2, onnxruntime
    stt,voice=models()
    info={"mode":mode,"whisper_model":(stt/'model.bin').is_file(),"piper_model":voice.is_file(),"onnx_providers":onnxruntime.get_available_providers(),"ctranslate2":ctranslate2.__version__}
    if mode=="cuda":
        info["cuda_devices"]=ctranslate2.get_cuda_device_count()
        if info["cuda_devices"]<1 or "CUDAExecutionProvider" not in info["onnx_providers"]: raise RuntimeError("CUDA indisponible : pilote, CUDA 12/cuDNN 9, GPU et fournisseur ONNX a verifier.")
    if not info["whisper_model"] or not info["piper_model"]: raise RuntimeError("Modeles manquants.")
    # Real smoke test, but no microphone or playback.
    with tempfile.TemporaryDirectory(prefix="kyronext-test-") as tmp:
        path=pathlib.Path(tmp)/'test.wav'
        synthesize("Bonjour, ceci est un test local.",voice,path,mode,ROOT/'neural'/mode)
        info["transcription"]=transcribe(path,stt,mode)
        if not info["transcription"]: raise RuntimeError("Le test transcription ne contient aucun texte.")
    return info
def main():
    parser=argparse.ArgumentParser(); parser.add_argument("action",choices=["diagnostic","listen","speak"]);parser.add_argument("mode",choices=["cpu","cuda"]);parser.add_argument("--out")
    args=parser.parse_args();target=configure(args.mode); stt,voice=models()
    if args.action=="diagnostic": return diagnostic(args.mode)
    if args.action=="speak":
        text=sys.stdin.read(1601)
        if not args.out or not text or len(text)>1600: raise ValueError("Texte invalide.")
        synthesize(text,voice,pathlib.Path(args.out),args.mode,target); return {"ok":True}
    with tempfile.TemporaryDirectory(prefix="kyronext-mic-") as tmp:
        path=pathlib.Path(tmp)/"mic.wav"
        return {"text":transcribe(path,stt,args.mode) if capture(path) else ""}
if __name__=="__main__":
    try: print(json.dumps(main(),ensure_ascii=True))
    except Exception as err: print(json.dumps({"error":str(err)},ensure_ascii=True));sys.exit(1)
