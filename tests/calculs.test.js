// Tests des calculs. Lancer avec : npm test   (ou : node --test)
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/calculs.js');

test('nombre() accepte la virgule française et ignore les valeurs invalides', () => {
  assert.equal(C.nombre('12,5'), 12.5);
  assert.equal(C.nombre(''), 0);
  assert.equal(C.nombre('abc'), 0);
  assert.equal(C.nombre(-4), 0);
});

test('arrondi psychologique à ,90 vers le haut', () => {
  assert.equal(C.arrondiPsychologique(23.41), 23.9);
  assert.equal(C.arrondiPsychologique(23.9), 23.9);
  assert.equal(C.arrondiPsychologique(23.95), 24.9);
  assert.equal(C.arrondiPsychologique(0), 0);
});

test('prix conseillé : atteint la marge cible et respecte le multiplicateur ×2,5', () => {
  const produit = { prixFournisseur: 10, livraison: 3, pubParVente: 8, autresFrais: 0.5 };
  const prix = C.calculerPrixConseille(produit);
  // (21,5 + 0,30) / (1 − 0,029 − 0,30) = 32,49 → 32,90 ; plancher 13 × 2,5 = 32,50
  assert.equal(prix, 32.9);
  const f = C.calculerFinances(produit);
  assert.ok(f.margeNettePct >= 30, 'la marge nette doit atteindre au moins 30 %');
  assert.ok(f.multiplicateur >= 2.5);
});

test('le plancher ×2,5 s’applique quand la pub est faible', () => {
  const prix = C.calculerPrixConseille({ prixFournisseur: 10, livraison: 0, pubParVente: 0 });
  assert.equal(prix, 25.9); // 10 × 2,5 = 25 → 25,90
});

test('finances avec un prix de vente imposé', () => {
  const f = C.calculerFinances({ prixFournisseur: 10, livraison: 3, pubParVente: 8, prixVente: 30 });
  assert.equal(f.prixVente, 30);
  assert.equal(f.prixVenteEstConseille, false);
  assert.equal(f.fraisPaiement, 1.17);   // 30 × 2,9 % + 0,30
  assert.equal(f.coutTotal, 22.17);      // 10 + 3 + 8 + 1,17
  assert.equal(f.margeNette, 7.83);
  assert.equal(f.margeNettePct, 26.1);
  assert.equal(f.budgetPubMax, 15.83);   // 30 − 13 − 1,17
});

test('marge négative détectée', () => {
  const f = C.calculerFinances({ prixFournisseur: 20, livraison: 5, pubParVente: 15, prixVente: 29.9 });
  assert.ok(f.margeNette < 0);
});

test('produit vide : aucun calcul aberrant', () => {
  const f = C.calculerFinances({});
  assert.equal(f.prixVente, 0);
  assert.equal(f.margeNettePct, 0);
  const s = C.calculerScore({});
  assert.ok(s.total >= 0 && s.total <= 100);
});

test('score : borné entre 0 et 100 et cohérent', () => {
  const parfait = { prixFournisseur: 5, livraison: 2, pubParVente: 5,
    criteres: { waouh: 5, probleme: 5, demande: 5, concurrence: 5, logistique: 5 } };
  const mauvais = { prixFournisseur: 30, livraison: 8, pubParVente: 20, prixVente: 45,
    criteres: { waouh: 1, probleme: 1, demande: 1, concurrence: 1, logistique: 1 } };
  const sp = C.calculerScore(parfait);
  const sm = C.calculerScore(mauvais);
  assert.ok(sp.total >= 90, 'un produit idéal doit dépasser 90 (obtenu ' + sp.total + ')');
  assert.equal(sp.verdict.cle, 'excellent');
  assert.ok(sm.total < 40, 'un mauvais produit doit être sous 40 (obtenu ' + sm.total + ')');
  assert.equal(sm.verdict.cle, 'faible');
  const maxTotal = sp.details.reduce((s, d) => s + d.max, 0);
  assert.equal(maxTotal, 100);
});

test('classement par potentiel', () => {
  const liste = [
    { id: 'a', nom: 'A', prixFournisseur: 30, livraison: 8, pubParVente: 20, prixVente: 45, criteres: { waouh: 1 } },
    { id: 'b', nom: 'B', prixFournisseur: 5, livraison: 2, pubParVente: 5, criteres: { waouh: 5, demande: 5 } },
  ];
  const tries = C.analyserEtTrier(liste, 'potentiel');
  assert.deepEqual(tries.map((p) => p.id), ['b', 'a']);
  assert.ok(tries[0].finances && tries[0].score, 'les produits sont enrichis');
  assert.equal(liste[0].finances, undefined, 'la liste d’origine n’est pas modifiée');
});

test('budget pub : exemple du support NFC à 59,90 €', () => {
  const r = C.calculerBudgetTest({ prixFournisseur: 15, livraison: 5, pubParVente: 15, prixVente: 59.9 }, { budgetTest: 40 });
  assert.equal(r.valide, true);
  assert.equal(r.margeAvantPub, 37.86);   // 59,90 − 20 − (59,90 × 2,9 % + 0,30)
  assert.equal(r.clics, 80);              // 40 € / 0,50 €
  assert.equal(r.ventesAttendues, 1.2);   // 80 clics × 1,5 %
  assert.equal(r.cpaEstime, 33.33);       // 0,50 / 1,5 %
  assert.equal(r.seuilArret, 75.72);      // 2 × 37,86
  assert.equal(r.risqueZeroVente, 30);    // 98,5 % ^ 80 ≈ 30 %
  assert.equal(r.verdict.cle, 'limite');
});

test('budget pub : prix trop bas = impossible, jamais de division par zéro', () => {
  const bas = C.calculerBudgetTest({ prixFournisseur: 50, livraison: 10, prixVente: 40 });
  assert.equal(bas.valide, false);
  assert.equal(bas.verdict.cle, 'impossible');
  const nul = C.calculerBudgetTest({ prixFournisseur: 10, livraison: 3, prixVente: 40 }, { tauxConversion: '0' });
  assert.equal(nul.valide, false);
  assert.equal(nul.verdict.cle, 'incomplet');
});

test('budget pub : accepte la virgule française et reste rentable si le CPA est bas', () => {
  const r = C.calculerBudgetTest({ prixFournisseur: 10, livraison: 3, prixVente: 49.9 }, { budgetTest: '40', cpc: '0,3', tauxConversion: '3' });
  assert.equal(r.verdict.cle, 'bon');
  assert.ok(r.resultatAttendu > 0);
});
