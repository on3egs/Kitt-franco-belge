import sys
sys.path.insert(0, '/home/cedric/Kyronext-Local/cedric-voix-lan-20261204')
import relay_bench

try:
    relay_bench.ticket({'test': 'passenger-a'})
except Exception as error:
    print(type(error).__name__ + ': ' + str(error))
    raise SystemExit(1)
print('PASS: port accessible and one-use ticket created; no relay pulse sent.')
