// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { GrowthRoadmaps } from '../src/index';
import { clearMemoryCache } from '../src/storage';
import { runExperimentBootstrap } from '../src/experiment-bootstrap';
import type { ExperimentConfig } from '../src/types';

const PROJECT_KEY = 'pk_rollout_test';
const API_HOST = 'https://api.example.com';
const CDN_URL = `https://js.growthroadmaps.com/configs/${encodeURIComponent(PROJECT_KEY)}.json`;

function makeRollingOutExp(): ExperimentConfig {
  return {
    id: 'exp-rollout-1',
    name: 'Rollout Experiment',
    status: 'rolling_out',
    mode: 'client',
    traffic_percentage: 100,
    rollout_variant_id: 'exp-rollout-1-winner',
    sequence_number: 32,
    variants: [
      { id: 'exp-rollout-1-ctrl', name: 'Control', weight: 50, is_control: true, index: 1, css: '.ctrl{color:red}' },
      { id: 'exp-rollout-1-winner', name: 'Winner', weight: 50, index: 2, css: '.winner{color:green}' },
    ],
    ga: { measurement_id: 'G-TEST', dimension_name: 'ab_variant' },
  };
}

describe('rollout overrides stale localStorage assignment', () => {
  let sdk: GrowthRoadmaps | null = null;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    clearMemoryCache();
    document.body.innerHTML = '';
    document.head.querySelectorAll('style[data-ab-css], link[data-ab-ext-css]').forEach(el => el.remove());
    delete (window as any).__gr_loader_ran;
    delete (window as any).__gr_loader_cfg;
    (window as any).dataLayer = [];
    document.cookie = '_ab_exp=;path=/;max-age=0';
    history.replaceState({}, '', '/');

    // Visitor was bucketed into control while the test was running.
    localStorage.setItem(
      'ab_va_' + PROJECT_KEY,
      JSON.stringify({
        'exp-rollout-1': {
          variantId: 'exp-rollout-1-ctrl',
          css: '.ctrl{color:red}',
        },
      }),
    );
  });

  afterEach(() => {
    sdk?.destroy();
    sdk = null;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    clearMemoryCache();
  });

  it('applies the rollout winner instead of the saved control bucket', async () => {
    const exp = makeRollingOutExp();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : (input as Request).url ?? input.toString();
        if (url === CDN_URL || url.includes('all-configs')) {
          return new Response(
            JSON.stringify({
              project: { id: 'p1', domain: 'example.com' },
              experiments: { [exp.id]: exp },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('{}', { status: 200 });
      }),
    );

    sdk = new GrowthRoadmaps({ projectKey: PROJECT_KEY, apiHost: API_HOST, mutationObserver: false });
    await sdk.init();

    expect(sdk.getVariant('Rollout Experiment', 'Control')).toBe('Winner');
    expect(document.querySelector('style[data-ab-css="exp-rollout-1-winner"]')).not.toBeNull();
    expect(document.querySelector('style[data-ab-css="exp-rollout-1-ctrl"]')).toBeNull();

    const impressions = ((window as any).dataLayer || []).filter(
      (entry: Record<string, unknown>) => entry?.event === 'experience_impression',
    );
    expect(impressions.length).toBeGreaterThan(0);
    expect(impressions[0].ab_variant).toBe('ROLL-32-2');
    expect(document.cookie).toContain('_ab_exp=ROLL-32-2');
  });

  it('bootstrap then init both apply the rollout winner', async () => {
    const exp = makeRollingOutExp();
    const now = Date.now();

    localStorage.setItem(
      'ab_cfg_' + PROJECT_KEY,
      JSON.stringify({ timestamp: now, experiments: [exp] }),
    );
    (window as any).__gr_loader_cfg = { pk: PROJECT_KEY };

    runExperimentBootstrap();

    expect(document.querySelector('style[data-ab-css="exp-rollout-1-winner"]')).not.toBeNull();
    expect(document.querySelector('style[data-ab-css="exp-rollout-1-ctrl"]')).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : (input as Request).url ?? input.toString();
        if (url === CDN_URL || url.includes('all-configs')) {
          return new Response(
            JSON.stringify({
              project: { id: 'p1', domain: 'example.com' },
              experiments: { [exp.id]: exp },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('{}', { status: 200 });
      }),
    );

    sdk = new GrowthRoadmaps({ projectKey: PROJECT_KEY, apiHost: API_HOST, mutationObserver: false });
    await sdk.init();

    expect(sdk.getVariant('Rollout Experiment', 'Control')).toBe('Winner');
    expect(document.querySelectorAll('style[data-ab-css="exp-rollout-1-winner"]').length).toBe(1);
    expect(document.querySelector('style[data-ab-css="exp-rollout-1-ctrl"]')).toBeNull();

    delete (window as any).__gr_loader_cfg;
  });
});
