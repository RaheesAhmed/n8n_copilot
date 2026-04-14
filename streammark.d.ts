declare module "streammark" {
  import { Writable } from "stream";

  export interface Theme {
    h1?: StyleOptions;
    h2?: StyleOptions;
    h3?: StyleOptions;
    h4?: StyleOptions;
    h5?: StyleOptions;
    h6?: StyleOptions;
    strong?: StyleOptions;
    em?: StyleOptions;
    code?: StyleOptions;
    codeBlock?: StyleOptions;
    link?: StyleOptions;
    blockquote?: StyleOptions;
    hr?: StyleOptions;
    table?: {
      border?: StyleOptions;
      header?: StyleOptions;
    };
    list?: StyleOptions & { bullet?: string };
  }

  export interface StyleOptions {
    color?: string;
    bg?: string;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
  }

  export interface MarkdownStreamOptions {
    theme?: string | Theme;
    output?: Writable;
  }

  export class MarkdownStream {
    constructor(opts?: MarkdownStreamOptions);
    write(chunk: string | null | undefined): void;
    end(): void;
    pipe(asyncIterable: AsyncIterable<string>): Promise<void>;
  }

  export interface RenderOptions {
    theme?: string | Theme;
  }

  export function render(markdown: string, opts?: RenderOptions): string;
  export function print(markdown: string, opts?: RenderOptions): void;

  export const themes: {
    dark: Theme;
    dracula: Theme;
    nord: Theme;
    light: Theme;
  };
}
