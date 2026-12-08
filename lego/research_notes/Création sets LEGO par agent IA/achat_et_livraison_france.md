# Achat et livraison en France des pièces LEGO d'un MOC à partir d'un fichier de liste de pièces (état : décembre 2026)

Notes de recherche. Date de consultation des sources : 8 décembre 2026. Acheteur visé : particulier en France métropolitaine, prix en EUR.

Conventions :
- **[V]** = vérifié sur une source ouverte pendant cette session (URL citée).
- **[NV]** = non vérifié pendant cette session (page bloquée aux robots, ou connaissance générale du rédacteur) : à contrôler avant de s'y fier. Ces éléments sont rangés dans les rubriques « Gaps ».
- **« extrait de recherche »** = l'information vient du résumé d'un moteur de recherche, pas d'une lecture de la page. Pour les fils de forum BrickLink et Eurobricks en particulier, le numéro de fil cité est celui que le moteur a renvoyé pour la requête ; **l'attribution d'une citation à un fil précis n'est pas garantie** (plusieurs fils étaient renvoyés ensemble). À traiter comme des témoignages d'utilisateurs, pas comme une documentation.
- Pages qui ont refusé la lecture automatique : aide BrickLink (HTTP 405), aide Rebrickable (402/403), forum Brick Owl (403), Eurobricks (403), brickwith.com (contenu rendu en JavaScript). Leur contenu n'est connu ici que par des extraits de moteur de recherche ou des guides tiers.

---

## 1. BrickLink : import de la Wanted List (XML), achat multi-boutiques, frais, douane hors UE

### Takeaway
BrickLink reste le canal le plus complet (neuf + occasion, pièces retirées), et son point d'entrée « fichier » est un XML `<INVENTORY>` à **coller** dans l'onglet « Upload BrickLink XML format » de `https://www.bricklink.com/v2/wanted/upload.page`, puis « Buy All » → Auto-select sur `https://www.bricklink.com/v2/wanted/buy.page`. Aucune API acheteur n'existe : l'import et le paiement sont manuels dans le navigateur. Depuis le 1er juillet 2026 la franchise douanière de 150 € a disparu : commander chez un vendeur hors UE (Royaume-Uni, États-Unis) coûte désormais TVA + 3 € de droit forfaitaire + 2 € de frais de traitement (depuis le 1er novembre 2026) par catégorie d'articles, plus les frais du transporteur ; il faut donc filtrer sur les vendeurs de l'UE.

### Cited Findings

