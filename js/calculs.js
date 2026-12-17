/*
 * calculs.js — Toute la logique de calcul (coûts, marges, prix conseillé, score).
 * Ce fichier ne touche pas à l'affichage : il est donc facile à tester
 * (voir tests/calculs.test.js) et à faire évoluer.
 */
(function (racine) {
  'use strict';

  /** Valeurs par défaut utilisées quand un champ n'est pas rempli. */
  const PARAMETRES_DEFAUT = {
    margeCible: 30,          // marge nette visée, en % du prix de vente
    fraisPaiementPct: 2.9,   // commission du moyen de paiement (%)
    fraisPaiementFixe: 0.3,  // commission fixe par commande (€)
    multiplicateurMin: 2.5,  // le prix de vente doit valoir au moins 2,5 × le coût du produit livré
  };

  /** Critères notés par l'utilisateur de 1 à 5, avec leur poids sur 100. */
  const CRITERES = [
    { cle: 'waouh', libelle: 'Effet « waouh »', aide: 'Le produit attire-t-il l’œil en vidéo ?', max: 15 },
    { cle: 'probleme', libelle: 'Résout un problème', aide: 'Répond-il à un besoin concret ?', max: 10 },
    { cle: 'demande', libelle: 'Demande / tendance', aide: 'Les gens en parlent-ils, le recherchent-ils ?', max: 15 },
    { cle: 'concurrence', libelle: 'Concurrence faible', aide: '5 = très peu de vendeurs, 1 = marché saturé', max: 10 },
    { cle: 'logistique', libelle: 'Logistique facile', aide: 'Léger, non fragile, livraison rapide', max: 5 },
  ];

  /** Convertit une saisie ("12,5", "", undefined…) en nombre positif ou 0. */
  function nombre(valeur) {
    if (valeur === null || valeur === undefined) return 0;
    const n = parseFloat(String(valeur).replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  /** Comme nombre(), mais renvoie la valeur par défaut si le champ est vide. */
  function nombreOuDefaut(valeur, defaut) {
    if (valeur === null || valeur === undefined || String(valeur).trim() === '') return defaut;
    const n = parseFloat(String(valeur).replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : defaut;
  }

  function borner(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function arrondi2(v) {
    return Math.round(v * 100) / 100;
  }

  /** Arrondit vers le haut à un prix « psychologique » terminant par ,90 (ex. 23,41 → 23,90). */
  function arrondiPsychologique(prix) {
    if (!(prix > 0)) return 0;
    let p = Math.floor(prix) + 0.9;
    if (p < prix - 1e-9) p += 1;
    return arrondi2(p);
  }

  /** Lit les paramètres d'un produit en complétant avec les valeurs par défaut. */
  function parametres(produit) {
    const p = produit || {};
    return {
      prixFournisseur: nombre(p.prixFournisseur),
      livraison: nombre(p.livraison),
      pubParVente: nombre(p.pubParVente),
      autresFrais: nombre(p.autresFrais),
      margeCible: nombreOuDefaut(p.margeCible, PARAMETRES_DEFAUT.margeCible),
      fraisPaiementPct: nombreOuDefaut(p.fraisPaiementPct, PARAMETRES_DEFAUT.fraisPaiementPct),
      fraisPaiementFixe: nombreOuDefaut(p.fraisPaiementFixe, PARAMETRES_DEFAUT.fraisPaiementFixe),
      prixVente: nombre(p.prixVente),
    };
  }

  /**
   * Prix de vente conseillé.
   * On cherche le prix P tel que : P − coûts − frais de paiement(P) = marge cible × P
   *   ⇒ P = (coûts + frais fixe) / (1 − %frais − %marge)
   * Puis on impose un minimum de 2,5 × (prix fournisseur + livraison)
   * et on arrondit à ,90.
   */
  function calculerPrixConseille(produit) {
    const p = parametres(produit);
    const couts = p.prixFournisseur + p.livraison + p.pubParVente + p.autresFrais;
    if (couts <= 0) return 0;

    const diviseur = 1 - p.fraisPaiementPct / 100 - p.margeCible / 100;
    // Marge cible irréaliste (ex. 99 %) : on plafonne le diviseur pour éviter un prix infini.
    const prixMarge = (couts + p.fraisPaiementFixe) / Math.max(diviseur, 0.05);
    const prixPlancher = (p.prixFournisseur + p.livraison) * PARAMETRES_DEFAUT.multiplicateurMin;

    return arrondiPsychologique(Math.max(prixMarge, prixPlancher));
  }

  /** Calcule tous les indicateurs financiers d'un produit. */
  function calculerFinances(produit) {
    const p = parametres(produit);
    const prixConseille = calculerPrixConseille(produit);
    const prixVente = p.prixVente > 0 ? p.prixVente : prixConseille;
    const prixVenteEstConseille = !(p.prixVente > 0);

    const coutProduit = p.prixFournisseur + p.livraison; // coût du produit livré chez le client
    const fraisPaiement = prixVente > 0 ? prixVente * (p.fraisPaiementPct / 100) + p.fraisPaiementFixe : 0;
    const coutTotal = coutProduit + p.pubParVente + p.autresFrais + fraisPaiement;

    const margeBrute = prixVente - coutProduit;     // avant pub et frais
    const margeNette = prixVente - coutTotal;       // ce qui reste vraiment
    const margeNettePct = prixVente > 0 ? (margeNette / prixVente) * 100 : 0;
    const multiplicateur = coutProduit > 0 ? prixVente / coutProduit : 0;

    // Budget pub maximum par vente avant de perdre de l'argent (seuil de rentabilité).
    const budgetPubMax = prixVente - coutProduit - p.autresFrais - fraisPaiement;
    const roasSeuil = budgetPubMax > 0 ? prixVente / budgetPubMax : 0;

    return {
      coutProduit: arrondi2(coutProduit),
      fraisPaiement: arrondi2(fraisPaiement),
      coutTotal: arrondi2(coutTotal),
      prixConseille,
      prixVente: arrondi2(prixVente),
      prixVenteEstConseille,
      margeBrute: arrondi2(margeBrute),
      margeNette: arrondi2(margeNette),
      margeNettePct: Math.round(margeNettePct * 10) / 10,
      multiplicateur: Math.round(multiplicateur * 100) / 100,
      budgetPubMax: arrondi2(budgetPubMax),
      roasSeuil: Math.round(roasSeuil * 100) / 100,
    };
  }

  /** Note un critère (1 à 5). Valeur absente = 3 (moyen). */
  function noteCritere(criteres, cle) {
    const v = criteres && criteres[cle];
    const n = parseFloat(v);
    return Number.isFinite(n) ? borner(Math.round(n), 1, 5) : 3;
  }

  /** Points pour la zone de prix : les produits entre 20 et 70 € se vendent le plus facilement en impulsion. */
  function pointsZonePrix(prix) {
    if (prix <= 0) return 0;
    if (prix >= 20 && prix <= 70) return 10;
    if ((prix >= 15 && prix < 20) || (prix > 70 && prix <= 100)) return 6;
    return 2;
  }

  function verdict(total) {
    if (total >= 75) return { cle: 'excellent', libelle: 'Excellent' };
    if (total >= 60) return { cle: 'prometteur', libelle: 'Prometteur' };
    if (total >= 40) return { cle: 'moyen', libelle: 'À creuser' };
    return { cle: 'faible', libelle: 'À éviter' };
  }

  /**
   * Score de potentiel commercial sur 100.
   *  - 45 points automatiques : marge nette (25), multiplicateur (10), zone de prix (10)
   *  - 55 points selon vos critères notés de 1 à 5
   */
  function calculerScore(produit) {
    const f = calculerFinances(produit);
    const criteres = (produit && produit.criteres) || {};
    const details = [];

    details.push({
      libelle: 'Marge nette',
      points: f.prixVente > 0 ? borner(f.margeNettePct / 35, 0, 1) * 25 : 0,
      max: 25,
      auto: true,
    });
    details.push({
      libelle: 'Multiplicateur prix / coût',
      points: borner((f.multiplicateur - 1) / 2, 0, 1) * 10,
      max: 10,
      auto: true,
    });
    details.push({ libelle: 'Zone de prix', points: pointsZonePrix(f.prixVente), max: 10, auto: true });

    CRITERES.forEach(function (c) {
      const note = noteCritere(criteres, c.cle);
      details.push({ libelle: c.libelle, points: ((note - 1) / 4) * c.max, max: c.max, auto: false });
    });

    details.forEach(function (d) {
      d.points = Math.round(d.points * 10) / 10;
    });
    const total = Math.round(details.reduce(function (s, d) { return s + d.points; }, 0));

    return { total: borner(total, 0, 100), details, verdict: verdict(total) };
  }


  /** Hypothèses de départ du test publicitaire (à remplacer par vos vrais chiffres dès que vous en avez). */
  const TEST_PUB_DEFAUT = {
    budgetTest: 40,        // € dépensés en pub pour tester le produit
    cpc: 0.5,              // coût d'un clic (€) : hypothèse prudente pour une pub Meta ou TikTok
    tauxConversion: 1.5,   // % de visiteurs qui achètent : hypothèse courante pour une boutique neuve
    multiplicateurArret: 2, // règle d'arrêt : on coupe si on dépense 2 × le budget pub max par vente sans vente
  };

  /**
   * Calculateur de budget pub : que peut-on attendre d'un test à N euros ?
   * Part de la marge avant pub (= budget pub max par vente de calculerFinances).
   */
  function calculerBudgetTest(produit, options) {
    const f = calculerFinances(produit);
    const o = options || {};
    const budget = nombreOuDefaut(o.budgetTest, TEST_PUB_DEFAUT.budgetTest);
    const cpc = nombreOuDefaut(o.cpc, TEST_PUB_DEFAUT.cpc);
    const taux = nombreOuDefaut(o.tauxConversion, TEST_PUB_DEFAUT.tauxConversion);
    const margeAvantPub = f.budgetPubMax; // ce qu'on peut payer en pub pour UNE vente sans perdre d'argent

    if (!(margeAvantPub > 0)) {
      return {
        valide: false, margeAvantPub: arrondi2(margeAvantPub),
        verdict: { cle: 'impossible', libelle: 'Prix trop bas : sans pub, la vente ne rapporte déjà rien' },
      };
    }
    if (!(cpc > 0) || !(taux > 0) || !(budget > 0)) {
      return {
        valide: false, margeAvantPub: arrondi2(margeAvantPub),
        verdict: { cle: 'incomplet', libelle: 'Renseignez un budget, un coût par clic et un taux de conversion supérieurs à 0' },
      };
    }

    const clics = Math.floor(budget / cpc);
    const ventesAttendues = clics * (taux / 100);
    const cpaEstime = cpc / (taux / 100);                 // coût pub pour obtenir 1 vente
    const tauxMinimum = (cpc / margeAvantPub) * 100;      // taux de conversion à atteindre pour ne pas perdre
    const seuilArret = margeAvantPub * TEST_PUB_DEFAUT.multiplicateurArret;
    const risqueZeroVente = Math.pow(1 - taux / 100, clics) * 100;

    let verdictTest;
    if (cpaEstime <= margeAvantPub * 0.7) verdictTest = { cle: 'bon', libelle: 'Rentable avec ces hypothèses' };
    else if (cpaEstime <= margeAvantPub) verdictTest = { cle: 'limite', libelle: 'À la limite : très peu de marge de sécurité' };
    else verdictTest = { cle: 'mauvais', libelle: 'Perdant avec ces hypothèses' };

    return {
      valide: true,
      budget: arrondi2(budget),
      margeAvantPub: arrondi2(margeAvantPub),
      clics,
      ventesAttendues: Math.round(ventesAttendues * 100) / 100,
      cpaEstime: arrondi2(cpaEstime),
      tauxMinimum: Math.round(tauxMinimum * 100) / 100,
      resultatAttendu: arrondi2(ventesAttendues * margeAvantPub - budget),
      ventesPourAmortir: Math.round((budget / margeAvantPub) * 100) / 100,
      seuilArret: arrondi2(seuilArret),
      clicsAvantArret: Math.floor(seuilArret / cpc),
      budgetMinimumConseille: arrondi2(seuilArret),
      risqueZeroVente: Math.round(risqueZeroVente),
      verdict: verdictTest,
    };
  }

  /** Renvoie une copie des produits enrichis (finances + score), triée selon le critère demandé. */
  function analyserEtTrier(produits, tri) {
    const liste = (produits || []).map(function (p) {
      return Object.assign({}, p, { finances: calculerFinances(p), score: calculerScore(p) });
    });
    const comparateurs = {
      potentiel: function (a, b) { return b.score.total - a.score.total; },
      margeNette: function (a, b) { return b.finances.margeNette - a.finances.margeNette; },
      margePct: function (a, b) { return b.finances.margeNettePct - a.finances.margeNettePct; },
      prixCroissant: function (a, b) { return a.finances.prixVente - b.finances.prixVente; },
      recents: function (a, b) { return (b.creeLe || 0) - (a.creeLe || 0); },
      nom: function (a, b) { return String(a.nom || '').localeCompare(String(b.nom || ''), 'fr'); },
    };
    liste.sort(comparateurs[tri] || comparateurs.potentiel);
    return liste;
  }

  const API = {
    PARAMETRES_DEFAUT,
    CRITERES,
    nombre,
    arrondiPsychologique,
    calculerPrixConseille,
    calculerFinances,
    calculerScore,
    TEST_PUB_DEFAUT,
    calculerBudgetTest,
    analyserEtTrier,
  };

  // Disponible dans le navigateur (window.Calculs) et dans Node.js (pour les tests).
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else racine.Calculs = API;
})(typeof window !== 'undefined' ? window : globalThis);
