import { AardDebugResults } from '@src/ext/module/aard/debug/debug-results.component';
import { Aard } from '../Aard';
import { AardPerformanceData } from '../AardTimers';
import { AardTestResults } from '@src/ext/module/aard/interfaces/aard-test-results.interface';
import Settings from '@src/ext/module/settings/Settings';

type PerfRow = 'current' | 'average' | 'low';

export class AardDebugUi {

  aard: Aard;

  uiAnchorElement: HTMLDivElement;
  private shadow!: ShadowRoot;
  pauseOnArCheck: boolean = false;

  uiVisibility: any = {};
  debugResults: AardDebugResults = new AardDebugResults(() => this.updatePerformanceResults(false));

  constructor(aard: Aard, private video: HTMLVideoElement) {
    this.aard = aard;
    this.video.addEventListener('transitionrun', this.onTransitionRun);
    this.video.addEventListener('transitionend', this.onTransitionEnd);
    this.video.addEventListener('transitioncancel', this.onTransitionEnd);

    this.uiVisibility = {
      //                 vvvv vvv vvv vvvvv vvvv v bralnem kotičku se losamo ts napak
      detectionDetails: ((this.aard as any).settings as Settings).active.ui.dev.aardDebugOverlay.showDetectionDetails
    };

    (window as any).ultrawidify_uw_aard_debug_tools = {
      enableStopOnChange: () => this.changePauseOnCheck(true),
      disableStopOnChange: () => this.changePauseOnCheck(false),
      resumeVideo: () => this.resumeVideo(),
      step: () => this.aard.step()
    }
  }

