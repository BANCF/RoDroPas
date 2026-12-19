import { SAFETY_NOTICE } from '../config/drone.js';

export function renderSafetyBanner(variant = 'bar') {
  const el = document.createElement('div');
  el.className = variant === 'pill' ? 'safety-pill' : 'safety-banner';
  el.textContent = SAFETY_NOTICE;
  return el;
}
