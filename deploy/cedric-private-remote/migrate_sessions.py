import time
import accounts

now = time.time()
with accounts.db() as connection:
    connection.execute('DELETE FROM sessions WHERE expires IS NOT NULL AND expires<=?', (now,))
    connection.execute('UPDATE sessions SET expires=NULL WHERE expires>?', (now,))
print('Sessions encore valides conservées jusqu’à déconnexion.')
