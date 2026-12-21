import { AardTestResult_SubtitleRegion, AardTestResultFlags, AardTestResults } from '@src/ext/module/aard/interfaces/aard-test-results.interface';
import { AardSettings, AardSubtitleScanOptions } from '@src/common/interfaces/SettingsInterface';
import { LetterboxOrientation } from '../enums/letterbox-orientation.enum';
import template from './debug-results.component.html?raw';

const PERF_ROWS = ['current', 'average', 'low'] as const;
type PerfRow = typeof PERF_ROWS[number];
type PerformanceMode = 'tldr' | 'basic' | 'advanced';
type Opacity = 100 | 50 | 0;
type Blur = 0 | 4 | 8 | 16;

const STORAGE_KEYS = {
  opacity: 'uwAardDebugResultsOpacity',
  blur: 'uwAardDebugResultsBlur',
  performanceMode: 'uwAardDebugResultsPerformanceMode',
} as const;

function isOpacity(value: unknown): value is Opacity {
  return value === 0 || value === 50 || value === 100;
}

function isBlur(value: unknown): value is Blur {
  return value === 0 || value === 4 || value === 8 || value === 16;
}

function isPerformanceMode(value: unknown): value is PerformanceMode {
  return value === 'tldr' || value === 'basic' || value === 'advanced';
}

export class AardDebugResults {

  private _element: HTMLElement = document.createElement('div');
  private set element(value: HTMLElement) {
    this._element = value;
  }
  public get element(): HTMLElement {
    return this._element;
  }

  private elements: any;
  public performanceMode: PerformanceMode = 'advanced';
  private changed = {opacity: false, blur: false, performanceMode: false};
  private saveQueue: Promise<void> = Promise.resolve();

  private setOpacity(percent: Opacity) {
    this.element.dataset.opacity = `${percent}`;
    this.element.querySelectorAll<HTMLButtonElement>('[data-opacity-button]').forEach(btn => {
      const selected = btn.dataset.opacityButton === `${percent}`;
      btn.style.fontWeight = selected ? 'bold' : '';
      btn.setAttribute('aria-pressed', `${selected}`);
    });

    const win = this.element.parentElement;
    if (win) {
      win.style.background = percent === 100 ? '#000' : percent === 50 ? 'rgba(0, 0, 0, 0.5)' : 'transparent';
      win.style.border = percent === 0 ? 'none' : '1px solid #fa6';
    }
  }

  private setBlur(pixels: Blur) {
    this.element.querySelectorAll<HTMLButtonElement>('[data-blur-button]').forEach(btn => {
      const selected = btn.dataset.blurButton === `${pixels}`;
      btn.style.fontWeight = selected ? 'bold' : '';
      btn.setAttribute('aria-pressed', `${selected}`);
    });

    const win = this.element.parentElement;
    if (win) {
      win.style.backdropFilter = pixels === 0 ? 'none' : `blur(${pixels}px)`;
    }
  }

  private setPerformanceMode(mode: PerformanceMode) {
    this.performanceMode = mode;
    this.element.dataset.performanceMode = mode;
    this.element.querySelectorAll<HTMLButtonElement>('[data-performance-mode-button]').forEach(button => {
      const selected = button.dataset.performanceModeButton === mode;
      button.setAttribute('aria-pressed', `${selected}`);
      button.style.fontWeight = selected ? 'bold' : '';
    });
  }

  private saveSetting(key: string, value: Opacity | Blur | PerformanceMode) {
    this.saveQueue = this.saveQueue.then(() => chrome.storage.local.set({[key]: value})).catch(error => {
      console.error('[uw::aard] Failed to save debug results setting:', error);
    });
  }

