# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Priorité : Renaud et ses proches ; ensuite, toute personne qui arrive par un lien. L'application doit se comprendre sans explication de la part de Renaud.

Des personnes qui préparent ensemble les cadeaux de Noël à offrir.

## Product Purpose

Une liste de cadeaux partagée en temps réel : qui reçoit quoi, à quel prix, où en est chaque cadeau, sans doublon.

## Positioning

Organisée par personne à qui l'on offre, avec suivi d'achat et budget, sans compte.

## Operating Context

Utilisation saisonnière, des idées à l'emballage, sur téléphone et ordinateur.

## Capabilities and Constraints

- Personnes comme catégories, statuts (Idée, Acheté, Commandé, Reçu, À plusieurs, Emballé), prix et totaux, photo et lien par cadeau, glisser-déposer, recherche, import/export, lien instantané, annulation.
- PWA, servie sur dansmahotte.douzeensemble.app. Cloudflare Workers, Durable Objects, R2 ; TypeScript sans framework.
- Qui a le code peut voir et modifier : ne jamais laisser croire à une liste privée vis-à-vis des personnes à qui l'on offre si elles ont le code. Les photos ne sont pas chiffrées.

## Brand Commitments

- Nom : DansMaHotte.
- Fait partie d'une seule famille douzeEnsemble, reconnaissable d'un produit à l'autre.
- La référence est l'identité actuelle du site douzeensemble.fr (dépôt `Website`) : monogramme, orange de marque, police Bricolage Grotesque auto-hébergée. L'application s'aligne dessus au fil des chantiers ; son apparence actuelle n'est pas forcément conforme.
- Interface en français.

## Evidence on Hand

- Captures dans `Website/realisations/dansmahotte/`, page de présentation sur douzeensemble.fr.
- Aucun témoignage, chiffre d'usage ou retour utilisateur disponible : ne pas en inventer.

## Product Principles

1. Voir d'un coup d'œil ce qui reste à faire pour chaque personne.
2. Préserver la surprise : dire clairement qui peut voir la liste.
3. Partager sans compte.
4. Fête de fin de liste discrète, jamais au détriment de l'usage.

## Accessibility & Inclusion

Cible : WCAG 2.2 AA. axe-core tourne dans les tests e2e.

Thème Auto / Clair / Sombre et réglages d'accessibilité (texte plus grand, contraste, animations réduites).
