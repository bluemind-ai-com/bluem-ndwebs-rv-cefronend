// Screen dimensions, unlike viewport height, do not classify a tablet as a
// phone when its keyboard opens. Width still caps the compact layout.
export function isMobileChatLayout() {
  return innerWidth < 768 || (innerWidth < 1024 && matchMedia("(pointer: coarse)").matches
    && Math.min(screen.width, screen.height) <= 500);
}
