import type { NoxidianApi } from "../shared/types";

declare global {
  interface Window {
    noxidian: NoxidianApi;
  }
}
