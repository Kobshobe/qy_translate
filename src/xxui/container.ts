import { inject } from 'vue'

/**
 * Teleport target for xxui poppers. Defaults to document.body (popup/options
 * pages); the content-script shadow-root UI provides its own container so
 * poppers stay inside the shadow root and keep their styles.
 */
export const XX_TELEPORT_CONTAINER = 'xxTeleportContainer'

export function useTeleportContainer(): HTMLElement {
    return inject<HTMLElement>(XX_TELEPORT_CONTAINER, document.body)
}