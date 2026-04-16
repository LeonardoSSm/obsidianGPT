import {
  MarkdownView,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
} from "obsidian";

interface BridgePluginSettings {
  apiBaseUrl: string;
  defaultHeading: string;
  previewBeforeWrite: boolean;
}

const DEFAULT_SETTINGS: BridgePluginSettings = {
  apiBaseUrl: "http://127.0.0.1:3077",
  defaultHeading: "Links",
  previewBeforeWrite: true,
};

export default class ObsidianVaultBridgePlugin extends Plugin {
  settings: BridgePluginSettings = DEFAULT_SETTINGS;
  private pendingDiff: string | undefined;

  async onload() {
    await this.loadSettings();
    this.addSettingTab(new BridgeSettingTab(this));

    this.addCommand({
      id: "capture-selection-to-inbox",
      name: "Capture selection to Inbox",
      callback: () => this.captureSelection(),
    });

    this.addCommand({
      id: "append-selection-under-heading",
      name: "Append selection under heading",
      callback: () => this.appendSelectionUnderHeading(),
    });

    this.addCommand({
      id: "create-note-from-template",
      name: "Create note from template",
      callback: () => this.createNoteFromTemplate(),
    });

    this.addCommand({
      id: "link-current-note-to-another",
      name: "Link current note to another",
      callback: () => this.linkCurrentNoteToAnother(),
    });

    this.addCommand({
      id: "summarize-current-note",
      name: "Summarize current note",
      callback: () => this.summarizeCurrentNote(),
    });

    this.addCommand({
      id: "search-vault",
      name: "Search vault",
      callback: () => this.searchVault(),
    });

    this.addCommand({
      id: "move-current-note-to-trash",
      name: "Move current note to bridge trash",
      callback: () => this.moveCurrentNoteToTrash(),
    });

    this.addCommand({
      id: "show-pending-diff",
      name: "Show pending diff",
      callback: () => this.showPendingDiff(),
    });

    this.addCommand({
      id: "show-audit-panel",
      name: "Open audit panel",
      callback: () => this.showAuditSummary(),
    });
  }

  async loadSettings() {
    const saved = await this.loadData();
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...(isSettingsRecord(saved) ? saved : {}),
    } as BridgePluginSettings;
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  private async captureSelection() {
    const selection = this.getSelection();
    if (selection.length === 0) {
      new Notice("Select text before capturing.");
      return;
    }

    const result = await this.previewAndPost("/api/capture", {
      content: selection,
      source: "plugin",
    });
    if (result === undefined) {
      return;
    }
    new Notice("Selection captured in Inbox.");
  }

  private async appendSelectionUnderHeading() {
    const selection = this.getSelection();
    const activePath = this.getActivePath();
    if (selection.length === 0 || activePath === undefined) {
      new Notice("Open a note and select text before appending.");
      return;
    }

    const result = await this.previewAndPost("/api/notes/append", {
      path: activePath,
      content: selection,
      heading: this.settings.defaultHeading,
      source: "plugin",
    });
    if (result === undefined) {
      return;
    }
    new Notice("Selection appended.");
  }

  private async createNoteFromTemplate() {
    const folder = prompt("Folder for the new note", "Projects");
    const title = prompt("Note title");
    const template = prompt("Template name or path", "project-default");

    if (folder === null || title === null || template === null) {
      new Notice("Create note cancelled.");
      return;
    }

    const result = await this.previewAndPost(
      "/api/notes/create-from-template",
      {
        folder,
        title,
        template,
        source: "plugin",
        variables: {},
      },
    );
    if (result === undefined) {
      return;
    }
    new Notice("Note created from template.");
  }

  private async linkCurrentNoteToAnother() {
    const activePath = this.getActivePath();
    const targetPath = prompt("Target note path");

    if (activePath === undefined || targetPath === null) {
      new Notice("Link note cancelled.");
      return;
    }

    const result = await this.previewAndPost("/api/notes/link", {
      sourcePath: activePath,
      targetPath,
      heading: this.settings.defaultHeading,
      source: "plugin",
    });
    if (result === undefined) {
      return;
    }
    new Notice("Note linked.");
  }

  private async summarizeCurrentNote() {
    const activePath = this.getActivePath();
    if (activePath === undefined) {
      new Notice("Open a note before summarizing.");
      return;
    }

    const result = await this.previewAndPost("/api/notes/summarize", {
      path: activePath,
      source: "plugin",
    });
    if (result === undefined) {
      return;
    }
    new Notice("Summary note created.");
  }

  private async searchVault() {
    const query = prompt("Search query");
    if (query === null || query.trim().length === 0) {
      new Notice("Search cancelled.");
      return;
    }

    const response = await this.get<{
      result: Array<{ path: string; title?: string; excerpt?: string }>;
    }>(`/api/search?q=${encodeURIComponent(query)}&limit=5`);
    const summary =
      response.result
        .map((result) => result.title ?? result.path)
        .slice(0, 5)
        .join("\n") || "No results.";

    console.info(response.result);
    new Notice(summary);
  }

