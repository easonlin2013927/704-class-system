const refreshInterval = 15000;
const maxInterval = 120000;

export function pollChat(node, refresh, {paused = () => false, onError} = {}) {
  let stopped = false;
  let timer;
  let interval = refreshInterval;

  async function tick() {
    if (stopped || !node.isConnected) return;
    if (!document.hidden && !paused()) {
      try {
        await refresh();
        interval = refreshInterval;
      } catch (error) {
        if (!stopped && node.isConnected && interval === refreshInterval) onError?.(error);
        interval = Math.min(interval * 2, maxInterval);
      }
    }
    if (!stopped && node.isConnected) timer = setTimeout(tick, interval);
  }

  timer = setTimeout(tick, refreshInterval);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
