# 🎸 Guitar Coach

Application web pour **apprendre la guitare et le solfège** avec ta **webcam** (suivi des doigts) et ton **micro** (analyse du son).

👉 **Démo** : https://amarcoly.github.io/guitar-coach/

## Fonctionnalités (v0.4 — complète)

- 🎚️ **Accordeur** : détection de hauteur, jauge en cents, sons de référence.
- 🎸 **Accords guidés par caméra** : calibration du manche en 4 clics, suivi des doigts lissé (MediaPipe Hands) avec tolérance réglable, vérification du son de l'accord, correction par voix, bip, couleurs et manche virtuel.
- 🎼 **Lecture de notes** : portée en clé de sol, réponse par boutons ou en jouant la note.
- 🥁 **Rythme & métronome** : métronome libre avec tap tempo, grattage en rythme détecté au micro et changements d'accords chronométrés (1 min).
- 👂 **Oreille musicale** : accords majeurs/mineurs, intervalles avec repères chansons et notes simples (boutons ou guitare).
- 📐 **Théorie interactive** : gammes sur 12 cases, construction d'accords et cycle des quintes cliquable.
- 🔢 **Tablatures** : lecture pas à pas (validée au micro) ou défilante au tempo, synchronisée avec le manche.
- 🎵 **Morceaux guidés** : mode « karaoké » d'accords avec décompte, guitare guide, aperçu de l'accord suivant et validation au micro.
- 📊 **Progression** : XP, niveaux, séries de jours, 17 badges, statistiques d'erreurs et export/import JSON.

Le cahier des charges complet est dans [docs/CAHIER_DES_CHARGES.md](docs/CAHIER_DES_CHARGES.md).

## Développement

```bash
npm install
npm run dev      # http://localhost:5173/guitar-coach/
npm run build    # build de production dans dist/
```

Caméra et micro nécessitent `localhost` ou HTTPS.

## Déploiement

Chaque push sur `main` déclenche le workflow GitHub Actions [`deploy.yml`](.github/workflows/deploy.yml) qui publie sur GitHub Pages.

## Stack

Vite · React · TypeScript · MediaPipe Tasks Vision · Web Audio API · pitchy · Web Speech API

## Confidentialité

Tout le traitement vidéo et audio se fait **dans ton navigateur**. Aucune donnée n'est envoyée.