  async restoreSettings() {
    this.setOpacity(100);
    this.setBlur(0);
    let saved: Record<string, unknown>;
    try {
      saved = await chrome.storage.local.get(Object.values(STORAGE_KEYS));
    } catch (error) {
      console.error('[uw::aard] Failed to restore debug results settings:', error);
      return;
    }

    const opacity = saved[STORAGE_KEYS.opacity];
    const blur = saved[STORAGE_KEYS.blur];
    const performanceMode = saved[STORAGE_KEYS.performanceMode];
    if (opacity !== undefined && !isOpacity(opacity)) {
      console.warn('[uw::aard] Invalid saved debug results opacity:', opacity);
    } else if (!this.changed.opacity && isOpacity(opacity)) {
      this.setOpacity(opacity);
    }
    if (blur !== undefined && !isBlur(blur)) {
      console.warn('[uw::aard] Invalid saved debug results blur:', blur);
    } else if (!this.changed.blur && isBlur(blur)) {
      this.setBlur(blur);
    }
    if (performanceMode !== undefined && !isPerformanceMode(performanceMode)) {
      console.warn('[uw::aard] Invalid saved debug results performance mode:', performanceMode);
    } else if (!this.changed.performanceMode && isPerformanceMode(performanceMode)) {
      this.setPerformanceMode(performanceMode);
      this.onPerformanceModeChange();
    }
  }

