#!/usr/bin/env python3
"""Construit la page de relecture des explorations : lego/explorations/index.html + img/*.jpg.
Entrée : manifest.json (à côté de ce script). Les rendus viennent de scratchpad/variants/<id>/."""
import html, json, os, shutil, sys
from PIL import Image

S = '/tmp/claude-0/s/505972600353/scratchpad'
OUT = '/home/user/hihihi/lego/explorations'
M = json.load(open(f'{S}/page/manifest.json'))
os.makedirs(f'{OUT}/img', exist_ok=True)
VIEWS = [('head', 'Tête de face'), ('head-iso', 'Tête de trois quarts'), ('front', 'Face'), ('iso', 'Trois quarts'), ('left', 'Profil')]


def jpg(src, name, size=1000, q=82):
    if not os.path.exists(src):
        return None
    im = Image.open(src).convert('RGB')
    im.thumbnail((size, size), Image.LANCZOS)
    im.save(f'{OUT}/img/{name}.jpg', quality=q, optimize=True)
    return f'img/{name}.jpg'


e = html.escape


def card(v):
    imgs = [(k, label, jpg(f"{S}/variants/{v['id']}/{k}.png", f"{v['id']}-{k}")) for k, label in VIEWS]
    imgs = [(k, l, p) for k, l, p in imgs if p]
    first = v.get('first', 'head')
    main = next((p for k, l, p in imgs if k == first), imgs[0][2])
    thumbs = ''.join(
        f'<button class="thumb{" on" if p == main else ""}" data-src="{p}" aria-label="{e(l)}"><img src="{p}" alt="" loading="lazy"><span>{e(l)}</span></button>'
        for k, l, p in imgs)
    lis = lambda xs: ''.join(f'<li>{x}</li>' for x in xs)
    v3d = ''
    src3d = f"{S}/variants/{v['id']}/build/viewer.html"
    if v.get('v3d') and os.path.exists(src3d):
        os.makedirs(f'{OUT}/viewer', exist_ok=True)
        shutil.copy(src3d, f"{OUT}/viewer/{v['id']}.html")
        v3d = f'<button class="act ghost v3d" data-src="viewer/{v["id"]}.html" data-title="{e(v["title"])}">Tourner autour en 3D</button>'
    verdict = f'<p class="verdict"><b>Mon avis.</b> {v["verdict"]}</p>' if v.get('verdict') else ''
    score = f'<span class="pill {v.get("tier", "")}">{e(v["tierLabel"])}</span>' if v.get('tierLabel') else ''
    fb = '' if v.get('nofeedback') else f'''
      <fieldset class="fb" data-id="{e(v['id'])}" data-title="{e(v['title'])}">
        <legend>Ton retour</legend>
        <div class="choices">
          <label><input type="radio" name="fb-{e(v['id'])}" value="Je garde"><span>Je garde</span></label>
          <label><input type="radio" name="fb-{e(v['id'])}" value="À mélanger"><span>À mélanger</span></label>
          <label><input type="radio" name="fb-{e(v['id'])}" value="Non"><span>Non</span></label>
        </div>
        <input type="text" id="note-{e(v['id'])}" placeholder="Ce que tu veux garder ou changer" aria-label="Note sur {e(v['title'])}">
      </fieldset>'''
    return f'''
  <article class="card" id="{e(v['id'])}">
    <div class="shots">
      <button class="main" aria-label="Agrandir l'image"><img src="{main}" alt="Rendu de la variante {e(v['title'])}"></button>
      <div class="thumbs">{thumbs}</div>
      {v3d}
    </div>
    <div class="txt">
      <p class="eyebrow">{e(v['id'])} · {e(v.get('by', ''))}</p>
      <h3>{e(v['title'])} {score}</h3>
      <p class="intent">{v['intent']}</p>
      {('<h4>Ce qui change</h4><ul>' + lis(v['changes']) + '</ul>') if v.get('changes') else ''}
      {('<h4>Ce qui marche</h4><ul class="ok">' + lis(v['works']) + '</ul>') if v.get('works') else ''}
      {('<h4>Ce qui ne va pas encore</h4><ul class="ko">' + lis(v['issues']) + '</ul>') if v.get('issues') else ''}
      {verdict}
      <p class="stats">{e(v.get('stats', ''))}</p>{fb}
    </div>
  </article>'''


