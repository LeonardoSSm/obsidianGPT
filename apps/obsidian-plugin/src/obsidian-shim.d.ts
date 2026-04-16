declare module "obsidian" {
  export class Notice {
    constructor(message: string);
  }

  export class Plugin {
    app: {
      workspace: {
        getActiveFile(): { path: string } | null;
        getActiveViewOfType<T>(type: new (...args: any[]) => T): T | null;
      };
    };
    loadData(): Promise<unknown>;
    saveData(data: unknown): Promise<void>;
    addCommand(command: {
      id: string;
      name: string;
      callback: () => void | Promise<void>;
    }): void;
    addSettingTab(tab: PluginSettingTab): void;
  }

  export class PluginSettingTab {
    containerEl: {
      empty(): void;
      createEl(tag: string, options?: { text?: string }): HTMLElement;
    };
    constructor(app: unknown, plugin: Plugin);
    display(): void;
  }

  export class Setting {
    constructor(containerEl: unknown);
    setName(name: string): this;
    setDesc(description: string): this;
    addText(callback: (component: TextComponent) => void): this;
  }

  export interface TextComponent {
    setPlaceholder(value: string): this;
    setValue(value: string): this;
    onChange(callback: (value: string) => void | Promise<void>): this;
  }

  export class MarkdownView {
    editor: {
      getSelection(): string;
    };
  }
}

declare function prompt(message: string, defaultValue?: string): string | null;
declare function confirm(message: string): boolean;
