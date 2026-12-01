/**
 * Tube fill level for the 3D sample tube.
 *
 * fill = quantity / container size. The container size comes from the sample's
 * `containerVolumeMl` when it has been set. Otherwise it is *estimated* as the
 * smallest standard lab tube that holds the quantity, and the UI says so.
 * Count-based units (vials, aliquots, plates) and mass units have no volume,
 * so no fill level is shown for them.
 */

const TO_ML = { ml: 1, mL: 1, 'µl': 0.001, 'μl': 0.001, ul: 0.001, uL: 0.001, l: 1000, L: 1000 };

// Common tube sizes in ml: 0.5 / 1.5 ml microtubes, 2 / 5 ml cryovials, 15 / 50 ml conicals
export const STANDARD_CONTAINERS_ML = [0.5, 1.5, 2, 5, 15, 50];

export const CONTAINER_OPTIONS = [
  { value: '', label: 'Not set (estimate from quantity)' },
  { value: '0.5', label: '0.5 ml microtube' },
  { value: '1.5', label: '1.5 ml microtube' },
  { value: '2', label: '2 ml cryovial' },
  { value: '5', label: '5 ml cryovial' },
  { value: '15', label: '15 ml conical tube' },
  { value: '50', label: '50 ml conical tube' },
];

export function quantityInMl(quantity, unit) {
  const factor = TO_ML[String(unit || '').trim()];
  const q = Number(quantity);
  if (!factor || !Number.isFinite(q) || q < 0) return null;
  return q * factor;
}

export function formatMl(ml) {
  if (ml == null) return '';
  return ml < 1 ? `${Math.round(ml * 1000)} µl` : `${Math.round(ml * 100) / 100} ml`;
}

/**
 * @returns {{ fill: number|null, capacityMl: number|null, estimated: boolean, label: string }}
 */
export function getTubeFill(sample) {
  if (!sample) return { fill: null, capacityMl: null, estimated: false, label: '' };
  const qtyMl = quantityInMl(sample.quantity, sample.unit);
  if (qtyMl == null) {
    return { fill: null, capacityMl: null, estimated: false, label: `${sample.quantity ?? ''} ${sample.unit ?? ''}`.trim() };
  }
  const set = Number(sample.containerVolumeMl);
  if (Number.isFinite(set) && set > 0) {
    return {
      fill: Math.max(0, Math.min(1, qtyMl / set)),
      capacityMl: set,
      estimated: false,
      label: `${formatMl(qtyMl)} of ${formatMl(set)}`,
    };
  }
  const guess = STANDARD_CONTAINERS_ML.find((c) => c >= qtyMl) ?? Math.ceil(qtyMl);
  return {
    fill: Math.max(0, Math.min(1, qtyMl / guess)),
    capacityMl: guess,
    estimated: true,
    label: `${formatMl(qtyMl)} of ~${formatMl(guess)}`,
  };
}
