/*
 * Cálculo de disponibilidade de estoque por período.
 *
 * Regra: o uso de um item no período é o MAIOR total usado em um mesmo dia,
 * não a soma de todos os pedidos que tocam o período. Pedidos em dias
 * diferentes não disputam as mesmas unidades.
 *
 * As datas de início e fim de cada pedido contam como dias ocupados
 * (um pedido que termina no dia 11 e outro que começa no dia 11 somam no dia 11).
 *
 * Arquivo sem dependências: o app usa window.PlanetaDisponibilidade e os
 * testes em Node usam require("./disponibilidade.js").
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.PlanetaDisponibilidade = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const ACTIVE_STATUSES = ["reserved", "delivered"];

  function datesOverlap(startA, endA, startB, endB) {
    return startA <= endB && startB <= endA;
  }

  function getRentalItemQty(rental, itemId) {
    return (Array.isArray(rental?.items) ? rental.items : [])
      .filter((line) => Number(line.itemId) === Number(itemId))
      .reduce((sum, line) => sum + (Number(line.qty) || 0), 0);
  }

  // Pedidos ativos que usam o item em pelo menos um dia do período.
  function getPeriodConflicts(rentals, itemId, startDate, endDate, ignoreRentalId = null) {
    if (!startDate || !endDate || endDate < startDate) {
      return [];
    }

    return (Array.isArray(rentals) ? rentals : [])
      .filter((rental) => {
        if (ignoreRentalId && Number(rental.id) === Number(ignoreRentalId)) {
          return false;
        }
        return ACTIVE_STATUSES.includes(rental.status) && datesOverlap(startDate, endDate, rental.startDate, rental.endDate);
      })
      .map((rental) => ({ rental, qty: getRentalItemQty(rental, itemId) }))
      .filter((conflict) => conflict.qty > 0);
  }

  function getConflictsOnDate(conflicts, date) {
    return (Array.isArray(conflicts) ? conflicts : [])
      .filter(({ rental }) => datesOverlap(date, date, rental.startDate, rental.endDate));
  }

  // Dia de maior uso dentro do período. O uso só aumenta quando um pedido
  // começa, então basta olhar o primeiro dia do período e os inícios de
  // pedidos dentro dele. Em empate, vale o dia mais cedo.
  function getPeakUsage(conflicts, startDate, endDate) {
    const empty = { occupied: 0, reserved: 0, delivered: 0, peakDate: "" };
    if (!Array.isArray(conflicts) || !conflicts.length || !startDate || !endDate || endDate < startDate) {
      return empty;
    }

    const candidateDates = [startDate, ...conflicts.map(({ rental }) => rental.startDate)]
      .filter((date) => date >= startDate && date <= endDate);

    return [...new Set(candidateDates)]
      .sort()
      .reduce((peak, date) => {
        const onDate = getConflictsOnDate(conflicts, date);
        const reserved = onDate
          .filter(({ rental }) => rental.status === "reserved")
          .reduce((sum, conflict) => sum + conflict.qty, 0);
        const delivered = onDate
          .filter(({ rental }) => rental.status === "delivered")
          .reduce((sum, conflict) => sum + conflict.qty, 0);
        const occupied = reserved + delivered;
        return occupied > peak.occupied ? { occupied, reserved, delivered, peakDate: date } : peak;
      }, empty);
  }

  function getItemAvailability({ item, rentals, startDate, endDate, ignoreRentalId = null }) {
    const conflicts = item ? getPeriodConflicts(rentals, item.id, startDate, endDate, ignoreRentalId) : [];
    const peak = getPeakUsage(conflicts, startDate, endDate);
    const total = Number(item?.totalQty) || 0;
    const unavailable = Number(item?.unavailableQty) || 0;

    return {
      total,
      unavailable,
      reserved: peak.reserved,
      delivered: peak.delivered,
      occupied: peak.occupied,
      peakDate: peak.peakDate,
      available: Math.max(0, total - unavailable - peak.occupied),
      conflicts,
      conflictsQtySum: conflicts.reduce((sum, conflict) => sum + conflict.qty, 0),
    };
  }

  return {
    ACTIVE_STATUSES,
    datesOverlap,
    getRentalItemQty,
    getPeriodConflicts,
    getConflictsOnDate,
    getPeakUsage,
    getItemAvailability,
  };
});
