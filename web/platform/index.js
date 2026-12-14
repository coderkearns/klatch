import { platform as desktop } from './desktop.js';
import { platform as web } from './web.js';
export const platform = 'tiny' in window ? desktop : web;
