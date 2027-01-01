"""User-consented official Ollama installer download and publisher validation."""
import ctypes,ctypes.wintypes,pathlib,os,urllib.request,urllib.parse,ssl,subprocess,re,hashlib,time,tempfile,shutil
URL="https://ollama.com/download/OllamaSetup.exe"
BROWSER_URL="https://ollama.com/download/windows"
MAX_BYTES=4*1024**3
MIN_BYTES=1024**2
def approved_url(value):
    try:
        p=urllib.parse.urlsplit(value);host=p.hostname
        if p.scheme!="https" or p.username or p.password or p.port not in (None,443):return False
        if host=="ollama.com":return p.path=="/download/OllamaSetup.exe"
        if host=="github.com":return p.path.startswith("/ollama/ollama/releases/") and p.path.endswith("/OllamaSetup.exe")
        return host in {"release-assets.githubusercontent.com","objects.githubusercontent.com","github-releases.githubusercontent.com"}
    except ValueError:return False
class OfficialRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not approved_url(newurl):raise ValueError("Redirection d'installation non officielle refusee.")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def signer_expected(status,subject):
    if str(status).strip()!="Valid":return False
    return bool(re.search(r"(?:^|,\s*)CN=Ollama Inc\.(?:,|$)",subject,re.I) and re.search(r"(?:^|,\s*)O=Ollama Inc\.(?:,|$)",subject,re.I))
def authenticode(path):
    """Native WinVerifyTrust Authenticode validation, exact signer from verified chain."""
    if os.name!="nt":return {"valid":False,"status":"Windows requis","subject":""}
    w=ctypes.wintypes
    class GUID(ctypes.Structure):
        _fields_=[("Data1",w.DWORD),("Data2",w.WORD),("Data3",w.WORD),("Data4",ctypes.c_ubyte*8)]
    class FILEINFO(ctypes.Structure):
        _fields_=[("cbStruct",w.DWORD),("pcwszFilePath",w.LPCWSTR),("hFile",w.HANDLE),("pgKnownSubject",ctypes.POINTER(GUID))]
    class TRUSTDATA(ctypes.Structure):
        _fields_=[("cbStruct",w.DWORD),("pPolicyCallbackData",ctypes.c_void_p),("pSIPClientData",ctypes.c_void_p),
                  ("dwUIChoice",w.DWORD),("fdwRevocationChecks",w.DWORD),("dwUnionChoice",w.DWORD),
                  ("pFile",ctypes.POINTER(FILEINFO)),("dwStateAction",w.DWORD),("hWVTStateData",w.HANDLE),
                  ("pwszURLReference",w.LPCWSTR),("dwProvFlags",w.DWORD),("dwUIContext",w.DWORD),("pSignatureSettings",ctypes.c_void_p)]
    class PROVIDERCERT(ctypes.Structure):
        _fields_=[("cbStruct",w.DWORD),("pCert",ctypes.c_void_p)]
    try:
        trust=ctypes.WinDLL("wintrust",use_last_error=True)
        crypt=ctypes.WinDLL("crypt32",use_last_error=True)
        verify=trust.WinVerifyTrust;verify.argtypes=[w.HWND,ctypes.POINTER(GUID),ctypes.POINTER(TRUSTDATA)];verify.restype=ctypes.c_long
        provider=trust.WTHelperProvDataFromStateData;provider.argtypes=[w.HANDLE];provider.restype=ctypes.c_void_p
        signer=trust.WTHelperGetProvSignerFromChain;signer.argtypes=[ctypes.c_void_p,w.DWORD,w.BOOL,w.DWORD];signer.restype=ctypes.c_void_p
        cert=trust.WTHelperGetProvCertFromChain;cert.argtypes=[ctypes.c_void_p,w.DWORD];cert.restype=ctypes.POINTER(PROVIDERCERT)
        name=crypt.CertGetNameStringW;name.argtypes=[ctypes.c_void_p,w.DWORD,w.DWORD,ctypes.c_void_p,w.LPWSTR,w.DWORD];name.restype=w.DWORD
        action=GUID(0x00AAC56B,0xCD44,0x11D0,(ctypes.c_ubyte*8)(0x8c,0xc2,0,0xc0,0x4f,0xc2,0x95,0xee))
        f=FILEINFO(ctypes.sizeof(FILEINFO),str(pathlib.Path(path).resolve()),None,None)
        d=TRUSTDATA();d.cbStruct=ctypes.sizeof(TRUSTDATA);d.dwUIChoice=2;d.fdwRevocationChecks=1
        d.dwUnionChoice=1;d.pFile=ctypes.pointer(f);d.dwStateAction=1;d.dwProvFlags=0x80
        status=verify(w.HWND(-1),ctypes.byref(action),ctypes.byref(d))
        try:
            if status!=0:return {"valid":False,"status":"WinVerifyTrust 0x%08X"%(status & 0xffffffff),"subject":""}
            p=provider(d.hWVTStateData);s=signer(p,0,False,0) if p else None;c=cert(s,0) if s else None
            if not c or not c.contents.pCert:return {"valid":False,"status":"Signataire non disponible","subject":""}
            pc=c.contents.pCert
            def attr(oid):
                attr_oid=ctypes.c_char_p(oid.encode("ascii"));param=ctypes.cast(attr_oid,ctypes.c_void_p)
                n=name(pc,3,0,param,None,0)
                if n<=1:return ""
                buf=ctypes.create_unicode_buffer(n);name(pc,3,0,param,buf,n);return buf.value
            cn,org=attr("2.5.4.3"),attr("2.5.4.10")
            subject="CN="+cn+", O="+org
            return {"valid":cn=="Ollama Inc." and org=="Ollama Inc.","status":"Valid","subject":subject}
        finally:
            d.dwStateAction=2;verify(w.HWND(-1),ctypes.byref(action),ctypes.byref(d))
    except (OSError,ValueError,TypeError,AttributeError):return {"valid":False,"status":"Verification native indisponible","subject":""}
