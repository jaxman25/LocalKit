/* Tools directory actions: each tool opens its workspace or its Coming soon screen. */

import { switchView } from '../ui/navigation.js';
import { openAvTool, AV_TOOL_IDS } from './av.js';
import { logEvent } from './logs.js';
import { state } from '../state.js';
import { isPlaceholderTool } from '../placeholders.js';
import { UTILITY_TOOL_IDS } from '../utils/state.js';

const INSPECTOR_TOOLS = new Set(['edit-metadata', 'media-info', 'exif-removal', 'clean-exif-folder']);

function openTool(toolId) {
  if (!toolId) return;
  logEvent(`Tool: ${toolId}`);
  state.activeToolId = toolId;

  if (AV_TOOL_IDS.has(toolId)) {
    openAvTool(toolId);
    switchView('av');
    return;
  }
  if (INSPECTOR_TOOLS.has(toolId)) {
    switchView('inspector');
    return;
  }
  if (toolId === 'convert-image') {
    switchView('convert');
    return;
  }
  if (toolId === 'pdf-toolkit') {
    switchView('pdf');
    return;
  }
  if (UTILITY_TOOL_IDS.has(toolId)) {
    switchView('utils');
    return;
  }
  if (isPlaceholderTool(toolId)) {
    state.placeholderId = toolId;
    switchView('soon', { placeholderId: toolId });
  }
}

export { openTool };
