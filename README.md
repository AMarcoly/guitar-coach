# 🎸 Guitar Coach

Application web pour **apprendre la guitare et le solfège** avec ta **webcam** (suivi des doigts) et ton **micro** (analyse du son).

👉 **Démo** : https://amarcoly.github.io/guitar-coach/

## Fonctionnalités (v0.1)

- 🎚️ **Accordeur** : détection de hauteur, jauge en cents, sons de référence.
- 🎸 **Accords guidés par caméra** : calibration du manche en 4 clics, suivi des doigts (MediaPipe Hands), vérification du son de l'accord, correction par voix, bip, couleurs et manche virtuel.
- 🎼 **Lecture de notes** : portée en clé de sol, réponse par boutons ou en jouant la note.
- 📊 **Progression** : XP, niveaux, séries de jours, badges, statistiques d'erreurs (stockées localement).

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