**Format et import**
- Page d'import : `https://www.bricklink.com/v2/wanted/upload.page`. Procédure : se connecter, choisir l'onglet **« Upload BrickLink XML format »** (pas l'onglet fichier), **coller le texte XML** dans la zone, choisir « Add to » (nouvelle liste ou liste existante), « Proceed to verify items », puis « Add to Wanted List ». [V] — [HTBI-MOC, guide XML](https://htbi-moc.com/blogs/guides/how-to-use-xml-parts-list-bricklink-brickowl)
- Structure minimale confirmée : enveloppe `<INVENTORY>` contenant des `<ITEM>` avec `<ITEMTYPE>P</ITEMTYPE>`, `<ITEMID>3001</ITEMID>`, `<COLOR>11</COLOR>` (identifiant de couleur du catalogue BrickLink), `<MINQTY>4</MINQTY>`. [V] — [HTBI-MOC](https://htbi-moc.com/blogs/guides/how-to-use-xml-parts-list-bricklink-brickowl)
- **Pas de déclaration XML** : la ligne `<?xml version="1.0"?>` provoque l'erreur « Content is not allowed in prolog » ; il faut la supprimer avant le premier `<INVENTORY>`. Le message « Unsupported file type » signifie qu'on est sur le mauvais onglet. [V] — [HTBI-MOC](https://htbi-moc.com/blogs/guides/how-to-use-xml-parts-list-bricklink-brickowl)
- L'esperluette `&` et les caractères HTML doivent être échappés (`&amp;`) dans les uploads XML BrickLink ; règle documentée pour l'upload d'inventaire, à appliquer par prudence au champ `<REMARKS>`. [V, extrait de recherche] — [BrickLink help 198](https://bricklink.com/help.asp?helpID=198), [BrickLink help 22](https://www.bricklink.com/help.asp?helpID=22)
- La page d'aide officielle du format Wanted List est [BrickLink help 207](https://www.bricklink.com/help.asp?helpID=207) ; elle porte un bandeau « PAGE UNDER CONSTRUCTION – some information may be incorrect ». [V, titre vu dans les résultats de recherche ; contenu non lu]
- L'import accepte aussi, par l'autre onglet (fichier), des fichiers BrickStore/BrickStock `.bsx`, LDraw, LDD et Studio. [V, extrait de recherche] — [fil BrickLink 256883](https://www.bricklink.com/messageThread.asp?ID=256883)
- BrickLink **n'accepte pas le CSV** pour les listes de pièces. [V, extrait de recherche] — [fil BrickLink 342572](https://www.bricklink.com/messageThread.asp?ID=342572)
- Les anciens identifiants de pièces (avant fusion de variantes) peuvent être ignorés ou faire échouer l'import. [V, extrait de recherche] — [message BrickLink 1466605](https://store.bricklink.com/message.asp?ID=1466605)
- `<WANTEDLISTID>` : les numéros de liste sont propres à chaque membre ; un fichier copié d'un autre compte doit voir ce numéro changé ou retiré. [V, extrait de recherche] — [fil BrickLink 365691](https://www.bricklink.com/messageThread.asp?ID=365691)
- Un gros fichier peut être découpé en plusieurs morceaux importés successivement dans la même liste (conseil de forum, pas de limite chiffrée trouvée). [V, extrait de recherche] — [fil BrickLink 375746](https://www.bricklink.com/messageThread.asp?ID=375746)
- Studio : `File > Export As > BrickLink Wanted List XML`, puis `Want > Upload` sur BrickLink ; les pièces non reconnues doivent être ajoutées à la main. [V] — [The Earl of Bricks, Stud.io to BrickLink Ordering Guide](https://theearlofbricks.com/blog-studio-to-bricklink-ordering/)
- BrickStore (libre) exporte une Wanted List XML **dans le presse-papiers** ; les prix du document deviennent des prix maximum. [V, extrait de recherche] — [fil BrickLink 337967](https://www.bricklink.com/messageThread.asp?ID=337967)

Exemple minimal (champs de base vérifiés ; couleur 5 = rouge, 11 = noir dans la numérotation BrickLink) :

```xml
<INVENTORY>
  <ITEM>
    <ITEMTYPE>P</ITEMTYPE>
    <ITEMID>3001</ITEMID>
    <COLOR>5</COLOR>
    <MINQTY>4</MINQTY>
  </ITEM>
  <ITEM>
    <ITEMTYPE>P</ITEMTYPE>
    <ITEMID>3023</ITEMID>
    <COLOR>11</COLOR>
    <MINQTY>12</MINQTY>
  </ITEM>
</INVENTORY>
```

**Achat : Buy All, Auto-select, Easy Buy**
- Aide officielle : « Buy All or Buy # Selected – Look for stores that can best satisfy all or the selected items ». [V, extrait de recherche] — [BrickLink help 1](https://www.bricklink.com/help.asp?helpID=1)
- Page d'achat : `https://www.bricklink.com/v2/wanted/buy.page` ; on y choisit la liste, puis on contrôle état, quantité, destination, minimum de commande et total avant paiement. [V] — [HTBI-MOC](https://htbi-moc.com/blogs/guides/how-to-use-xml-parts-list-bricklink-brickowl)
- Auto-select crée des « pré-paniers » chez les boutiques retenues, à transformer en paniers puis en commandes ; alternative : choisir les boutiques à la main, classées par nombre d'articles/lots couverts. [V, extrait de recherche] — [fil BrickLink 370951](https://www.bricklink.com/messageThread.asp?ID=370951), [fil BrickLink 339413](https://www.bricklink.com/messageThread.asp?ID=339413)
- Filtres disponibles sur la page Buy : exclusion des boutiques « that do not ship to me », filtre pays/région, case « Select stores when item price is lower than store Minimum Buy ». [V, extraits de recherche] — [fil BrickLink 352859](https://www.bricklink.com/messageThread.asp?ID=352859), [fil BrickLink 367689](https://www.bricklink.com/messageThread.asp?ID=367689)
- **Easy Buy n'a pas de filtre** : pour restreindre par pays, les utilisateurs renvoient vers la page Buy + Auto-select. [V, extrait de recherche] — [fil BrickLink 350240](https://studio.bricklink.com/messageThread.asp?ID=350240)
- Réglages décrits par un guide : nombre maximal de boutiques (5 ou 6 favorise le regroupement), minimum de commande par boutique, filtre géographique. [V] — [The Earl of Bricks](https://theearlofbricks.com/blog-studio-to-bricklink-ordering/)
- Auto-select peut choisir beaucoup de boutiques et faire « exploser » les frais de port ; astuce : mettre temporairement des boutiques en « least favourite » pour forcer une autre sélection. [V, extrait de recherche] — [fil BrickLink 343413](https://studio.bricklink.com/messageThread.asp?ID=343413)
- Une commande type se répartit sur **3 à 10 vendeurs** ; dans un exemple à 6 boutiques, le port ajoute **30 à 50 %** au coût des pièces. [V] — [The Earl of Bricks](https://theearlofbricks.com/blog-studio-to-bricklink-ordering/)
- Pièges : l'algorithme ne propose pas de substitution ; « problème des cinq dernières pièces » (quelques pièces rares déclenchent un port complet) ; stocks parfois non à jour ; critère de fiabilité conseillé : > 99 % d'avis positifs et > 100 transactions. [V] — [The Earl of Bricks](https://theearlofbricks.com/blog-studio-to-bricklink-ordering/)
- Le vendeur ajoute souvent les frais de port réels **après** la commande (facture), et « commander dix pièces à dix vendeurs, c'est payer dix fois les frais de port ». [V, extrait de recherche] — [Brickollect, BrickLink vs eBay](https://brickollect.fr/bricklink-vs-ebay/)

**Port depuis des vendeurs français (exemples)**
- La boutique française « LA PETITE BRIQUE » propose Chronopost, lettre verte avec ou sans suivi et Mondial Relay ; lettre suivie exigée dès 10 € d'achat. [V, extrait de recherche] — [store.bricklink.com/gilles78120](https://store.bricklink.com/gilles78120)
- Kisli : lettre suivie jusqu'à 3 kg (« service le moins cher avec suivi ») et Mondial Relay avec assurance forfaitaire de 25 €. [V, extrait de recherche] — [bricks.kisli.com](https://bricks.kisli.com/bricklink/home/fr)
- Anecdote Brickpirate : un vendeur français a facturé 5,70 € de « Colissimo » pour un envoi arrivé en lettre. [V, extrait de recherche] — [forum Brickpirate](https://forum.brickpirate.net/viewtopic.php?f=94&t=3596&hilit=bricklink&start=260)
- Tarifs de référence hors BrickLink (boutiques françaises de vente directe) : lettre verte suivie 5,30 € à domicile, Mondial Relay 5,90 €. [V, extrait de recherche] — [Le Club des Gemmes](https://leclubdesgemmes.fr/livraison/)

**Douane et TVA pour un vendeur hors UE (Royaume-Uni, États-Unis, Chine)**
- Depuis le **1er juillet 2026**, droit de douane forfaitaire de **3 € par catégorie d'articles** pour les ventes à distance de valeur ≤ 150 € (deux articles identiques = une catégorie ; un t-shirt + un jouet = deux). [V] — [douane.gouv.fr, Petits colis](https://www.douane.gouv.fr/petits-colis-ce-qui-change-pour-vos-achats-en-ligne)
- Depuis le **1er novembre 2026**, **frais de traitement de 2 € par catégorie**, sans seuil de valeur ; pour un colis ≤ 150 € le total est donc 5 € par catégorie, hors TVA à l'importation et frais du transporteur. Au-delà de 150 € : 2 € + droits de douane de droit commun. [V] — [douane.gouv.fr](https://www.douane.gouv.fr/petits-colis-ce-qui-change-pour-vos-achats-en-ligne)
- La « taxe petits colis » française de 2 € (mars 2026) a été abrogée le 1er juillet 2026 et remplacée par le droit forfaitaire européen. [V] — [douane.gouv.fr](https://www.douane.gouv.fr/petits-colis-ce-qui-change-pour-vos-achats-en-ligne)
- Base juridique : règlement (UE) 2026/382 du 11 février 2026 ; mesure temporaire jusqu'au 1er juillet 2028. [V, extrait de recherche] — [Commission européenne, DG TAXUD](https://taxation-customs.ec.europa.eu/news/guidance-and-legal-text-temporary-flat-fee-low-value-imports-which-will-apply-until-1-july-2028-2026-06-08_en)
- Ces sommes sont dues par la plateforme, le vendeur ou le transporteur et peuvent être incluses dans le prix ou réclamées ensuite ; la douane ne contacte pas les particuliers (alerte aux arnaques). [V] — [douane.gouv.fr](https://www.douane.gouv.fr/petits-colis-ce-qui-change-pour-vos-achats-en-ligne)
- La TVA s'applique à toute marchandise importée d'un pays hors UE (depuis 2021). [V, extrait de recherche] — [aide La Poste](https://aide.laposte.fr/contenu/de-l-etranger-et-l-outre-mer-vers-la-metropole-quels-sont-les-droits-et-taxes-a-payer-a-l-importation)
- Frais de gestion La Poste : forfaitaires, variables selon le type d'envoi (Colissimo ou lettre/petit paquet) et le mode de paiement (en ligne, facteur, bureau), prélevés **uniquement si des droits et taxes sont dus**. [V] — [aide La Poste, frais de gestion](https://aide.laposte.fr/contenu/pourquoi-la-poste-applique-des-frais-de-gestion-a-l-importation)
- Un exemple de La Poste mentionne « + 2 € si vous payez en ligne sur laposte.fr ». [V, extrait de recherche] — [laposte.fr, payer les frais de douane](https://www.laposte.fr/conseils-pratiques/comment-payer-frais-de-douane-colis-international)

**API**
- L'API officielle BrickLink (`https://api.bricklink.com/api/store/v1`) couvre : Order, User Inventory, Catalog Item (dont `GET /items/{type}/{no}/price`), Feedback, Color, Category, Push Notification. **Aucun point d'entrée Wanted List, panier ou passage de commande** ; `GET /orders?direction=out` est en lecture seule. [V] — [BrickLink API Manual](https://static.bricklink.com/alpha/default/api_wiki.html)
- Authentification OAuth 1.0 (HMAC-SHA1), clé consommateur liée au compte, **adresses IP statiques à enregistrer**, jetons sans expiration. [V] — [BrickLink API Manual](https://static.bricklink.com/alpha/default/api_wiki.html)
- Un module PowerShell tiers récupère les Wanted Lists en interrogeant le site web avec la session de l'utilisateur, faute d'API. [V, extrait de recherche] — [PowerShell Gallery, Bricklink](https://powershellgallery.com/packages/Bricklink/1.0.17/Content/public/Get-WantedList.ps1)

### Inferences
- Toutes les pièces LEGO relevant vraisemblablement de la même position tarifaire (jouets de construction), une commande BrickLink hors UE compterait pour **une seule catégorie** : 3 € + 2 € + TVA 20 % + frais de gestion du transporteur. C'est une déduction à partir de la règle « par catégorie » ; non confirmé par une source propre aux LEGO.
- Pour un outil logiciel, la sortie « quasi un clic » pour BrickLink est : (1) générer le XML sans prologue, (2) le copier dans le presse-papiers, (3) ouvrir `https://www.bricklink.com/v2/wanted/upload.page`. L'utilisateur colle, vérifie, clique « Buy All », règle les filtres (ship to me, UE/France, minimum buy) et paie boutique par boutique.
- Restreindre aux vendeurs UE (France, Allemagne, Pays-Bas) est devenu presque obligatoire depuis juillet 2026 pour les petites commandes : 5 € de charges fixes + frais de gestion pèsent lourd sur un colis de 20 à 50 €.
- L'outil doit convertir les couleurs (LDraw/Rebrickable → identifiants BrickLink) et les références de pièces (variantes de moule) ; c'est la première cause d'échec d'import.

### Gaps
- **[NV] Liste complète des balises** (rappel de la page d'aide 207, non relue ici) : `ITEMTYPE` (P pièce, S set, M minifig, G gear, B book, C catalogue, I notice, O boîte), `ITEMID`, `COLOR`, `MAXPRICE`, `MINQTY`, `QTYFILLED`, `CONDITION` (N neuf, U occasion, X indifférent), `REMARKS`, `NOTIFY` (Y/N), `WANTEDSHOW` (Y/N), `WANTEDLISTID`. Exemple complet à valider :
  ```xml
  <INVENTORY>
    <ITEM>
      <ITEMTYPE>P</ITEMTYPE>
      <ITEMID>3001</ITEMID>
      <COLOR>5</COLOR>
      <MAXPRICE>0.25</MAXPRICE>
      <MINQTY>4</MINQTY>
      <CONDITION>N</CONDITION>
      <REMARKS>MOC-chateau</REMARKS>
      <NOTIFY>N</NOTIFY>
    </ITEM>
  </INVENTORY>
  ```
- Limite de taille de l'upload (nombre de lots ou d'octets) : aucun chiffre trouvé.
- Nombre de boutiques pour une commande de 200 à 500 pièces en France : pas de statistique ; seule la fourchette générale « 3 à 10 vendeurs » est sourcée.
- Grille tarifaire réelle des vendeurs français/allemands/néerlandais (lettre suivie, Mondial Relay, Colissimo, DHL) : variable par boutique, visible seulement dans les conditions de chaque boutique.
- Montants exacts des frais de gestion La Poste en 2026 (grille non récupérée).
- **[NV]** Moyens de paiement (PayPal, paiement sur site par carte), « instant checkout », absence de frais acheteur : non revérifiés.
- **[NV]** Collecte de la TVA par BrickLink via IOSS pour les commandes ≤ 150 € venant de vendeurs hors UE : non revérifié ; et aucune source sur la manière dont BrickLink traite le nouveau droit de 3 € et les 2 € de traitement.
- **[NV]** Lien profond vers une pièce/couleur du catalogue (`catalogitem.page?P=3001&C=5`) : non revérifié.
- Une note Flexport de décembre 2025 annonçait déjà des frais de traitement pour novembre 2026 ; la date est confirmée par la douane française, mais leur perception concrète par les transporteurs n'est pas documentée.

---

## 2. BrickOwl : formats d'import de wishlist, outil d'achat, API

### Takeaway
BrickOwl est le seul grand marché de pièces qui expose une **API utilisable côté acheteur** : création de wishlist et de lots, et surtout `catalog/cart_basic` qui crée un panier chiffré à partir de Design IDs + identifiants de couleur LEGO et renvoie un identifiant de panier que l'utilisateur ouvre par URL. Son import web accepte le XML BrickLink (identique à celui de la section 1), ce qui permet de réutiliser le même fichier. Sa base de vendeurs est plus petite (environ 2 000 boutiques).

### Cited Findings
- Page d'import : `https://www.brickowl.com/wishlist/import`, option « BrickLink XML » (coller le texte si demandé), puis vérification des pièces et couleurs. [V] — [HTBI-MOC](https://htbi-moc.com/blogs/guides/how-to-use-xml-parts-list-bricklink-brickowl)
- BrickOwl : « If you have a parts list file, you can import it. Once your Wishlist is full up, use the buy tool to buy the items. » [V, extrait de recherche] — [brickowl.com/wishlist](https://www.brickowl.com/wishlist)
- Le téléverseur de fichier séparé sert aux formats **Studio `.io`** et **BrickStore `.bsx`** ; y déposer un XML peut produire « unsupported format ». [V, extrait de recherche] — [HTBI-MOC](https://htbi-moc.com/blogs/guides/how-to-use-xml-parts-list-bricklink-brickowl)
- Option « BrickStore XML » par collage dans la page d'import. [V, extrait de recherche] — [forum Brick Owl 15975](https://forum.brickowl.com/discussion/15975/the-other-site-wanted-list-transfer)
- Option « Brick Owl CSV » à trois colonnes : numéro d'article, quantité, état. [V, extrait de recherche] — [forum Brick Owl 16985](https://www.brickowl.com/forum/thread/16985)
- Import historique depuis LEGO Digital Designer (LXF), LDraw et BrickStore. [V, extrait de recherche] — [The Brick Fan](https://www.thebrickfan.com/?p=7210)
- Les modèles Studio passent mal : des utilisateurs disent que la voie LDraw « ne marche pas toujours bien ». [V, extrait de recherche] — [forum Brick Owl 16877](https://www.brickowl.com/forum/thread/16877)
- **L'import met l'état à « Any »** : il faut passer toutes les lignes à « New » si l'on veut du neuf. [V, extrait de recherche] — [Bobby Brix](https://store.bobbybrix.com/blogs/news/how-to-buy-lego-parts-using-xml-or-csv-files-from-premium-instructions)
- BrickOwl se synchronise directement avec les listes de pièces Rebrickable. [V, extrait de recherche] — [MOCBoxing](https://mocboxing.com/pages/where-to-buy-lego-parts)
- BrickOwl compte près de 2 000 boutiques (commentaire de l'auteur de Brickonomics, mars 2026). [V] — [The Brick Blogger](https://thebrickblogger.com/2026/03/how-i-built-brickonomics-smart-algorithms-to-save-money-on-lego/)

**API BrickOwl (lue directement sur la documentation)** — [Brick Owl API docs](https://www.brickowl.com/api_docs)
- `POST https://api.brickowl.com/v1/catalog/cart_basic` : « Create a catalog cart using Design IDs and Lego Color IDs and get a total price in the currency of the country. The cart ID can be passed to /catalog_cart_load/ID for a user to access it. » Arguments : `items`, `condition` (new, usedn, …), `country` (code ISO2). Quota : **100 requêtes par jour**. [V]
  ```json
  {"items":[{"design_id":"3034","color_id":21,"qty":"1"},{"design_id":"3004","color_id":23,"qty":"2"}]}
  ```
- Wishlist : `GET /v1/wishlist/lists`, `GET /v1/wishlist/lots`, `POST /v1/wishlist/create_list` (`name`, `description`, `public` ; 500/jour), `POST /v1/wishlist/create_lot` (`wishlist_id`, `boid`, `color_id` Brick Owl obligatoire pour les pièces ; 50 000/jour), `POST /v1/wishlist/update` (`minimum_quantity`, `maximum_price`, `note`, `minimum_condition`), `POST /v1/wishlist/delete_lot`. [V]
- Formulaire web sans clé : POST vers `https://www.brickowl.com/addtowishlist` avec le paramètre `data` : [V]
  ```json
  {"items":[{"boid":"44980-38","qty":"2"},{"boid":"108285-41","qty":"5"}]}
  ```
- Ajout au panier d'une boutique : POST vers `https://STORESUBDOMAIN.brickowl.com/addtocart`, `data` = `{"items":[{"lot_id":"36235","qty":"1"}]}`. [V]
- Conversion d'identifiants : `GET /v1/catalog/id_lookup` et `GET /v1/catalog/id_list` (correspondance en masse BOID ↔ autres identifiants) ; `catalog/availability` ; `catalog/bulk` soumis à approbation. [V]
- `POST /v1/bulk/batch` : jusqu'à 50 requêtes groupées, 100 requêtes/minute. [V]

### Inferences
- Chaîne la plus automatisable trouvée : script → `catalog/cart_basic` (Design ID + couleur LEGO + `country=FR`) → URL `https://www.brickowl.com/catalog_cart_load/<ID>` à ouvrir par l'utilisateur, qui n'a plus qu'à valider et payer. Le paiement reste manuel. Le chemin exact de l'URL (domaine, préfixe) est déduit du texte de la documentation et doit être testé.
- Un même XML BrickLink sert aux deux marchés ; l'outil peut donc produire un seul fichier pour BrickLink et BrickOwl.
- Avec environ 2 000 boutiques, la couverture d'une liste de 200 à 500 pièces par des vendeurs UE est probablement moins bonne que sur BrickLink : plus de pièces manquantes ou plus de boutiques.

### Gaps
- Liste officielle et actuelle des formats de la page d'import (Rebrickable CSV ? LDraw ? LXF ?) : page d'aide non lue ; seules des mentions de forum et de guides existent, certaines anciennes.
- Fonctionnement précis de l'outil « Buy » (critère d'optimisation, filtres pays/UE, prise en compte du port) : aucune source lue.
- Part des boutiques BrickOwl situées dans l'UE ou en France, frais de port types vers la France : non trouvés.
- **[NV]** Collecte TVA/IOSS par BrickOwl, absence de frais acheteur, moyens de paiement : non revérifiés.
- Conditions d'obtention d'une clé API pour un simple acheteur et de l'accès à `cart_basic` : à tester.
- Syntaxe exacte du « Brick Owl CSV » (en-tête, séparateur) : non confirmée.

---

## 3. LEGO Pick a Brick (lego.com/fr-fr) : import de liste, frais, délais, limites

### Takeaway
En décembre 2026, la page française Pick a Brick propose bien un bouton **« Envoyer la liste »** : fichier CSV, JSON ou LXFML, 5 Mo maximum, **200 pièces différentes** au plus, identifiées par **Element ID** (pièce + couleur) et quantité. Frais en France : **6 € de frais de service sous 12 €** de panier Pick a Brick, **5,95 € de livraison sous 55 €**, gratuit à partir de 55 € ; délai annoncé **8 jours ouvrés** ; pas de point relais ni d'express. C'est le canal le plus simple (un seul colis, un seul paiement, pas de douane), limité aux éléments actuellement produits.

### Cited Findings
- Page FR : bouton « Envoyer la liste » ; « Vous pouvez envoyer une liste contenant jusqu'à 200 pièces différentes ici » ; formats **CSV, JSON, LXFML** ; **5 Mo** maximum ; le fichier contient les numéros d'élément et les quantités ; modèles CSV et JSON fournis ; frais de service de 6 € sous 12 €. [V, lu le 8 déc. 2026] — [lego.com/fr-fr Pick a Brick](https://www.lego.com/fr-fr/pick-and-build/pick-a-brick)
- Modèle CSV officiel (en-tête exact) : [V] — [New Elementary, 17 oct. 2024](https://www.newelementary.com/2024/10/pick-brick-new-upload-feature-now-live.html)
  ```csv
  elementId,quantity
  300321,18
  300121,999
  ```
- Modèle JSON officiel : [V] — [New Elementary, 17 oct. 2024](https://www.newelementary.com/2024/10/pick-brick-new-upload-feature-now-live.html)
  ```json
  [
    { "elementId": "300321", "quantity": 18 },
    { "elementId": "300121", "quantity": 999 }
  ]
  ```
- Il faut les **Element IDs** (qui codent forme et couleur), pas les Design IDs ; **999 exemplaires maximum** par élément. [V] — [New Elementary, 17 oct. 2024](https://www.newelementary.com/2024/10/pick-brick-new-upload-feature-now-live.html)
- Limite de 400 éléments différents aux États-Unis, 200 au Royaume-Uni (vérifié le 26 oct. 2026). [V] — [BrickIDFinder, mis à jour le 19 nov. 2026](https://www.brickidfinder.com/lego-pick-a-brick)
- Depuis novembre 2024 (Royaume-Uni et Allemagne d'abord) : acceptation du **CSV natif de BrickLink Studio** sans modification et des fichiers **LXFML** de LDD ; affichage et **téléchargement de la liste des pièces introuvables** ; téléchargement du panier en CSV. [V] — [New Elementary, 16 nov. 2024](https://www.newelementary.com/2024/11/pick-brick-germany-and-uk-get-upload.html)
- Frais France (page « Livraison », version en-fr) : livraison standard 5,95 € jusqu'à 55 €, gratuite à partir de 55 € de marchandises ; **frais de service de 6 € pour Pick a Brick, supprimés si le panier atteint 12 €** ; « allow 8 working days » ; pas de livraison express ni en point de retrait ; les pièces en rupture sont retirées et non facturées. [V, lu le 8 déc. 2026] — [lego.com/en-fr shipping-handling](https://lego.com/en-fr/page/shipping-handling)
- La distinction Bestseller/Standard a été **supprimée en Europe** : depuis décembre 2024 toutes les pièces partent d'un entrepôt polonais, délais typiques de 1 à 2 semaines (l'article se contredit ailleurs avec « entrepôt : Danemark » et « 28 jours ouvrés »). [V] — [StoneWars, mis à jour le 3 mars 2026](https://stonewars.com/pick-a-brick/)
- Le Royaume-Uni et l'Allemagne utilisent le même entrepôt (Pologne) que le reste du monde hors Amérique du Nord. [V] — [New Elementary, 16 nov. 2024](https://www.newelementary.com/2024/11/pick-brick-germany-and-uk-get-upload.html)
- Seules les pièces de l'assortiment courant sont disponibles ; les nouveautés arrivent environ 4 mois après la sortie des sets ; neuf uniquement ; les commandes donnent des points Insiders. [V] — [StoneWars](https://stonewars.com/pick-a-brick/)
- Les prix changent par vagues : le 24 novembre 2026, LEGO a modifié le prix de **1 604 éléments** en Europe, Australie et Nouvelle-Zélande ; plus de 600 nouvelles pièces ajoutées le 1er décembre 2026. [V, sommaire du site] — [New Elementary](https://www.newelementary.com/2024/11/pick-brick-germany-and-uk-get-upload.html)
- Prix d'exemple (États-Unis, 26 oct. 2026) : plaque d'angle 2420 0,07 $ ; tuile 1x4 2431 0,13 $ ; plaque 6x6 3958 0,52–0,60 $ ; plaque 4x10 3030 0,62 $ ; élément imprimé 3,91 $. [V] — [BrickIDFinder](https://www.brickidfinder.com/lego-pick-a-brick)
- Pick a Brick n'est « pas toujours moins cher » que BrickLink ; comparer le coût total livré. [V] — [BrickIDFinder](https://www.brickidfinder.com/lego-pick-a-brick)
- Générer le fichier : Rebrickable (liste de pièces → `Export Parts > LEGO Pick a Brick CSV`, compte gratuit) ; Brickset exporte aussi les pièces voulues au format Pick a Brick. [V] — [New Elementary, 17 oct. 2024](https://www.newelementary.com/2024/10/pick-brick-new-upload-feature-now-live.html), [Brickset](https://brickset.com/article/114652/new-feature-upload-wanted-parts-to-pick-a-brick)
- Recherche par URL : `…/pick-and-build/pick-a-brick?query=3710` (paramètre `query` visible dans une URL indexée). [V, URL de résultat de recherche] — [lego.com/en-nl](https://www.lego.com/en-nl/pick-and-build/pick-a-brick?query=3710)
- Extension de navigateur tierce « BrickHunter » pour Pick a Brick. [V, extrait de recherche] — [Chrome Web Store](https://chrome.google.com/webstore/detail/brickhunter/plhoblcmafoglbnhekjmegkknhifedne)

### Inferences
- Barème pratique France (déc. 2026) : panier < 12 € → +6 € +5,95 € ; 12 € à 54,99 € → +5,95 € ; ≥ 55 € → 0 €. Les paliers s'appliquant au total de la commande LEGO.com, compléter avec un set peut effacer les frais.
- Un MOC de plus de 200 références différentes exige plusieurs fichiers importés à la suite ; l'outil doit découper par blocs de 200 lignes.
- L'outil doit disposer d'une table (Design ID, couleur) → Element ID ; un même couple peut avoir plusieurs Element IDs et tous ne sont pas en vente. Rebrickable fournit cette correspondance. Stratégie robuste : importer, télécharger la liste des pièces introuvables, basculer ces lignes vers BrickLink/BrickOwl.
- Les questions posées sur Bestseller/Standard (envois séparés, frais de 3 € sous 14 €, 10–15 jours ouvrés) décrivent l'ancien système : elles ne s'appliquent plus à la France fin 2026 (un seul barème 6 €/12 €).

### Gaps
- La page fr-fr mentionne CSV/JSON/LXFML mais ne dit pas explicitement si le CSV natif de Studio est accepté en France (confirmé seulement pour UK/DE en 2024).
- Prix unitaires en euros en France fin 2026 pour les briques courantes : non relevés (seuls des prix USD sont sourcés).
- Délai réel constaté en France (8 jours ouvrés annoncés) : pas de retour d'expérience daté trouvé.
- Aucune API ni lien profond qui pré-remplisse un panier Pick a Brick : rien trouvé ; l'import de fichier dans le navigateur semble la seule voie.
- Murs Pick a Brick en LEGO Store : seuls des prix allemands sont cités (boîte 10,99 € petite, 19,99 € grande, via StoneWars repris par [BrickIDFinder](https://www.brickidfinder.com/lego-pick-a-brick)) ; prix français non vérifiés ; choix limité et impossible à piloter par une liste.

---

## 4. Rebrickable comme plaque tournante : formats d'import/export, « Buy Parts », API

### Takeaway
Rebrickable sert de convertisseur universel : il importe CSV/TSV Rebrickable-Brickset-Peeron, XML BrickLink/BrickStore, LDraw `.ldr/.mpd`, LDD `.lxf` et Studio, connaît les identifiants externes (BrickLink, BrickOwl, LEGO, LDraw) et exporte notamment le CSV Pick a Brick et le XML BrickLink. Un compte gratuit suffit pour les listes de pièces. Son API v3 gère les listes de pièces de l'utilisateur, mais Rebrickable ne vend rien : il renvoie vers les boutiques.

### Cited Findings
- Formats acceptés à l'import : « Rebrickable, Brickset, Peeron CSV/TSV ; BrickLink Orders/Inventory ou BrickStore XML ; LDraw MPD/LDR ; LEGO Digital Designer LXF ; BrickLink Studio ». [V, via extrait de recherche et article] — [New Elementary, 17 oct. 2024](https://www.newelementary.com/2024/10/pick-brick-new-upload-feature-now-live.html)
- Export « **LEGO Pick a Brick CSV** » depuis l'onglet Inventory d'un set ou depuis une liste de pièces (`My LEGO > My Part Lists > Export Parts`) ; un **compte gratuit** est nécessaire. [V] — [New Elementary, 17 oct. 2024](https://www.newelementary.com/2024/10/pick-brick-new-upload-feature-now-live.html)
- « Buy Parts » fournit la liste des boutiques BrickLink ayant les pièces ; celles-ci peuvent aller **directement dans un panier BrickLink** ou être exportées vers une Wanted List BrickLink. [V, extrait de recherche] — [fil BrickLink 358149](https://www.bricklink.com/messageThread.asp?ID=358149)
- Les listes Rebrickable s'importent dans une Wanted List BrickLink. [V, extrait de recherche] — [fil BrickLink 352465](https://www.bricklink.com/messageThread.asp?ID=352465)
- Rebrickable exporte en XML importable dans BrickOwl. [V, extrait de recherche] — [fil BrickLink 340760](https://www.bricklink.com/messageThread.asp?ID=340760)
- Chaîne signalée : Wanted List BrickLink → liste Rebrickable → CSV Pick a Brick ; la quantité déjà possédée (« have ») n'est pas prise en compte. [V, commentaire] — [New Elementary, 16 nov. 2024](https://www.newelementary.com/2024/11/pick-brick-germany-and-uk-get-upload.html)
- L'estimation de coût de l'onglet Inventory est un ordre de grandeur fondé sur les prix BrickLink. [V, extrait de recherche] — [ScruffyBrickHerder](https://scruffybrickherder.com/how-to-order-parts/)
- API v3 : points d'entrée `/users/{user_token}/partlists/{list_id}/parts/`, `/users/{user_token}/parts/`, `/users/{user_token}/allparts/`, `/sets/{set_num}/parts/` ; limitation de débit avec message « Request was throttled ». [V, lu directement] — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- L'API expose les identifiants externes BrickLink et BrickOwl et ne fournit **aucune donnée de prix**. [V, extrait de recherche] — [Microsoft Learn, connecteur Rebrickable](https://learn.microsoft.com/en-us/connectors/rebrickableip/)

### Inferences
- Pour l'outil, deux usages : (a) source de données hors ligne (tables de correspondance pièces/couleurs/Element IDs) pour produire soi-même XML BrickLink et CSV Pick a Brick ; (b) hub en ligne où l'utilisateur dépose un seul fichier puis clique sur Buy Parts.
- La voie (a) évite un compte et une étape manuelle ; la voie (b) ajoute des clics mais profite de la comparaison multi-boutiques de Rebrickable.

### Gaps
- **[NV] Syntaxe exacte du CSV Rebrickable** (page d'aide inaccessible) ; forme connue, à valider :
  ```csv
  Part,Color,Quantity
  3001,4,4
  3023,0,12
  ```
  (identifiants de couleur Rebrickable, alignés sur LDraw : 4 = rouge, 0 = noir).
- **[NV] Ligne LDraw de type 1** (une pièce) : `1 <couleur> x y z a b c d e f g h i <fichier.dat>`, par exemple `1 4 0 0 0 1 0 0 0 1 0 0 0 1 3001.dat`. Spécification LDraw non relue pendant cette session.
- **[NV] BrickStore `.bsx`** : XML `<BrickStoreXML><Inventory><Item><ItemID>3001</ItemID><ItemTypeID>P</ItemTypeID><ColorID>5</ColorID><Qty>4</Qty>…` : non revérifié.
- Liste actuelle des boutiques proposées par « Buy Parts » (BrickLink, BrickOwl, Pick a Brick, Webrick, autres) et des formats d'export : page d'aide non lue.
- Méthodes d'écriture de l'API (création de liste, ajout de pièces en masse par POST) : la présence des points d'entrée est confirmée, pas le détail des verbes ; à vérifier dans le Swagger.
- Existence d'une URL d'import profonde (du type « import par URL ») : rien trouvé.
- Ce que le compte gratuit ne permet pas (fonctions Pro) : non documenté ici.

---

## 5. Alternatives et briques compatibles livrables en France

### Takeaway
Les alternatives se répartissent en deux familles : revendeurs européens de pièces LEGO neuves (ToyPro, Pays-Bas : un seul colis, port à partir de 4,85 €, gratuit dès 150 €, pas d'import de liste trouvé) et pièces compatibles Gobricks (Webrick, désormais redirigé vers **brickwith.com**, « Gobricks Official Shop », qui a un outil d'import de liste). Les compatibles expédiés depuis la Chine supportent depuis 2026 le droit de 3 € et les 2 € de traitement en plus de la TVA. Acheter des briques compatibles est licite ; le risque juridique porte sur les copies de minifigurines et de modèles protégés.

### Cited Findings

**ToyPro (Pays-Bas)**
- « 35 000+ articles LEGO différents », tout en stock et expédié depuis son propre entrepôt ; bureaux aux Pays-Bas et aux États-Unis. [V, extrait de recherche] — [toypro.com](https://www.toypro.com/)
- Livraison France : gratuite dès 150 € sur pièces et minifigurines, sinon à partir de 4,85 € (petit colis) ; **frais de service de 1,95 € sous 15 €** de panier (page promotionnelle, date exacte non précisée). [V, extrait de recherche] — [Dealabs](https://www.dealabs.com/codes-promo/15-de-reduction-sur-les-pieces-et-figurines-lego-chez-toypro-jusquau-30-novembre-3473293)
- Achat par recherche (description, Design ID, Element ID) ou par numéro de set pour commander les pièces manquantes ; **aucune fonction d'import de liste mentionnée** ; plus de 18 000 pièces uniques sur cette page ; crédits de fidélité. [V] — [ToyPro, comment acheter des pièces](https://www.toypro.com/us/news/170/how-do-i-buy-individual-lego-r-bricks-and-pieces)
- Avis partagés sur la livraison : « rapide mais onéreuse », parfois « assez longue ». [V, extrait de recherche] — [Trustpilot ToyPro](https://fr.trustpilot.com/review/toypro.com?page=5)

**Webrick / Brickwith / Gobricks (compatibles)**
- `https://www.webrick.com/toolkit` renvoie en 301 vers `https://www.brickwith.com/en/part-list/upload`, page intitulée « Bulk Order Bricks by Uploading a Part List – Brickwith | Gobricks Official Shop ». [V, redirection observée le 8 déc. 2026] — [brickwith.com](https://www.brickwith.com/en/part-list/upload)
- Webrick se décrit comme source de pièces alternatives pour MOC avec outil d'import de liste et Wanted List. [V, extrait de recherche] — [Trustpilot Webrick](https://www.trustpilot.com/review/webrick.com?page=2)
- Webrick génère la liste des pièces qu'il n'a pas en stock. [V, extrait de recherche] — [Eurobricks 171154](https://www.eurobricks.com/forum/forums/topic/171154-studio-parts-list/)
- Retours contrastés : colis arrivé en 14 jours, envoi Asie → Pays-Bas jugé rapide ; mais un avis de juillet 2024 parle de « pari » sur l'arrivée de la commande ; pièces de bonne qualité parfois rayées. [V, extraits de recherche] — [Trustpilot Webrick](https://www.trustpilot.com/review/webrick.com?page=2)
- Gobricks est une marque de Shantou Golds Precision Technology ; pièces jugées « assez correctes », références souvent en rupture. [V, extrait de recherche] — [notebook.zoeblade.com](https://notebook.zoeblade.com/Gobricks.html)
- Comparaison d'un vendeur de kits compatibles (source intéressée) : set de 3 000 pièces à 80–150 $ en compatibles contre 150–350 $ et plus via BrickLink. [V, extrait de recherche] — [The Earl of Bricks](https://theearlofbricks.com/blog-letbricks-vs-bricklink-mocs/)

**Boutiques françaises**
- Des vendeurs français opèrent sur BrickLink (« LA PETITE BRIQUE », « 1brick », Kisli) avec lettre suivie, Mondial Relay, Chronopost. [V, extraits de recherche] — [La Petite Brique](https://store.bricklink.com/gilles78120), [1brick](https://store.bricklink.com/FlorentJt), [Kisli](https://bricks.kisli.com/bricklink/home/fr)
- Le forum Brickpirate tient un fil « Bricklink – les boutiques des forumeurs ». [V, extrait de recherche] — [Brickpirate](https://www.brickpirate.net/forum/phpBB3/viewtopic.php?f=11&t=9700&start=120)

**Cadre juridique (bref)**
- CJUE, 2010 (Lego Juris) : la forme de la brique ne peut pas être une marque, car elle est exclusivement nécessaire à l'obtention d'un résultat technique ; les concurrents peuvent vendre des briques similaires dans l'UE. [V, extrait de recherche] — [Pinsent Masons](https://www.pinsentmasons.com/out-law/news/lego-brick-cannot-be-registered-as-a-trade-mark-rules-ecj)
- Tribunal de l'UE, 24 janvier 2024 (T-537/22, Delta Sport) : validité du **dessin ou modèle communautaire** d'une brique LEGO confirmée (exception des systèmes modulaires). [V, extrait de recherche] — [CURIA, communiqué 15/24](https://curia.europa.eu/jcms/upload/docs/application/pdf/2024-01/cp240015en.pdf)
- La minifigurine est protégée comme **marque tridimensionnelle** (enregistrée en 2000 ; recours de Best-Lock rejeté en 2015). [V, extrait de recherche] — [The Conversation](https://theconversation.com/how-lego-legally-locked-in-the-iconic-status-of-its-mini-figures-43489)
- Les charges d'importation 2026 (3 € + 2 € par catégorie, TVA) s'appliquent à tout colis expédié de hors UE, quel que soit le pays d'établissement de la plateforme. [V] — [douane.gouv.fr](https://www.douane.gouv.fr/petits-colis-ce-qui-change-pour-vos-achats-en-ligne)

### Inferences
- Pour l'acheteur particulier, commander des briques compatibles sans logo LEGO est licite ; le risque (saisie douanière pour contrefaçon) concerne surtout les minifigurines copiées, certaines formes couvertes par des dessins et modèles, et les copies de sets. Déduction à partir des décisions citées, pas un avis juridique.
- ToyPro convient aux petites listes de pièces courantes en un seul colis UE, mais sans import de fichier il n'offre pas de « un clic ».
- Brickwith/Webrick est le seul canal compatible avec import de liste repéré ; l'avantage de prix est à mettre en balance avec 2 à 4 semaines de délai probable, les charges d'importation et une disponibilité irrégulière.

### Gaps
- Formats exacts acceptés par l'outil d'import Brickwith/Webrick (XML BrickLink ? `.io` ? CSV Rebrickable ?), prix par pièce, port vers la France, prise en charge de la TVA et des droits (DDP ou non), minimum de commande : page rendue en JavaScript, non lisible ; à vérifier à la main.
- Nature exacte du lien Webrick → Brickwith (changement de nom, rachat) : seule la redirection est constatée.
- BlueBrixx, Gobricks via AliExpress, « Super Briques », « Briques Passion », boutiques du type Brickmania en UE : non recherchés faute de temps ; aucune donnée vérifiée.
- ToyPro : état des pièces (neuf/occasion), positionnement de prix face à BrickLink et Pick a Brick, délai vers la France, validité actuelle du barème 4,85 €/150 €/1,95 € : non confirmés par la page officielle de livraison.
- Aucune source ne confirme si l'arrêt T-537/22 a fait l'objet d'un pourvoi.

---

## 6. Outils d'optimisation de panier (prix des pièces + port)

### Takeaway
Le problème (répartir une liste sur plusieurs boutiques en minimisant pièces + port) est NP-difficile ; les outils existants utilisent des heuristiques. Sont disponibles : l'Auto-select intégré de BrickLink, l'outil Buy de BrickOwl, et **Brickonomics** (tiers, sur les données BrickOwl et Pick a Brick, annonce jusqu'à 30 % d'économie). Aucun n'expose d'API ou de ligne de commande documentée pour l'optimisation ; les projets libres (BrickStore, Brickficiency, PyBrick) restent des outils de bureau ou des scripts.

### Cited Findings
- Brickonomics (Mark Bouwman, lancé en 2023) : « Part Buying Assistant » qui cherche la combinaison de boutiques la moins chère ; listes importées depuis BrickOwl, Rebrickable ou BrickLink ; équilibre prix unitaires, port estimé et contraintes des boutiques (minimums) ; chaque pièce peut être vendue par plus de 200 boutiques. [V] — [The Brick Blogger, mars 2026](https://thebrickblogger.com/2026/03/how-i-built-brickonomics-smart-algorithms-to-save-money-on-lego/)
- L'auteur a essayé un modèle de programmation linéaire en nombres entiers avec Z3, qui ne passait pas à l'échelle ; la version finale repose sur des heuristiques. [V] — [The Brick Blogger](https://thebrickblogger.com/2026/03/how-i-built-brickonomics-smart-algorithms-to-save-money-on-lego/)
- Résultats annoncés par l'auteur : plus de 100 € économisés sur son premier grand MOC ; jusqu'à 30 % d'économie face aux outils de sélection d'autres plateformes ; ne bat pas toujours BrickLink pour les pièces rares. [V, déclaration de l'auteur] — [The Brick Blogger](https://thebrickblogger.com/2026/03/how-i-built-brickonomics-smart-algorithms-to-save-money-on-lego/)
- Brickonomics fonctionne avec **Brick Owl et Pick a Brick, pas avec les stocks BrickLink** (BrickLink n'a pas coopéré) ; aucune API ni CLI mentionnée. [V, commentaire de l'auteur] — [The Brick Blogger](https://thebrickblogger.com/2026/03/how-i-built-brickonomics-smart-algorithms-to-save-money-on-lego/)
- BrickStore : application libre de gestion de listes BrickLink (import/export, tarification). [V, extrait de recherche] — [github.com/rgriebl/brickstore](https://github.com/rgriebl/brickstore)
- Brickficiency : logiciel « find the cheapest BL stores to buy parts » ; Brick Wizard : outil d'économie sur BrickLink (fils anciens). [V, titres de fils] — [Eurobricks 82975](https://www.eurobricks.com/forum/forums/topic/82975-software-brickficiency-find-the-cheapest-bl-stores-to-buy-parts), [Eurobricks 97446](https://www.eurobricks.com/forum/forums/topic/97446-software-brick-wizard-a-tool-for-saving-money-on-lego-parts-at-bl)
- Projets de code repérés : `naschorr/bricklink-partslist-tools`, `burggraaff/PyBrick`, `FrogCosmonaut/bricklink_py` (client d'API), `tzdybal/cart-opt` (optimiseur de panier générique, non spécifique aux LEGO). [V, existence seulement] — [bricklink-partslist-tools](https://github.com/naschorr/bricklink-partslist-tools), [bricklink_py](https://github.com/FrogCosmonaut/bricklink_py), [cart-opt](https://awesome.ecosyste.ms/projects/github.com%2Ftzdybal%2Fcart-opt)
- Côté données : l'API BrickOwl fournit `catalog/availability` et un devis de panier (`cart_basic`, 100/jour) ; l'API BrickLink fournit un guide de prix par article (`/items/{type}/{no}/price`) mais pas les stocks par boutique pour un acheteur. [V] — [Brick Owl API docs](https://www.brickowl.com/api_docs), [BrickLink API Manual](https://static.bricklink.com/alpha/default/api_wiki.html)

### Inferences
- Un agent ne peut pas optimiser lui-même un panier BrickLink sans aspirer le site (contraire à l'usage prévu de l'API) ; la voie réaliste est de déléguer l'optimisation à Auto-select (BrickLink) ou à `cart_basic` (BrickOwl), et de comparer les totaux obtenus avec Pick a Brick.
- Stratégie hybride simple pour l'outil : (1) envoyer à Pick a Brick tout ce qui y est disponible si le total dépasse 55 € ; (2) envoyer le reste à BrickLink ou BrickOwl en limitant le nombre de boutiques. Cela borne les frais fixes à ceux d'un ou deux colis supplémentaires.

### Gaps
- État de maintenance en 2026 de Brickficiency, Brick Wizard, PyBrick : non vérifié.
- **[NV]** BrickSync est, de mémoire, un outil de synchronisation d'inventaire vendeur BrickLink ↔ BrickOwl, pas un optimiseur d'achat : non revérifié.
- Pays couverts par Brickonomics (prise en compte du port vers la France), formats de fichier exacts acceptés : non trouvés.
- Aucune comparaison indépendante et chiffrée entre Auto-select BrickLink, l'outil BrickOwl et Brickonomics.

---

## 7. Repères de coût réalistes (MOC d'environ 100, 500 et 2 000 pièces)

### Takeaway
Aucune étude systématique 2025-2026 en euros n'a été trouvée ; les repères disponibles sont des anecdotes et des estimations. Ordres de grandeur sourcés : **0,10 à 0,26 £ par pièce** pour un grand MOC acheté via BrickLink/Pick a Brick, **environ 0,22 € par pièce** pour un MOC de 4 000 pièces en 3 commandes BrickLink, quelques centimes pour les pièces courantes, 0,50 à plusieurs dollars pour les pièces rares, et un port représentant 30 à 50 % du coût des pièces quand on commande chez 6 vendeurs.

### Cited Findings
- Test du « BrickLink MOC Pop-Up Store » : modèle de 3 864 pièces (Forest Citadel) estimé entre 397,66 £ et 1 013,34 £ selon la combinaison BrickLink/Pick a Brick, soit environ **0,10 à 0,26 £ par pièce** ; un autre modèle : 390,46 £ port et notice inclus en BrickLink seul. [V, extrait de recherche] — [Brick Fanatics](https://www.brickfanatics.com/lego-bricklink-moc-pop-up-store-1000-set)
- L'achat automatique BrickLink annonce environ **900 EUR en trois commandes** pour un MOC de 4 000 pièces (soit environ 0,225 €/pièce ; date du message inconnue). [V, extrait de recherche ; fil exact incertain] — [fil BrickLink 318434](https://www.bricklink.com/messageThread.asp?ID=318434)
- Un constructeur rapporte environ 0,20 $ par pièce tout compris sur BrickLink pour un projet (fil ancien, vers 2019) ; 0,06 $ par pièce est considéré comme une bonne moyenne en achetant des sets. [V, extrait de recherche ; fil exact incertain parmi plusieurs fils Eurobricks renvoyés] — [Eurobricks 172445](https://www.eurobricks.com/forum/forums/topic/172445-for-those-who-often-do-moc-whats-your-bricks-mainly-from)
- Pièces courantes : quelques centimes ; pièces spécialisées (imprimées, couleurs rares, moules retirés) : de 0,50 $ à plusieurs dollars. [V] — [The Earl of Bricks](https://theearlofbricks.com/blog-studio-to-bricklink-ordering/)
- Port : +30 à 50 % du coût des pièces avec six boutiques. [V] — [The Earl of Bricks](https://theearlofbricks.com/blog-studio-to-bricklink-ordering/)
- Pick a Brick, prix USD d'octobre 2026 : 0,07 $ (plaque d'angle 2420), 0,13 $ (tuile 1x4), 0,52–0,62 $ (grandes plaques 6x6, 4x10). [V] — [BrickIDFinder](https://www.brickidfinder.com/lego-pick-a-brick)
- Avis contradictoires sur Pick a Brick face à BrickLink : tantôt légèrement moins cher par pièce (mais lent et incomplet), tantôt égal ou plus cher. [V, extraits de recherche] — [fil BrickLink 330376](https://www.bricklink.com/messageThread.asp?ID=330376), [fil BrickLink 347128](https://www.bricklink.com/messageThread.asp?ID=347128)
- Frais fixes Pick a Brick France (déc. 2026) : 6 € sous 12 € ; 5,95 € sous 55 €. [V] — [lego.com/en-fr shipping-handling](https://lego.com/en-fr/page/shipping-handling)

### Inferences
(Estimations construites à partir des fourchettes ci-dessus ; à présenter comme des ordres de grandeur, pas comme des mesures.)
- Modèle de coût : total = Σ(prix des pièces) + nombre de colis × port. Avec un port UE de l'ordre de 3 à 6 € par boutique (seuls repères : 5,30 €, 5,70 €, 5,90 € cités plus haut), les frais fixes dominent les petits MOC.
- **~100 pièces** : pièces 5 à 20 € ; Pick a Brick ajoute 5,95 € (ou 11,95 € sous 12 €) ; BrickLink sur 1 à 3 boutiques ajoute environ 4 à 18 €. Coût livré plausible : 0,15 à 0,40 € par pièce. Pick a Brick est souvent compétitif si tout y est disponible.
- **~500 pièces** : pièces 40 à 110 € ; Pick a Brick franchit facilement le seuil de 55 € (port gratuit) ; BrickLink sur 3 à 6 boutiques ajoute 15 à 35 €. Coût livré plausible : 0,12 à 0,30 € par pièce.
- **~2 000 pièces** : cohérent avec les repères sourcés de 0,10 à 0,26 par pièce, soit 200 à 520 € ; le port pèse moins en proportion, la rareté des pièces et couleurs détermine l'écart.
- Le choix des pièces et des couleurs à la conception (éléments courants, en production) influence davantage la facture que le choix du canal.

### Gaps
- Aucun benchmark récent, en euros, par taille de MOC, chez Brick Architect, Rebrickable, BrickEconomy ou New Elementary : recherché sans succès. Les trois estimations ci-dessus sont des inférences.
- Prix moyens BrickLink 2026 pour les briques de base chez les vendeurs UE : non relevés (site inaccessible aux robots).
- Effet des hausses de prix Pick a Brick de novembre 2026 (1 604 éléments modifiés en Europe) sur la comparaison : non chiffré.

---

## 8. Automatisation de bout en bout par un script ou un agent, et liens profonds

### Takeaway
L'achat entièrement automatisé n'existe sur aucun canal : le paiement, et presque toujours l'import, passent par le navigateur de l'utilisateur. Le maximum atteignable est (a) BrickOwl : panier créé par API et ouvert par URL ; (b) LEGO Pick a Brick : fichier CSV/JSON prêt à déposer ; (c) BrickLink : XML prêt à coller. L'outil doit donc produire trois artefacts et une page de liens.

### Cited Findings
- BrickLink : pas de point d'entrée API pour Wanted List, panier ou commande ; OAuth 1.0 avec IP enregistrée. [V] — [BrickLink API Manual](https://static.bricklink.com/alpha/default/api_wiki.html)
- BrickLink : import par collage sur `https://www.bricklink.com/v2/wanted/upload.page`, achat sur `https://www.bricklink.com/v2/wanted/buy.page`. [V] — [HTBI-MOC](https://htbi-moc.com/blogs/guides/how-to-use-xml-parts-list-bricklink-brickowl)
- Studio envoie sa liste en ouvrant une page web où le XML est déjà collé, suivie d'une étape de vérification. [V, extrait de recherche] — [Eurobricks 171154](https://www.eurobricks.com/forum/forums/topic/171154-studio-parts-list/)
- BrickOwl : `POST /v1/catalog/cart_basic` renvoie un identifiant de panier chargeable via `/catalog_cart_load/ID` ; API wishlist complète ; formulaire POST `https://www.brickowl.com/addtowishlist`. [V] — [Brick Owl API docs](https://www.brickowl.com/api_docs)
- LEGO Pick a Brick France : import de fichier (CSV/JSON/LXFML, 200 lignes, 5 Mo) depuis la page, sans API publique identifiée. [V] — [lego.com/fr-fr Pick a Brick](https://www.lego.com/fr-fr/pick-and-build/pick-a-brick)
- Rebrickable : API v3 avec jeton utilisateur pour les listes de pièces. [V] — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- Rebrickable « Buy Parts » peut envoyer des pièces directement dans un panier BrickLink. [V, extrait de recherche] — [fil BrickLink 358149](https://www.bricklink.com/messageThread.asp?ID=358149)

Tableau de synthèse (déc. 2026) :

| Canal | Fichier / entrée | Limites | Import automatisable | Frais fixes vers la France | Douane |
|---|---|---|---|---|---|
| BrickLink | XML `<INVENTORY>` collé (ou `.bsx`, LDraw, Studio par fichier) | pas de limite chiffrée trouvée | Non (collage manuel) | port par boutique, 3 à 10 boutiques typiques | aucune si vendeur UE ; hors UE : TVA + 3 € + 2 € par catégorie + frais transporteur |
| BrickOwl | XML BrickLink, `.io`, `.bsx`, CSV Brick Owl ; ou API JSON | `cart_basic` 100/jour | **Oui jusqu'au panier** (API) | port par boutique | idem |
| LEGO Pick a Brick FR | CSV `elementId,quantity`, JSON, LXFML | 200 références, 999 par élément, 5 Mo | Non (dépôt manuel) | 6 € sous 12 € ; 5,95 € sous 55 € ; gratuit ensuite ; 8 jours ouvrés | aucune |
| Rebrickable | CSV, XML BrickLink, LDraw, LXF, Studio ; API | compte gratuit | Oui pour la liste (API), pas pour l'achat | sans objet (renvoie vers les boutiques) | sans objet |
| ToyPro | recherche manuelle | pas d'import trouvé | Non | dès 4,85 € ; gratuit dès 150 € ; 1,95 € sous 15 € (à confirmer) | aucune (UE) |
| Brickwith / Webrick | outil d'import (formats non confirmés) | inconnu | inconnu | inconnu | expédition de Chine : TVA + 3 € + 2 € |

### Inferences
- Sortie recommandée pour l'outil : `bricklink_wanted.xml` (plus copie dans le presse-papiers), `lego_pab_<n>.csv` par blocs de 200 lignes, appel optionnel à `cart_basic` de BrickOwl avec `country=FR`, et un fichier HTML ou Markdown listant les trois liens à ouvrir, avec la marche à suivre en trois ou quatre clics.
- Piloter le navigateur de l'utilisateur (extension ou agent de navigation) pour coller le XML et lancer Auto-select est techniquement possible, mais se fait sur une session authentifiée et probablement hors des conditions d'utilisation des sites ; le paiement doit rester une action humaine.
- La répartition optimale entre canaux ne peut pas être calculée entièrement hors ligne faute de données de stock BrickLink ; l'outil peut en revanche prétrier (disponible chez Pick a Brick ou non) grâce aux données Rebrickable et à la liste des pièces introuvables renvoyée par LEGO.

### Gaps
- Mécanisme exact utilisé par Studio pour pré-remplir la page d'upload BrickLink (formulaire POST, paramètre d'URL) : non documenté publiquement ; savoir si un outil tiers peut le reproduire reste à tester.
- Format exact de l'URL de chargement de panier BrickOwl et droits nécessaires : à tester avec une clé.
- Conditions d'utilisation de BrickLink, BrickOwl et LEGO.com vis-à-vis de l'automatisation du navigateur : non lues.
- Existence d'une API Pick a Brick non officielle utilisée par les extensions (BrickHunter) : non étudiée.
