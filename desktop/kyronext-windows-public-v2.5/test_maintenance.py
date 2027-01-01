
from pathlib import Path
import subprocess,hashlib,os,uuid,json
root=Path(__file__).parent;old=root.parent/'KYRONEXT-Public-Release-v2.4'
sandbox=root/("KYRONEXT-Test-"+uuid.uuid4().hex[:8]);sandbox.mkdir()
(sandbox/'SYNTHETIC-ONLY.txt').write_bytes(b"KYRONEXT SYNTHETIC TEST\n")
fixture=sandbox/'KYRONEXT-Public-V2.4'
v4=old/'Setup-KYRONEXT-By-Manix-V2.4.exe';v5=root/'Setup-KYRONEXT-By-Manix-V2.5.exe'
def run(exe,*args,expected=0):
 r=subprocess.run([str(exe),*[str(x) for x in args]],capture_output=True,timeout=90)
 assert r.returncode==expected,(args,r.returncode,r.stdout[-500:],r.stderr[-500:])
 return r
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
run(v4,'--extract-test',fixture)
(fixture/'setup-preference.json').write_text('{"model":"qwen2.5:1.5b","placement":"CPU"}')
(fixture/'neural'/'models').mkdir(parents=True)
(fixture/'neural'/'models'/'synthetic.bin').write_bytes(b"synthetic-local-model")
(fixture/'downloads').mkdir();(fixture/'downloads'/'test.txt').write_text("synthetic-download")
external=sandbox/'external-Ollama-model';external.mkdir();(external/'external.bin').write_bytes(b"external model stays")
def preserve():
 assert (fixture/'setup-preference.json').read_text()=='{"model":"qwen2.5:1.5b","placement":"CPU"}'
 assert (fixture/'neural'/'models'/'synthetic.bin').read_bytes()==b"synthetic-local-model"
 assert (fixture/'downloads'/'test.txt').read_text()=="synthetic-download"
 assert (external/'external.bin').read_bytes()==b"external model stays"
oldapp=sha(fixture/'app'/'public_app.py');oldlauncher=sha(fixture/'KYRONEXT.exe')
preview=root/'installer-previews';run(v5,'--ui-test',preview,fixture)
imgs=[preview/(x+'.png') for x in ['welcome','license','destination','progress','completion']]
assert len({sha(f) for f in imgs})==5 and all(f.stat().st_size>10000 for f in imgs)
print("PASS five screens + welcome/license checkbox clicks; real V2.4 selected")
run(v5,'--upgrade-test-fail',fixture,expected=3)
assert sha(fixture/'app'/'public_app.py')==oldapp and sha(fixture/'KYRONEXT.exe')==oldlauncher
assert not (fixture/'KYRONEXT-INSTALL.txt').exists();preserve()
print("PASS mid-transaction failure and rollback to V2.4")
run(v5,'--upgrade-test',fixture)
assert (fixture/'KYRONEXT-INSTALL.txt').read_text().startswith("KYRONEXT-PUBLIC-INSTALL\nversion=2.5")
assert sha(fixture/'app'/'public_app.py')==sha(root/'portable'/'app'/'public_app.py');preserve()
backups=list(sandbox.glob('KYRONEXT-Public-V2.4.backup-*'))
assert any((b/'app'/'public_app.py').is_file() and sha(b/'app'/'public_app.py')==oldapp for b in backups)
print("PASS V2.4 -> V2.5 upgrade; config, neural, downloads, external model unchanged")
run(v5,'--upgrade-test',fixture);preserve()
print("PASS V2.5 repair")
run(v5,'--uninstall-test',fixture,'keep')
assert not (fixture/'KYRONEXT.exe').exists() and not (fixture/'app').exists() and (fixture/'KYRONEXT-DATA-ONLY.txt').is_file();preserve()
print("PASS uninstall app only, data retained")
run(v5,'--upgrade-test',fixture);preserve()
print("PASS reinstall data-only public folder")
before=set(sandbox.glob('KYRONEXT-Public-V2.4.backup-*'))
run(v5,'--uninstall-test',fixture,'all')
after=set(sandbox.glob('KYRONEXT-Public-V2.4.backup-*'));new=list(after-before);assert len(new)==1
backup=new[0];assert not fixture.exists() and (backup/'neural'/'models'/'synthetic.bin').read_bytes()==b"synthetic-local-model"
assert (external/'external.bin').read_bytes()==b"external model stays"
print("PASS full uninstall moved to recoverable backup, external preserved")
run(v5,'--purge-test',fixture,backup)
assert not backup.exists() and external.is_dir()
print("PASS explicit test purge only of selected backup")
private=sandbox/'KyronexTools';private.mkdir();(private/'marker.txt').write_text("not public")
run(v5,'--upgrade-test',private,expected=1);assert (private/'marker.txt').read_text()=="not public"
unknown=sandbox/'KYRONEXT-Public-V2.5';unknown.mkdir();(unknown/'marker.txt').write_text("unrecognized")
run(v5,'--upgrade-test',unknown,expected=1);run(v5,'--extract-test',unknown,expected=1);assert (unknown/'marker.txt').read_text()=="unrecognized"
print("PASS private-name and unknown-folder refusal, no overwrite")
link=sandbox/'KYRONEXT-Public-V2.3'
try:os.symlink(external,link,target_is_directory=True)
except OSError:
 ps=Path(os.environ['SystemRoot'])/'System32/WindowsPowerShell/v1.0/powershell.exe'
 rr=subprocess.run([str(ps),'-NoProfile','-NonInteractive','-Command','New-Item -ItemType Junction -Path $env:KYRONEXT_TEST_LINK -Target $env:KYRONEXT_TEST_TARGET | Out-Null'],env={**os.environ,'KYRONEXT_TEST_LINK':str(link),'KYRONEXT_TEST_TARGET':str(external)},capture_output=True)
 assert rr.returncode==0,(rr.stdout,rr.stderr)
run(v5,'--upgrade-test',link,expected=1)
assert (external/'external.bin').read_bytes()==b"external model stays"
print("PASS reparse/junction refusal without touching target")
(root/'MAINTENANCE-TEST-RESULT.json').write_text(json.dumps({"sandbox":str(sandbox),"tests":["wizard clicks and 5 renders","V2.4 upgrade","mid-transaction rollback","repair","uninstall keep","reinstall data-only","uninstall all recoverable","explicit purge","private and unknown refusal","junction refusal"],"status":"PASS"},indent=2))
