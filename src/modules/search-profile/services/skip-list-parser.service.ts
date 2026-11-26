import { Injectable } from '@nestjs/common';
import type { ExclusionItem } from '../dto/exclusions.dto.js';
import { exclusionItemSchema } from '../dto/exclusions.dto.js';

const MAPS_HOSTS = [
  'google.com/maps',
  'maps.google.',
  'goo.gl/maps',
  'maps.app.goo.gl',
];
const DOMAIN_RE = /^[\w.-]+\.[a-z]{2,}(\/.*)?$/i;

/**
 * Turns pasted text or CSV rows (one business per line: a name, a website or
 * a Google Maps link; CSV — first column) into exclusion items.
 * Blank and invalid lines are skipped. Same rules as the frontend onboarding.
 */
@Injectable()
export class SkipListParserService {
  parse(text: string): ExclusionItem[] {
    return text
      .split(/\r?\n/)
      .map((line) => line.split(',')[0].trim())
      .filter(Boolean)
      .map((value) => this.toItem(value))
      .flatMap((item) => {
        const parsed = exclusionItemSchema.safeParse(item);
        return parsed.success ? [parsed.data] : [];
      });
  }

  private toItem(value: string): ExclusionItem {
    if (MAPS_HOSTS.some((host) => value.includes(host))) {
      return {
        mapsUrl: /^https?:\/\//.test(value) ? value : `https://${value}`,
      };
    }
    const withoutScheme = value.replace(/^https?:\/\//, '');
    if (DOMAIN_RE.test(withoutScheme)) {
      return { domain: withoutScheme.replace(/\/.*$/, '').toLowerCase() };
    }
    return { name: value };
  }
}
