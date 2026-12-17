import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { markdown } from "@codemirror/lang-markdown";
import { bracketMatching, indentOnInput } from "@codemirror/language";
import { search } from "@codemirror/search";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import {
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  EditorView,
} from "@codemirror/view";
import type { RegisteredTheme } from "../theme/vscodeThemeAdapter";
import { createCodeMirrorThemeExtension } from "./codemirrorTheme";
import { createIndentRainbowExtension } from "./indentRainbow";

export interface CachedEditorEntry {
  state: EditorState;
  themeCompartment: Compartment;
  indentCompartment: Compartment;
  docVersion: number;
}

const editorStateCache = new Map<string, CachedEditorEntry>();

export function getOrCreateEditorState(
  tabId: string,
  content: string,
  docVersion: number,
  theme: RegisteredTheme,
  onDocChange: (nextContent: string) => void,
  indentRainbowOptions: { enabled: boolean; indentWidth: 2 | 4 } = {
    enabled: true,
    indentWidth: 2,
  }
): CachedEditorEntry {
  const existing = editorStateCache.get(tabId);
  if (existing) {
    if (
      existing.docVersion !== docVersion &&
      existing.state.doc.toString() !== content
    ) {
      const tr = existing.state.update({
        changes: { from: 0, to: existing.state.doc.length, insert: content },
      });
      existing.state = tr.state;
      existing.docVersion = docVersion;
    }
    return existing;
  }

  const themeCompartment = new Compartment();
  const indentCompartment = new Compartment();

  const extensions: Extension[] = [
    lineNumbers(),
    highlightActiveLineGutter(),
    highlightActiveLine(),
    drawSelection(),
    history(),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    markdown(),
    EditorView.lineWrapping,
    search({ top: false }),
    keymap.of([
      ...closeBracketsKeymap,
      ...historyKeymap,
      ...defaultKeymap,
      indentWithTab,
    ]),
    themeCompartment.of(createCodeMirrorThemeExtension(theme)),
    indentCompartment.of(
      createIndentRainbowExtension(
        indentRainbowOptions.enabled,
        indentRainbowOptions.indentWidth,
        theme.appearance === "dark"
      )
    ),
    EditorView.updateListener.of((update) => {
      if (update.selectionSet || update.geometryChanged) {
        update.view.scrollDOM.dispatchEvent(new Event("mdr-editor-layout"));
      }
      if (update.docChanged) {
        onDocChange(update.state.doc.toString());
      }
    }),
  ];

  const state = EditorState.create({
    doc: content,
    extensions,
  });

  const entry: CachedEditorEntry = {
    state,
    themeCompartment,
    indentCompartment,
    docVersion,
  };
  editorStateCache.set(tabId, entry);
  return entry;
}

export function saveEditorState(
  tabId: string,
  state: EditorState,
  docVersion: number
): void {
  const existing = editorStateCache.get(tabId);
  if (existing) {
    existing.state = state;
    existing.docVersion = docVersion;
  }
}

export function clearEditorState(tabId: string): void {
  editorStateCache.delete(tabId);
}
