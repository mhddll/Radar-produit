# 📡 Radar Produits

Tableau de bord **gratuit** pour rechercher, analyser et comparer des produits avant de les lancer en dropshipping.

- ➕ Ajout manuel de produits (nom, photo, prix fournisseur, lien fournisseur, catégorie, notes)
- 🧮 Calcul automatique du **coût total**, de la **marge nette** (en € et en %) et du **prix de vente conseillé**
- 🎯 **Score de potentiel sur 100**, avec le détail de chaque critère
- ⚖️ **Comparaison** de 2 à 4 produits côte à côte (la meilleure valeur de chaque ligne est mise en évidence)
- 🏆 **Classement** automatique par potentiel, ainsi que le tri par marge, par prix ou par nom, et la recherche
- 💾 Sauvegarde automatique dans le navigateur, avec export et import d'une sauvegarde (fichier `.json`)
- 📱 Interface en français, adaptée au téléphone et à l'ordinateur, avec un thème sombre automatique

---

## 🧱 Technologies (100 % gratuites)

| Élément | Choix | Pourquoi |
|---|---|---|
| Interface | HTML + CSS + JavaScript, sans framework | Rien à installer, facile à lire et à modifier |
| Données | `localStorage` du navigateur | Pas de serveur ni de compte, rien à payer |
| Tests | Lanceur de tests intégré à Node.js (`node --test`) | Aucune dépendance |
| Mise en ligne (option) | GitHub Pages | Hébergement gratuit |

> 🔒 **Aucun mot de passe, aucune clé secrète** : l'application n'en a pas besoin. Vos données restent sur votre appareil.

### Organisation des fichiers

```
radar-produits/
├── index.html            ← la page (structure)
├── css/style.css         ← l'apparence (couleurs, mise en page mobile/ordinateur)
├── js/calculs.js         ← TOUTE la logique : coûts, marge, prix conseillé, score
├── js/stockage.js        ← enregistrement des produits dans le navigateur
├── js/app.js             ← l'interface : cartes, formulaire, comparaison
├── tests/calculs.test.js ← tests automatiques des calculs
└── package.json          ← commandes « npm test » et « npm start »
```

---

## 🚀 Lancer l'application

### Méthode 1 : la plus simple (aucune installation)
1. Téléchargez le projet : sur GitHub, cliquez sur le bouton vert **Code**, puis **Download ZIP**, et décompressez le fichier.
2. Double-cliquez sur **`index.html`**. L'application s'ouvre dans votre navigateur. C'est tout !

### Méthode 2 : avec un petit serveur local (recommandée pour développer)
1. Installez **Node.js** (gratuit) depuis https://nodejs.org (version « LTS »).
2. Ouvrez un terminal dans le dossier du projet, puis tapez :
   ```bash
   npm start
   ```
3. Ouvrez http://localhost:3000 dans votre navigateur.
4. Pour tester sur votre **téléphone** : connectez-le au même Wi-Fi, puis ouvrez l'adresse « Network » affichée dans le terminal (par ex. `http://192.168.1.20:3000`).

Pour arrêter le serveur : `Ctrl + C` dans le terminal.

---

## ✅ Tester l'application

### Tests automatiques des calculs
```bash
npm test
```
Vous devez voir `# pass 9` et `# fail 0`.

### Test manuel (5 minutes)
1. Cliquez sur **Charger des exemples** : 4 produits apparaissent, classés par potentiel (#1, #2…).
2. Cliquez sur **＋ Ajouter un produit**, puis sur **Enregistrer** sans rien remplir : des messages d'erreur s'affichent.
3. Remplissez le nom et le prix fournisseur (par ex. 8 €), puis la livraison (3 €) et la pub par vente (7 €). L'**aperçu en direct** affiche le prix conseillé, la marge et le score.
4. Bougez les curseurs d'évaluation : le score change immédiatement.
5. Enregistrez, puis cochez **Comparer** sur 2 à 4 produits et cliquez sur **Comparer (n)**.
6. Cliquez sur **Détails** pour voir le détail du score.
7. Rechargez la page : vos produits sont toujours là.
8. Cliquez sur **Exporter** pour télécharger une sauvegarde.

---

## 🧮 Comment sont faits les calculs ?

| Indicateur | Formule |
|---|---|
| Coût produit livré | prix fournisseur + livraison |
| Frais de paiement | prix de vente × 2,9 % + 0,30 € *(modifiable dans « Avancé »)* |
| **Coût total** | coût produit + pub par vente + autres frais + frais de paiement |
| **Marge nette** | prix de vente − coût total |
| **Prix conseillé** | prix qui donne la marge nette visée (30 % par défaut), **au minimum 2,5 × le coût du produit livré**, arrondi à ,90 |
| Budget pub max / vente | ce que vous pouvez dépenser en pub par commande sans perdre d'argent |
| ROAS minimum | prix de vente ÷ budget pub max (sous ce ROAS, les pubs font perdre de l'argent) |

Si vous laissez « Votre prix de vente » vide, l'outil utilise le prix conseillé.

### Score de potentiel (sur 100)

| Critère | Points | Calcul |
|---|---|---|
| Marge nette | 25 | automatique (35 % de marge ou plus = 25 pts) |
| Multiplicateur prix / coût | 10 | automatique (×3 ou plus = 10 pts) |
| Zone de prix | 10 | automatique (de 20 à 70 € = 10 pts) |
| Effet « waouh » | 15 | votre note de 1 à 5 |
| Résout un problème | 10 | votre note de 1 à 5 |
| Demande / tendance | 15 | votre note de 1 à 5 |
| Concurrence faible | 10 | votre note de 1 à 5 |
| Logistique facile | 5 | votre note de 1 à 5 |

**Verdict :** 75 et plus = *Excellent* · 60 à 74 = *Prometteur* · 40 à 59 = *À creuser* · moins de 40 = *À éviter*.

> ⚠️ Le score est une **aide à la décision**, pas une garantie de ventes. Testez toujours un produit avec un petit budget publicitaire avant d'investir davantage.
> La TVA n'est pas incluse (sous le régime de la micro-entreprise avec franchise en base de TVA, vous ne la facturez pas).

---

## 🌍 Mettre l'application en ligne gratuitement (GitHub Pages)

1. Sur GitHub, ouvrez votre dépôt, puis **Settings**, puis **Pages**.
2. Sous « Build and deployment », choisissez **Deploy from a branch**, la branche **main** et le dossier **/ (root)**, puis **Save**.
3. Après 1 à 2 minutes, votre outil est disponible à l'adresse `https://VOTRE-PSEUDO.github.io/NOM-DU-DEPOT/`.

ℹ️ Chaque appareil et chaque navigateur a ses **propres données**. Utilisez **Exporter** et **Importer** pour transférer vos produits de l'ordinateur au téléphone.

---

## 🗺️ Idées pour les prochaines versions
- Synchronisation des produits entre plusieurs appareils (base de données gratuite, comme Supabase ou Firebase)
- Calculateur de rentabilité d'une campagne publicitaire (budget, CPC, taux de conversion)
- Suivi des tests produits (lancé, en test, gagnant, abandonné)
- Export vers un tableur (CSV)
