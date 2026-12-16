/**
 * Centralized UI feature flags for MDReader.
 *
 * Keep backend modules & persisted user assets intact when hiding UI entries
 * so features can be cleanly restored once their milestone lands.
 */

/**
 * Temporarily hidden until Plan/[BIG]-08 (Official Plugin Ecosystem & Neovim)
 * is completed. Installed themes continue to load normally in the background.
 */
export const ENABLE_MARKETPLACE_UI = false;

/**
 * Left Activity Bar "Search & Replace" panel is removed in v1.1.0 in favor of
 * in-document Ctrl+F / Ctrl+H and top-bar Ctrl+P quick search.
 */
export const ENABLE_SIDEBAR_SEARCH_UI = false;
