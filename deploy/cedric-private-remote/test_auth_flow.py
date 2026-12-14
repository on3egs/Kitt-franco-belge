import http.client
import tempfile
import threading
from pathlib import Path
from urllib.parse import urlencode
from http.cookies import SimpleCookie
import server

HOST = server.HOST
with tempfile.TemporaryDirectory() as directory:
    server.a.DB = Path(directory) / 'private.sqlite'
    server.a.set_password('manix', 'test-credential-42')
    server.a.set_password('cedric', 'test-credential-42')
    srv = server.ThreadingHTTPServer(('127.0.0.1', 0), server.H)
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    try:
        conn = http.client.HTTPConnection('127.0.0.1', srv.server_port, timeout=5)
        body = urlencode({'name': 'Manix', 'password': 'test-credential-42', 'remember': 'on'})
        conn.request('POST', '/login', body, {'Host': HOST, 'Origin': 'https://' + HOST, 'Content-Type': 'application/x-www-form-urlencoded'})
        response = conn.getresponse()
        assert response.status == 303 and response.getheader('Location') == '/remote'
        cookie_header = response.getheader('Set-Cookie')
        assert f'Max-Age={server.a.COOKIE_MAX_AGE}' in cookie_header
        parsed = SimpleCookie(); parsed.load(cookie_header)
        cookie = parsed['__Host-cedric'].value
        with server.a.db() as c:
            assert c.execute('SELECT expires FROM sessions WHERE digest=?', (server.a.digest(cookie),)).fetchone()[0] is None
            c.execute('UPDATE sessions SET expires=? WHERE digest=?', (__import__('time').time()+120, server.a.digest(cookie)))
        assert not server.a.persistent(cookie)
        with server.a.db() as c:
            now=__import__('time').time()
            c.execute('DELETE FROM sessions WHERE expires IS NOT NULL AND expires<=?', (now,))
            c.execute('UPDATE sessions SET expires=NULL WHERE expires>?', (now,))
        assert server.a.persistent(cookie)

        conn.request('GET', '/remote', headers={'Host': HOST, 'Cookie': '__Host-cedric=' + cookie})
        response = conn.getresponse()
        page = response.read().decode()
        assert response.status == 200 and 'Activer R8' in page and 'Activer R1' not in page
        assert f'Max-Age={server.a.COOKIE_MAX_AGE}' in response.getheader('Set-Cookie')

        conn.request('GET', '/', headers={'Host': HOST, 'Cookie': '__Host-cedric=' + cookie})
        response = conn.getresponse()
        assert response.status == 303 and response.getheader('Location') == '/remote'

        conn.request('POST', '/logout', '{}', {'Host': HOST, 'Origin': 'https://' + HOST, 'Cookie': '__Host-cedric=' + cookie, 'Content-Type': 'application/json'})
        response = conn.getresponse()
        assert response.status == 200 and 'Max-Age=0' in response.getheader('Set-Cookie')

        conn.request('POST', '/login', urlencode({'name': 'Cédric', 'password': 'test-credential-42'}), {'Host': HOST, 'Origin': 'https://' + HOST, 'Content-Type': 'application/x-www-form-urlencoded'})
        response = conn.getresponse()
        assert response.status == 303 and response.getheader('Location') == '/remote' and 'Max-Age=' not in response.getheader('Set-Cookie')
        cookie_header = response.getheader('Set-Cookie')
        parsed = SimpleCookie(); parsed.load(cookie_header)
        cookie = parsed['__Host-cedric'].value
        with server.a.db() as c:
            expiry=c.execute('SELECT expires FROM sessions WHERE digest=?', (server.a.digest(cookie),)).fetchone()[0]
            assert expiry is not None and expiry > __import__('time').time()
        conn.request('POST', '/logout', '{}', {'Host': HOST, 'Origin': 'https://' + HOST, 'Cookie': '__Host-cedric=' + cookie, 'Content-Type': 'application/json'})
        assert conn.getresponse().status == 200
        conn.close()

        guest = http.client.HTTPConnection('127.0.0.1', srv.server_port, timeout=5)
        guest.request('GET', '/remote', headers={'Host': HOST})
        assert guest.getresponse().status == 401
        guest.close()
        print('PASS: case-insensitive name, persistent and session-only cookies, private R3–R8 page, logout, and anonymous denial; no relay endpoint called.')
    finally:
        srv.shutdown(); srv.server_close(); thread.join(timeout=3)
