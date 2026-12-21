import type { ClientMessage, Item, ListState, Recipient } from "../../shared/types";
import { GIFT_STATUS_LABELS, MAX_NAME_LENGTH } from "../../shared/types";

// DATA-03 : le serveur est garant de la donnée. Pour chaque message qui en
// modifie une, ce qu'on doit retrouver dans l'état suivant. Le client ne
// calcule rien ici, il compare : seuls le rognage, la borne de longueur et la
// normalisation du lien ou du prix appliqués par le serveur (worker/reducer.ts)
// sont tolérés.
export interface Expectation {
  // Une demande plus récente avec la même clé remplace la précédente.
  key: string;
  // Ce que dit l'alerte quand l'état ne porte pas ce qu'on a envoyé.
  label: string;
  confirmed: (state: ListState) => boolean;
}

// Un cadeau ou une personne supprimé depuis un autre appareil n'a plus rien à enregistrer : pas d'alerte.
const onItem = (id: string, test: (item: Item, state: ListState) => boolean) => (state: ListState) => {
  const item = state.items.find((candidate) => candidate.id === id);
  return item === undefined || test(item, state);
};
const onRecipient = (id: string, test: (recipient: Recipient) => boolean) => (state: ListState) => {
  const recipient = state.recipients.find((candidate) => candidate.id === id);
  return recipient === undefined || test(recipient);
};

const fit = (text: string): string => text.trim().slice(0, MAX_NAME_LENGTH);

// Une personne supprimée entre-temps laisse le cadeau sans personne : le serveur l'accepte.
const assigned = (state: ListState, item: Item, recipientId: string | null): boolean =>
  item.recipientId === recipientId || (recipientId !== null && !state.recipients.some((recipient) => recipient.id === recipientId));

const positions = (orderedIds: string[]) => (list: { id: string; order: number }[]) =>
  list.every((entry) => {
    const position = orderedIds.indexOf(entry.id);
    return position === -1 || entry.order === position;
  });

export function expectationFor(msg: ClientMessage): Expectation | null {
  switch (msg.type) {
    case "renameList": {
      const name = fit(msg.name);
      // Un nom vide est ignoré par le serveur : rien à retrouver.
      if (name === "") return null;
      return { key: "renameList", label: "Le nom de la liste n'a pas été enregistré.", confirmed: (state) => state.name === name };
    }

    case "addItem": {
      const name = fit(msg.rawText);
      return {
        key: `addItem:${msg.id}`,
        label: `Le cadeau « ${name} » n'a pas été ajouté.`,
        confirmed: (state) => {
          const item = state.items.find((candidate) => candidate.id === msg.id);
          return item !== undefined && item.name === name && assigned(state, item, msg.recipientId);
        },
      };
    }

    case "updateItem": {
      const checks: ((item: Item, state: ListState) => boolean)[] = [];
      const fields: string[] = [];
      if (msg.name !== undefined) {
        const name = msg.name.slice(0, MAX_NAME_LENGTH);
        fields.push("name");
        checks.push((item) => item.name === name);
      }
      if (msg.recipientId !== undefined) {
        const recipientId = msg.recipientId;
        fields.push("recipientId");
        checks.push((item, state) => assigned(state, item, recipientId));
      }
      if (msg.status !== undefined) {
        const status = msg.status;
        fields.push("status");
        checks.push((item) => item.status === status && item.checked === (status === "emballe"));
      }
      if (msg.link !== undefined) {
        const link = msg.link.trim();
        fields.push("link");
        // Sans schéma, le serveur suppose https.
        checks.push((item) => (item.link ?? "") === link || item.link === `https://${link}`);
      }
      if (msg.price !== undefined) {
        const price = msg.price;
        fields.push("price");
        // Arrondi au centime par le serveur ; null efface le prix.
        checks.push((item) => (price === null ? item.price === undefined : item.price === Math.round(price * 100) / 100));
      }
      if (fields.length === 0) return null;
      const status = msg.status;
      return {
        key: `updateItem:${msg.id}:${fields.join("+")}`,
        label: status !== undefined && fields.length === 1 ? `Le statut « ${GIFT_STATUS_LABELS[status]} » n'a pas été enregistré.` : "La modification du cadeau n'a pas été enregistrée.",
        confirmed: onItem(msg.id, (item, state) => checks.every((check) => check(item, state))),
      };
    }

    case "deleteItem":
      return {
        key: `deleteItem:${msg.id}`,
        label: "La suppression du cadeau n'a pas été enregistrée.",
        confirmed: (state) => !state.items.some((item) => item.id === msg.id),
      };

    case "clearChecked":
      return {
        key: "clearChecked",
        label: "Le vidage des cadeaux emballés n'a pas été enregistré.",
        confirmed: (state) => !state.items.some((item) => item.checked),
      };

    case "reorderItems":
      return { key: "reorderItems", label: "Le nouvel ordre des cadeaux n'a pas été enregistré.", confirmed: (state) => positions(msg.orderedIds)(state.items) };

    case "addRecipient": {
      const name = fit(msg.name);
      return {
        key: `addRecipient:${msg.id}`,
        label: `La personne « ${name} » n'a pas été ajoutée.`,
        confirmed: (state) => state.recipients.find((recipient) => recipient.id === msg.id)?.name === name,
      };
    }

    case "renameRecipient": {
      const name = fit(msg.name);
      // Un nom vide est ignoré par le serveur.
      if (name === "") return null;
      return { key: `renameRecipient:${msg.id}`, label: "Le nom de la personne n'a pas été enregistré.", confirmed: onRecipient(msg.id, (recipient) => recipient.name === name) };
    }

    case "deleteRecipient":
      return {
        key: `deleteRecipient:${msg.id}`,
        label: "La suppression de la personne n'a pas été enregistrée.",
        confirmed: (state) => !state.recipients.some((recipient) => recipient.id === msg.id),
      };

    case "reorderRecipients":
      return {
        key: "reorderRecipients",
        label: "Le nouvel ordre des personnes n'a pas été enregistré.",
        confirmed: (state) => positions(msg.orderedIds)(state.recipients),
      };

    case "setRecipientColor":
      return {
        key: `setRecipientColor:${msg.id}`,
        label: "La couleur de la personne n'a pas été enregistrée.",
        confirmed: onRecipient(msg.id, (recipient) => recipient.color === (msg.color ?? undefined)),
      };

    case "restoreItems":
      return {
        key: `restoreItems:${msg.items.map((item) => item.id).join(",")}`,
        label: "L'annulation de la suppression n'a pas été enregistrée.",
        confirmed: (state) => msg.items.every((restored) => state.items.some((item) => item.id === restored.id)),
      };

    case "restoreRecipient":
      return {
        key: `restoreRecipient:${msg.recipient.id}`,
        label: "L'annulation de la suppression n'a pas été enregistrée.",
        confirmed: (state) => state.recipients.some((recipient) => recipient.id === msg.recipient.id),
      };

    // Pas d'attente : "sync" ne modifie rien ; "setItemImage" n'est émis que par le worker
    // (route HTTP) ; l'import est revalidé et fusionné, sans état final comparable à ce qu'on envoie.
    case "sync":
    case "setItemImage":
    case "importState":
      return null;
  }
}
