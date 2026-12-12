export type PreparationOrder = { orderId: string; completedAt: string | null; unitKeys: string[] };
export type PreparationOverride = { snapshot: string; checked: string[] };

/** Identificador independiente por cada unidad física que se debe envolver. */
export function preparationUnitKeys(line: { key: string; quantity: number }): string[] {
  return Array.from({ length: line.quantity }, (_, index) => line.key + ":" + (index + 1));
}

/** Usa el progreso local o la finalización persistida del pedido. */
export function preparedUnits(order: PreparationOrder, override: PreparationOverride | undefined, snapshot: string): string[] {
  if (override && override.snapshot === snapshot) {
    const selected = new Set(override.checked);
    return order.unitKeys.filter(key => selected.has(key));
  }
  return order.completedAt ? [...order.unitKeys] : [];
}

/** Calcula el nuevo conjunto de unidades finalizadas. */
export function togglePreparedUnit(order: PreparationOrder, checked: readonly string[], unitKey: string, value: boolean): string[] {
  const next = new Set(checked);
  if (order.unitKeys.includes(unitKey)) {
    if (value) next.add(unitKey);
    else next.delete(unitKey);
  }
  return order.unitKeys.filter(key => next.has(key));
}

/** Solo se finaliza cuando todas las unidades tienen check. */
export function allUnitsPrepared(order: PreparationOrder, checked: readonly string[]): boolean {
  const selected = new Set(checked);
  return order.unitKeys.length > 0 && order.unitKeys.every(key => selected.has(key));
}
