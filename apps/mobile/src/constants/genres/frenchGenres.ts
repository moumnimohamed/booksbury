/**
 * The French shelves: well-known books, each searched on all of YouTube with
 * its author and "livre audio" (audiobook), the first full recording kept.
 * The public-domain channels of openChannels.ts only read in English.
 * Classics first: most of these texts are in the public domain, though a given
 * recording may not be. Checked with scripts/check-catalogue.mjs.
 */
export const FRENCH_GENRES = [
  {
    key: 'novel',
    famousTitles: [
      'Les Misérables Victor Hugo livre audio',
      'Le Comte de Monte-Cristo Alexandre Dumas livre audio',
      'Madame Bovary Gustave Flaubert livre audio',
      'Le Rouge et le Noir Stendhal livre audio',
      'Germinal Émile Zola livre audio',
      'Le Père Goriot Honoré de Balzac livre audio',
    ],
  },
  {
    key: 'detective',
    famousTitles: [
      'Arsène Lupin gentleman cambrioleur Maurice Leblanc livre audio',
      'Le Mystère de la chambre jaune Gaston Leroux livre audio',
      "L'Aiguille creuse Maurice Leblanc livre audio",
      'Le Parfum de la dame en noir Gaston Leroux livre audio',
      'Double assassinat dans la rue Morgue Edgar Poe livre audio',
      'Le Chien des Baskerville Conan Doyle livre audio français',
    ],
  },
  {
    key: 'fantasy',
    famousTitles: [
      'Le Horla Guy de Maupassant livre audio',
      'La Peau de chagrin Honoré de Balzac livre audio',
      "Le Fantôme de l'Opéra Gaston Leroux livre audio",
      "La Vénus d'Ille Prosper Mérimée livre audio",
      'La Morte amoureuse Théophile Gautier livre audio',
      'Histoires extraordinaires Edgar Poe Baudelaire livre audio',
    ],
  },
  {
    key: 'scifi',
    famousTitles: [
      'Vingt mille lieues sous les mers Jules Verne livre audio complet lu en français',
      'Voyage au centre de la Terre Jules Verne livre audio',
      'De la Terre à la Lune Jules Verne livre audio',
      "L'Île mystérieuse Jules Verne livre audio",
      'Le Tour du monde en quatre-vingts jours Jules Verne livre audio',
      'La Guerre des mondes H. G. Wells livre audio français',
    ],
  },
  {
    key: 'historical',
    famousTitles: [
      'Les Trois Mousquetaires Alexandre Dumas livre audio',
      'Notre-Dame de Paris Victor Hugo livre audio',
      'La Reine Margot Alexandre Dumas livre audio',
      'Le Bossu Paul Féval livre audio',
      'Quatrevingt-treize Victor Hugo livre audio',
      'Le Capitaine Fracasse Théophile Gautier livre audio',
    ],
  },
  {
    key: 'romance',
    famousTitles: [
      'La Dame aux camélias Alexandre Dumas fils livre audio',
      'La Princesse de Clèves Madame de La Fayette livre audio',
      'Manon Lescaut Abbé Prévost livre audio',
      'Le Lys dans la vallée Honoré de Balzac livre audio',
      'Paul et Virginie Bernardin de Saint-Pierre livre audio',
      'La Mare au diable George Sand livre audio',
    ],
  },
  {
    key: 'stories',
    famousTitles: [
      'Boule de Suif Guy de Maupassant livre audio',
      'Lettres de mon moulin Alphonse Daudet livre audio',
      'Trois contes Gustave Flaubert livre audio',
      'La Parure Guy de Maupassant livre audio',
      'Carmen Prosper Mérimée livre audio',
      'Contes du lundi Alphonse Daudet livre audio',
    ],
  },
  {
    key: 'drama',
    famousTitles: [
      'Cyrano de Bergerac Edmond Rostand théâtre audio',
      'Le Cid Pierre Corneille théâtre audio',
      'Le Misanthrope Molière théâtre audio',
      'Phèdre Jean Racine théâtre audio',
      "L'Avare Molière théâtre audio",
      'Le Mariage de Figaro Beaumarchais théâtre audio',
    ],
  },
  {
    key: 'children',
    famousTitles: [
      'Le Petit Prince Antoine de Saint-Exupéry livre audio',
      'Contes de Charles Perrault livre audio',
      'Les Malheurs de Sophie Comtesse de Ségur livre audio',
      'Sans famille Hector Malot livre audio',
      'Fables de La Fontaine livre audio',
      'Poil de Carotte Jules Renard livre audio',
    ],
  },
  {
    key: 'philosophy',
    famousTitles: [
      'Candide Voltaire livre audio',
      'Discours de la méthode René Descartes livre audio',
      'Du contrat social Jean-Jacques Rousseau livre audio',
      'Lettres persanes Montesquieu livre audio',
      'Pensées Blaise Pascal livre audio',
      'Zadig Voltaire livre audio',
    ],
  },
  {
    key: 'autobiography',
    famousTitles: [
      'Les Confessions Jean-Jacques Rousseau livre audio',
      "Mémoires d'outre-tombe Chateaubriand livre audio",
      'Histoire de ma vie George Sand livre audio',
      'Le Livre de mon ami Anatole France livre audio',
      "Mémoires d'un fou Gustave Flaubert livre audio",
      'Vie de Henry Brulard Stendhal livre audio',
    ],
  },
] as const;
