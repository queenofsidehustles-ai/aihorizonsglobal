"""Dream Cast Studio became Molew Studio (Dec 29 2026). Changes only the words people read.
Safe to run again after other work is merged:  python3 tools/rename_brand.py
Never touched: web addresses, file and function names, database names, saved keys, slugs, the TEST plugin.
"""
import re, pathlib, subprocess
ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP = re.compile(r'^(tools/|tests/|_redirects|supabase-functions/_database/|supabase-functions/hq-help/app_text\.ts|supabase-functions/builder/)|\.(sql|md|py|mjs)$')
# Lines that must know BOTH names (old saved choices, how the microphone hears it) are edited by hand.
KEEP = re.compile(r'my dream cast|formerly Dream Cast|dream \?cast')
OLD_PLUGIN = "(or @Dream if you connected before the new name)"
def words(s):
    s = s.replace("@Dream Cast TEST", "\0T1").replace("Dream Cast TEST", "\0T2")
    s = s.replace("#DreamCast", "#MolewStudio").replace("@Dreamcast", "@Molew").replace("@Dream Cast", "@Molew Studio")
    s = re.sub(r'([Tt]ype |In ChatGPT: |in ChatGPT: )(<b>)?@Dream(</b>)?(?![A-Za-z ]*save)', lambda m: f"{m[1]}{m[2] or ''}@Molew{m[3] or ''} {OLD_PLUGIN}", s)
    s = s.replace("@Dream", "@Molew").replace("(or @Molew if", "(or @Dream if")
    s = s.replace("Dream Cast content studio", "Molew content studio")
    s = re.sub(r'DREAM CAST STUDIO|DREAM CAST', 'MOLEW STUDIO', s)
    s = re.sub(r'Dream Cast [Ss]tudio', 'Molew Studio', s)
    s = s.replace("Dream Cast's", "Molew Studio's").replace("Dream Cast", "Molew Studio")
    return s.replace("\0T1", "@Dream Cast TEST").replace("\0T2", "Dream Cast TEST")
if __name__ == "__main__":
    n = 0
    for f in subprocess.check_output(["git", "grep", "-ilE", "dream *cast|@Dream"], cwd=ROOT, text=True).split("\n"):
        if not f or SKIP.search(f): continue
        p = ROOT / f
        try: a = p.read_text()
        except UnicodeDecodeError: continue
        b = "".join(l if KEEP.search(l) or re.match(r'\s*(//|--|#|\* )', l) else words(l) for l in a.splitlines(True))
        if a != b: p.write_text(b); n += 1; print(f)
    print(n, "files changed")