  private async moveCurrentNoteToTrash() {
    const activePath = this.getActivePath();
    if (activePath === undefined) {
      new Notice("Open a note before moving it to trash.");
      return;
    }

    const result = await this.previewAndPost("/api/notes/trash", {
      path: activePath,
      source: "plugin",
    });
    if (result === undefined) {
      return;
    }
    new Notice("Note moved to bridge trash.");
  }

  private async showAuditSummary() {
    const response = await this.get<{ result: unknown[] }>("/api/audit/logs");
    const latest = response.result.at(-1);
    console.info(response.result);
    new Notice(
      latest === undefined
        ? "Audit events: 0"
        : `Audit events: ${response.result.length}. Latest event logged.`,
    );
  }

  private showPendingDiff() {
    if (this.pendingDiff === undefined || this.pendingDiff.length === 0) {
      new Notice("No pending diff.");
      return;
    }

    console.info(this.pendingDiff);
    new Notice(this.pendingDiff.slice(0, 500));
  }

  private getSelection(): string {
    return (
      this.app.workspace
        .getActiveViewOfType(MarkdownView)
        ?.editor.getSelection()
        .trim() ?? ""
    );
  }

  private getActivePath(): string | undefined {
    return this.app.workspace.getActiveFile()?.path;
  }

  private async get<TResult>(path: string): Promise<TResult> {
    const response = await fetch(`${this.settings.apiBaseUrl}${path}`);
    return response.json() as Promise<TResult>;
  }

  private async post(path: string, body: unknown): Promise<unknown> {
    const response = await fetch(`${this.settings.apiBaseUrl}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const payload = (await response.json()) as {
      success?: boolean;
      error?: { message: string };
    };

    if (payload.success === false) {
      throw new Error(payload.error?.message ?? "Bridge API request failed.");
    }

    return payload;
  }

  private async previewAndPost(path: string, body: Record<string, unknown>) {
    if (!this.settings.previewBeforeWrite) {
      return this.post(path, body);
    }

    const preview = (await this.post(path, {
      ...body,
      dryRun: true,
    })) as BridgeOperationResponse;
    this.pendingDiff = formatDiffPreview(preview);

    if (this.pendingDiff.length > 0) {
      console.info(this.pendingDiff);
    }

    const confirmed = confirm(
      `${this.pendingDiff || "No textual diff returned."}\n\nApply this operation?`,
    );

    if (!confirmed) {
      new Notice("Operation cancelled.");
      return undefined;
    }

    const confirmationToken = preview.confirmation?.token;

    return this.post(path, {
      ...body,
      dryRun: false,
      ...(confirmationToken !== undefined ? { confirmationToken } : {}),
    });
  }
}

interface BridgeOperationResponse {
  diffSummary?: Array<{
    path: string;
    preview?: string;
  }>;
  warnings?: string[];
  confirmation?: {
    required: boolean;
    token?: string;
  };
}

function formatDiffPreview(response: BridgeOperationResponse): string {
  const diffs =
    response.diffSummary
      ?.map((diff) => diff.preview ?? `Changed: ${diff.path}`)
      .filter((preview) => preview.length > 0) ?? [];
  const warnings =
    response.warnings?.map((warning) => `Warning: ${warning}`) ?? [];

  return [...warnings, ...diffs].join("\n\n");
}

function isSettingsRecord(
  value: unknown,
): value is Partial<BridgePluginSettings> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

class BridgeSettingTab extends PluginSettingTab {
  private readonly plugin: ObsidianVaultBridgePlugin;

  constructor(plugin: ObsidianVaultBridgePlugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Obsidian Vault Bridge" });

    new Setting(containerEl)
      .setName("API base URL")
      .setDesc("Local Vault Bridge API URL.")
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_SETTINGS.apiBaseUrl)
          .setValue(this.plugin.settings.apiBaseUrl)
          .onChange(async (value) => {
            this.plugin.settings.apiBaseUrl =
              value.trim() || DEFAULT_SETTINGS.apiBaseUrl;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Default append heading")
      .setDesc("Heading used by Append selection under heading.")
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_SETTINGS.defaultHeading)
          .setValue(this.plugin.settings.defaultHeading)
          .onChange(async (value) => {
            this.plugin.settings.defaultHeading =
              value.trim() || DEFAULT_SETTINGS.defaultHeading;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Preview before write")
      .setDesc("Run mutable operations as dry-run and ask before applying.")
      .addText((text) =>
        text
          .setPlaceholder("true")
          .setValue(String(this.plugin.settings.previewBeforeWrite))
          .onChange(async (value) => {
            this.plugin.settings.previewBeforeWrite = value.trim() !== "false";
            await this.plugin.saveSettings();
          }),
      );
  }
}
