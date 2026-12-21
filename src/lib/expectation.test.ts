import { describe, expect, it } from "vitest";
import type { ClientMessage, Item, ListState, Recipient } from "../../shared/types";
import { MAX_NAME_LENGTH } from "../../shared/types";
import { expectationFor } from "./expectation";

const item = (over: Partial<Item> = {}): Item => ({ id: "i1", name: "Écharpe", recipientId: null, checked: false, order: 0, status: "idee", createdAt: 0, updatedAt: 0, hasImage: false, imageVersion: 0, ...over });
const recipient = (over: Partial<Recipient> = {}): Recipient => ({ id: "r1", name: "Léa", order: 0, ...over });
const state = (over: Partial<ListState> = {}): ListState => ({ code: "ABCDEF", name: "Noël", items: [], recipients: [], createdAt: 0, updatedAt: 0, ...over });
const ok = (msg: ClientMessage, s: ListState) => expectationFor(msg)!.confirmed(s);

describe("expectationFor", () => {
  it("n'attend rien de sync, de l'image (émise par le worker) ni de l'import", () => {
    expect(expectationFor({ type: "sync" })).toBeNull();
    expect(expectationFor({ type: "setItemImage", id: "i1", hasImage: true })).toBeNull();
    expect(expectationFor({ type: "importState", mode: "merge", data: { name: "x", items: [], recipients: [] } })).toBeNull();
  });

  it("renameList : nom rogné et borné comme le serveur ; un nom vide est ignoré", () => {
    expect(ok({ type: "renameList", name: "  Fêtes " }, state({ name: "Fêtes" }))).toBe(true);
    expect(ok({ type: "renameList", name: "Fêtes" }, state())).toBe(false);
    expect(ok({ type: "renameList", name: "n".repeat(MAX_NAME_LENGTH + 4) }, state({ name: "n".repeat(MAX_NAME_LENGTH) }))).toBe(true);
    expect(expectationFor({ type: "renameList", name: " " })).toBeNull();
    expect(expectationFor({ type: "renameList", name: "x" })).toMatchObject({ key: "renameList", label: "Le nom de la liste n'a pas été enregistré." });
  });

  describe("addItem", () => {
    const msg: ClientMessage = { type: "addItem", id: "i1", rawText: "  Écharpe ", recipientId: "r1" };
    it("le cadeau existe avec son nom et sa personne", () => {
      expect(ok(msg, state({ items: [item({ recipientId: "r1" })], recipients: [recipient()] }))).toBe(true);
      expect(ok(msg, state({ items: [item({ name: "Gants", recipientId: "r1" })], recipients: [recipient()] }))).toBe(false);
      expect(ok(msg, state({ items: [item({ id: "i2", recipientId: "r1" })], recipients: [recipient()] }))).toBe(false);
      expect(ok(msg, state({ recipients: [recipient()] }))).toBe(false);
    });
    it("une autre personne que celle demandée n'est pas acceptée tant que celle-ci existe", () => {
      expect(ok(msg, state({ items: [item({ recipientId: null })], recipients: [recipient()] }))).toBe(false);
    });
    it("une personne supprimée entre-temps laisse le cadeau sans personne", () => {
      expect(ok(msg, state({ items: [item({ recipientId: null })] }))).toBe(true);
    });
    it("nom borné ; clé et libellé", () => {
      expect(ok({ type: "addItem", id: "i1", rawText: "n".repeat(MAX_NAME_LENGTH + 2), recipientId: null }, state({ items: [item({ name: "n".repeat(MAX_NAME_LENGTH) })] }))).toBe(true);
      expect(expectationFor(msg)).toMatchObject({ key: "addItem:i1", label: "Le cadeau « Écharpe » n'a pas été ajouté." });
    });
  });

  describe("updateItem", () => {
    const upd = (fields: object): ClientMessage => ({ type: "updateItem", id: "i1", ...fields }) as ClientMessage;
    it("nom : borné, sans rogner", () => {
      expect(ok(upd({ name: "Gants" }), state({ items: [item({ name: "Gants" })] }))).toBe(true);
      expect(ok(upd({ name: "Gants" }), state({ items: [item()] }))).toBe(false);
      expect(ok(upd({ name: "n".repeat(MAX_NAME_LENGTH + 1) }), state({ items: [item({ name: "n".repeat(MAX_NAME_LENGTH) })] }))).toBe(true);
    });
    it("personne : celle demandée, ou aucune si elle n'existe plus", () => {
      expect(ok(upd({ recipientId: "r1" }), state({ items: [item({ recipientId: "r1" })], recipients: [recipient()] }))).toBe(true);
      expect(ok(upd({ recipientId: "r1" }), state({ items: [item()], recipients: [recipient()] }))).toBe(false);
      expect(ok(upd({ recipientId: "r1" }), state({ items: [item()] }))).toBe(true);
      expect(ok(upd({ recipientId: "r1" }), state({ items: [item()], recipients: [recipient({ id: "r2" })] }))).toBe(true);
      expect(ok(upd({ recipientId: null }), state({ items: [item({ recipientId: "r1" })], recipients: [recipient()] }))).toBe(false);
      expect(ok(upd({ recipientId: null }), state({ items: [item()], recipients: [recipient()] }))).toBe(true);
    });
    it("statut : retenu, avec « emballé » ⇔ coché", () => {
      expect(ok(upd({ status: "achete" }), state({ items: [item({ status: "achete" })] }))).toBe(true);
      expect(ok(upd({ status: "achete" }), state({ items: [item()] }))).toBe(false);
      expect(ok(upd({ status: "emballe" }), state({ items: [item({ status: "emballe", checked: true })] }))).toBe(true);
      expect(ok(upd({ status: "emballe" }), state({ items: [item({ status: "emballe", checked: false })] }))).toBe(false);
      expect(ok(upd({ status: "achete" }), state({ items: [item({ status: "achete", checked: true })] }))).toBe(false);
    });
    it("lien : tel quel (rogné) ou précédé de https://", () => {
      expect(ok(upd({ link: " https://a.fr " }), state({ items: [item({ link: "https://a.fr" })] }))).toBe(true);
      expect(ok(upd({ link: "a.fr" }), state({ items: [item({ link: "https://a.fr" })] }))).toBe(true);
      expect(ok(upd({ link: "a.fr" }), state({ items: [item({ link: "https://b.fr" })] }))).toBe(false);
      expect(ok(upd({ link: "" }), state({ items: [item()] }))).toBe(true);
      expect(ok(upd({ link: "" }), state({ items: [item({ link: "https://a.fr" })] }))).toBe(false);
    });
    it("prix : arrondi au centime ; null l'efface", () => {
      expect(ok(upd({ price: 19.999 }), state({ items: [item({ price: 20 })] }))).toBe(true);
      expect(ok(upd({ price: 19.9 }), state({ items: [item({ price: 19.9 })] }))).toBe(true);
      expect(ok(upd({ price: 19.9 }), state({ items: [item({ price: 5 })] }))).toBe(false);
      expect(ok(upd({ price: 19.9 }), state({ items: [item()] }))).toBe(false);
      expect(ok(upd({ price: null }), state({ items: [item()] }))).toBe(true);
      expect(ok(upd({ price: null }), state({ items: [item({ price: 5 })] }))).toBe(false);
    });
    it("plusieurs champs : tous doivent être retenus", () => {
      const msg = upd({ name: "Gants", link: "a.fr" });
      expect(ok(msg, state({ items: [item({ name: "Gants", link: "https://a.fr" })] }))).toBe(true);
      expect(ok(msg, state({ items: [item({ name: "Gants" })] }))).toBe(false);
      expect(ok(msg, state({ items: [item({ link: "https://a.fr" })] }))).toBe(false);
    });
    it("un cadeau supprimé entre-temps n'a plus rien à enregistrer ; le bon cadeau est regardé", () => {
      expect(ok(upd({ name: "Gants" }), state())).toBe(true);
      expect(ok(upd({ name: "Gants" }), state({ items: [item({ id: "i0" }), item({ name: "Gants" })] }))).toBe(true);
      expect(ok(upd({ name: "Gants" }), state({ items: [item({ id: "i0", name: "Gants" }), item()] }))).toBe(false);
    });
    it("sans champ, rien à attendre ; clés et libellés", () => {
      expect(expectationFor(upd({}))).toBeNull();
      expect(expectationFor(upd({ status: "achete" }))).toMatchObject({ key: "updateItem:i1:status", label: "Le statut « Acheté » n'a pas été enregistré." });
      expect(expectationFor(upd({ name: "a", price: 1 }))).toMatchObject({ key: "updateItem:i1:name+price", label: "La modification du cadeau n'a pas été enregistrée." });
      expect(expectationFor(upd({ status: "achete", name: "a" }))!.label).toBe("La modification du cadeau n'a pas été enregistrée.");
      expect(expectationFor(upd({ name: "a" }))!.label).toBe("La modification du cadeau n'a pas été enregistrée.");
      expect(expectationFor(upd({ recipientId: null }))!.key).toBe("updateItem:i1:recipientId");
      expect(expectationFor(upd({ link: "" }))!.key).toBe("updateItem:i1:link");
    });
  });

  it("deleteItem et clearChecked", () => {
    expect(ok({ type: "deleteItem", id: "i1" }, state())).toBe(true);
    expect(ok({ type: "deleteItem", id: "i1" }, state({ items: [item()] }))).toBe(false);
    expect(ok({ type: "deleteItem", id: "i1" }, state({ items: [item({ id: "i2" })] }))).toBe(true);
    expect(ok({ type: "clearChecked" }, state({ items: [item()] }))).toBe(true);
    expect(ok({ type: "clearChecked" }, state({ items: [item(), item({ id: "i2", checked: true })] }))).toBe(false);
    expect(expectationFor({ type: "deleteItem", id: "i1" })).toMatchObject({ key: "deleteItem:i1", label: "La suppression du cadeau n'a pas été enregistrée." });
    expect(expectationFor({ type: "clearChecked" })).toMatchObject({ key: "clearChecked", label: "Le vidage des cadeaux emballés n'a pas été enregistré." });
  });

  it("reorderItems et reorderRecipients : chaque élément cité a la position envoyée", () => {
    const msg: ClientMessage = { type: "reorderItems", orderedIds: ["b", "a"] };
    expect(ok(msg, state({ items: [item({ id: "b", order: 0 }), item({ id: "a", order: 1 })] }))).toBe(true);
    expect(ok(msg, state({ items: [item({ id: "a", order: 0 }), item({ id: "b", order: 1 })] }))).toBe(false);
    expect(ok(msg, state({ items: [item({ id: "b", order: 0 }), item({ id: "z", order: 9 }), item({ id: "a", order: 1 })] }))).toBe(true);
    expect(ok(msg, state({ items: [item({ id: "b", order: 0 }), item({ id: "a", order: 5 })] }))).toBe(false);
    const rmsg: ClientMessage = { type: "reorderRecipients", orderedIds: ["b", "a"] };
    expect(ok(rmsg, state({ recipients: [recipient({ id: "b", order: 0 }), recipient({ id: "a", order: 1 })] }))).toBe(true);
    expect(ok(rmsg, state({ recipients: [recipient({ id: "a", order: 0 }), recipient({ id: "b", order: 1 })] }))).toBe(false);
    expect(expectationFor(msg)).toMatchObject({ key: "reorderItems", label: "Le nouvel ordre des cadeaux n'a pas été enregistré." });
    expect(expectationFor(rmsg)).toMatchObject({ key: "reorderRecipients", label: "Le nouvel ordre des personnes n'a pas été enregistré." });
  });

  it("addRecipient : la personne existe avec son nom", () => {
    const msg: ClientMessage = { type: "addRecipient", id: "r1", name: " Léa " };
    expect(ok(msg, state({ recipients: [recipient()] }))).toBe(true);
    expect(ok(msg, state({ recipients: [recipient({ name: "Zoé" })] }))).toBe(false);
    expect(ok(msg, state({ recipients: [recipient({ id: "r2" })] }))).toBe(false);
    expect(ok(msg, state())).toBe(false);
    expect(expectationFor(msg)).toMatchObject({ key: "addRecipient:r1", label: "La personne « Léa » n'a pas été ajoutée." });
  });

  it("renameRecipient : nom rogné ; vide ignoré ; personne supprimée = confirmé", () => {
    const msg: ClientMessage = { type: "renameRecipient", id: "r1", name: " Zoé " };
    expect(ok(msg, state({ recipients: [recipient({ name: "Zoé" })] }))).toBe(true);
    expect(ok(msg, state({ recipients: [recipient()] }))).toBe(false);
    expect(ok(msg, state())).toBe(true);
    expect(ok(msg, state({ recipients: [recipient({ id: "r0" }), recipient({ name: "Zoé" })] }))).toBe(true);
    expect(expectationFor({ type: "renameRecipient", id: "r1", name: " " })).toBeNull();
    expect(expectationFor(msg)).toMatchObject({ key: "renameRecipient:r1", label: "Le nom de la personne n'a pas été enregistré." });
  });

  it("deleteRecipient", () => {
    expect(ok({ type: "deleteRecipient", id: "r1" }, state())).toBe(true);
    expect(ok({ type: "deleteRecipient", id: "r1" }, state({ recipients: [recipient()] }))).toBe(false);
    expect(ok({ type: "deleteRecipient", id: "r1" }, state({ recipients: [recipient({ id: "r2" })] }))).toBe(true);
    expect(expectationFor({ type: "deleteRecipient", id: "r1" })).toMatchObject({ key: "deleteRecipient:r1", label: "La suppression de la personne n'a pas été enregistrée." });
  });

  it("setRecipientColor : la teinte, ou aucune pour « auto »", () => {
    expect(ok({ type: "setRecipientColor", id: "r1", color: 120 }, state({ recipients: [recipient({ color: 120 })] }))).toBe(true);
    expect(ok({ type: "setRecipientColor", id: "r1", color: 120 }, state({ recipients: [recipient()] }))).toBe(false);
    expect(ok({ type: "setRecipientColor", id: "r1", color: null }, state({ recipients: [recipient()] }))).toBe(true);
    expect(ok({ type: "setRecipientColor", id: "r1", color: null }, state({ recipients: [recipient({ color: 5 })] }))).toBe(false);
    expect(ok({ type: "setRecipientColor", id: "r1", color: 0 }, state())).toBe(true);
    expect(expectationFor({ type: "setRecipientColor", id: "r1", color: 1 })).toMatchObject({ key: "setRecipientColor:r1", label: "La couleur de la personne n'a pas été enregistrée." });
  });

  it("restoreItems et restoreRecipient : revenus", () => {
    const msg: ClientMessage = { type: "restoreItems", items: [item(), item({ id: "i2" })] };
    expect(ok(msg, state({ items: [item(), item({ id: "i2" })] }))).toBe(true);
    expect(ok(msg, state({ items: [item()] }))).toBe(false);
    expect(ok(msg, state({ items: [item({ id: "i2" })] }))).toBe(false);
    expect(ok(msg, state({ items: [item({ id: "i3" })] }))).toBe(false);
    const rmsg: ClientMessage = { type: "restoreRecipient", recipient: recipient(), itemIds: ["i1"] };
    expect(ok(rmsg, state({ recipients: [recipient()] }))).toBe(true);
    expect(ok(rmsg, state({ recipients: [recipient({ id: "r2" })] }))).toBe(false);
    expect(ok(rmsg, state())).toBe(false);
    expect(expectationFor(msg)).toMatchObject({ key: "restoreItems:i1,i2", label: "L'annulation de la suppression n'a pas été enregistrée." });
    expect(expectationFor(rmsg)).toMatchObject({ key: "restoreRecipient:r1", label: "L'annulation de la suppression n'a pas été enregistrée." });
  });
});