def section(s):
    cards = ''.join(card(v) for v in s.get('items', [])) + s.get('html', '')
    return f'''
<section id="{e(s['id'])}">
  <h2>{e(s['title'])}</h2>
  <p class="lead">{s['lead']}</p>
  {cards}
</section>'''


ref = jpg(f'{S}/ref/tete-face.png', 'ref-tete', 900, 86)
ref2 = jpg(f'{S}/ref/795acbb3-small.png', 'ref-dos', 900, 84)
nav = ''.join(f'<a href="#{e(s["id"])}">{e(s["nav"])}</a>' for s in M['sections']) + '<a href="#retour">Ton retour</a>'
questions = ''.join(
    f'<li><label for="q{i}">{q}</label><input type="text" id="q{i}" class="q" data-q="{e(q)}" placeholder="Ta réponse"></li>'
    for i, q in enumerate(M.get('questions', [])))
timeline = ''.join(f'<li><b>{e(t[0])}</b> {t[1]}</li>' for t in M.get('timeline', []))
reco = ''.join(f'<li>{r}</li>' for r in M.get('reco', []))

page = f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(M['title'])}</title>
<meta name="claude:search" content="{e(M['search'])}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  /* Mise en page : une colonne de lecture, des fiches en deux volets (rendus à gauche, texte et retour à droite). */
  :root {{
    --bg: #eef1f5; --panel: #ffffff; --ink: #1c2530; --muted: #5b6876; --line: #d3dae3;
    --coat: #b5651d; --mask: #3a2416; --tongue: #7a4fb5; --tongue-soft: #efe7fa; --ok: #2f7d4f; --ko: #a8402c;
    --display: "Bricolage Grotesque", "Segoe UI", system-ui, sans-serif;
    --body: "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  }}
  @media (prefers-color-scheme: dark) {{
    :root:not([data-theme="light"]) {{
      --bg: #14181d; --panel: #1d232b; --ink: #e8ecf1; --muted: #9aa6b3; --line: #323b46;
      --coat: #e0914a; --mask: #c9a98c; --tongue: #b99cf0; --tongue-soft: #2c2440; --ok: #6cc391; --ko: #ef8b76;
      color-scheme: dark;
    }}
  }}
  :root[data-theme="dark"] {{
    --bg: #14181d; --panel: #1d232b; --ink: #e8ecf1; --muted: #9aa6b3; --line: #323b46;
    --coat: #e0914a; --mask: #c9a98c; --tongue: #b99cf0; --tongue-soft: #2c2440; --ok: #6cc391; --ko: #ef8b76;
    color-scheme: dark;
  }}
  * {{ box-sizing: border-box; }}
  html {{ scroll-behavior: smooth; }}
  body {{ margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 var(--body); }}
  header, section, footer {{ max-width: 1180px; margin: 0 auto; padding: 0 20px; }}
  header {{ padding-top: 36px; }}
  h1 {{ font: 700 clamp(28px, 4.5vw, 44px)/1.08 var(--display); margin: 0 0 10px; text-wrap: balance; }}
  h2 {{ font: 700 28px/1.15 var(--display); margin: 56px 0 6px; text-wrap: balance; }}
  h3 {{ font: 700 22px/1.2 var(--display); margin: 2px 0 8px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }}
  h4 {{ font: 600 13px/1.3 var(--body); letter-spacing: .04em; text-transform: uppercase; color: var(--muted); margin: 14px 0 4px; }}
  p {{ margin: 0 0 10px; }}
  .lead {{ max-width: 68ch; color: var(--muted); margin-bottom: 18px; }}
  .tablewrap {{ overflow-x: auto; margin: 14px 0 22px; }}
  table {{ border-collapse: collapse; font-size: 14px; min-width: 560px; }}
  caption {{ text-align: left; font-weight: 600; padding-bottom: 6px; }}
  th, td {{ padding: 6px 12px; border-bottom: 1px solid var(--line); text-align: right; font-variant-numeric: tabular-nums; }}
  th:first-child, td:first-child {{ text-align: left; }}
  thead th {{ color: var(--muted); font-weight: 500; }}
  tr.best td {{ font-weight: 600; }}
  .prose {{ max-width: 68ch; }}
  h3.sub {{ margin: 34px 0 8px; }}
  .prose li {{ margin: 4px 0; }}
  .intro {{ max-width: 68ch; }}
  nav {{ position: sticky; top: 0; z-index: 5; background: var(--bg); border-bottom: 1px solid var(--line); margin-top: 18px; }}
  nav div {{ max-width: 1180px; margin: 0 auto; padding: 10px 20px; display: flex; gap: 6px 18px; flex-wrap: wrap; }}
  nav a {{ color: var(--ink); text-decoration: none; font-weight: 500; border-bottom: 2px solid transparent; }}
  nav a:hover, nav a:focus-visible {{ border-color: var(--tongue); outline: none; }}
  .refs {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; margin-top: 18px; }}
  figure {{ margin: 0; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }}
  figure img {{ display: block; width: 100%; height: 300px; object-fit: contain; background: #fff; }}
  figure.photo img {{ object-fit: cover; }}
  figcaption {{ padding: 8px 12px; font-size: 14px; color: var(--muted); }}
  .card {{ display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 22px; background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 18px; margin: 0 0 18px; scroll-margin-top: 64px; }}
  @media (max-width: 820px) {{ .card {{ grid-template-columns: minmax(0, 1fr); }} }}
  .main {{ display: block; width: 100%; padding: 0; border: 1px solid var(--line); border-radius: 8px; background: #fff; cursor: zoom-in; }}
  .main img {{ display: block; width: 100%; height: min(62vw, 430px); object-fit: contain; }}
  .thumbs {{ display: flex; gap: 6px; margin-top: 8px; overflow-x: auto; }}
  .thumb {{ flex: 0 0 auto; width: 92px; padding: 0; border: 2px solid var(--line); border-radius: 7px; background: #fff; cursor: pointer; font: 500 11px/1.2 var(--body); color: #333; }}
  .thumb img {{ display: block; width: 100%; height: 62px; object-fit: contain; }}
  .thumb span {{ display: block; padding: 2px 2px 4px; }}
  .thumb.on {{ border-color: var(--tongue); }}
  .thumb:focus-visible, .main:focus-visible, button:focus-visible, input:focus-visible {{ outline: 3px solid var(--tongue); outline-offset: 2px; }}
  .eyebrow {{ font: 500 13px/1.2 var(--body); color: var(--muted); margin: 0; font-variant-numeric: tabular-nums; }}
  .intent {{ font-weight: 500; }}
  ul {{ margin: 0 0 6px; padding-left: 20px; }}
  li {{ margin: 2px 0; }}
  ul.ok li::marker {{ color: var(--ok); }}
  ul.ko li::marker {{ color: var(--ko); }}
  .verdict {{ border-left: 4px solid var(--coat); padding: 6px 0 6px 12px; margin-top: 12px; }}
  .stats {{ color: var(--muted); font-size: 13px; font-variant-numeric: tabular-nums; }}
  .pill {{ font: 600 12px/1 var(--body); padding: 5px 9px; border-radius: 99px; border: 1px solid var(--line); color: var(--muted); }}
  .pill.top {{ background: var(--tongue-soft); border-color: var(--tongue); color: var(--tongue); }}
  .pill.mid {{ border-color: var(--coat); color: var(--coat); }}
  .fb {{ border: 1px dashed var(--line); border-radius: 9px; padding: 8px 12px 12px; margin: 12px 0 0; }}
  .fb legend {{ font: 600 13px/1 var(--body); color: var(--muted); padding: 0 6px; }}
  .choices {{ display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }}
  .choices label {{ cursor: pointer; }}
  .choices input {{ position: absolute; opacity: 0; }}
  .choices span {{ display: inline-block; padding: 6px 12px; border: 1px solid var(--line); border-radius: 99px; font-weight: 500; }}
  .choices input:checked + span {{ background: var(--tongue); border-color: var(--tongue); color: #fff; }}
  .choices input:focus-visible + span {{ outline: 3px solid var(--tongue); outline-offset: 2px; }}
  input[type=text], textarea {{ width: 100%; font: inherit; color: var(--ink); background: var(--bg); border: 1px solid var(--line); border-radius: 7px; padding: 8px 10px; }}
  .reco, .timeline {{ max-width: 72ch; }}
  .qs {{ list-style: none; padding: 0; display: grid; gap: 12px; max-width: 72ch; }}
  .qs label {{ display: block; font-weight: 500; margin-bottom: 4px; }}
  #retour textarea {{ min-height: 220px; font: 14px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; }}
  .bar {{ display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin: 10px 0; }}
  button.act {{ font: 600 15px/1 var(--body); padding: 11px 16px; border-radius: 8px; border: 1px solid var(--tongue); background: var(--tongue); color: #fff; cursor: pointer; }}
  button.ghost {{ background: transparent; color: var(--tongue); }}
  #copied {{ color: var(--ok); font-weight: 500; }}
  footer {{ padding: 40px 20px 60px; color: var(--muted); font-size: 14px; }}
  dialog {{ border: 0; padding: 0; background: transparent; max-width: 96vw; max-height: 96vh; }}
  dialog::backdrop {{ background: #000c; }}
  #d3 iframe {{ display: block; width: 94vw; height: 88vh; border: 0; border-radius: 8px; background: #fff; }}
  .v3d {{ margin-top: 10px; }}
  dialog img {{ display: block; max-width: 96vw; max-height: 92vh; background: #fff; border-radius: 8px; }}
  dialog button {{ position: absolute; top: 8px; right: 8px; font: 600 14px/1 var(--body); padding: 8px 12px; border-radius: 7px; border: 0; cursor: pointer; }}
</style>
</head>
<body>
<header>
  <h1>{e(M['title'])}</h1>
  <p class="intro">{M['intro']}</p>
  <div class="refs">
    <figure class="photo"><img src="{ref}" alt="Photo de la chienne, de face"><figcaption>La référence pour la tête : masque sombre qui monte entre les yeux, crinière large et claire sur les bords, petites oreilles écartées.</figcaption></figure>
    <figure class="photo"><img src="{ref2}" alt="Photo de la chienne couchée sur le dos"><figcaption>La pose : sur le dos, pattes avant tendues, ventre clair vers l'arrière.</figcaption></figure>
    <figure><img src="{jpg(f'{S}/variants/base/head.png', 'base-head')}" alt="Rendu de la tête actuelle"><figcaption>La tête actuelle (v13), point de départ de toutes les variantes.</figcaption></figure>
    <figure><img src="{jpg(f'{S}/variants/base/front.png', 'base-front')}" alt="Rendu de face du modèle actuel"><figcaption>Le modèle actuel de face : 660 pièces, 24,8 × 9,6 × 25,1 cm.</figcaption></figure>
  </div>
</header>
<nav aria-label="Sections"><div>{nav}</div></nav>
<section id="resume">
  <h2>Ce que je retiens</h2>
  <ul class="reco">{reco}</ul>
</section>
{''.join(section(s) for s in M['sections'])}
<section id="journal">
  <h2>Ce qui s'est passé pendant l'heure</h2>
  <ul class="timeline">{timeline}</ul>
</section>
<section id="retour">
  <h2>Ton retour</h2>
  <p class="lead">Tes choix sur les fiches et tes réponses ci-dessous se rassemblent dans le texte du bas. Copie-le et colle-le dans la conversation : je repars de là.</p>
  <ol class="qs">{questions}</ol>
  <div class="bar"><button class="act" id="copy">Copier mon retour</button><button class="act ghost" id="reset">Tout effacer</button><span id="copied" role="status"></span></div>
  <textarea id="out" aria-label="Texte de ton retour, à coller dans la conversation" readonly></textarea>
</section>
<footer>Chaque variante est un fichier <code>lego/variants/&lt;id&gt;.model.ts</code> du dépôt, valide et reconstructible avec <code>brick build</code>. Les rendus sont produits par l'outil, rien n'est retouché.</footer>
<dialog id="zoom"><img alt=""><button id="close">Fermer</button></dialog>
<dialog id="d3"><iframe title="Vue 3D de la variante"></iframe><button id="close3">Fermer</button></dialog>
<script>
(() => {{
  const KEY = 'eurasier-explorations-1'
  let state = {{}}
  try {{ state = JSON.parse(localStorage.getItem(KEY) || '{{}}') }} catch {{}}
  const save = () => {{ try {{ localStorage.setItem(KEY, JSON.stringify(state)) }} catch {{}} }}
  const out = document.getElementById('out')
  const render = () => {{
    const lines = ['Mon retour sur les explorations :']
    for (const f of document.querySelectorAll('.fb')) {{
      const s = state[f.dataset.id] || {{}}
      if (s.choice || s.note) lines.push(`- ${{f.dataset.id}} (${{f.dataset.title}}) : ${{s.choice || 'sans avis'}}${{s.note ? ' — ' + s.note : ''}}`)
    }}
    const qs = [...document.querySelectorAll('.q')].filter((q) => (state[q.id] || '').trim())
    if (qs.length) lines.push('', 'Réponses :')
    for (const q of qs) lines.push(`- ${{q.dataset.q}} → ${{state[q.id].trim()}}`)
    out.value = lines.length > 1 ? lines.join('\\n') : ''
  }}
  for (const f of document.querySelectorAll('.fb')) {{
    const id = f.dataset.id
    const s = state[id] || (state[id] = {{}})
    for (const r of f.querySelectorAll('input[type=radio]')) {{
      r.checked = s.choice === r.value
      r.addEventListener('change', () => {{ s.choice = r.value; save(); render() }})
    }}
    const note = f.querySelector('input[type=text]')
    note.value = s.note || ''
    note.addEventListener('input', () => {{ s.note = note.value; save(); render() }})
  }}
  for (const q of document.querySelectorAll('.q')) {{
    q.value = state[q.id] || ''
    q.addEventListener('input', () => {{ state[q.id] = q.value; save(); render() }})
  }}
  render()
  const copied = document.getElementById('copied')
  document.getElementById('copy').addEventListener('click', async () => {{
    try {{ await navigator.clipboard.writeText(out.value); copied.textContent = 'Copié. Colle-le dans la conversation.' }}
    catch {{ out.focus(); out.select(); copied.textContent = 'Copie refusée par le navigateur : le texte est sélectionné, copie-le à la main.' }}
  }})
  document.getElementById('reset').addEventListener('click', () => {{
    state = {{}}; save()
    for (const i of document.querySelectorAll('.fb input[type=radio]')) i.checked = false
    for (const i of document.querySelectorAll('.fb input[type=text], .q')) i.value = ''
    for (const f of document.querySelectorAll('.fb')) state[f.dataset.id] = {{}}
    render(); copied.textContent = ''
  }})
  for (const c of document.querySelectorAll('.card')) {{
    const main = c.querySelector('.main img')
    for (const t of c.querySelectorAll('.thumb')) t.addEventListener('click', () => {{
      main.src = t.dataset.src
      for (const o of c.querySelectorAll('.thumb')) o.classList.toggle('on', o === t)
    }})
  }}
  const zoom = document.getElementById('zoom')
  const d3 = document.getElementById('d3')
  for (const b of document.querySelectorAll('.v3d')) b.addEventListener('click', () => {{ d3.querySelector('iframe').src = b.dataset.src; d3.showModal() }})
  document.getElementById('close3').addEventListener('click', () => d3.close())
  d3.addEventListener('close', () => {{ d3.querySelector('iframe').removeAttribute('src') }})
  for (const b of document.querySelectorAll('.main')) b.addEventListener('click', () => {{ zoom.querySelector('img').src = b.querySelector('img').src; zoom.showModal() }})
  document.getElementById('close').addEventListener('click', () => zoom.close())
  zoom.addEventListener('click', (ev) => {{ if (ev.target === zoom) zoom.close() }})
}})()
</script>
</body>
</html>
'''
open(f'{OUT}/index.html', 'w').write(page)
print('page écrite :', f'{OUT}/index.html', len(page), 'octets ;', len(os.listdir(f'{OUT}/img')), 'images')
