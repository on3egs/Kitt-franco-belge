
import sys,pathlib,tempfile,io,os
root=pathlib.Path(__file__).parent
sys.path.insert(0,str(root/"portable"/"app"))
import ollama_setup as o,hardware_probe as h
assert o.approved_url(o.URL)
assert o.approved_url("https://github.com/ollama/ollama/releases/latest/download/OllamaSetup.exe")
assert o.approved_url("https://release-assets.githubusercontent.com/github-production-release-asset/a")
for url in ["http://ollama.com/download/OllamaSetup.exe","https://evil.example/OllamaSetup.exe","https://ollama.com.evil.example/download/OllamaSetup.exe","https://github.com/other/ollama/releases/latest/download/OllamaSetup.exe","https://ollama.com:444/download/OllamaSetup.exe","https://u:pass@ollama.com/download/OllamaSetup.exe"]:
 assert not o.approved_url(url),url
assert o.signer_expected("Valid","CN=Ollama Inc., O=Ollama Inc., C=CA")
assert not o.signer_expected("NotSigned","CN=Ollama Inc., O=Ollama Inc.")
assert not o.signer_expected("Valid","CN=Malicious Inc., O=Ollama Inc.")
assert not o.signer_expected("Valid","CN=Ollama Inc. Fake, O=Ollama Inc.")
assert not o.signer_expected("Valid","CN=Ollama Inc., O=Unrelated")
print("PASS HTTPS redirects and publisher checks")
memory=b"MZ"+b"x"*(1024**2-2)
class FakeResponse:
 def __init__(self,data=memory,url=o.URL,declared=None):
  self._data=io.BytesIO(data);self._url=url
  self.headers={"Content-Length":str(len(data) if declared is None else declared)}
 def __enter__(self):return self
 def __exit__(self,*args):pass
 def geturl(self):return self._url
 def read(self,n):return self._data.read(n)
class FakeOpener:
 def __init__(self,resp):self.resp=resp
 def open(self,req,timeout=0):
  assert req.full_url==o.URL
  return self.resp
valid=lambda path:{"valid":True,"status":"Valid","subject":"CN=Ollama Inc., O=Ollama Inc."}
invalid=lambda path:{"valid":False,"status":"NotSigned","subject":""}
with tempfile.TemporaryDirectory(dir=root,prefix="setup-test-") as temp:
 parent=pathlib.Path(temp);progress=[]
 info=o.download(parent,lambda done,total:progress.append((done,total)),opener=FakeOpener(FakeResponse()),verify=valid)
 assert info["bytes"]==len(memory) and progress[0][0]==0 and progress[-1][0]==len(memory)
 assert o.verified_for_launch(info,parent,verify=valid)
 assert not o.authenticode(pathlib.Path(info["path"]))["valid"],"Unsigned synthetic file must fail native trust"
 calls=[]
 o.launch(info,parent,verify=valid,popen=lambda *a,**k:calls.append((a,k)))
 assert calls==[(([info["path"]],),{"shell":False})]
 assert not o.verified_for_launch(info,parent/"outside",verify=valid)
 pathlib.Path(info["path"]).write_bytes(b"tamper")
 assert not o.verified_for_launch(info,parent,verify=valid)
 try:o.launch(info,parent,verify=valid,popen=lambda *a,**k:(_ for _ in ()).throw(AssertionError("unexpected execution")))
 except ValueError:pass
 else:raise AssertionError("tampering not refused")
 for resp,signature in [(FakeResponse(),invalid),(FakeResponse(url="https://evil.example/OllamaSetup.exe"),valid),(FakeResponse(declared=2*1024**2),valid),(FakeResponse(declared=o.MAX_BYTES+1),valid),(FakeResponse(data=b"HTML"+b"x"*1024**2),valid)]:
  before=set(parent.iterdir())
  try:o.download(parent,opener=FakeOpener(resp),verify=signature)
  except ValueError:pass
  else:raise AssertionError("invalid download accepted")
  assert before==set(parent.iterdir()),"invalid file retained"
 print("PASS mocked download/progress, signature refusal, HTTPS refusal, incomplete/oversize/non-EXE refusal, hash tampering, safe typed launch and cleanup")
# Existing signed executable can be read but is never launched.
binary=h.ollama_binary()
if binary:
 sig=o.authenticode(binary)
 assert sig["valid"],sig
 print("PASS existing Ollama executable Authenticode publisher",sig["status"])
else:print("SKIP existing Ollama binary absent (no download attempted)")
