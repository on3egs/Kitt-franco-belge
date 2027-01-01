"""Optional offline file-to-text and text-to-WAV adapters."""

import argparse
import importlib.util
import json
import os
import subprocess
import tempfile
import wave
from pathlib import Path


def probe():
    return {"faster_whisper": importlib.util.find_spec("faster_whisper") is not None,
            "piper": importlib.util.find_spec("piper") is not None, "microphone": False}


def windows_speech(mode, value, language="fr-FR", cancel=None):
    from contextlib import closing
    if language not in {"fr-FR", "en-US"}:
        raise ValueError("Langue Windows non configurée dans Kyronext.")
    env = {**os.environ, "KYRONEX_SPEECH_LANGUAGE": language}
    if mode == "speak":
        if not 1 <= len(value) <= 1600 or "\0" in value:
            raise ValueError("Texte vocal invalide.")
        target = Path(tempfile.mkdtemp(prefix="kyronext-speech-")) / "response.wav"
        env["KYRONEX_SPEECH_TARGET"] = str(target)
        env["KYRONEX_SPEECH_TEXT"] = value
        body = """
        $speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
        try {
          $voice = $speaker.GetInstalledVoices() | Where-Object {$_.Enabled -and $_.VoiceInfo.Culture.Name -eq $env:KYRONEX_SPEECH_LANGUAGE} | Select-Object -First 1
          if (-not $voice) { throw 'Voix locale absente.' }
          $speaker.SelectVoice($voice.VoiceInfo.Name)
          $speaker.Volume = 75
          $speaker.SetOutputToWaveFile($env:KYRONEX_SPEECH_TARGET)
          $speaker.Speak($env:KYRONEX_SPEECH_TEXT)
        } finally { $speaker.Dispose() }
        """
    elif mode in {"listen", "listen-mic"}:
        if mode == "listen":
            source = Path(value).resolve(strict=True)
            if source.suffix.lower() != ".wav" or source.stat().st_size > 20_000_000:
                raise ValueError("Fichier WAV local, au plus 20 Mo.")
            env["KYRONEX_SPEECH_TARGET"] = str(source)
        env["KYRONEX_SPEECH_INPUT"] = mode
        body = """
        $recognizer = [System.Speech.Recognition.SpeechRecognitionEngine]::new([Globalization.CultureInfo]::GetCultureInfo($env:KYRONEX_SPEECH_LANGUAGE))
        try {
          $recognizer.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
          if ($env:KYRONEX_SPEECH_INPUT -eq 'listen-mic') {
            $recognizer.SetInputToDefaultAudioDevice()
          } else {
            $recognizer.SetInputToWaveFile($env:KYRONEX_SPEECH_TARGET)
          }
          $result = $recognizer.Recognize([TimeSpan]::FromSeconds(15))
          if ($null -eq $result) { @{text=''; confidence=0} | ConvertTo-Json -Compress }
          else { @{text=$result.Text; confidence=$result.Confidence} | ConvertTo-Json -Compress }
        } finally { $recognizer.Dispose() }
        """
    else:
        raise ValueError("Action vocale inconnue.")
    prefix = "$ErrorActionPreference='Stop';[Console]::OutputEncoding=[Text.UTF8Encoding]::new();Add-Type -AssemblyName System.Speech;"
    binary = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    argv = [str(binary), "-NoProfile", "-NonInteractive", "-Command", prefix + body]
    if cancel is None:
        result = subprocess.run(argv, env=env, capture_output=True, timeout=35, encoding="utf8",
                                errors="replace", creationflags=subprocess.CREATE_NO_WINDOW)
    else:
        import time
        deadline = time.monotonic() + 35
        with subprocess.Popen(argv, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                              encoding="utf8", errors="replace",
                              creationflags=subprocess.CREATE_NO_WINDOW) as child:
            while True:
                try:
                    stdout, stderr = child.communicate(timeout=.25)
                    result = subprocess.CompletedProcess(argv, child.returncode, stdout, stderr)
                    break
                except subprocess.TimeoutExpired:
                    if cancel.is_set() or time.monotonic() >= deadline:
                        child.terminate()
                        child.communicate()
                        return {"engine": "Windows Speech", "language": language,
                                "text": "", "confidence": 0, "cancelled": True}
    if result.returncode:
        raise ValueError(result.stderr.strip() or "Moteur Windows Speech indisponible.")
    if mode in {"listen", "listen-mic"}:
        return {"engine": "Windows Speech", "language": language, **json.loads(result.stdout)}
    with closing(wave.open(str(target), "rb")) as audio:
        frames = audio.getnframes()
    if frames <= 0:
        raise ValueError("Synthèse sans échantillon.")
    return {"engine": "Windows Speech", "language": language, "audio": str(target), "frames": frames}


def transcribe(audio, model):
    from faster_whisper import WhisperModel
    if not audio.is_file() or audio.suffix.lower() != ".wav" or audio.stat().st_size > 30_000_000:
        raise ValueError("Enregistrement WAV local, au plus 30 Mo.")
    if not (model / "model.bin").is_file() or not (model / "tokenizer.json").is_file():
        raise ValueError("Modèle CTranslate2 local complet requis.")
    engine = WhisperModel(str(model.resolve()), device="cpu", compute_type="int8",
                          cpu_threads=4, local_files_only=True)
    segments, info = engine.transcribe(str(audio.resolve()), beam_size=2)
    return {"language": info.language, "text": " ".join(segment.text.strip() for segment in segments)}


def speak(text, model, destination):
    from piper import PiperVoice
    if (not model.is_file() or model.suffix.lower() != ".onnx"
            or not Path(str(model) + ".json").is_file()):
        raise ValueError("Voix ONNX locale et fichier JSON associés requis.")
    if not 1 <= len(text) <= 1600 or destination.suffix.lower() != ".wav":
        raise ValueError("Texte et destination WAV invalides.")
    voice = PiperVoice.load(str(model.resolve()), use_cuda=False)
    with destination.open("xb") as output:
        with wave.open(output, "wb") as sound:
            voice.synthesize_wav(text, sound)
    return {"audio": str(destination.resolve()), "bytes": destination.stat().st_size}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser("probe")
    hear = actions.add_parser("transcribe")
    hear.add_argument("audio", type=Path)
    hear.add_argument("model", type=Path)
    say = actions.add_parser("speak")
    say.add_argument("text")
    say.add_argument("model", type=Path)
    say.add_argument("destination", type=Path)
    args = parser.parse_args()
    result = (probe() if args.action == "probe" else
              transcribe(args.audio, args.model) if args.action == "transcribe" else
              speak(args.text, args.model, args.destination))
    print(json.dumps(result))