  constructor(private onPerformanceModeChange: () => void) {
    this.element = document.createElement('div');
    this.element.innerHTML = template;

    this.element.querySelectorAll<HTMLButtonElement>('[data-opacity-button]').forEach(btn => {
      btn.onclick = () => {
        const opacity = Number(btn.dataset.opacityButton);
        if (!isOpacity(opacity)) {
          throw new Error(`Unknown opacity: ${btn.dataset.opacityButton}`);
        }
        this.changed.opacity = true;
        this.setOpacity(opacity);
        this.saveSetting(STORAGE_KEYS.opacity, opacity);
      };
    });
    this.setOpacity(100);

    this.element.querySelectorAll<HTMLButtonElement>('[data-blur-button]').forEach(btn => {
      btn.onclick = () => {
        const blur = Number(btn.dataset.blurButton);
        if (!isBlur(blur)) {
          throw new Error(`Unknown blur: ${btn.dataset.blurButton}`);
        }
        this.changed.blur = true;
        this.setBlur(blur);
        this.saveSetting(STORAGE_KEYS.blur, blur);
      };
    });
    this.setBlur(0);

    this.setPerformanceMode(this.performanceMode);
    this.element.querySelectorAll<HTMLButtonElement>('[data-performance-mode-button]').forEach(btn => {
      btn.onclick = () => {
        const mode = btn.dataset.performanceModeButton;
        if (!isPerformanceMode(mode)) {
          throw new Error(`Unknown performance mode: ${mode}`);
        }
        this.changed.performanceMode = true;
        this.setPerformanceMode(mode);
        this.saveSetting(STORAGE_KEYS.performanceMode, mode);
        this.onPerformanceModeChange();
      };
    });

    this.elements = {
      status: {
        noLetterbox: this.element.querySelector('#uw-aard-debug_aard-status_no-letterbox') as HTMLElement,
        letterbox: this.element.querySelector('#uw-aard-debug_aard-status_letterbox') as HTMLElement,
        pillarbox: this.element.querySelector('#uw-aard-debug_aard-status_pillarbox') as HTMLElement,
        windowbox: this.element.querySelector('#uw-aard-debug_aard-status_windowbox') as HTMLElement,
        arStable: this.element.querySelector('#uw-aard-debug_aard-status_ar-stable') as HTMLElement,
        arUnstable: this.element.querySelector('#uw-aard-debug_aard-status_ar-unstable') as HTMLElement,
        aardPaused: this.element.querySelector('#uw-aard-debug_aard-status_aard-paused') as HTMLElement,
        cropInvalidated: this.element.querySelector('#uw-aard-debug_aard-status_crop-invalidated') as HTMLElement,
        cropMaintaining: this.element.querySelector('#uw-aard-debug_aard-status_crop-maintaining') as HTMLElement,
        subtitlesNone: this.element.querySelector('#uw-aard-debug_aard-status_subtitles_none') as HTMLElement,
        subtitlesUncertain: this.element.querySelector('#uw-aard-debug_aard-status_subtitles_uncertain') as HTMLElement,
        subtitlesConfirmed: this.element.querySelector('#uw-aard-debug_aard-status_subtitles_confirmed') as HTMLElement,
        arChangedNormal: this.element.querySelector('#uw-aard-debug_aard-status_ar-changed_normal') as HTMLElement,
        arChangedSmall: this.element.querySelector('#uw-aard-debug_aard-status_ar-changed_small') as HTMLElement,
        arChangedMicro: this.element.querySelector('#uw-aard-debug_aard-status_ar-changed_micro') as HTMLElement,
      },
      arChartCanvas: {
        applied: this.element.querySelector('#uw-aard-debug_ar-chart_applied canvas') as HTMLCanvasElement,
        detected: this.element.querySelector('#uw-aard-debug_ar-chart_detected canvas') as HTMLCanvasElement,
      },
      chartCanvas: this.element.querySelector('#uw-aard-debug_aard-status_chart canvas') as HTMLCanvasElement,
      performance: {
        bars: {
          current: this.element.querySelector('#uw-aard-debug_performance-current') as HTMLElement,
          average: this.element.querySelector('#uw-aard-debug_performance-average') as HTMLElement,
          low: this.element.querySelector('#uw-aard-debug_performance-low') as HTMLElement,
        },
        graphs: {
          current: this.element.querySelector('#uw-aard-debug_performance-current-graph') as HTMLCanvasElement,
          average: this.element.querySelector('#uw-aard-debug_performance-average-graph') as HTMLCanvasElement,
          low: this.element.querySelector('#uw-aard-debug_performance-low-graph') as HTMLCanvasElement,
        },
        times: {
          current: {
            draw: this.element.querySelector('#uw-aard-debug_ar_current_draw') as HTMLElement,
            getImage: this.element.querySelector('#uw-aard-debug_ar_current_get-img') as HTMLElement,
            scan: this.element.querySelector('#uw-aard-debug_ar_current_scan') as HTMLElement,
          },
          average: {
            draw: this.element.querySelector('#uw-aard-debug_ar_average_draw') as HTMLElement,
            getImage: this.element.querySelector('#uw-aard-debug_ar_average_get-img') as HTMLElement,
            scan: this.element.querySelector('#uw-aard-debug_ar_average_scan') as HTMLElement,
          },
          low: {
            draw: this.element.querySelector('#uw-aard-debug_ar_low_draw') as HTMLElement,
            getImage: this.element.querySelector('#uw-aard-debug_ar_low_get-img') as HTMLElement,
            scan: this.element.querySelector('#uw-aard-debug_ar_low_scan') as HTMLElement,
          },
        },
      },
      subtitleVerification: {
        topTable: this.element.querySelector('#uw-aard-subtitle-verification-top-table') as HTMLElement,
        bottomTable: this.element.querySelector('#uw-aard-subtitle-verification-bottom-table') as HTMLElement,
        topStatus: this.element.querySelector('#uw-aard-subtitle-verification-top-status') as HTMLElement,
        bottomStatus: this.element.querySelector('#uw-aard-subtitle-verification-bottom-status') as HTMLElement,
      },
      arDisplay: {
        appliedAR: this.element.querySelector('#uw-aard-debug_ar_applied-ar') as HTMLElement,
        detectedAR: this.element.querySelector('#uw-aard-debug_ar_detected-ar') as HTMLElement,
        letterboxSize: this.element.querySelector('#uw-aard-letterbox-size') as HTMLElement,
        letterboxOffset: this.element.querySelector('#uw-aard-letterbox-offset') as HTMLElement,
      },
      arStability: {
        ratioHistory: this.element.querySelector('#uw-aard-ar-stability-ratio-history') as HTMLElement,
        ratioHistoryLength: this.element.querySelector('#uw-aard-ar-stability-ratio-history-length') as HTMLElement,
        ratioHistoryHistoryLengthSetting: this.element.querySelector('#uw-aard-ar-stability-ratio-history-history-length-setting') as HTMLElement,
        deltaHistory: this.element.querySelector('#uw-aard-ar-stability-delta-history') as HTMLElement,
        deltaHistoryLength: this.element.querySelector('#uw-aard-ar-stability-delta-history-length') as HTMLElement,
        deltaHistoryHistoryLengthSetting: this.element.querySelector('#uw-aard-ar-stability-delta-history-history-length-setting') as HTMLElement,
      },
    };
  }

