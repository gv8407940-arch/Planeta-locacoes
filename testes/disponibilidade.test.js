// Testes da regra de disponibilidade (disponibilidade.js), só com dados fictícios.
// Executar: node --test testes/disponibilidade.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const {
  getItemAvailability,
  getPeriodConflicts,
  getConflictsOnDate,
} = require(path.join(__dirname, "..", "disponibilidade.js"));

const MESA = { id: 1, name: "Mesa", totalQty: 39, unavailableQty: 0 };
const CADEIRA = { id: 2, name: "Cadeira", totalQty: 100, unavailableQty: 0 };

let nextId = 1;
function pedido(qtd, inicio, fim, opcoes = {}) {
  return {
    id: opcoes.id ?? nextId++,
    status: opcoes.status ?? "reserved",
    startDate: inicio,
    endDate: fim,
    items: opcoes.items ?? [{ itemId: MESA.id, qty: qtd }],
  };
}

function disponibilidade(rentals, inicio, fim, opcoes = {}) {
  return getItemAvailability({
    item: opcoes.item ?? MESA,
    rentals,
    startDate: inicio,
    endDate: fim,
    ignoreRentalId: opcoes.ignoreRentalId ?? null,
  });
}

test("pedidos em dias separados não somam (exemplo das 39 mesas)", () => {
  const rentals = [pedido(30, "2026-12-10", "2026-12-10"), pedido(30, "2026-12-12", "2026-12-12")];
  const resultado = disponibilidade(rentals, "2026-12-10", "2026-12-12");

  assert.equal(resultado.occupied, 30);
  assert.equal(resultado.available, 9);
  assert.equal(resultado.peakDate, "2026-12-10");
  assert.equal(resultado.conflicts.length, 2, "a lista continua mostrando os dois pedidos");
  assert.equal(resultado.conflictsQtySum, 60);
});

test("pedidos encadeados (um volta, outro sai no dia seguinte) não somam", () => {
  const rentals = [pedido(30, "2026-12-10", "2026-12-11"), pedido(30, "2026-12-12", "2026-12-13")];
  const resultado = disponibilidade(rentals, "2026-12-11", "2026-12-12");

  assert.equal(resultado.occupied, 30);
  assert.equal(resultado.available, 9);
});

test("data final conta como dia ocupado: devolução e saída no mesmo dia somam", () => {
  const rentals = [pedido(30, "2026-12-10", "2026-12-11"), pedido(9, "2026-12-11", "2026-12-12")];
  const resultado = disponibilidade(rentals, "2026-12-10", "2026-12-12");

  assert.equal(resultado.occupied, 39);
  assert.equal(resultado.peakDate, "2026-12-11");
  assert.equal(resultado.available, 0);
});

test("conflito verdadeiro no mesmo dia continua bloqueando", () => {
  const rentals = [pedido(30, "2026-12-10", "2026-12-12")];
  const resultado = disponibilidade(rentals, "2026-12-11", "2026-12-11");

  assert.equal(resultado.available, 9);
  assert.ok(10 > resultado.available, "pedir 10 mesas deve faltar");
});

test("cinco reservas simultâneas: 35 ocupadas e 4 disponíveis (roteiro da documentação)", () => {
  const rentals = [10, 8, 6, 6, 5].map((qtd) => pedido(qtd, "2026-12-10", "2026-12-10"));
  const resultado = disponibilidade(rentals, "2026-12-10", "2026-12-10");

  assert.equal(resultado.conflicts.length, 5);
  assert.equal(resultado.occupied, 35);
  assert.equal(resultado.available, 4);
});

test("pico no meio do período, com pedido que começou antes da consulta", () => {
  const rentals = [pedido(15, "2026-12-05", "2026-12-11"), pedido(10, "2026-12-11", "2026-12-11")];
  const resultado = disponibilidade(rentals, "2026-12-10", "2026-12-12");

  assert.equal(resultado.occupied, 25);
  assert.equal(resultado.peakDate, "2026-12-11");
  assert.equal(resultado.available, 14);
});

