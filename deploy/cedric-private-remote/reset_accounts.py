import getpass
import accounts

password = getpass.getpass('Nouveau mot de passe commun (saisie masquée) : ')
confirmation = getpass.getpass('Confirme le mot de passe (saisie masquée) : ')
if password != confirmation or not 4 <= len(password) <= 128:
    raise SystemExit('Saisie non concordante ou longueur invalide.')
for username in accounts.USERS:
    accounts.set_password(username, password)
for username in accounts.USERS:
    token = accounts.login(username, password, '127.0.0.1')
    if not token or accounts.identify(token) != username:
        raise SystemExit('Vérification de connexion échouée.')
    accounts.logout(token)
print('Identifiants mis à jour et vérifiés pour Manix et Cédric. Valeur non affichée.')
