/**
 * Build-time settings of the staff, manager and admin screens.
 *
 * VITE_USE_MOCKS=true  every API call and real-time event is answered by the
 *                      in-browser mock (mock/server.ts); no backend is needed.
 * VITE_API_URL         address of the API (deployment.puml), used when the mocks are off.
 */
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

export const API_URL = String(import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

/** The hotel's time zone: every date and time is shown in it (D-DASH-3, US-I18N-04; mockup 06). */
export const HOTEL_TIME_ZONE = 'Europe/Istanbul';
