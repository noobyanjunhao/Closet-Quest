// Public event settings. Nothing here is secret. This is a build-time switch:
// changing `enabled` needs a rebuild and redeploy, it is not an instant kill switch.
export const eventConfig = Object.freeze({
  enabled: true,
  eventId: 'campus-demo',
  // Shown on the card. The date stays empty until it is confirmed; the card omits it.
  displayName: 'CMU-SV Pitch Night',
  displayDate: '',
  sceneIds: Object.freeze(['coffee-break', 'campus-walk', 'after-talks']),
  rendererVersion: 'cq-pixel-v1',
  maxVisitors: 20
});
