import sys,ssl,threading,os,json,ipaddress,socket,time
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from http.cookies import SimpleCookie
from urllib.parse import parse_qs
from html import escape
import unicodedata
ROOT=Path(__file__).resolve().parent
BASE=ROOT.parent/'cedric-voix-lan-20261204'
sys.path[:0]=[str(ROOT),str(BASE)]
import accounts as a,relay_bench as driver
HOST='cedric-desktop.tail7daf46.ts.net:8767'
COOKIE='__Host-cedric'
lock=threading.Lock()
def page(user,notice=""):
    if user:
        content='<header>'+('Manix · Télécommande' if user=='manix' else 'Cédric · Télécommande')+'</header><details open id="relay-reference" class="relay-reference"><summary>Relais</summary><a href="/remote">Ouvrir la télécommande</a></details><footer><button id="logout">Déconnexion</button></footer><script defer src="/relay-bench.js"></script>'
    else:
        content=f"""<header>KYRONEXT · ACCÈS PRIVÉ</header><h1>Télécommande</h1>
<form method="post" action="/login">
<label>Prénom<input name="name" autocomplete="username" autocapitalize="words" spellcheck="false" required placeholder="Manix ou Cédric"></label>
<label>Mot de passe<input type="password" name="password" minlength="4" maxlength="128" autocomplete="current-password" required></label>
<label class="remember"><input type="checkbox" name="remember" checked> Garder ma connexion jusqu’à déconnexion</label>
<button>Connexion</button><p role="status" id="notice">{escape(notice)}</p></form>"""
    return '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Cédric · Télécommande</title><link rel="stylesheet" href="/theme.css"><main>'+content+'</main><script src="/access.js"></script></html>'
class H(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def setup(self):
        super().setup()
        self.connection.settimeout(5)
    def reply(self,status,data='',mime='text/plain',cookie=None,location=None):
        if isinstance(data,dict):data=json.dumps(data);mime='application/json'
        if isinstance(data,str):data=data.encode()
        self.send_response(status)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','same-origin')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        if cookie is not None:
            value,persist=cookie if isinstance(cookie,tuple) else (cookie,False)
            attr=f'{COOKIE}={value}; Secure; HttpOnly; SameSite=Lax; Path=/'
            if not value:attr+='; Max-Age=0'
            elif persist:attr+=f'; Max-Age={a.COOKIE_MAX_AGE}'
            self.send_header('Set-Cookie',attr)
        if status==303:self.send_header('Location',location or '/')
        self.end_headers();self.wfile.write(data)
    def user(self):
        c=SimpleCookie()
        try:c.load(self.headers.get('Cookie',''))
        except Exception:return None
        self.token=c[COOKIE].value if COOKIE in c else ''
        return a.identify(self.token)
    def do_GET(self):
        if self.headers.get_all('Host')!=[HOST]:return self.reply(403)
        if self.path=='/':
            user=self.user()
            cookie=(self.token,True) if user and a.persistent(self.token) else None
            if user:return self.reply(303,cookie=cookie,location='/remote')
            return self.reply(200,page(user),'text/html',cookie=cookie)
        if self.path=='/theme.css':return self.reply(200,(BASE/'theme.css').read_bytes()+(ROOT/'access.css').read_bytes(),'text/css')
        if self.path=='/access.js':return self.reply(200,(ROOT/'access.js').read_bytes(),'text/javascript')
        if self.path=='/relay-bench.js':
            user=self.user()
            if user:
                cookie=(self.token,True) if a.persistent(self.token) else None
                return self.reply(200,(BASE/'relay-bench.js').read_bytes(),'text/javascript',cookie=cookie)
        if self.path=='/remote':
            user=self.user()
            if not user:return self.reply(401,page(None),'text/html')
            cookie=(self.token,True) if a.persistent(self.token) else None
            return self.reply(200,(ROOT/'remote.html').read_bytes(),'text/html',cookie=cookie)
        if self.path in ('/remote.js','/remote.css'):
            user=self.user()
            if not user:return self.reply(401)
            mime='text/javascript' if self.path.endswith('.js') else 'text/css'
            cookie=(self.token,True) if a.persistent(self.token) else None
            return self.reply(200,(ROOT/self.path.lstrip('/')).read_bytes(),mime,cookie=cookie)
        self.reply(404)
    def do_POST(self):
        if self.headers.get_all('Host')!=[HOST] or self.headers.get_all('Origin')!=['https://'+HOST]:return self.reply(403)
        if self.headers.get('Transfer-Encoding') or len(self.headers.get_all('Content-Length') or [])!=1:return self.reply(400)
        try:
            n=int(self.headers['Content-Length'])
            if not 0<=n<=2048:return self.reply(400)
            body=self.rfile.read(n)
            if self.path=='/login':
                if self.headers.get_content_type()!='application/x-www-form-urlencoded':return self.reply(400)
                fields=parse_qs(body.decode(),max_num_fields=3,keep_blank_values=True)
                name=unicodedata.normalize('NFKD',fields.get('name',[''])[0].strip()).encode('ascii','ignore').decode().lower()
                password=fields.get('password',[''])[0]
                remember=fields.get('remember',[''])[0]=='on'
                ip=self.client_address[0]
                with lock:
                    with a.db() as c:
                        blocked=c.execute('SELECT count(*) FROM failures WHERE ip=? AND at>?',(ip,time.time()-300)).fetchone()[0]>=8
                    token=None if blocked else a.login(name,password,ip,remember)
                if not token:
                    msg='Trop de tentatives. Attends cinq minutes.' if blocked else 'Vérifie le prénom et le mot de passe.'
                    return self.reply(429 if blocked else 401,page(None,msg),'text/html')
                return self.reply(303,cookie=(token,remember),location='/remote')
            if self.headers.get_content_type()!='application/json':return self.reply(400)
            user=self.user()
            if not user:return self.reply(401,{'error':'Reconnecte-toi.'})
            if self.path=='/logout':
                a.logout(self.token)
                return self.reply(200,{},cookie='')
            op={'/relay-bench/ticket':driver.ticket,'/relay-bench/check':driver.pulse}.get(self.path)
            if not op:return self.reply(404)
            data=json.loads(body)
            if not isinstance(data,dict) or not isinstance(data.get('test'),str):return self.reply(400)
            return self.reply(200,op(data))
        except driver.BenchError as e:return self.reply(409,{'error':str(e)})
        except (ValueError,TypeError,KeyError):return self.reply(400)
        except Exception:return self.reply(503,{'error':'Service indisponible. Vérifie le banc.'})
class Server(ThreadingHTTPServer):
    daemon_threads=False
    def server_bind(self):
        self.socket.setsockopt(socket.SOL_SOCKET,socket.SO_BINDTODEVICE,self.device)
        super().server_bind()
    def get_request(self):
        s,addr=super().get_request()
        s.settimeout(4)
        return ctx.wrap_socket(s,server_side=True,do_handshake_on_connect=False),addr
if __name__=='__main__':
    os.umask(0o077)
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version=ssl.TLSVersion.TLSv1_2
    ctx.load_cert_chain(ROOT/'relay.crt',ROOT/'relay.key')
    a.db().close()
    def listen(ip,dev):
        while True:
            try:
                srv=Server((ip,8767),H,bind_and_activate=False)
                srv.device=dev
                srv.server_bind();srv.server_activate();srv.serve_forever()
            except OSError:time.sleep(5)
    threading.Thread(target=listen,args=('100.96.211.61',b'tailscale0'),daemon=True).start()
    listen('10.42.0.1',b'wlP1p1s0')
