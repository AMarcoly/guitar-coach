# 🎸 Guitar Coach — Cahier des charges

> Application web d'apprentissage de la **guitare** et du **solfège**, qui utilise la **webcam** (position des doigts) et le **micro** (son joué) pour corriger l'élève en temps réel.
> Publication : **GitHub Pages** — dépôt `AMarcoly/guitar-coach`.

---

## 1. Vision & profil utilisateur

| Élément | Choix |
|---|---|
| Niveau de départ | Débutant complet (guitare **et** solfège) |
| Instruments | Acoustique, classique et électrique (6 cordes, accordage standard Mi-La-Ré-Sol-Si-Mi) |
| Latéralité | Droitier (main gauche sur le manche) — option gaucher prévue plus tard |
| Matériel | Webcam intégrée du portable, face à l'élève + micro intégré |
| Notation | Française (Do, Ré, Mi…) avec option anglaise (C, D, E…) |
| Style | Sombre, moderne, « app de jeu » |
| Langue | Français |

**Principes** : visuel 👀, auditif 👂, interactif 🕹️. Tout est traité **localement dans le navigateur** (aucune image ni son n'est envoyé sur un serveur).

---

## 2. Modules

| # | Module | Version | Description |
|---|---|---|---|
| 1 | 🎚️ Accordeur | **v0.1 (MVP)** | Détection de la hauteur au micro, jauge en cents, son de référence, auto-détection de la corde |
| 2 | 🎸 Accords + caméra | **v0.1 (MVP)** | Diagramme, suivi des doigts (MediaPipe Hands), vérification audio de l'accord, correction vocale |
| 3 | 🎼 Lecture de notes | **v0.1 (MVP)** | Note sur portée (clé de sol), réponse par boutons **ou en jouant la note** à la guitare |
| 4 | 📊 Statistiques & progression | **v0.1 (MVP)** | XP, niveaux, séries, badges, erreurs fréquentes |
| 5 | 🥁 Rythme & métronome | v0.2 | Métronome visuel/sonore, exercices de grattage, détection des attaques (onsets) au micro |
| 6 | 👂 Oreille musicale | v0.2 | Reconnaître notes, intervalles, accords majeurs/mineurs |
| 7 | 📐 Théorie | v0.3 | Gammes, intervalles, construction des accords, cycle des quintes (interactif) |
| 8 | 🔢 Tablatures | v0.3 | Lecture de tablatures avec curseur défilant et validation au micro |
| 9 | 🎵 Morceaux guidés | v0.4 | Morceaux simples (accords + mélodie) en mode « karaoké » guidé |

---

## 3. Détail des fonctionnalités du MVP (v0.1)

### 3.1 Accordeur
- Demande d'accès au micro (bouton explicite).
- Détection de hauteur par l'algorithme **McLeod Pitch Method** (librairie `pitchy`).
- Mode **auto** (corde la plus proche) ou **manuel** (clic sur une corde).
- Jauge −50 / +50 cents, aiguille lissée, code couleur (rouge → orange → vert).
- Consignes : « Trop bas : tends la corde » / « Trop haut : détends la corde ».
- Corde validée quand elle reste à ±5 cents pendant 1 s → bip + voix.
- Bouton « Écouter » : note de référence synthétisée (algorithme Karplus-Strong).

### 3.2 Accords avec caméra
- **Calibration assistée** (une fois, sauvegardée) : 4 clics sur l'image
  1. sillet côté Mi grave, 2. sillet côté Mi aigu, 3. 12ᵉ frette côté Mi grave, 4. 12ᵉ frette côté Mi aigu.
- Une grille virtuelle (cordes + frettes) est superposée à la vidéo pour vérifier la calibration.
- Position des frettes calculée physiquement : `d(n) = L · (1 − 2^(−n/12))`, avec la 12ᵉ frette à `L/2`.
- **MediaPipe Hand Landmarker** (21 points/main) : bouts des doigts index (8), majeur (12), annulaire (16), auriculaire (20).
- La main qui fait les accords est choisie automatiquement (celle dont les doigts sont sur le manche).
- Pour chaque doigt : corde + case détectées vs attendues → ✅ / ❌.
- **Vérification audio** : chromagramme (énergie par note) comparé aux notes de l'accord.
- Accord validé si : doigts corrects pendant 1 s **et** son correct (si le micro est actif).
- Retours d'erreur (tous activables dans les réglages) :
  - message visuel rouge/vert,
  - doigts surlignés sur l'image caméra + cibles « fantômes »,
  - manche virtuel montrant la bonne position,
  - voix de synthèse (ex. « Doigt 2, majeur : place-le corde 5, case 2 »),
  - bip d'alerte.
- Accords débloquables par niveau :
  - Niveau 1 : Mi mineur (Em), La mineur (Am)
  - Niveau 2 : Mi majeur (E), La majeur (A), Ré majeur (D)
  - Niveau 3 : Ré mineur (Dm), Do majeur (C), Sol majeur (G)

### 3.3 Lecture de notes
- Portée en clé de sol dessinée en SVG (notation guitare : sonne une octave plus bas).
- Niveaux : 1 = notes de la portée (Mi → Fa), 2 = + lignes supplémentaires (Do → La), 3 = toute la 1ʳᵉ position (Mi grave → Sol aigu).
- Réponse par **boutons** (Do Ré Mi Fa Sol La Si) ou **au micro** en jouant la note.
- Après chaque réponse : la note est jouée et sa position sur le manche est affichée.
- Score, série en cours, meilleure série.

### 3.4 Progression & gamification (localStorage)
- XP : accordage complet +10, accord réussi +20, bonne note +5.
- Niveau = `floor(sqrt(XP / 50)) + 1`.
- Série (streak) de jours consécutifs.
- Badges : premier accordage, premier accord, 5 accords, tous les accords, 10 notes d'affilée, 50 notes lues, 3 et 7 jours de série, 500 XP.
- Statistiques des erreurs les plus fréquentes (par doigt / accord / note).

---

## 4. Architecture technique

```mermaid
flowchart LR
  Cam["Webcam"] --> MP["MediaPipe Hand Landmarker (WASM/GPU)"]
  MP --> Neck["Projection sur le manche (calibration)"]
  Neck --> Check["Vérification accord"]
  Mic["Micro"] --> WA["Web Audio API (AnalyserNode)"]
  WA --> Pitch["Pitch (pitchy)"]
  WA --> Chroma["Chromagramme"]
  Pitch --> Tuner["Accordeur / Lecture"]
  Chroma --> Check
  Check --> FB["Retours : visuel, voix, bip"]
  FB --> Store["Progression (localStorage)"]
```

| Couche | Technologie |
|---|---|
| Build | Vite + TypeScript |
| UI | React 19, React Router (HashRouter, compatible GitHub Pages) |
| Vision | `@mediapipe/tasks-vision` (HandLandmarker, chargé depuis CDN) |
| Audio | Web Audio API, `pitchy`, synthèse Karplus-Strong |
| Voix | Web Speech API (`speechSynthesis`, fr-FR) |
| Partitions | SVG maison (VexFlow envisagé pour les tablatures en v0.3) |
| Stockage | `localStorage` |
| CI/CD | GitHub Actions → GitHub Pages |

### Arborescence
```
src/
  lib/        music.ts, chords.ts, fretboard.ts, chordCheck.ts, hands.ts,
              pitch.ts, feedback.ts, progress.ts
  components/ CameraView, Fretboard, Staff, Toasts
  pages/      Home, Tuner, Chords, Reading, Stats, Settings
```

---

## 5. Contraintes & risques

| Risque | Mitigation |
|---|---|
| Webcam frontale : manche vu de face, doigts partiellement cachés | Calibration manuelle, tolérance, combinaison avec l'audio |
| Précision de la corde détectée (cordes très proches) | Grille affichée pour vérifier, recalibration en un clic, conseil d'éclairage |
| Bruit ambiant / micro de portable | Seuils de clarté et de volume, désactivation des filtres du navigateur |
| HTTPS obligatoire pour caméra/micro | GitHub Pages est en HTTPS ; `localhost` en dev |
| Performances | Délégué GPU avec repli CPU, une seule détection par image |

## 6. Feuille de route

| Version | Contenu |
|---|---|
| v0.1 | MVP : accordeur, 8 accords + caméra/micro, lecture de notes, progression |
| v0.2 | Rythme & métronome, oreille musicale, changements d'accords chronométrés |
| v0.3 | Théorie interactive, tablatures, mode gaucher |
| v0.4 | Morceaux guidés, PWA hors-ligne, export/import de la progression |
