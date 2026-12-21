/** What the installer in the initial file and the panel loaded after it say to each other (step 9.7). */
/** What is loaded at start (./panel.tsx). */
export interface Panel {
  showPanel(failures: LoadFailures, options: { readonly worker: boolean }): void;
}

export interface LoadFailures {
  /** True when a part has failed to load since the page opened. */
  readonly seen: () => boolean;
  subscribe(listener: () => void): () => void;
}
