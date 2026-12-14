from pathlib import Path
import sqlite3,hashlib,hmac,os,secrets,time,getpass,sys
ROOT=Path(__file__).resolve().parent
DB=ROOT/'private.sqlite'
USERS=('manix','cedric')
SESSION_TTL=12*3600
COOKIE_MAX_AGE=2147483647
def db():
    con=sqlite3.connect(DB,timeout=4)
    con.executescript("""
    CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, salt BLOB, verifier BLOB);
    CREATE TABLE IF NOT EXISTS sessions(digest BLOB PRIMARY KEY,name TEXT,expires REAL);
    CREATE TABLE IF NOT EXISTS invites(name TEXT PRIMARY KEY,digest BLOB,expires REAL);
    CREATE TABLE IF NOT EXISTS failures(ip TEXT,at REAL);
    """)
    return con
def digest(value):
    return hashlib.sha256(value.encode()).digest()
def derive(password,salt):
    return hashlib.scrypt(password.encode(),salt=salt,n=32768,r=8,p=3,maxmem=67108864)
def set_password(user,password):
    if user not in USERS or not 4<=len(password)<=128:raise ValueError()
    salt=os.urandom(16)
    with db() as c:
        c.execute('INSERT OR REPLACE INTO users VALUES(?,?,?)',(user,salt,derive(password,salt)))
        c.execute('DELETE FROM sessions WHERE name=?',(user,))
        c.execute('DELETE FROM invites WHERE name=?',(user,))
def invite(user):
    if user not in USERS:raise ValueError()
    token=secrets.token_urlsafe(24)
    with db() as c:
        c.execute('INSERT OR REPLACE INTO invites VALUES(?,?,?)',(user,digest(token),time.time()+3600))
    return token
def identify(token):
    if not token:return None
    with db() as c:
        row=c.execute('SELECT name FROM sessions WHERE digest=? AND (expires IS NULL OR expires>?)',(digest(token),time.time())).fetchone()
        return row[0] if row and row[0] in USERS else None
def persistent(token):
    if not token:return False
    with db() as c:
        return c.execute('SELECT 1 FROM sessions WHERE digest=? AND expires IS NULL',(digest(token),)).fetchone() is not None
def revoke(user):
    with db() as c:
        c.execute('DELETE FROM sessions WHERE name=?',(user,))
        c.execute('DELETE FROM invites WHERE name=?',(user,))
def logout(token):
    with db() as c:c.execute('DELETE FROM sessions WHERE digest=?',(digest(token),))
def login(name,password,ip,remember=False):
    now=time.time()
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        c.execute('DELETE FROM failures WHERE at<?',(now-300,))
        c.execute('DELETE FROM sessions WHERE expires IS NOT NULL AND expires<=?',(now,))
        if c.execute('SELECT count(*) FROM failures WHERE ip=?',(ip,)).fetchone()[0]>=8:return None
        c.execute('INSERT INTO failures VALUES(?,?)',(ip,now))
        row=c.execute('SELECT salt,verifier FROM users WHERE name=?',(name,)).fetchone() if name in USERS else None
        valid_length=4<=len(password)<=128
        proof=derive(password,row[0] if row else bytes(16))
        if not valid_length or not row or not hmac.compare_digest(row[1],proof):return None
        token=secrets.token_urlsafe(32)
        c.execute('DELETE FROM failures WHERE ip=?',(ip,))
        c.execute('INSERT INTO sessions VALUES(?,?,?)',(digest(token),name,None if remember else now+SESSION_TTL))
        return token
if __name__=='__main__':
    os.umask(0o077)
    if not sys.stdout.isatty() or len(sys.argv)!=2 or sys.argv[1] not in USERS:sys.exit('Terminal privé requis')
    print('Code personnel valable une heure pour',sys.argv[1],invite(sys.argv[1]))
