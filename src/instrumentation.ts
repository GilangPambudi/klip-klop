export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startAvatarRefresh } = await import("./lib/discord-avatars");
    startAvatarRefresh();
    const { startShareSweeper } = await import("./lib/shares");
    void startShareSweeper();
  }
}
