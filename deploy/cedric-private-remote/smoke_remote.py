from pathlib import Path
import server

assert 'href="/remote"' in server.page('manix')
assert 'href="/remote"' in server.page('cedric')
page = (Path(__file__).parent / 'remote.html').read_text()
assert all(f'data-test="{name}"' in page for name in server.driver.TESTS)
assert set(server.driver.TESTS.values()) == {3, 4, 5, 6, 7, 8}
assert 'Activer R1' not in page and 'Activer R2' not in page
print('PASS: authenticated dashboard points to private UI; six controls map only to existing R3–R8 driver routes.')
