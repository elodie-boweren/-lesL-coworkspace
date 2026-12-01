/**
 * Minimal in-process pub/sub for domain events (MVP).
 * Handlers are async; publish awaits all of them.
 */
function createEventBus() {
  /** @type {Map<string, Array<(event: object) => Promise<void>|void>>} */
  const handlers = new Map();

  return {
    /**
     * @param {string} eventName
     * @param {(event: object) => Promise<void>|void} handler
     */
    subscribe(eventName, handler) {
      const list = handlers.get(eventName) ?? [];
      list.push(handler);
      handlers.set(eventName, list);
    },

    /**
     * @param {string} eventName
     * @param {object} event
     */
    async publish(eventName, event) {
      const list = handlers.get(eventName) ?? [];
      for (const handler of list) {
        await handler(event);
      }
    },
  };
}

module.exports = { createEventBus };
