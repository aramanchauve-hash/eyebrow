const systemLabels: Readonly<Record<string, string>> = {
  "Collectionneur": "Collector",
  "Collection particulière": "Private collection",
  "Comité curatorial eyebrow": "eyebrow curatorial committee",
  "Curateur fondateur": "Founding curator",
  "Rédaction eyebrow": "eyebrow editorial team",
  "Arama · Direction curatoriale": "Arama · Curatorial direction",
  "Comité curatorial · Europe centrale": "Curatorial committee · Central Europe",
  "Fiche documentaire · Aucun dépôt": "Reference entry · No consignment",
  "Acquise aux enchères sur eyebrow": "Acquired at auction on eyebrow",
  "Rachat direct conclu entre collectionneurs": "Direct purchase agreed between collectors",
  "Contre-offre acceptée entre collectionneurs": "Counter-offer accepted between collectors",
  "Remise aux enchères depuis une collection membre": "Relisted for auction from a member’s collection",
  "Sélectionnée et mise aux enchères sur eyebrow": "Selected and listed for auction on eyebrow",
  "Remportée aux enchères et ajoutée à une collection membre": "Won at auction and added to a member’s collection",

};

const generatedAliases = [
  ["Collectionneur · ", "Collector · "],
  ["Collection particulière · ", "Private collection · "],
] as const;

/** For generated labels from an older database. Leave people's names and locations intact. */
export function translateSystemLabel(value: string): string {
  if (Object.hasOwn(systemLabels, value)) return systemLabels[value];
  for (const [original, english] of generatedAliases) {
    if (value.startsWith(original)) return english + value.slice(original.length);
  }
  return value;
}

const databaseMessages: Readonly<Record<string, string>> = {
  "Authentification requise.": "Sign in to continue.",
  "Authentification requise pour enchérir.": "Sign in to place a bid.",
  "Lot introuvable.": "Lot not found.",
  "Ce lot n'est pas ouvert aux enchères.": "This lot is not open for bidding.",
  "Cette enchère est clôturée.": "Bidding has closed.",
  "Vous ne pouvez pas enchérir sur votre propre œuvre.": "You cannot bid on your own lot.",
  "Seul un lot actif peut être clôturé.": "Only an active lot can be closed.",
  "Ce lot n'a pas encore atteint son heure de clôture.": "This lot has not reached its closing time.",
  "Accès réservé aux curateurs et administrateurs.": "Only curators and administrators have access.",
  "Vente introuvable.": "Auction not found.",
  "Seul un administrateur fondateur peut modifier les rôles.": "Only an administrator can change member roles.",
  "Rôle invalide.": "Invalid role.",
  "Vous ne pouvez pas retirer votre propre rôle administrateur.": "You cannot remove your own administrator role.",
  "Membre introuvable.": "Member not found.",
  "Modification non autorisée sur cette œuvre.": "You are not authorised to change this piece.",
  "Seul le statut ouvert aux offres peut être modifié directement.": "Only the open-to-offers setting can be changed directly.",
  "Cette pièce n'est pas ouverte aux enchères.": "This piece is not open for bidding.",
  "Pièce introuvable.": "Piece not found.",
  "Seule une enchère active peut être clôturée.": "Only an active auction can be closed.",
  "Cette enchère n'a pas encore atteint son heure de clôture.": "This auction has not reached its closing time.",
  "Seul le propriétaire actuel de cette pièce peut modifier ce réglage.": "Only the current owner can change this setting.",
  "Authentification requise pour proposer un rachat.": "Sign in to make a direct offer.",
  "Le montant proposé doit être d'au moins 100 €.": "Your offer must be at least €100.",
  "Cette pièce n'est pas disponible pour une offre de rachat.": "This piece is not available for a direct offer.",
  "Vous êtes déjà propriétaire de cette pièce.": "You already own this piece.",
  "Le propriétaire ne souhaite pas recevoir d'offres de rachat pour le moment.": "The owner is not accepting direct offers at the moment.",
  "Offre introuvable.": "Offer not found.",
  "Seul le propriétaire peut accepter cette offre.": "Only the owner can accept this offer.",
  "Cette offre n'est plus en attente.": "This offer is no longer pending.",
  "La pièce n'est plus disponible pour un transfert.": "The piece is no longer available for transfer.",
  "Seul l'acheteur peut accepter cette contre-offre.": "Only the buyer can accept this counter-offer.",
  "Aucune contre-offre active à accepter.": "There is no active counter-offer to accept.",
  "La pièce n'est plus disponible pour ce rachat.": "The piece is no longer available for this purchase.",
  "Seul le propriétaire peut faire une contre-offre.": "Only the owner can make a counter-offer.",
  "Seule une offre en attente peut recevoir une contre-offre.": "Only a pending offer can receive a counter-offer.",
  "La contre-offre doit être d'au moins 100 €.": "The counter-offer must be at least €100.",
  "Seul le propriétaire peut décliner cette offre.": "Only the owner can decline this offer.",
  "Cette offre est déjà clôturée.": "This offer is already closed.",
  "Seul l'acheteur peut retirer cette offre.": "Only the buyer can withdraw this offer.",
  "Cette offre ne peut plus être retirée.": "This offer can no longer be withdrawn.",
  "Le prix de départ doit être d'au moins 100 €.": "The starting bid must be at least €100.",
  "Le prix de réserve doit être supérieur ou égal au prix de départ.": "The reserve must be at least as much as the starting bid.",
  "La durée doit être comprise entre 1 et 30 jours.": "The duration must be between 1 and 30 days.",
  "Seul le propriétaire actuel peut remettre cette pièce aux enchères.": "Only the current owner can relist this piece for auction.",

};

export function translateDatabaseMessage(value: string): string {
  if (Object.hasOwn(databaseMessages, value)) return databaseMessages[value];
  if (/^Action non reconnue : .+\.$/.test(value)) return "Unrecognised offer action.";
  return value.replace(
    /^Enchère insuffisante : le minimum requis est de (\d+) €\.$/,
    (_match, amount: string) => `The minimum bid is ${new Intl.NumberFormat("en-GB", {
      style: "currency", currency: "EUR", maximumFractionDigits: 0,
    }).format(Number(amount))}.`
  );
}