  private chartX = 0;
  private readonly CHART_RESET_COLUMNS = 5;
  private microPending?: {front: number, back: number};
  private microCancelled = false;
  private normalChanged = false;
  private transitionRequested?: 'small' | 'micro';
  private transitionActive?: 'small' | 'micro';
  private transitionStartedEvent?: 'small' | 'micro';

  setMicroPending(front: number, back: number) {
    if (this.microPending && (this.microPending.front !== front || this.microPending.back !== back)) {
      this.microCancelled = true;
    }
    this.microPending = {front, back};
  }

  clearMicroPending(cancelled: boolean) {
    if (this.microPending && cancelled) {
      this.microCancelled = true;
    }
    this.microPending = undefined;
  }

  recordArChange(kind: 'normal' | 'small' | 'micro') {
    if (kind === 'normal') {
      this.normalChanged = true;
      this.transitionRequested = undefined;
      this.transitionActive = undefined;
    } else {
      this.transitionRequested = kind;
    }
  }

  transitionStarted() {
    if (this.transitionRequested) {
      this.transitionActive = this.transitionRequested;
      this.transitionStartedEvent = this.transitionRequested;
      this.transitionRequested = undefined;
    }
  }

  transitionEnded() {
    this.transitionActive = undefined;
  }

  private perfGraphX = new Map<HTMLCanvasElement, number>();
  // Stages shown in the performance graph (bottom to top); [stage key, color]
  private readonly PERF_GRAPH_STAGES: [string, string][] = [
    ['draw', 'rgb(16, 16, 162)'],
    ['getImage', 'rgb(58, 42, 208)'],
    ['scan', '#eacc54'],
  ];

  // Last displayed values (in 0.1 ms) per row/stage, so strings are only built when something changes.
  private readonly perfTextCache: Record<PerfRow, Int32Array> = {
    current: new Int32Array(3).fill(-1),
    average: new Int32Array(3).fill(-1),
    low: new Int32Array(3).fill(-1),
  };

  /**
   * `barHtml[row]` may be undefined if the bar hasn't changed. `times` objects are reused by the caller,
   * so nothing here should keep a reference to them.
   */
  updatePerformance(
    barHtml: Record<PerfRow, string | undefined>,
    times: Record<PerfRow, Record<string, number> | null>,
    appendToGraph: boolean
  ) {
    for (let r = 0; r < PERF_ROWS.length; r++) {
      const row = PERF_ROWS[r];
      const rowTimes = times[row];
      const cache = this.perfTextCache[row];

      if (this.performanceMode !== 'tldr' && barHtml[row] !== undefined) {
        this.setHtml(this.elements.performance.bars[row], barHtml[row]);
      }

      for (let i = 0; i < this.PERF_GRAPH_STAGES.length; i++) {
        const stage = this.PERF_GRAPH_STAGES[i][0];
        const tenths = rowTimes ? Math.round((rowTimes[stage] ?? 0) * 10) : -2;
        if (cache[i] !== tenths) {
          cache[i] = tenths;
          this.elements.performance.times[row][stage].textContent = rowTimes ? (tenths / 10).toFixed(1) : '×';
        }
      }

      if (this.performanceMode === 'advanced' && appendToGraph) {
        this.drawPerformanceGraph(this.elements.performance.graphs[row], rowTimes);
      }
    }
  }

  /**
   * Layout measurements are cached, because reading them after DOM writes forces a synchronous
   * reflow on every update. They're invalidated whenever the window is resized.
   */
  private layout: {
    chart: {
      width: number,
      height: number,
      separators: number[],
      rects: Record<string, {y: number, height: number}>,
      colors: Record<string, string>,
    } | null,
    graphs: Map<HTMLCanvasElement, {width: number, height: number}>,
  } = {chart: null, graphs: new Map()};
  private resizeObserver?: ResizeObserver;

  private invalidateLayout = () => {
    this.layout = {chart: null, graphs: new Map()};
  };

