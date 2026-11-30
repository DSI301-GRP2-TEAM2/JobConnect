const test = require("node:test");
const assert = require("node:assert/strict");
const { validateRegisterEntreprise } = require("../src/validators");

test("US-02 validation : accepte une entreprise valide", () => {
  const { errors, data } = validateRegisterEntreprise({
    nom: "TechCorp Solutions",
    nomEntreprise: "TechCorp Solutions",
    email: "contact@techcorp.fr",
    mdp: "password123",
  });
  assert.equal(errors, undefined);
  assert.equal(data.role, "entreprise");
  assert.equal(data.email, "contact@techcorp.fr");
  assert.equal(data.nom, "TechCorp Solutions");
  assert.equal(data.nomEntreprise, "TechCorp Solutions");
});

test("US-02 validation : refuse un nom vide", () => {
  const { errors } = validateRegisterEntreprise({
    nom: "",
    nomEntreprise: "TechCorp",
    email: "us02.test@us02.local",
    mdp: "password123",
  });
  assert.ok(errors.some((e) => e.includes("nom")));
});

test("US-02 validation : refuse un nomEntreprise vide", () => {
  const { errors } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "",
    email: "us02.test@us02.local",
    mdp: "password123",
  });
  assert.ok(errors.some((e) => e.includes("nomEntreprise")));
});

test("US-02 validation : refuse un e-mail invalide", () => {
  const { errors } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp",
    email: "pas-un-email",
    mdp: "password123",
  });
  assert.ok(errors.some((e) => e.includes("email")));
});

test("US-02 validation : refuse un mot de passe vide", () => {
  const { errors } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp",
    email: "us02.test@us02.local",
    mdp: "",
  });
  assert.ok(errors.some((e) => e.includes("mdp") && e.includes("obligatoire")));
});

test("US-02 validation : refuse un mot de passe trop court", () => {
  const { errors } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp",
    email: "us02.test@us02.local",
    mdp: "1234567",
  });
  assert.ok(errors.some((e) => e.includes("8 caractères")));
});

test("US-02 validation : refuse un mot de passe trop long (> 72)", () => {
  const { errors } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp",
    email: "us02.test@us02.local",
    mdp: "a".repeat(73),
  });
  assert.ok(errors.some((e) => e.includes("72")));
});

test("US-02 validation : accepte secteur et siteWeb optionnels", () => {
  const { errors, data } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp Solutions",
    email: "us02.test@us02.local",
    mdp: "password123",
    secteur: "Technologies de l'Information (IT)",
    siteWeb: "https://techcorp.fr",
  });
  assert.equal(errors, undefined);
  assert.equal(data.secteur, "Technologies de l'Information (IT)");
  assert.equal(data.siteWeb, "https://techcorp.fr");
});

test("US-02 validation : refuse un siteWeb invalide", () => {
  const { errors } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp",
    email: "us02.test@us02.local",
    mdp: "password123",
    siteWeb: "not-a-url",
  });
  assert.ok(errors.some((e) => e.includes("siteWeb")));
});

test("US-02 validation : refuse un siteWeb qui n'est pas http(s)", () => {
  const { errors } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp",
    email: "us02.test@us02.local",
    mdp: "password123",
    siteWeb: "ftp://techcorp.fr",
  });
  assert.ok(errors.some((e) => e.includes("siteWeb")));
});

test("US-02 validation : refuse un telephone invalide", () => {
  const { errors } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp",
    email: "us02.test@us02.local",
    mdp: "password123",
    telephone: "abc",
  });
  assert.ok(errors.some((e) => e.includes("telephone")));
});

test("US-02 validation : force le rôle à entreprise", () => {
  const { errors, data } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp",
    email: "us02.test@us02.local",
    mdp: "password123",
    role: "entreprise",
  });
  assert.equal(errors, undefined);
  assert.equal(data.role, "entreprise");
});

test("US-02 validation : refuse si le client envoie role=candidat", () => {
  const { errors } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp",
    email: "us02.test@us02.local",
    mdp: "password123",
    role: "candidat",
  });
  assert.ok(errors.some((e) => e.includes("rôle")));
});

test("US-02 validation : refuse un corps invalide", () => {
  const { errors } = validateRegisterEntreprise(null);
  assert.ok(errors);
});

test("US-02 validation : stocke l'e-mail en minuscules", () => {
  const { data } = validateRegisterEntreprise({
    nom: "TechCorp",
    nomEntreprise: "TechCorp",
    email: "Mixed.Case@Example.COM",
    mdp: "password123",
  });
  assert.equal(data.email, "mixed.case@example.com");
});