  initContainer() {
    // Overlays left behind by a previous Aard instance (e.g. YouTube loading a new video)
    document.querySelectorAll('#uw-aard-debug-ui-container').forEach(el => el.remove());

    const div = document.createElement('div');
    div.id = 'uw-aard-debug-ui-container';
    div.style.setProperty('all', 'initial', 'important');
    div.style.setProperty('direction', 'ltr', 'important');
    this.shadow = div.attachShadow({mode: 'open'});
    this.shadow.innerHTML = `
     <div class="uw-aard-debug-root" style="
        position: fixed; top: 0; left: 0; width: 100vw; height: 100dvh; display: flex; flex-direction: column; pointer-events: none; z-index: 9999; font-size: 16px; font-family: 'Overpass Mono', monospace; color: #ccc;
      ">
          <style>
            .uw-aard-debug-root {
              overflow: hidden;

              button {
                background-color: transparent;
                border: 1px solid #333;
                color: #777;

                &:hover {
                  color: #fa6;
                  border: 1px solid #fa6;
                }
              }

              .uw-aard-debug-window_handle {
                button {
                  background-color: transparent;
                  border: 1px solid #999;
                }
              }

              .indicator {
                position: relative;
                // height: 1.5rem;
                // padding-top: 0.25rem;
                // padding-bottom: 0.25rem;

                // width: 24rem;
                text-align: right;
              }

              .off, .on {
                --on-color: #00f1c1;
                --off-color: #aaa;
                &.problem { --on-color: #f00; }
                &.marginal { --on-color: #ff0; }
                &.uncertain { --on-color: #4e4eff; }
                &.pourpel { --on-color: #64259f; }
              }

              .off {
                opacity: 0.5;
                color: var(--off-color);
                transition: color 0.25s, opacity 0.25s;
              }

              .on {
                font-weight: bold;
                color: var(--on-color);
                animation: uw-aard-flash 0.25s ease-out;
              }

              .buffer-table {
                font-size: 12px;

                .row {
                  display: flex;
                  flex-direction: row;
                  gap: 1rem;

                  .slot {
                    font-weight: bold;
                    color: #fa6;
                    border-right: 1px solid #aaa;
                  }
                  .cap {
                    font-weight: bold;
                    color: rgb(133, 131, 179);
                    width: 2rem;
                  }
                  .d {
                    color: #28cebb;
                    width: 1.5rem;

                    &:not(:last-child):after {
                        content: '·';
                        margin-left: 0.25rem;
                      }
                    }
                  }
                }
              }

              .uw-aard-debug_aard-output-legend {
                display: flex;
                flex-direction: row;
                flex-wrap: wrap;
                color: #999;
                font-size: 1rem;

                > div {
                  padding-right: 0.5rem;
                  padding-left: 0.5rem;
                  padding-bottom: 0.25rem;
                }
              }
            }

            @keyframes uw-aard-flash {
              from {
                color: #fff;
                background-color: var(--on-color);
              }
              to {
                color: var(--on-color);
                background-color: transparent;
              }
            }
          </style>


        <div id="uw-aard-debug-ui_controls" class="uw-aard-debug-window" data-title="Aard debug overlay controls" style="position: fixed; left: 0; top: 0; pointer-events: all; background: #000; border: 1px solid #fa6;">
          <div class="uw-aard-debug-window_handle" style="cursor: move; background: #222; color: #fff; padding: 0.5rem 1rem; font-size: 16px; user-select: none;">Aard debug overlay controls</div>
          <div style="padding: 0.5rem; display: flex; flex-direction: column; gap: 0.5rem;">
            <div id="uw-aard-debug-ui_taskbar" style="display: flex; flex-direction: row; flex-wrap: wrap; gap: 0.25rem;"></div>
            <div style="display: flex; flex-direction: row; gap: 0.25rem;">
              <button id="uw-aard-debug_show-detection-details">Show det. details</button>
              <button id="uw-aard-debug_hide-detection-details">Hide det. details</button>
            </div>
            <button id="uw-aard-debug-ui_close-overlay">Close overlay</button>
            <button id="uw-aard-debug-ui_disable-overlay">Close &amp; disable overlay</button>
            <div id="uw-aard-debug-ui_disable-error" role="alert" style="color: #f66;"></div>
          </div>
        </div>

        <div id="uw-aard-debug-ui_body">
          <div class="uw-aard-debug-window" data-title="AARD IN" style="position: fixed; left: 0; top: 8rem; pointer-events: all; background: #000; border: 1px solid #fa6;">
            <div class="uw-aard-debug-window_handle" style="cursor: move; background: #222; color: #fff; padding: 0.5rem 1rem; font-size: 16px; user-select: none;">AARD IN</div>
            <div id="uw-aard-debug_aard-sample-canvas" style="min-width: 640px"></div>
          </div>

          <div id="uw-aard-window_debug-stats" class="uw-aard-debug-window" data-title="Debug results" style="position: fixed; left: 700px; top: 8rem; pointer-events: all; background: #000; color: #ccc; border: 1px solid #fa6;">
          </div>

          <div id="uw-aard-debug-ui_result" class="uw-aard-debug-window" data-title="AARD RESULT" style="position: fixed; left: 1200px; top: 8rem; pointer-events: all; background: #000; border: 2px dotted #142;">
            <div class="uw-aard-debug-window_handle" style="cursor: move; background: #222; color: #fff; padding: 0.5rem 1rem; font-size: 16px; user-select: none; display: flex; align-items: center; gap: 0.5rem;">
              <span style="flex-grow: 1">AARD RESULT</span>
              <button id="uw-aard-debug-ui_zoom-1">x1</button>
              <button id="uw-aard-debug-ui_zoom-2">x2</button>
              <button id="uw-aard-debug-ui_zoom-3">x3</button>
            </div>
            <div style="white-space: wrap;">
              <button id="uw-aard-debug-ui_enable-stop-on-change"  style="">Pause video on aspect ratio change</button>
              <button id="uw-aard-debug-ui_disable-stop-on-change" style="display: none">Stop pausing video on aspect ratio change</button>
              <button id="uw-aard-debug-ui_resume-video"           >Resume video</button>
              <button id="uw-aard-debug-ui_enable-step"            >Run ARD once</button>
              <button id="uw-aard-debug-ui_enable-step-nocache"    >Run ARD (bypass cache)</button>
            </div>
            <div id="uw-aard-debug_aard-output" style="zoom: 1; image-rendering: pixelated;"></div>
            <div class="uw-aard-debug_aard-output-legend">
              <div><span style="color: #f00;">×</span> final first invalidation (if distinct)</div>
              <div><span style="color: #00f1c1;">▶</span> final first image</div>
              <div><span style="color: #4e4eff;">▶</span> final first subtitle</div>
              <div><span style="color: #64259f;">+</span> last applied offset (no first image)</div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(div);
    this.uiAnchorElement = div;

    const statsWindow = this.shadow.querySelector<HTMLDivElement>('#uw-aard-window_debug-stats');
    statsWindow?.appendChild(this.debugResults.element);
    void this.debugResults.restoreSettings();

    this.getElement('uw-aard-debug-ui_enable-stop-on-change').onclick = () => this.changePauseOnCheck(true);
    this.getElement('uw-aard-debug-ui_disable-stop-on-change').onclick = () => this.changePauseOnCheck(false);
    this.getElement('uw-aard-debug-ui_resume-video').onclick = () => this.resumeVideo();
    this.getElement('uw-aard-debug-ui_enable-step').onclick = () => this.aard.step();
    this.getElement('uw-aard-debug-ui_enable-step-nocache').onclick = () => this.aard.step({noCache: true});
    this.getElement('uw-aard-debug-ui_close-overlay').onclick = () => this.aard.hideDebugCanvas();
    const disableButton = this.getElement('uw-aard-debug-ui_disable-overlay');
    if (!(disableButton instanceof HTMLButtonElement)) {
      throw new Error('Debug overlay disable control is not a button');
    }
    disableButton.onclick = async () => {
      disableButton.disabled = true;
      try {
        await this.aard.closeAndDisableDebugOverlay();
      } catch (error) {
        console.error('[uw::aard] Failed to disable debug overlay on startup:', error);
        this.getElement('uw-aard-debug-ui_disable-error').textContent = 'Could not save overlay settings. Please try again.';
        disableButton.disabled = false;
      }
    };
    this.getElement('uw-aard-debug_show-detection-details').onclick = () => {this.uiVisibility.detectionDetails = true; this.setOverlayVisibility();};
    this.getElement('uw-aard-debug_hide-detection-details').onclick = () => {this.uiVisibility.detectionDetails = false; this.setOverlayVisibility();};

    for (const zoom of [1, 2, 3]) {
      this.getElement(`uw-aard-debug-ui_zoom-${zoom}`).onclick = () => {
        this.setResultZoom(zoom);
      };
    }

    const taskbar = this.getElement('uw-aard-debug-ui_taskbar');
    this.shadow.querySelectorAll<HTMLElement>('.uw-aard-debug-window').forEach(win => {
      this.makeDraggable(win);
      win.addEventListener('pointerdown', () => this.bringToFront(win));
      this.bringToFront(win);

      if (win.id === 'uw-aard-debug-ui_controls') {
        return;
      }

      const button = document.createElement('button');
      button.textContent = win.dataset.title;
      button.onclick = () => {
        if (win.style.display === 'none') {
          win.style.display = '';
          this.bringToFront(win);
        } else {
          win.style.display = 'none';
        }
      };
      taskbar.appendChild(button);
    });

    window.addEventListener('resize', this.clampWindows);
    this.positionInitial();

    this.setOverlayVisibility();
  }

  private zCounter = 0;

  private positionInitial() {
    const body = this.getElement('uw-aard-debug-ui_body');
    const previousDisplay = body.style.display;
    body.style.display = 'flex';

    const controls = this.getElement('uw-aard-debug-ui_controls');
    const [aardIn, results, aardResult] = Array.from(
      this.shadow.querySelectorAll<HTMLElement>('.uw-aard-debug-window')
    ).filter(win => win !== controls);
    const gap = 8;
    const top = gap;

    controls.style.left = `${gap}px`;
    controls.style.top = `${gap}px`;

    aardIn.style.left = `${gap}px`;
    aardIn.style.top = `${top + controls.offsetHeight + gap}px`;
    aardResult.style.left = `${gap}px`;
    aardResult.style.top = `${top + controls.offsetHeight + gap + aardIn.offsetHeight + gap}px`;
    // anchored to the right edge so it stays on-screen when its content grows
    results.style.left = 'auto';
    results.style.right = `${gap}px`;
    results.style.top = `${top}px`;

    body.style.display = previousDisplay;
  }

  private bringToFront(win: HTMLElement) {
    win.style.zIndex = `${++this.zCounter}`;
  }

  private clampWindow(win: HTMLElement) {
    if (win.style.display === 'none') {
      return;
    }
    const minTop = 0;
    const maxLeft = Math.max(0, window.innerWidth - win.offsetWidth);
    const maxTop = Math.max(minTop, window.innerHeight - win.offsetHeight);
    win.style.left = `${Math.min(Math.max(win.offsetLeft, 0), maxLeft)}px`;
    win.style.right = 'auto';
    win.style.top = `${Math.min(Math.max(win.offsetTop, minTop), maxTop)}px`;
  }

  private clampWindows = () => {
    this.shadow?.querySelectorAll<HTMLElement>('.uw-aard-debug-window').forEach(win => this.clampWindow(win));
  };

  private makeDraggable(win: HTMLElement) {
    const handle = win.querySelector<HTMLElement>('.uw-aard-debug-window_handle');
    handle.onpointerdown = (down: PointerEvent) => {
      if ((down.target as HTMLElement).tagName === 'BUTTON') {
        return;
      }
      const offsetX = down.clientX - win.offsetLeft;
      const offsetY = down.clientY - win.offsetTop;
      win.style.left = `${win.offsetLeft}px`;
      win.style.right = 'auto';
      handle.setPointerCapture(down.pointerId);

      handle.onpointermove = (move: PointerEvent) => {
        // keep at least part of the title bar reachable
        const minVisible = 50;
        const left = Math.min(Math.max(move.clientX - offsetX, minVisible - win.offsetWidth), window.innerWidth - minVisible);
        const top = Math.min(Math.max(move.clientY - offsetY, 0), window.innerHeight - handle.offsetHeight);
        win.style.left = `${left}px`;
        win.style.top = `${top}px`;
      };
      handle.onpointerup = (up: PointerEvent) => {
        handle.releasePointerCapture(up.pointerId);
        handle.onpointermove = null;
        handle.onpointerup = null;
      };
    };
  }

  changePauseOnCheck(pauseOnChange: boolean) {
    this.pauseOnArCheck = pauseOnChange;

    this.getElement("uw-aard-debug-ui_enable-stop-on-change").style.display = pauseOnChange ? "none" : "";
    this.getElement("uw-aard-debug-ui_disable-stop-on-change").style.display = pauseOnChange ? "" : "none";
  }

  destroyContainer() {
    window.removeEventListener('resize', this.clampWindows);
    this.video.removeEventListener('transitionrun', this.onTransitionRun);
    this.video.removeEventListener('transitionend', this.onTransitionEnd);
    this.video.removeEventListener('transitioncancel', this.onTransitionEnd);
    this.uiAnchorElement.remove();
  }

  private onTransitionRun = (event: TransitionEvent) => {
    if (event.target === this.video && event.propertyName === 'transform') {
      this.debugResults.transitionStarted();
    }
  };

  private onTransitionEnd = (event: TransitionEvent) => {
    if (event.target === this.video && event.propertyName === 'transform') {
      this.debugResults.transitionEnded();
    }
  };

  setMicroPending(front: number, back: number) {
    this.debugResults.setMicroPending(front, back);
  }

  clearMicroPending(cancelled: boolean) {
    this.debugResults.clearMicroPending(cancelled);
  }

  recordArChange(kind: 'normal' | 'small' | 'micro') {
    this.debugResults.recordArChange(kind);
  }

  attachCanvases(sample: HTMLCanvasElement, debug: HTMLCanvasElement) {
    const sampleCanvasParent = this.getElement('uw-aard-debug_aard-sample-canvas');
    sampleCanvasParent.appendChild(sample);
    const debugCanvasParent = this.getElement('uw-aard-debug_aard-output');
    debugCanvasParent.appendChild(debug);
    this.setResultZoom(1);
    this.positionInitial();
  }

  private setResultZoom(zoom: number) {
    const output = this.getElement('uw-aard-debug_aard-output');
    const canvas = output.querySelector('canvas');
    if (!canvas) {
      throw new Error('Debug result canvas is missing');
    }
    output.style.zoom = `${zoom}`;
    this.getElement('uw-aard-debug-ui_result').style.width = `${canvas.width * zoom}px`;
  }

  private getElement(id: string): HTMLElement {
    const element = this.shadow.getElementById(id);
    if (!element) {
      throw new Error(`Debug overlay element not found: ${id}`);
    }
    return element;
  }

  resumeVideo() {
    (this.aard as any).video.play();
    this.aard.start();
  }

  // Everything below is preallocated and reused: this runs on every frame, and garbage collection causes visible stutter.
  private readonly perfTimes = {
    current: this.createStageTimes(),
    average: this.createStageTimes(),
    low: this.createStageTimes(),
  };
  private readonly perfTimesArg: Record<PerfRow, Record<string, number> | null> = {current: null, average: null, low: null};
  private readonly perfBarHtml: Record<PerfRow, string | undefined> = {current: undefined, average: undefined, low: undefined};
  private readonly perfBarKey: Record<PerfRow, Int32Array> = {
    current: new Int32Array(4).fill(-1),
    average: new Int32Array(4).fill(-1),
    low: new Int32Array(4).fill(-1),
  };

  private readonly PERF_KEYS = ['draw', 'getImage', 'scan', 'total'] as const;

  private createStageTimes(): Record<string, number> {
    return {draw: 0, getImage: 0, scan: 0, total: 0};
  }

  private updatePerformanceResults(appendToGraph: boolean) {
    const timer = this.aard.timer;
    this.updateRow('current', timer.current);
    this.updateRow('average', timer.average);
    this.updateRow('low', timer.onePercentLow);

    this.debugResults.updatePerformance(this.perfBarHtml, this.perfTimesArg, appendToGraph);
  }

  private updateRow(row: PerfRow, perf: AardPerformanceData) {
    const times = this.getStageTimes(perf, this.perfTimes[row]);
    this.perfTimesArg[row] = times;

    if (this.debugResults.performanceMode === 'tldr') {
      this.perfBarHtml[row] = undefined;
      return;
    }

    // bar is only rebuilt if any displayed value changed (0.1 ms precision)
    const key = this.perfBarKey[row];
    let changed = false;
    for (let i = 0; i < 4; i++) {
      const v = times ? Math.round(times[this.PERF_KEYS[i]] * 10) : -2;
      if (key[i] !== v) {
        key[i] = v;
        changed = true;
      }
    }
    this.perfBarHtml[row] = changed ? this.generateMiniGraphBar(times) : undefined;
  }

  private readonly PERF_STAGES: [string, string][] = [
    ['draw', '#007'],
    ['getImage', '#00a'],
    ['scan', 'rgba(234, 204, 84, 1)'],
  ];

  /**
   * AardPerformanceData holds cumulative times (-1 = not measured). This converts them into per-stage durations,
   * written into `out`.
   */
  private getStageTimes(perf: AardPerformanceData, out: Record<string, number>): Record<string, number> | null {
    if (!perf) {
      return null;
    }

    let total = 0;
    for (let i = 0; i < this.PERF_STAGES.length; i++) {
      const stage = this.PERF_STAGES[i][0];
      out[stage] = Math.max(perf[stage] - total, 0);
      total += out[stage];
    }
    out.total = total;

    return out;
  }

  private generateMiniGraphBar(times: Record<string, number> | null) {
    if (!times) {
      return `
        n/a
      `;
    }

    let start = 0;
    const stageBars = this.PERF_STAGES.map(([stage, color]) => {
      const bar = `<div style="position: absolute; top: 2px; left: ${start}%; min-width: 1px; width: ${times[stage]}%; background: ${color}; height: 12px;"></div>`;
      start += times[stage];
      return bar;
    }).join('');

    return `
      <div style="width: calc(100% - 2rem); position: relative; text-align: right;">
        ${times.total.toFixed()} ms
        <div style="position: absolute; top: 0; left: 0; width: ${times.total}%; background: #fff; height: 2px;"></div>
        ${stageBars}

        <!-- 60/30 fps markers -->
        <div style="position: absolute; top: 0; left: 16.666%; width: 1px; border-left: 1px dashed #4f9; height: 12px; padding-left: 2px; background-color: rgba(0,0,0,0.5); z-index: 2000;">60fps</div>
        <div style="position: absolute; top: 0; left: 33.333%; width: 1px; border-left: 1px dashed #ff0; height: 12px; padding-left: 2px; background-color: #000; z-index: 2000;">30fps</div>
      </div>
    `;
  }

  _lastAr: undefined;
  updateTestResults(testResults: AardTestResults, timers: { pauseUntil: number }, forceChartUpdate = false) {
    this.updatePerformanceResults(forceChartUpdate || !(this.aard as any).video?.paused);

    if (testResults.aspectRatioUpdated && this.pauseOnArCheck) {
      (this.aard as any).video.pause();
      this.aard.stop();
      forceChartUpdate = true;
    }

    this.debugResults.updateStatus(testResults, timers);
    if (forceChartUpdate || !(this.aard as any).video?.paused) {
      this.debugResults.updateChart();
      this.debugResults.updateAr(testResults, timers?.pauseUntil > Date.now());
    }

    this.debugResults.buildRatioStabilityTable(testResults, ((this.aard as any).settings as Settings).active.aard);

    this.debugResults.buildSSRStabilityTable(
      testResults.subtitleScan.regions,

      // velik bralni kotiček:
      ((this.aard as any).settings as Settings).active.aard.subtitles.stability
    )
  }

  private setOverlayVisibility() {
    this.getElement('uw-aard-debug-ui_body').style.display = this.uiVisibility.detectionDetails ? 'flex' : 'none';
    this.getElement('uw-aard-debug_hide-detection-details').style.display = this.uiVisibility.detectionDetails ? '' : 'none';
    this.getElement('uw-aard-debug_show-detection-details').style.display = this.uiVisibility.detectionDetails ? 'none' : '';
  }
}

