
import sys,pathlib,copy,json,urllib.request
root=pathlib.Path(__file__).parent
sys.path.insert(0,str(root/"portable"/"app"))
import hardware_probe as h,public_app as a
base={"os":{"ollama_supported":True},"cpu":{"logical_cores":8},"ram":{"available_gib":16},"model_disk":{"free_gib":40},"gpus":[]}
def gpu(cc=8.6,free=12,driver="582.78",verified=True):
 return {"source":"nvidia-smi","vram_verified":verified,"compute_capability":cc,"driver":driver,"free_vram_gib":free}
def case(**changes): return {**copy.deepcopy(base),**changes}
cases=[
 (case(),"qwen2.5:1.5b","CPU conseille",False),
 (case(ram={"available_gib":3}),"qwen2.5:0.5b","CPU conseille",False),
 (case(ram={"available_gib":2}),None,"Windows seulement",False),
 (case(gpus=[gpu()]),"qwen2.5:7b","Auto GPU possible",True),
 (case(gpus=[gpu(cc=5.2,free=7.63)]),"qwen2.5:7b","Auto GPU possible",False),
 (case(gpus=[gpu(driver="531.1")]),"qwen2.5:1.5b","CPU conseille",False),
 (case(gpus=[gpu(cc=None)]),"qwen2.5:1.5b","CPU conseille",False),
 (case(gpus=[gpu(verified=False)]),"qwen2.5:1.5b","CPU conseille",False),
 (case(gpus=[gpu(free=4),gpu(free=4)]),"qwen2.5:1.5b","Auto GPU possible",True),
 (case(model_disk={"free_gib":2.4}),"qwen2.5:1.5b","CPU conseille",False),
 (case(os={"ollama_supported":False}),None,"Windows seulement",False),
 (case(model_disk={"free_gib":None}),None,"Windows seulement",False)]
for data,model,device,voice in cases:
 r=h.recommend(data); assert (r["model"],r["device"],r["voice_cuda"])==(model,device,voice),(data,r,model,device,voice)
print("PASS",len(cases),"choix materiels synthetiques")
assert h.parse_nvidia("GeForce GTX TITAN X, 12288, 7813, 5.2, 582.78")[0]["compute_capability"]==5.2
assert h.parse_nvidia("GeForce GTX TITAN X, 12288, 7813, 582.78",False)[0]["compute_capability"] is None
assert not h.compatible_model(case(gpus=[gpu(free=5),gpu(free=5)]),"qwen2.5:7b","GPU")
assert not h.compatible_model(case(gpus=[]),"qwen2.5:1.5b","GPU")
assert "qwen2.5:3b" not in h.MODELS
print("PASS parse GPU, absence CC, VRAM non additionnee et garde GPU")
# No real network, local model API mocked.
h.local_models=lambda:set()
assert "non installe" in a.ollama_reply("bonjour","qwen2.5:1.5b",[])
assert "non installe" in a.ollama_reply("bonjour","some-cloud:cloud",[])
h.local_models=lambda:{"qwen2.5:1.5b"}
seen=[]
class Response:
 def __enter__(self):return self
 def __exit__(self,*args):pass
 def read(self):return b'{"message":{"content":"Bonjour."}}'
class Opener:
 def open(self,request,timeout=0):
  assert request.full_url=="http://127.0.0.1:11434/api/chat"
  seen.append(json.loads(request.data));return Response()
urllib.request.build_opener=lambda *args:Opener()
a.ollama_reply("bonjour","qwen2.5:1.5b",[],"cpu")
a.ollama_reply("bonjour","qwen2.5:1.5b",[],"gpu")
a.ollama_reply("bonjour","qwen2.5:1.5b",[],"auto")
assert seen[0]["options"]["num_gpu"]==0 and seen[1]["options"]["num_gpu"]==999 and "num_gpu" not in seen[2]["options"]
print("PASS 5 verifications local-only/CPU GPU Auto avec API simulee, aucune connexion")