def digest(path):
    h=hashlib.sha256()
    with pathlib.Path(path).open("rb") as f:
        for chunk in iter(lambda:f.read(1024**2),b""):h.update(chunk)
    return h.hexdigest()
def download(destination,progress=lambda done,total:None,*,opener=None,verify=authenticode):
    # This function is called only after an affirmative user dialog.
    root=pathlib.Path(destination).resolve();root.mkdir(parents=True,exist_ok=True)
    target=pathlib.Path(tempfile.mkdtemp(prefix="ollama-",dir=root))
    part=target/"OllamaSetup.partial";final=target/"OllamaSetup.exe"
    try:
        if not approved_url(URL):raise ValueError("URL invalide.")
        op=opener or urllib.request.build_opener(OfficialRedirect(),urllib.request.HTTPSHandler(context=ssl.create_default_context()))
        req=urllib.request.Request(URL,headers={"User-Agent":"KYRONEXT-Windows-Setup/2.3","Accept":"application/octet-stream"})
        total=None;done=0;last=0
        with op.open(req,timeout=45) as response:
            if not approved_url(response.geturl()):raise ValueError("Source finale non officielle.")
            raw=response.headers.get("Content-Length")
            if raw:
                try:total=int(raw)
                except ValueError:raise ValueError("Taille de telechargement invalide.")
                if not MIN_BYTES<=total<=MAX_BYTES:raise ValueError("Taille de l'installateur inattendue.")
                if shutil.disk_usage(root).free<total+512*1024**2:raise ValueError("Pas assez de place pour le telechargement.")
            progress(0,total)
            with part.open("xb") as out:
                while True:
                    data=response.read(1024**2)
                    if not data:break
                    done+=len(data)
                    if done>MAX_BYTES or (total is not None and done>total):raise ValueError("Taille maximale depassee.")
                    if shutil.disk_usage(root).free<512*1024**2:raise ValueError("Espace disque de securite insuffisant.")
                    out.write(data)
                    if time.monotonic()-last>.25:progress(done,total);last=time.monotonic()
            if done<MIN_BYTES or (total is not None and done!=total):raise ValueError("Telechargement incomplet.")
        # Installer remains inert; Windows validates the downloaded .exe format and signature.
        part.replace(final)
        with final.open("rb") as f:
            if f.read(2)!=b"MZ":raise ValueError("Le fichier n'est pas un executable Windows.")
        check=verify(final)
        if not check.get("valid"):raise ValueError("Signature Windows/editeur Ollama non verifies : "+str(check.get("status","Inconnu")))
        value=digest(final);progress(done,total)
        # Mark-of-the-web so Windows retains its usual security prompts; failure
        # of ADS is safe because signature is still checked and launch confirmed.
        try:
            with open(str(final)+":Zone.Identifier","w",encoding="ascii") as f:f.write("[ZoneTransfer]\nZoneId=3\n")
        except OSError:pass
        return {"path":str(final),"sha256":value,"bytes":done,"publisher":check.get("subject","Ollama Inc.")}
    except Exception:
        part.unlink(missing_ok=True);final.unlink(missing_ok=True)
        try:target.rmdir()
        except OSError:pass
        raise
def verified_for_launch(info,root,*,verify=authenticode):
    try:
        p=pathlib.Path(info["path"]).resolve(strict=True);base=pathlib.Path(root).resolve(strict=True)
        return p.is_relative_to(base) and p.name=="OllamaSetup.exe" and p.is_file() and digest(p)==info["sha256"] and verify(p).get("valid") is True
    except (OSError,ValueError,KeyError,TypeError):return False
def launch(info,root,*,verify=authenticode,popen=subprocess.Popen):
    # Caller must get a second user confirmation. No elevation/silent flags.
    if not verified_for_launch(info,root,verify=verify):raise ValueError("Signature ou empreinte modifiee; lancement refuse.")
    return popen([str(pathlib.Path(info["path"]))],shell=False)