test("pedido que começou antes da consulta conta desde o primeiro dia", () => {
  const rentals = [pedido(20, "2026-12-01", "2026-12-20")];
  const resultado = disponibilidade(rentals, "2026-12-10", "2026-12-12");

  assert.equal(resultado.occupied, 20);
  assert.equal(resultado.peakDate, "2026-12-10");
});

test("reservado e entregue são do dia de maior uso", () => {
  const rentals = [
    pedido(10, "2026-12-10", "2026-12-11", { status: "delivered" }),
    pedido(20, "2026-12-12", "2026-12-12"),
  ];
  const resultado = disponibilidade(rentals, "2026-12-10", "2026-12-12");

  assert.equal(resultado.peakDate, "2026-12-12");
  assert.equal(resultado.reserved, 20);
  assert.equal(resultado.delivered, 0);
  assert.equal(resultado.reserved + resultado.delivered, resultado.occupied);
});

test("em empate, o dia de maior uso é o mais cedo", () => {
  const rentals = [pedido(12, "2026-12-10", "2026-12-10"), pedido(12, "2026-12-12", "2026-12-12")];
  assert.equal(disponibilidade(rentals, "2026-12-10", "2026-12-12").peakDate, "2026-12-10");
});

test("orçamento, devolvido e cancelado não ocupam estoque", () => {
  const rentals = ["quote", "returned", "cancelled"].map((status) => pedido(30, "2026-12-10", "2026-12-10", { status }));
  const resultado = disponibilidade(rentals, "2026-12-10", "2026-12-10");

  assert.equal(resultado.conflicts.length, 0);
  assert.equal(resultado.available, 39);
});

test("ao editar, o próprio pedido não conta contra ele", () => {
  const rentals = [pedido(30, "2026-12-10", "2026-12-12", { id: 500 })];

  assert.equal(disponibilidade(rentals, "2026-12-10", "2026-12-12").available, 9);
  assert.equal(disponibilidade(rentals, "2026-12-10", "2026-12-12", { ignoreRentalId: 500 }).available, 39);
});

test("unidades indisponíveis (manutenção) saem do disponível", () => {
  const item = { ...MESA, unavailableQty: 4 };
  const rentals = [pedido(30, "2026-12-10", "2026-12-10")];

  assert.equal(disponibilidade(rentals, "2026-12-10", "2026-12-10", { item }).available, 5);
});

test("várias linhas do mesmo item no pedido somam; outros itens não interferem", () => {
  const rentals = [
    pedido(0, "2026-12-10", "2026-12-10", {
      items: [
        { itemId: MESA.id, qty: 10 },
        { itemId: "1", qty: 5 },
        { itemId: CADEIRA.id, qty: 80 },
      ],
    }),
  ];

  assert.equal(disponibilidade(rentals, "2026-12-10", "2026-12-10").occupied, 15);
  assert.equal(disponibilidade(rentals, "2026-12-10", "2026-12-10", { item: CADEIRA }).occupied, 80);
});

test("datas ausentes ou invertidas não geram conflitos", () => {
  const rentals = [pedido(30, "2026-12-10", "2026-12-10")];

  assert.deepEqual(getPeriodConflicts(rentals, MESA.id, "", "2026-12-10"), []);
  assert.deepEqual(getPeriodConflicts(rentals, MESA.id, "2026-12-12", "2026-12-10"), []);
  assert.equal(disponibilidade(rentals, "2026-12-12", "2026-12-10").available, 39);
});

test("getConflictsOnDate devolve só os pedidos daquele dia", () => {
  const rentals = [pedido(30, "2026-12-10", "2026-12-10"), pedido(30, "2026-12-12", "2026-12-12")];
  const conflitos = getPeriodConflicts(rentals, MESA.id, "2026-12-10", "2026-12-12");

  assert.deepEqual(getConflictsOnDate(conflitos, "2026-12-12").map(({ rental }) => rental.startDate), ["2026-12-12"]);
  assert.deepEqual(getConflictsOnDate(conflitos, "2026-12-11"), []);
});
