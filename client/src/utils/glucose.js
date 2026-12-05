/**
 * Maps a glucose reading (mg/dl) to a gentle visual status badge.
 */
export function getGlucoseStatus(value) {
  if (value < 70) {
    return { label: 'Low', className: 'pill-low' };
  }
  if (value <= 140) {
    return { label: 'In range', className: 'pill-normal' };
  }
  if (value <= 180) {
    return { label: 'Elevated', className: 'pill-moderate' };
  }
  return { label: 'High', className: 'pill-high' };
}
