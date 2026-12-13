/*
 * stockage.js — Enregistre les produits dans le navigateur (localStorage).
 * Les données restent sur VOTRE appareil : rien n'est envoyé sur internet.
 */
(function (racine) {
  'use strict';

  const CLE = 'radar-produits.v1';

  function charger() {
    try {
      const brut = localStorage.getItem(CLE);
      const donnees = brut ? JSON.parse(brut) : [];
      return Array.isArray(donnees) ? donnees : [];
    } catch (e) {
      console.error('Lecture impossible des données enregistrées', e);
      return [];
    }
  }

  /** Enregistre la liste. Renvoie false si l'espace du navigateur est plein (photos trop lourdes). */
  function enregistrer(produits) {
    try {
      localStorage.setItem(CLE, JSON.stringify(produits));
      return true;
    } catch (e) {
      console.error('Enregistrement impossible', e);
      return false;
    }
  }

  function nouvelId() {
    if (racine.crypto && typeof racine.crypto.randomUUID === 'function') return racine.crypto.randomUUID();
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  racine.Stockage = { charger, enregistrer, nouvelId };
})(window);