  private observeResize() {
    if (!this.resizeObserver && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.invalidateLayout);
      this.resizeObserver.observe(this.element);
    }
  }

  /**
   * Scale is 1ms = 1px, each stage rounded up.
   */
  private drawPerformanceGraph(canvas: HTMLCanvasElement, times: Record<string, number> | null) {
    this.observeResize();
    let size = this.layout.graphs.get(canvas);
    if (!size) {
      size = {width: Math.floor(canvas.clientWidth), height: Math.floor(canvas.clientHeight)};
      if (size.width && size.height) {
        this.layout.graphs.set(canvas, size);
      }
    }
    const {width, height} = size;
    if (!width || !height) {
      return; // not attached/visible yet
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    let x = this.perfGraphX.get(canvas) ?? 0;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      x = 0;
    }

    for (let i = 0; i <= this.CHART_RESET_COLUMNS; i++) {
      ctx.clearRect((x + i) % width, 0, 1, height);
    }

    if (times) {
      let y = height;
      for (let i = 0; i < this.PERF_GRAPH_STAGES.length; i++) {
        const stage = this.PERF_GRAPH_STAGES[i][0];
        const color = this.PERF_GRAPH_STAGES[i][1];
        const stageHeight = Math.min(Math.ceil(times[stage] ?? 0), y);
        if (stageHeight <= 0) {
          continue;
        }
        y -= stageHeight;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, stageHeight);
      }
    }

    this.perfGraphX.set(canvas, (x + 1) % width);
  }

  // Tracks of combined lines: index = 0-based track slot within the line
  private readonly TRACK_SLOTS: Record<string, number> = {
    noLetterbox: 0,
    letterbox: 1,
    pillarbox: 2,
    windowbox: 3,
    arStable: 0,
    arUnstable: 1,
    cropMaintaining: 2,
    subtitlesNone: 0,
    subtitlesUncertain: 1,
    subtitlesConfirmed: 2,
  };

  private computeChartLayout() {
    const canvas: HTMLCanvasElement = this.elements.chartCanvas;
    const chartRow = (canvas.parentElement as HTMLElement).parentElement as HTMLElement; // row containing both the lines and the canvas
    const width = Math.floor(canvas.clientWidth);
    const rowRect = chartRow.getBoundingClientRect();
    const height = Math.floor(rowRect.height);
    if (!width || !height) {
      return null; // not attached/visible yet
    }

    const TRACK_INSET = 2; // keeps tracks away from the separators
    const lineSelector = '.uw-aard-debug_chart-line';

    const tracksPerLine = new Map<HTMLElement, number>();
    for (const key in this.TRACK_SLOTS) {
      const lineEl = (this.elements.status[key] as HTMLElement).closest(lineSelector) as HTMLElement;
      tracksPerLine.set(lineEl, Math.max(tracksPerLine.get(lineEl) ?? 0, this.TRACK_SLOTS[key] + 1));
    }

    // Dotted separators go in the gaps between main lines
    const firstLine = this.elements.status.noLetterbox.closest(lineSelector) as HTMLElement;
    const lineEls = Array.from(firstLine.parentElement!.children) as HTMLElement[];
    const separators: number[] = [];
    for (let i = 1; i < lineEls.length; i++) {
      const prevBottom = lineEls[i - 1].getBoundingClientRect().bottom;
      const nextTop = lineEls[i].getBoundingClientRect().top;
      separators.push(Math.round((prevBottom + nextTop) / 2 - rowRect.top));
    }

    const rects: Record<string, {y: number, height: number}> = {};
    const colors: Record<string, string> = {};
    for (const key in this.elements.status) {
      const el = this.elements.status[key] as HTMLElement;
      colors[key] = getComputedStyle(el).getPropertyValue('--on-color').trim() || '#fff';

      if (key in this.TRACK_SLOTS) {
        const lineRect = (el.closest(lineSelector) as HTMLElement).getBoundingClientRect();
        const trackCount = tracksPerLine.get(el.closest(lineSelector) as HTMLElement)!;
        const available = lineRect.height - 2 * TRACK_INSET;
        // Equal integer track heights; the remainder becomes top/bottom padding
        const trackHeight = Math.floor(available / trackCount);
        const padding = Math.floor((available - trackHeight * trackCount) / 2);
        const height = key === 'noLetterbox' ? 2 : trackHeight;
        rects[key] = {
          y: Math.round(lineRect.top - rowRect.top + TRACK_INSET + padding + this.TRACK_SLOTS[key] * trackHeight + (trackHeight - height) / 2),
          height,
        };
      } else {
        // cropInvalidated spans all tracks of the AR line; other lines fall back to their own element
        const rect = key === 'cropInvalidated'
          ? (this.elements.status.arStable.closest(lineSelector) as HTMLElement).getBoundingClientRect()
          : key.startsWith('arChanged')
          ? (el.closest(lineSelector) as HTMLElement).getBoundingClientRect()
          : el.getBoundingClientRect();
        const y = rect.top - rowRect.top + TRACK_INSET;
        const height = rect.height - 2 * TRACK_INSET;
        rects[key] = key.startsWith('arChanged') ? {y: Math.round(y), height: Math.round(height)} : {y, height};
      }
    }

    return {width, height, separators, rects, colors};
  }

  updateChart() {
    this.observeResize();
    this.layout.chart ??= this.computeChartLayout();
    const layout = this.layout.chart;
    if (!layout) {
      return;
    }
    const {width, height} = layout;

    const canvas: HTMLCanvasElement = this.elements.chartCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      this.chartX = 0;
    }

    ctx.clearRect(this.chartX, 0, 1, height);

    if (this.chartX % 2 === 0) {
      ctx.fillStyle = '#222';
      for (const y of layout.separators) {
        ctx.fillRect(this.chartX, y, 1, 1);
      }
    }

    // cropInvalidated is drawn last so it stays visible on top of the AR tracks
    const keys = Object.keys(this.elements.status).filter(key => key !== 'cropInvalidated' && !key.startsWith('arChanged'));
    keys.push('cropInvalidated');
    for (const key of keys) {
      if (!(this.elements.status[key] as HTMLElement).classList.contains('on')) {
        continue;
      }
      ctx.fillStyle = layout.colors[key];
      ctx.fillRect(this.chartX, layout.rects[key].y, 1, layout.rects[key].height);
    }

    // Blank out the columns that will be drawn next.
    for (let i = 1; i <= this.CHART_RESET_COLUMNS; i++) {
      ctx.clearRect((this.chartX + i) % width, 0, 1, height);
    }

    const arRect = layout.rects.arChangedNormal;
    if (this.normalChanged) {
      ctx.fillStyle = layout.colors.arChangedNormal;
      ctx.fillRect(this.chartX, arRect.y, 1, arRect.height);
    }
    if (this.microPending && this.chartX % 2 === 0) {
      ctx.fillStyle = layout.colors.arChangedMicro;
      ctx.fillRect(this.chartX, arRect.y, 1, 1);
    }
    if (this.transitionActive) {
      const micro = this.transitionActive === 'micro';
      ctx.fillStyle = layout.colors[micro ? 'arChangedMicro' : 'arChangedSmall'];
      ctx.fillRect(this.chartX, micro ? arRect.y : arRect.y + arRect.height - 2, 1, 2);
    }
    if (this.transitionStartedEvent) {
      ctx.fillStyle = layout.colors[this.transitionStartedEvent === 'micro' ? 'arChangedMicro' : 'arChangedSmall'];
      ctx.fillRect(this.chartX, arRect.y, 1, arRect.height);
    }
    if (this.microCancelled) {
      ctx.fillStyle = layout.colors.cropInvalidated;
      const y = Math.round(arRect.y + (arRect.height - 2) / 2);
      ctx.fillRect(this.chartX, y, 1, 2);
      ctx.fillRect((this.chartX + width - 1) % width, y, 1, 2);
    }
    this.normalChanged = false;
    this.microCancelled = false;
    this.transitionStartedEvent = undefined;

    this.chartX = (this.chartX + 1) % width;
  }

  updateStatus(testResults: AardTestResults, timers: any) {
    const flags: AardTestResultFlags = testResults.flags;
    for (const [key, orientation] of [
      ['noLetterbox', LetterboxOrientation.NotLetterbox],
      ['letterbox', LetterboxOrientation.Letterbox],
      ['pillarbox', LetterboxOrientation.Pillarbox],
      ['windowbox', LetterboxOrientation.Windowbox],
    ] as const) {
      const active = testResults.letterboxOrientation === orientation;
      this.elements.status[key].classList.toggle('on', active);
      this.elements.status[key].classList.toggle('off', !active);
    }
    this.elements.status.arStable.classList.toggle('on', flags.arStable);
    this.elements.status.arStable.classList.toggle('off', !flags.arStable);
    this.elements.status.arUnstable.classList.toggle('on', flags.arUnstable);
    this.elements.status.arUnstable.classList.toggle('off', !flags.arUnstable);
    this.elements.status.cropInvalidated.classList.toggle('on', flags.cropInvalidated);
    this.elements.status.cropInvalidated.classList.toggle('off', !flags.cropInvalidated);
    this.elements.status.cropMaintaining.classList.toggle('on', flags.cropMaintaining);
    this.elements.status.cropMaintaining.classList.toggle('off', !flags.cropMaintaining);
    this.elements.status.subtitlesNone.classList.toggle('on', flags.noSubtitles);
    this.elements.status.subtitlesNone.classList.toggle('off', !flags.noSubtitles);
    this.elements.status.subtitlesUncertain.classList.toggle('on', flags.subtitlesUncertain);
    this.elements.status.subtitlesUncertain.classList.toggle('off', !flags.subtitlesUncertain);
    this.elements.status.subtitlesConfirmed.classList.toggle('on', flags.subtitlesConfirmed);
    this.elements.status.subtitlesConfirmed.classList.toggle('off', !flags.subtitlesConfirmed);
    this.elements.status.aardPaused.classList.toggle('on', timers.pauseUntil > Date.now());
    this.elements.status.aardPaused.classList.toggle('off', !(timers.pauseUntil > Date.now()));
    for (const [key, active] of [
      ['arChangedNormal', this.normalChanged],
      ['arChangedSmall', this.transitionActive === 'small' || this.transitionStartedEvent === 'small'],
      ['arChangedMicro', !!this.microPending || this.transitionActive === 'micro' || this.transitionStartedEvent === 'micro'],
    ] as const) {
      this.elements.status[key].classList.toggle('on', active);
      this.elements.status[key].classList.toggle('off', !active);
    }
  }

  updateAr(testResults: AardTestResults, paused: boolean = false) {
    this.elements.arDisplay.appliedAR.textContent = testResults.appliedAr?.toFixed(3) ?? '×';
    this.elements.arDisplay.detectedAR.textContent = testResults.detectedAr?.toFixed(3) ?? '×';

    this.elements.arDisplay.letterboxSize.textContent = testResults.letterboxSize?.toFixed() ?? '×';
    this.elements.arDisplay.letterboxOffset.textContent = testResults.letterboxOffset?.toFixed(1) ?? '×';

    this.drawArChartColumn(this.elements.arChartCanvas.applied, testResults.appliedAr);
    this.drawArChartColumn(this.elements.arChartCanvas.detected, testResults.detectedAr, paused);
  }

  private arChartX = new Map<HTMLCanvasElement, number>();
  private arChartLastY = new Map<HTMLCanvasElement, number>();
  private readonly AR_MIN = 1;
  private readonly AR_MAX = 3;

  private drawArChartColumn(canvas: HTMLCanvasElement, ar: number, dotted: boolean = false) {
    this.observeResize();
    let size = this.layout.graphs.get(canvas);
    if (!size) {
      size = {width: Math.floor(canvas.clientWidth), height: Math.floor(canvas.clientHeight)};
      if (size.width && size.height) {
        this.layout.graphs.set(canvas, size);
      }
    }
    const {width, height} = size;
    if (!width || !height) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    let x = this.arChartX.get(canvas) ?? 0;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      x = 0;
    }

    for (let i = 0; i <= this.CHART_RESET_COLUMNS; i++) {
      ctx.clearRect((x + i) % width, 0, 1, height);
    }

    if (ar > 0) {
      const clipped = Math.min(this.AR_MAX, Math.max(this.AR_MIN, ar));
      const t = (clipped - this.AR_MIN) / (this.AR_MAX - this.AR_MIN);
      const y = Math.round((1 - t) * (height - 1));
      const prevY = this.arChartLastY.get(canvas);
      if (dotted) {
        if (Math.floor(x / 3) % 2 === 0) {
          ctx.fillStyle = '#fa6';
          ctx.fillRect(x, y, 1, 1);
        }
        this.arChartLastY.set(canvas, y);
        this.arChartX.set(canvas, (x + 1) % width);
        return;
      }
      const top = prevY === undefined || x === 0 ? y : Math.min(y, prevY);
      const bottom = prevY === undefined || x === 0 ? y : Math.max(y, prevY);
      ctx.fillStyle = '#fa6';
      ctx.fillRect(x, top, 1, bottom - top + 1);
      this.arChartLastY.set(canvas, y);
    } else {
      this.arChartLastY.delete(canvas);
    }

    this.arChartX.set(canvas, (x + 1) % width);
  }

  private lastHtml = new WeakMap<HTMLElement, string>();

  // Rewriting identical innerHTML still destroys and rebuilds the DOM subtree, so skip unchanged writes.
  private setHtml(el: HTMLElement, html: string) {
    if (this.lastHtml.get(el) !== html) {
      el.innerHTML = html;
      this.lastHtml.set(el, html);
    }
  }

  buildRatioStabilityTable(results: AardTestResults, settings: AardSettings) {
    this.setHtml(this.elements.arStability.ratioHistoryHistoryLengthSetting, `${settings.stability.arSampleCount}`);
    this.setHtml(this.elements.arStability.ratioHistoryLength, `${results.stability.ratios.length}`);
    this.setHtml(this.elements.arStability.ratioHistory, results.stability.ratios.map(r => r.toFixed(3)).join(' &middot; '));

    this.setHtml(this.elements.arStability.deltaHistoryHistoryLengthSetting, `${settings.stability.deltaSampleCount}`);
    this.setHtml(this.elements.arStability.deltaHistoryLength, `${results.stability.deltas.length}`);
    this.setHtml(this.elements.arStability.deltaHistory, results.stability.deltas.map(r => r.toFixed(3)).join(' &middot; '));
  }

  buildSSRStabilityTable(
    ssr: {top: AardTestResult_SubtitleRegion, bottom: AardTestResult_SubtitleRegion},
    sss: AardSubtitleScanOptions['stability'],
  ) {
    let htmlTop = '', htmlBottom = '';
    let lineHtml: string, phaseChangeCount: number;
    let sstart: number, lstart: number, lend: number;

    for (let line = 0; line < sss.scanLines; line++) {
      htmlTop += `<div>Line ${line}</div>`;
      htmlBottom += `<div>Line ${line}</div>`;

      for (let slot = 0; slot < sss.confirmationScans; slot++) {

        sstart = slot * ssr.bottom.stability.slotSize;
        lstart = line * ssr.bottom.stability.lineSize + sstart;
        lend = lstart + ssr.bottom.stability.lineSize - 1;

        phaseChangeCount = ssr.top.stability.buffer[lend];
        lineHtml = ``;

        for (let i = 0; i < phaseChangeCount; i++) {
          lineHtml += `<div class="d">${ssr.top.stability.buffer[lstart + i]}</div>`
        }

        htmlTop += `
          <div class="row">
            <div class="slot">s::${slot}</div><div class="cap">${phaseChangeCount}</div>${lineHtml}
          </div>
        `;

        phaseChangeCount = ssr.bottom.stability.buffer[lend];
        lineHtml = ``;
        for (let i = 0; i < phaseChangeCount; i++) {
          lineHtml += `<div class="d">${ssr.bottom.stability.buffer[lstart + i]}</div>`
        }
        htmlBottom += `
          <div class="row">
            <div class="slot">s::${slot}</div><div class="cap">${phaseChangeCount}</div>${lineHtml}
          </div>
        `;
      }
    }
    this.setHtml(this.elements.subtitleVerification.topTable, htmlTop);
    this.setHtml(this.elements.subtitleVerification.bottomTable, htmlBottom);

    this.setHtml(this.elements.subtitleVerification.topStatus, `<span>${ssr.top.hasSubtitle ? 'subs' : 'no subs'} &middot; ${ssr.top.subtitlesUnstable ? 'unstable' : 'stable'}</span>`);
    this.setHtml(this.elements.subtitleVerification.bottomStatus, `<span>${ssr.bottom.hasSubtitle ? 'subs' : 'no subs'} &middot; ${ssr.bottom.subtitlesUnstable ? 'unstable' : 'stable'}</span>`);
  }

}
