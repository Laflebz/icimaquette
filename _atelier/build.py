"""Assemble chaque modèle : _atelier/src/<metier>.html + base.css + moteur.js
-> <metier>/index.html (fichier autonome à livrer)
-> _atelier/artifact/<metier>.html (version pour l'aperçu claude.ai)
Usage : python3 _atelier/build.py   (depuis le dossier templates/)
"""
import pathlib, re, sys

here = pathlib.Path(__file__).resolve().parent
tpl = here.parent
base = (here / "base.css").read_text()
moteur = (here / "moteur.js").read_text()
(here / "artifact").mkdir(exist_ok=True)

names = sys.argv[1:] or [p.stem for p in sorted((here / "src").glob("*.html"))]
for name in names:
    src = (here / "src" / f"{name}.html").read_text()
    out = src.replace("/*BASE*/", base).replace("/*MOTEUR*/", moteur)
    (tpl / name / "index.html").write_text(out)
    art = re.sub(r"<!doctype html>\s*", "", out, flags=re.I)
    art = re.sub(r"</?(html|head|body)\b[^>]*>\s*", "", art, flags=re.I)
    art = re.sub(r'<meta (charset|name="viewport")[^>]*>\s*', "", art, flags=re.I)
    art = art.replace("<title>", '<meta name="claude:viewport-fit-sides" content="cover">\n<title>', 1)
    (here / "artifact" / f"{name}.html").write_text(art)
    print("ok", name, len(out) // 1024, "Ko")

# ---- autres styles : même objet SITE + gabarit commun du style + thème du métier ----
for style in ["classique", "chapitres", "pop"]:
    gp = here / style / "gabarit.html"
    if not gp.exists():
        continue
    gab = gp.read_text()
    for name in names:
        th = here / style / f"{name}.html"
        if not th.exists():
            continue
        src = (here / "src" / f"{name}.html").read_text()
        site = re.search(r"<script>\s*/\* =+\s*RÉGLAGES.*?</script>", src, re.S).group(0)
        titre = re.search(r"<title>(.*?)</title>", src).group(1)
        out = gab.replace("{{TITRE}}", titre + " " + style).replace("{{SITE}}", site).replace("{{THEME}}", th.read_text())
        out = out.replace("/*BASE*/", base).replace("/*MOTEUR*/", moteur)
        # mention « Photos : … » du pied de page : la même que sur la page dynamique du métier
        credit = re.search(r"Photos\s:\s([^<·]+?)\s·", src)
        if not credit or "Photos : Unsplash ·" not in out:
            sys.exit(f"mention « Photos : … » introuvable pour {name} ({style})")
        out = out.replace("Photos : Unsplash ·", "Photos : " + credit.group(1) + " ·")
        (tpl / name / f"{style}.html").write_text(out)
        art = re.sub(r"<!doctype html>\s*", "", out, flags=re.I)
        art = re.sub(r"</?(html|head|body)\b[^>]*>\s*", "", art, flags=re.I)
        art = re.sub(r'<meta (charset|name="viewport")[^>]*>\s*', "", art, flags=re.I)
        art = art.replace("<title>", '<meta name="claude:viewport-fit-sides" content="cover">\n<title>', 1)
        (here / "artifact" / f"{name}-{style}.html").write_text(art)
        print("ok", name, style, len(out) // 1024, "Ko")
