import './style.css';
import { registerSW } from 'virtual:pwa-register';

document.getElementById('version').textContent = `v${__APP_VERSION__}`;

// Shell only: reload straight away when a new version is ready.
// The proper "Update" prompt comes in Stage 1.
const updateSW = registerSW({
  onNeedRefresh() {
    updateSW(true);
  },
});
