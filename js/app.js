/*
 * app.js — Interface : affichage des produits, formulaire, comparaison, sauvegarde.
 * S'appuie sur window.Calculs (calculs.js) et window.Stockage (stockage.js).
 */
(function () {
  'use strict';

  const C = window.Calculs;
  const S = window.Stockage;
  const MAX_COMPARAISON = 4;

  // ---------- État de l'application ----------
  let produits = S.charger();
  const selection = new Set();
  let idEnEdition = null;
  let photoFichier = ''; // photo importée depuis l'appareil (image compressée)

  // ---------- Raccourcis vers les éléments de la page ----------
  const $ = (sel) => document.querySelector(sel);
  const el = {
    liste: $('#liste-produits'),
    vide: $('#etat-vide'),
    recherche: $('#recherche'),
    tri: $('#tri'),
    btnComparer: $('#btn-comparer'),
    nbSelection: $('#nb-selection'),
    fenetreProduit: $('#fenetre-produit'),
    formulaire: $('#formulaire-produit'),
    titreFormulaire: $('#titre-formulaire'),
    criteres: $('#criteres'),
    apercuScore: $('#apercu-score'),
    apercuChiffres: $('#apercu-chiffres'),
    apercuPhoto: $('#apercu-photo'),
    photoFichierInput: $('#photo-fichier'),
    btnRetirerPhoto: $('#btn-retirer-photo'),
    fenetreDetail: $('#fenetre-detail'),
    contenuDetail: $('#contenu-detail'),
    fenetreBudget: $('#fenetre-budget'),
    budgetProduit: $('#budget-produit'),
    budgetTest: $('#budget-test'),
    budgetCpc: $('#budget-cpc'),
    budgetConversion: $('#budget-conversion'),
    budgetVerdict: $('#budget-verdict'),
    budgetChiffres: $('#budget-chiffres'),
    fenetreComparaison: $('#fenetre-comparaison'),
    contenuComparaison: $('#contenu-comparaison'),
    notification: $('#notification'),
  };

  // ---------- Outils d'affichage ----------
  const formatEuro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  const euro = (n) => formatEuro.format(Number(n) || 0);
  const pct = (n) => (Number(n) || 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %';
  const decimal = (n) => (Number(n) || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 });

  /** Protège contre l'injection de code HTML dans les textes saisis. */
  function echapper(texte) {
    return String(texte == null ? '' : texte).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  /** N'accepte que les liens web (http/https). */
  function lienSur(url) {
    try {
      const u = new URL(String(url || '').trim());
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
    } catch (e) {
      return '';
    }
  }

  /** Photo : lien web ou image importée depuis l'appareil. */
  function photoSure(src) {
    if (typeof src === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(src)) return src;
    return lienSur(src);
  }

  const ICONES_CATEGORIE = {
    maison: '🏠', beauté: '💄', beaute: '💄', animaux: '🐾', sport: '🏋️', 'high-tech': '🔌',
    cuisine: '🍳', bébé: '🍼', bebe: '🍼', auto: '🚗', mode: '👕',
  };
  const iconeCategorie = (cat) => ICONES_CATEGORIE[String(cat || '').trim().toLowerCase()] || '📦';

  function notifier(message, type) {
    el.notification.textContent = message;
    el.notification.className = 'notification' + (type ? ' notification--' + type : '');
    el.notification.hidden = false;
    clearTimeout(notifier.minuteur);
    notifier.minuteur = setTimeout(() => { el.notification.hidden = true; }, 3200);
  }

  function sauvegarder() {
    if (!S.enregistrer(produits)) {
      notifier('Espace de stockage plein : utilisez des photos plus légères ou des liens d’images.', 'erreur');
      return false;
    }
    return true;
  }

  function badgeScore(score, taille) {
    return `<div class="score score--${score.verdict.cle}${taille ? ' score--' + taille : ''}" style="--score:${score.total}"
      role="img" aria-label="Potentiel ${score.total} sur 100, ${score.verdict.libelle}">
      <span class="score__valeur">${score.total}</span><span class="score__sur">/100</span>
    </div>`;
  }

  function vignette(p, classe) {
    const src = photoSure(p.photo);
    return src
      ? `<img class="${classe}" src="${echapper(src)}" alt="${echapper(p.nom)}" loading="lazy" referrerpolicy="no-referrer">`
      : `<div class="${classe} ${classe}--vide" aria-hidden="true">${iconeCategorie(p.categorie)}</div>`;
  }

  // ---------- Affichage principal ----------
  function rendre() {
    const terme = el.recherche.value.trim().toLowerCase();
    const analyses = C.analyserEtTrier(produits, el.tri.value);
    const classement = new Map(C.analyserEtTrier(produits, 'potentiel').map((p, i) => [p.id, i + 1]));
    const visibles = terme
      ? analyses.filter((p) => (p.nom + ' ' + (p.categorie || '') + ' ' + (p.notes || '')).toLowerCase().includes(terme))
      : analyses;

    // Nettoie la sélection si un produit a été supprimé
    [...selection].forEach((id) => { if (!produits.some((p) => p.id === id)) selection.delete(id); });

    el.vide.hidden = produits.length > 0;
    el.liste.innerHTML = visibles.length
      ? visibles.map((p) => carte(p, classement.get(p.id))).join('')
      : (produits.length ? '<p class="aucun-resultat">Aucun produit ne correspond à votre recherche.</p>' : '');

    rendreKpis(analyses);
    majSelection();
  }

  function carte(p, rang) {
    const f = p.finances;
    const s = p.score;
    const lien = lienSur(p.lienFournisseur);
    const coche = selection.has(p.id);
    const margeClasse = f.margeNette < 0 ? 'negatif' : '';
    return `<article class="carte${coche ? ' carte--selection' : ''}" data-id="${echapper(p.id)}">
      <div class="carte__media">
        ${vignette(p, 'carte__photo')}
        <span class="carte__rang" title="Classement par potentiel">#${rang}</span>
      </div>
      <div class="carte__corps">
        <div class="carte__titre-ligne">
          <div>
            <h3 class="carte__titre">${echapper(p.nom)}</h3>
            <p class="carte__meta">${p.categorie ? echapper(p.categorie) + ' · ' : ''}<span class="etiquette etiquette--${s.verdict.cle}">${s.verdict.libelle}</span></p>
          </div>
          ${badgeScore(s)}
        </div>
        <dl class="carte__chiffres">
          <div><dt>Prix de vente${f.prixVenteEstConseille ? ' conseillé' : ''}</dt><dd>${euro(f.prixVente)}</dd></div>
          <div><dt>Coût total</dt><dd>${euro(f.coutTotal)}</dd></div>
          <div><dt>Marge nette</dt><dd class="${margeClasse}">${euro(f.margeNette)}</dd></div>
          <div><dt>Marge %</dt><dd class="${margeClasse}">${pct(f.margeNettePct)}</dd></div>
        </dl>
        <div class="carte__actions">
          <label class="case-comparer">
            <input type="checkbox" data-action="selectionner" ${coche ? 'checked' : ''}> Comparer
          </label>
          <div class="carte__boutons">
            ${lien ? `<a class="bouton bouton--lien bouton--petit" href="${echapper(lien)}" target="_blank" rel="noopener noreferrer">Fournisseur ↗</a>` : ''}
            <button class="bouton bouton--secondaire bouton--petit" type="button" data-action="budget">Budget pub</button>
            <button class="bouton bouton--secondaire bouton--petit" type="button" data-action="detail">Détails</button>
            <button class="bouton bouton--secondaire bouton--petit" type="button" data-action="modifier">Modifier</button>
            <button class="bouton-icone bouton-icone--danger" type="button" data-action="supprimer" aria-label="Supprimer ${echapper(p.nom)}">🗑</button>
          </div>
        </div>
      </div>
    </article>`;
  }

  function rendreKpis(analyses) {
    $('#kpi-nombre').textContent = analyses.length;
    if (!analyses.length) {
      $('#kpi-score').textContent = '—';
      $('#kpi-marge').textContent = '—';
      $('#kpi-meilleur').textContent = '—';
      return;
    }
    const moyenne = (cle) => analyses.reduce((s, p) => s + cle(p), 0) / analyses.length;
    $('#kpi-score').textContent = Math.round(moyenne((p) => p.score.total)) + ' / 100';
    $('#kpi-marge').textContent = euro(moyenne((p) => p.finances.margeNette));
    const meilleur = analyses.reduce((a, b) => (b.score.total > a.score.total ? b : a));
    $('#kpi-meilleur').textContent = meilleur.nom + ' (' + meilleur.score.total + ')';
  }

  function majSelection() {
    el.nbSelection.textContent = selection.size;
    el.btnComparer.disabled = selection.size < 2;
  }

  // ---------- Actions sur les cartes ----------
  el.liste.addEventListener('click', (e) => {
    const bouton = e.target.closest('[data-action]');
    const carteEl = e.target.closest('.carte');
    if (!bouton || !carteEl) return;
    const id = carteEl.dataset.id;
    const action = bouton.dataset.action;
    if (action === 'modifier') ouvrirFormulaire(id);
    else if (action === 'detail') ouvrirDetail(id);
    else if (action === 'budget') ouvrirBudget(id);
    else if (action === 'supprimer') supprimer(id);
  });

  el.liste.addEventListener('change', (e) => {
    if (e.target.dataset.action !== 'selectionner') return;
    const carteEl = e.target.closest('.carte');
    const id = carteEl.dataset.id;
    if (e.target.checked) {
      if (selection.size >= MAX_COMPARAISON) {
        e.target.checked = false;
        notifier(`Vous pouvez comparer ${MAX_COMPARAISON} produits au maximum.`, 'erreur');
        return;
      }
      selection.add(id);
    } else {
      selection.delete(id);
    }
    carteEl.classList.toggle('carte--selection', e.target.checked);
    majSelection();
  });

  // Image introuvable → on affiche l'icône à la place
  el.liste.addEventListener('error', (e) => {
    if (e.target.tagName !== 'IMG') return;
    const remplacement = document.createElement('div');
    remplacement.className = 'carte__photo carte__photo--vide';
    remplacement.textContent = '🖼️';
    e.target.replaceWith(remplacement);
  }, true);

  function supprimer(id) {
    const p = produits.find((x) => x.id === id);
    if (!p || !confirm(`Supprimer « ${p.nom} » ? Cette action est définitive.`)) return;
    produits = produits.filter((x) => x.id !== id);
    selection.delete(id);
    sauvegarder();
    rendre();
    notifier('Produit supprimé.');
  }

  // ---------- Formulaire ----------
  const CHAMPS = ['nom', 'lienFournisseur', 'photoUrl', 'categorie', 'prixFournisseur', 'livraison', 'pubParVente',
    'autresFrais', 'margeCible', 'prixVente', 'fraisPaiementPct', 'fraisPaiementFixe', 'notes'];

  function construireCriteres() {
    el.criteres.innerHTML = C.CRITERES.map((c) => `
      <label class="critere">
        <span class="critere__entete">
          <span class="critere__libelle">${c.libelle} <small>(${c.max} pts)</small></span>
          <output class="critere__valeur" data-pour="${c.cle}">3</output>
        </span>
        <input type="range" min="1" max="5" step="1" value="3" name="critere-${c.cle}" aria-describedby="aide-${c.cle}">
        <small class="aide" id="aide-${c.cle}">${c.aide}</small>
      </label>`).join('');
  }

  function lireFormulaire() {
    const f = el.formulaire.elements;
    const donnees = {};
    CHAMPS.forEach((nom) => { donnees[nom] = f[nom].value.trim(); });
    donnees.criteres = {};
    C.CRITERES.forEach((c) => { donnees.criteres[c.cle] = Number(f['critere-' + c.cle].value); });
    donnees.photo = photoFichier || lienSur(donnees.photoUrl);
    return donnees;
  }

  function remplirFormulaire(p) {
    const f = el.formulaire.elements;
    CHAMPS.forEach((nom) => { f[nom].value = p && p[nom] != null ? p[nom] : ''; });
    photoFichier = p && typeof p.photo === 'string' && p.photo.startsWith('data:') ? p.photo : '';
    if (p && p.photo && !photoFichier) f.photoUrl.value = p.photo;
    C.CRITERES.forEach((c) => {
      const v = p && p.criteres && p.criteres[c.cle] ? p.criteres[c.cle] : 3;
      f['critere-' + c.cle].value = v;
    });
    el.formulaire.querySelectorAll('.erreur').forEach((x) => { x.textContent = ''; });
    el.formulaire.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
  }

  function ouvrirFormulaire(id) {
    idEnEdition = id || null;
    const p = id ? produits.find((x) => x.id === id) : null;
    el.titreFormulaire.textContent = p ? 'Modifier le produit' : 'Ajouter un produit';
    remplirFormulaire(p);
    majApercu();
    el.fenetreProduit.showModal();
    el.formulaire.elements.nom.focus();
  }

  function majApercu() {
    const d = lireFormulaire();
    C.CRITERES.forEach((c) => {
      el.criteres.querySelector(`[data-pour="${c.cle}"]`).textContent = d.criteres[c.cle];
    });

    const src = photoSure(d.photo);
    el.apercuPhoto.hidden = !src;
    if (src) el.apercuPhoto.src = src; else el.apercuPhoto.removeAttribute('src');
    el.btnRetirerPhoto.hidden = !src;

    const f = C.calculerFinances(d);
    const s = C.calculerScore(d);
    el.apercuScore.innerHTML = badgeScore(s, 'grand') +
      `<p class="etiquette etiquette--${s.verdict.cle}">${s.verdict.libelle}</p>`;
    el.apercuChiffres.innerHTML = `
      <div><dt>Coût produit livré</dt><dd>${euro(f.coutProduit)}</dd></div>
      <div><dt>Frais de paiement</dt><dd>${euro(f.fraisPaiement)}</dd></div>
      <div class="fort"><dt>Coût total</dt><dd>${euro(f.coutTotal)}</dd></div>
      <div class="fort accent"><dt>Prix conseillé</dt><dd>${euro(f.prixConseille)}</dd></div>
      <div><dt>Prix retenu</dt><dd>${euro(f.prixVente)}</dd></div>
      <div class="fort"><dt>Marge nette</dt><dd class="${f.margeNette < 0 ? 'negatif' : 'positif'}">${euro(f.margeNette)} (${pct(f.margeNettePct)})</dd></div>
      <div><dt>Multiplicateur</dt><dd>× ${decimal(f.multiplicateur)}</dd></div>
      <div><dt>Budget pub max / vente</dt><dd>${euro(f.budgetPubMax)}</dd></div>`;
  }

  function valider(d) {
    const erreurs = {};
    if (!d.nom) erreurs.nom = 'Indiquez le nom du produit.';
    if (!(C.nombre(d.prixFournisseur) > 0)) erreurs.prixFournisseur = 'Indiquez un prix fournisseur supérieur à 0.';
    if (d.lienFournisseur && !lienSur(d.lienFournisseur)) erreurs.lienFournisseur = 'Le lien doit commencer par https://';
    el.formulaire.querySelectorAll('.erreur').forEach((x) => { x.textContent = erreurs[x.dataset.erreur] || ''; });
    CHAMPS.forEach((nom) => {
      const champ = el.formulaire.elements[nom];
      if (erreurs[nom]) champ.setAttribute('aria-invalid', 'true'); else champ.removeAttribute('aria-invalid');
    });
    const premier = Object.keys(erreurs)[0];
    if (premier) el.formulaire.elements[premier].focus();
    return !premier;
  }

  el.formulaire.addEventListener('input', majApercu);
  el.formulaire.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = lireFormulaire();
    if (!valider(d)) return;

    const donnees = {
      nom: d.nom,
      lienFournisseur: lienSur(d.lienFournisseur),
      photo: d.photo,
      categorie: d.categorie,
      prixFournisseur: C.nombre(d.prixFournisseur),
      livraison: C.nombre(d.livraison),
      pubParVente: C.nombre(d.pubParVente),
      autresFrais: C.nombre(d.autresFrais),
      margeCible: d.margeCible,
      prixVente: d.prixVente,
      fraisPaiementPct: d.fraisPaiementPct,
      fraisPaiementFixe: d.fraisPaiementFixe,
      criteres: d.criteres,
      notes: d.notes,
    };

    const avant = produits;
    if (idEnEdition) {
      produits = produits.map((p) => (p.id === idEnEdition ? Object.assign({}, p, donnees, { modifieLe: Date.now() }) : p));
    } else {
      produits = produits.concat([Object.assign({ id: S.nouvelId(), creeLe: Date.now() }, donnees)]);
    }
    if (!sauvegarder()) { produits = avant; return; }
    el.fenetreProduit.close();
    rendre();
    notifier(idEnEdition ? 'Produit mis à jour.' : 'Produit ajouté.', 'succes');
  });

  // Photo depuis l'appareil : on la réduit pour ne pas saturer le stockage du navigateur.
  el.photoFichierInput.addEventListener('change', () => {
    const fichier = el.photoFichierInput.files[0];
    el.photoFichierInput.value = '';
    if (!fichier || !fichier.type.startsWith('image/')) return;
    const lecteur = new FileReader();
    lecteur.onload = () => {
      const img = new Image();
      img.onload = () => {
        const taille = 480;
        const ratio = Math.min(1, taille / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        photoFichier = canvas.toDataURL('image/jpeg', 0.8);
        el.formulaire.elements.photoUrl.value = '';
        majApercu();
      };
      img.onerror = () => notifier('Image illisible.', 'erreur');
      img.src = lecteur.result;
    };
    lecteur.readAsDataURL(fichier);
  });

  el.formulaire.elements.photoUrl.addEventListener('input', () => { photoFichier = ''; });
  el.btnRetirerPhoto.addEventListener('click', () => {
    photoFichier = '';
    el.formulaire.elements.photoUrl.value = '';
    majApercu();
  });

  // ---------- Détail ----------
  function ouvrirDetail(id) {
    const p = C.analyserEtTrier(produits.filter((x) => x.id === id))[0];
    if (!p) return;
    const f = p.finances;
    const lien = lienSur(p.lienFournisseur);
    el.contenuDetail.innerHTML = `
      <div class="detail">
        <div class="detail__haut">
          ${vignette(p, 'detail__photo')}
          <div>
            <h3 class="detail__nom">${echapper(p.nom)}</h3>
            <p class="carte__meta">${p.categorie ? echapper(p.categorie) + ' · ' : ''}<span class="etiquette etiquette--${p.score.verdict.cle}">${p.score.verdict.libelle}</span></p>
            ${lien ? `<a class="bouton bouton--secondaire bouton--petit" href="${echapper(lien)}" target="_blank" rel="noopener noreferrer">Voir chez le fournisseur ↗</a>` : ''}
          </div>
          ${badgeScore(p.score, 'grand')}
        </div>
        <h4>Rentabilité</h4>
        <dl class="apercu__chiffres">
          <div><dt>Prix fournisseur</dt><dd>${euro(p.prixFournisseur)}</dd></div>
          <div><dt>Livraison</dt><dd>${euro(p.livraison)}</dd></div>
          <div><dt>Pub par vente</dt><dd>${euro(p.pubParVente)}</dd></div>
          <div><dt>Autres frais</dt><dd>${euro(p.autresFrais)}</dd></div>
          <div><dt>Frais de paiement</dt><dd>${euro(f.fraisPaiement)}</dd></div>
          <div class="fort"><dt>Coût total</dt><dd>${euro(f.coutTotal)}</dd></div>
          <div class="fort accent"><dt>Prix conseillé</dt><dd>${euro(f.prixConseille)}</dd></div>
          <div><dt>Prix retenu</dt><dd>${euro(f.prixVente)}</dd></div>
          <div class="fort"><dt>Marge nette</dt><dd class="${f.margeNette < 0 ? 'negatif' : 'positif'}">${euro(f.margeNette)} (${pct(f.margeNettePct)})</dd></div>
          <div><dt>Multiplicateur</dt><dd>× ${decimal(f.multiplicateur)}</dd></div>
          <div><dt>Budget pub max / vente</dt><dd>${euro(f.budgetPubMax)}</dd></div>
          <div><dt>ROAS minimum rentable</dt><dd>${f.roasSeuil ? decimal(f.roasSeuil) : '—'}</dd></div>
        </dl>
        <h4>Détail du score</h4>
        <ul class="barres">
          ${p.score.details.map((d) => `
            <li>
              <span class="barres__libelle">${d.libelle}${d.auto ? ' <small>(auto)</small>' : ''}</span>
              <span class="barres__piste"><span class="barres__remplissage" style="width:${(d.points / d.max) * 100}%"></span></span>
              <span class="barres__points">${decimal(d.points)} / ${d.max}</span>
            </li>`).join('')}
        </ul>
        ${p.notes ? `<h4>Notes</h4><p class="detail__notes">${echapper(p.notes)}</p>` : ''}
      </div>`;
    el.fenetreDetail.showModal();
  }

  // ---------- Calculateur de budget pub ----------
  let idBudget = null;

  function lireBudget() {
    return {
      budgetTest: el.budgetTest.value,
      cpc: el.budgetCpc.value,
      tauxConversion: el.budgetConversion.value,
    };
  }

  function majBudget() {
    const p = produits.find((x) => x.id === idBudget);
    if (!p) return;
    const r = C.calculerBudgetTest(p, lireBudget());
    el.budgetVerdict.className = 'budget-verdict budget-verdict--' + r.verdict.cle;
    el.budgetVerdict.textContent = r.verdict.libelle;
    if (!r.valide) {
      el.budgetChiffres.innerHTML = r.margeAvantPub > 0 ? '' :
        `<div><dt>Marge avant pub</dt><dd class="negatif">${euro(r.margeAvantPub)}</dd></div>`;
      return;
    }
    const ligne = (libelle, valeur, classe) =>
      `<div${classe ? ` class="${classe}"` : ''}><dt>${libelle}</dt><dd>${valeur}</dd></div>`;
    el.budgetChiffres.innerHTML = [
      ligne('Pub max par vente (sans perdre)', euro(r.margeAvantPub), 'fort accent'),
      ligne('Clics achetés avec le budget', decimal(r.clics)),
      ligne('Ventes attendues', decimal(r.ventesAttendues)),
      ligne('Coût pub estimé par vente', euro(r.cpaEstime)),
      ligne('Ventes à faire pour rentrer dans ses frais', decimal(r.ventesPourAmortir)),
      ligne('Taux d’achat minimum pour ne pas perdre', decimal(r.tauxMinimum) + ' %'),
      ligne('Résultat attendu du test', euro(r.resultatAttendu), 'fort ' + (r.resultatAttendu < 0 ? 'negatif' : 'positif')),
      ligne('Risque de 0 vente par simple malchance', r.risqueZeroVente + ' %'),
      ligne('Règle d’arrêt : couper à', euro(r.seuilArret) + ' sans vente', 'fort'),
      ligne('Budget conseillé pour un test fiable', 'au moins ' + euro(r.budgetMinimumConseille)),
    ].join('');
  }

  function ouvrirBudget(id) {
    const p = produits.find((x) => x.id === id);
    if (!p) return;
    idBudget = id;
    const t = p.testPub || {};
    el.budgetTest.value = t.budgetTest !== undefined ? t.budgetTest : C.TEST_PUB_DEFAUT.budgetTest;
    el.budgetCpc.value = t.cpc !== undefined ? t.cpc : C.TEST_PUB_DEFAUT.cpc;
    el.budgetConversion.value = t.tauxConversion !== undefined ? t.tauxConversion : C.TEST_PUB_DEFAUT.tauxConversion;
    el.budgetProduit.textContent = p.nom;
    majBudget();
    el.fenetreBudget.showModal();
  }

  [el.budgetTest, el.budgetCpc, el.budgetConversion].forEach((champ) => champ.addEventListener('input', majBudget));
  // On mémorise les hypothèses dans le produit quand la saisie est terminée.
  el.fenetreBudget.addEventListener('change', () => {
    const avant = produits;
    produits = produits.map((p) => (p.id === idBudget ? Object.assign({}, p, { testPub: lireBudget() }) : p));
    if (!sauvegarder()) produits = avant;
  });

  // ---------- Comparaison ----------
  function ouvrirComparaison() {
    const choisis = C.analyserEtTrier(produits.filter((p) => selection.has(p.id)), 'potentiel');
    if (choisis.length < 2) return;

    // [libellé, valeur, mise en forme, sens du meilleur : 'max' | 'min' | null]
    const lignes = [
      ['Potentiel /100', (p) => p.score.total, (v) => v, 'max'],
      ['Verdict', (p) => p.score.verdict.libelle, (v) => v, null],
      ['Prix fournisseur', (p) => C.nombre(p.prixFournisseur), euro, 'min'],
      ['Livraison', (p) => C.nombre(p.livraison), euro, 'min'],
      ['Coût total', (p) => p.finances.coutTotal, euro, 'min'],
      ['Prix conseillé', (p) => p.finances.prixConseille, euro, null],
      ['Prix retenu', (p) => p.finances.prixVente, euro, null],
      ['Marge nette', (p) => p.finances.margeNette, euro, 'max'],
      ['Marge nette %', (p) => p.finances.margeNettePct, pct, 'max'],
      ['Multiplicateur', (p) => p.finances.multiplicateur, (v) => '× ' + decimal(v), 'max'],
      ['Budget pub max / vente', (p) => p.finances.budgetPubMax, euro, 'max'],
    ].concat(C.CRITERES.map((c) => [c.libelle + ' (1-5)', (p) => Number((p.criteres || {})[c.cle] || 3), (v) => v, 'max']));

    const corps = lignes.map(([libelle, valeur, format, sens]) => {
      const valeurs = choisis.map(valeur);
      let meilleure = null;
      if (sens) {
        const cible = sens === 'max' ? Math.max(...valeurs) : Math.min(...valeurs);
        if (!valeurs.every((v) => v === cible)) meilleure = cible;
      }
      return `<tr><th scope="row">${libelle}</th>${valeurs.map((v) =>
        `<td class="${meilleure !== null && v === meilleure ? 'meilleur' : ''}">${echapper(format(v))}${meilleure !== null && v === meilleure ? ' <span aria-label="meilleur">★</span>' : ''}</td>`).join('')}</tr>`;
    }).join('');

    el.contenuComparaison.innerHTML = `<table class="tableau">
      <thead><tr><th scope="col"><span class="visuellement-cache">Critère</span></th>${choisis.map((p, i) => `
        <th scope="col">
          <div class="tableau__produit">${vignette(p, 'tableau__photo')}<span>${i === 0 ? '🏆 ' : ''}${echapper(p.nom)}</span></div>
        </th>`).join('')}</tr></thead>
      <tbody>${corps}</tbody>
    </table>`;
    el.fenetreComparaison.showModal();
  }

  // ---------- Sauvegarde / restauration ----------
  function exporter() {
    if (!produits.length) { notifier('Aucun produit à exporter.'); return; }
    const blob = new Blob([JSON.stringify({ application: 'radar-produits', version: 1, exporteLe: new Date().toISOString(), produits }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'radar-produits-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    notifier('Sauvegarde téléchargée.', 'succes');
  }

  function importer(fichier) {
    const lecteur = new FileReader();
    lecteur.onload = () => {
      try {
        const contenu = JSON.parse(lecteur.result);
        const liste = Array.isArray(contenu) ? contenu : contenu.produits;
        if (!Array.isArray(liste)) throw new Error('format');
        const valides = liste.filter((p) => p && typeof p.nom === 'string' && p.nom.trim());
        const existants = new Set(produits.map((p) => p.id));
        const nouveaux = valides.map((p) => Object.assign({}, p, {
          id: p.id && !existants.has(p.id) ? String(p.id) : S.nouvelId(),
          creeLe: p.creeLe || Date.now(),
        }));
        const avant = produits;
        produits = produits.concat(nouveaux);
        if (!sauvegarder()) { produits = avant; return; }
        rendre();
        notifier(nouveaux.length + ' produit(s) importé(s).', 'succes');
      } catch (e) {
        notifier('Fichier invalide : choisissez une sauvegarde exportée par Radar Produits.', 'erreur');
      }
    };
    lecteur.readAsText(fichier);
  }

  function chargerExemples() {
    const maintenant = Date.now();
    const exemples = [
      { nom: 'Lampe projecteur galaxie', categorie: 'Maison', prixFournisseur: 9.8, livraison: 3.5, pubParVente: 9, autresFrais: 0.5,
        criteres: { waouh: 5, probleme: 2, demande: 4, concurrence: 2, logistique: 4 }, notes: 'Très visuel en vidéo courte. Marché concurrentiel.' },
      { nom: 'Brosse anti-poils animaux autonettoyante', categorie: 'Animaux', prixFournisseur: 4.2, livraison: 2.9, pubParVente: 7, autresFrais: 0.4,
        criteres: { waouh: 4, probleme: 5, demande: 4, concurrence: 3, logistique: 5 }, notes: 'Problème clair, démonstration avant/après facile.' },
      { nom: 'Correcteur de posture', categorie: 'Sport', prixFournisseur: 6.5, livraison: 3.2, pubParVente: 11, autresFrais: 0.5,
        criteres: { waouh: 2, probleme: 4, demande: 3, concurrence: 2, logistique: 5 } },
      { nom: 'Mini aspirateur de bureau', categorie: 'High-tech', prixFournisseur: 14.5, livraison: 5.5, pubParVente: 12, autresFrais: 0.5, prixVente: 34.9,
        criteres: { waouh: 3, probleme: 3, demande: 2, concurrence: 3, logistique: 3 }, notes: 'Prix imposé à 34,90 € pour tester une marge faible.' },
    ];
    produits = produits.concat(exemples.map((e, i) => Object.assign({ id: S.nouvelId(), creeLe: maintenant + i, lienFournisseur: '', photo: '' }, e)));
    sauvegarder();
    rendre();
    notifier('Exemples ajoutés.', 'succes');
  }

  // ---------- Branchements ----------
  $('#btn-ajouter').addEventListener('click', () => ouvrirFormulaire());
  el.vide.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'ajouter') ouvrirFormulaire();
    if (a.dataset.action === 'exemples') chargerExemples();
  });
  el.recherche.addEventListener('input', rendre);
  el.tri.addEventListener('change', rendre);
  el.btnComparer.addEventListener('click', ouvrirComparaison);
  $('#btn-exporter').addEventListener('click', exporter);
  $('#btn-exemples').addEventListener('click', chargerExemples);
  $('#fichier-import').addEventListener('change', (e) => {
    if (e.target.files[0]) importer(e.target.files[0]);
    e.target.value = '';
  });
  $('#btn-tout-effacer').addEventListener('click', () => {
    if (!produits.length) return;
    if (!confirm('Effacer TOUS les produits ? Exportez une sauvegarde avant si besoin.')) return;
    produits = [];
    selection.clear();
    sauvegarder();
    rendre();
    notifier('Tous les produits ont été effacés.');
  });

  // Fermeture des fenêtres : bouton ✕ / Annuler, ou clic en dehors
  document.querySelectorAll('dialog').forEach((d) => {
    let appuiSurFond = false; // évite de fermer si on relâche la souris dehors après une sélection de texte
    d.addEventListener('pointerdown', (e) => { appuiSurFond = e.target === d; });
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-fermer]') || (e.target === d && appuiSurFond)) d.close();
    });
  });

  construireCriteres();
  rendre();
})();
