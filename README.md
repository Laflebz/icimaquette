# Maquettes Studio ICI

80 maquettes de sites vitrines pour commerces locaux : **20 métiers × 4 styles**.
Ouvrir `index.html` pour tout parcourir avec les aperçus.

| Métier | Commerce fictif | Dossier |
|---|---|---|
| Fleuriste | Glycine & Garance, Mèze | `fleuriste/` |
| Pizzeria | Bella Brasa, Sète | `pizzeria/` |
| Institut de beauté | Institut Nacre, Balaruc-les-Bains | `beaute/` |
| Boulangerie | Sel & Levain, Montpellier | `boulangerie/` |
| Poissonnerie | Rouget & Oursin, Mèze | `poissonnerie/` |
| Mas conchylicole | Mas Cordelle, Bouzigues | `huitres/` |
| Tiellerie | Pointu & Poulpe, Sète | `tiellerie/` |
| Boucherie-charcuterie | Lou Mazèl, Villeveyrac | `boucherie/` |
| Primeur & épicerie paysanne | Les Fanes, Montbazin | `primeur/` |
| Glacier | Vague & Vanille, Frontignan-Plage | `glacier/` |
| Domaine viticole | Garrigue & Marin, Pinet | `domaine/` |
| Café-brasserie | L’Ombrage, Poussan | `brasserie/` |
| Barbier | Lame & Mousse, Frontignan | `barbier/` |
| Toilettage canin | Poil de Sel, Balaruc-les-Bains | `toilettage/` |
| Garage automobile | Garage Cardan, Balaruc-le-Vieux | `garage/` |
| Plombier-chauffagiste | Cuivre & Lagune, Frontignan | `plombier/` |
| Salle de sport & coaching | Garrigue Club, Gigean | `sport/` |
| Yoga & pilates | Amarre, Sète | `yoga/` |
| École de glisse (kite, wing, paddle, kayak) | Ailes & Écume, Marseillan | `nautique/` |
| Chambres d’hôtes | Les Comportes, Loupian | `chambres/` |

Chaque dossier contient 4 pages, qui partagent les mêmes photos (`img/`) :

| Fichier | Style |
|---|---|
| `index.html` | **Dynamique** : grand nom animé, carrousel qui change de couleur, galerie courbe |
| `classique.html` | **Classique** : sobre et très lisible, animations discrètes |
| `chapitres.html` | **Chapitres** : éditorial premium, chapitres plein écran qui s'empilent, trait qui se dessine |
| `pop.html` | **Pop** : gourmand et joueur, autocollants, photos en éventail, vagues |

Aucun framework, aucune installation : ce sont des fichiers HTML autonomes. Ils marchent ouverts directement dans un navigateur ou hébergés n'importe où (GitHub Pages, Netlify, ton propre site…).

## Voir le site en ligne avec GitHub Pages

1. Pousser ce dossier sur un dépôt GitHub.
2. Dans le dépôt : **Settings → Pages → Branch : `main` / dossier `/ (root)`** → Save.
3. Après une minute, le portfolio est en ligne à `https://<compte>.github.io/<depot>/`.

Les pages contiennent `<meta name="robots" content="noindex">` : elles ne seront pas référencées par Google, ce qui est voulu pour des maquettes.

## Personnaliser pour un client (moins de 10 minutes)

En haut de chaque page, l'objet `window.SITE` regroupe tout ce qui change d'un client à l'autre :
nom, slogan, logo, couleurs, adresse, téléphone, e-mail, Instagram, horaires, produits et prix, photos.
Pour les styles classique, chapitres et pop, un second objet `window.STYLE`, juste en dessous, contient les textes propres à ce style : menu, accroches, chapitres, autocollants.

- **Horaires :** `"9h-12h30, 15h-19h"` ou `"fermé"`. Le badge « Ouvert · ferme à 19h » se calcule tout seul.
- **Bouton principal :** `action.lien` vide = appel téléphonique. On peut y mettre un lien Planity, Uber Eats, etc.
- **Avis :** ce sont des **exemples fictifs**, affichés avec la mention « Avis d'exemple ». À remplacer par de vrais avis Google du commerce, avec son accord.
- **Mention « Maquette » :** en haut et dans le pied de page. Elle n'est à retirer que sur le vrai site livré à un client qui a signé.

## Deux façons de modifier

**A. Retouche rapide pour un client** : modifier directement le fichier `.html` voulu (l'objet `SITE` en haut). Dans ce cas, ne pas relancer le script de l'atelier, sinon les fichiers seraient régénérés à partir des sources.

**B. Changer le design pour tous les clients** : modifier les sources dans `_atelier/`, puis régénérer les 80 pages :

    python3 _atelier/build.py

- `_atelier/src/<metier>.html` : style dynamique, et l'objet `SITE` de référence du métier.
- `_atelier/classique/`, `_atelier/chapitres/`, `_atelier/pop/` : `gabarit.html` (mise en page du style) et `<metier>.html` (couleurs, polices et textes `STYLE`).
- `_atelier/base.css` et `_atelier/moteur.js` : structure et moteur communs (horaires, animations, carrousel).
- Outils de contrôle : `_atelier/test.html?m=fleuriste&w=375` liste les débordements à une largeur donnée. Ajouter `?static` à une page la fige, sans animation.

## Crédits et mentions

- Photos : [Unsplash](https://unsplash.com/license) et [Pexels](https://www.pexels.com/license/), libres d'utilisation, et [Wikimedia Commons](https://commons.wikimedia.org/) (licences CC BY et CC BY-SA : auteurs cités dans le pied de page ou dans `img/CREDITS.txt`). Les quatre premiers métiers utilisent Unsplash ; l'école de glisse mélange Unsplash et Pexels ; les autres utilisent Pexels, complété par Wikimedia Commons pour : yoga, chambres d’hôtes, garage, boucherie, primeur, toilettage et plombier. La liste des photos sources est dans chaque `img/CREDITS.txt`. La mention « Photos : … » du pied de page des styles classique, chapitres et pop est reprise, au moment de la génération, de celle de la page dynamique du métier (`_atelier/src/<metier>.html`), écrite en clair dans son pied de page.
- Polices : Google Fonts.
- Commerces, adresses et numéros fictifs. Les numéros sont dans la tranche 04 65 71 xx xx, réservée par l'ARCEP aux œuvres de fiction.

Studio ICI · Votre commerce, enfin visible.
