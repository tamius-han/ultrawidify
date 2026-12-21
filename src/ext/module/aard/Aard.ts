import AspectRatioType from '@src/common/enums/AspectRatioType.enum';
import { ArVariant } from '@src/common/interfaces/ArInterface';
import EventBus from '../EventBus';
import Settings from '../settings/Settings';
import { SiteSettings } from '../settings/SiteSettings';
import VideoData from '../video-data/VideoData';
import { AardDebugUi } from './debug/AardDebugUi';
import { AardTimer } from './AardTimers';
import { VideoPlaybackState } from './enums/video-playback-state.enum';
import { FallbackCanvas } from './gl/FallbackCanvas';
import { GlCanvas } from './gl/GlCanvas';
import { GlDebugCanvas, GlDebugType } from './gl/GlDebugCanvas';
import { AardCanvasStore } from './interfaces/aard-canvas-store.interface';
import { AardDetectionSample, generateSampleArray, resetSamples } from './interfaces/aard-detection-sample.interface';
import { AardStatus, initAardStatus } from './interfaces/aard-status.interface';
import { AardTestResult_SubtitleRegion, AardTestResults, initAardTestResults, resetAardTestResults, resetGuardLine, resetSubtitleScanResults } from './interfaces/aard-test-results.interface';
import { AardTimers, initAardTimers } from './interfaces/aard-timers.interface';
import { ComponentLogger } from '../logging/ComponentLogger';
import { AardPollingOptions } from './enums/aard-polling-options.enum';
import { AardSubtitleCropMode } from './enums/aard-subtitle-crop-mode.enum';
import { LetterboxOrientation } from './enums/letterbox-orientation.enum';
import { AardUncertainReason } from './enums/aard-letterbox-uncertain-reason.enum';
import { equalish } from '@src/common/utils/comparators';
import { ArConfirmationStrategy } from '@src/common/enums/ArConfirmationStrategy.enum';
import { AardMem, clearImageCertaintyCache, clearSubtitleScanPhaseBuffers, initAardMem } from '@src/ext/module/aard/interfaces/aard-mem.interface.ts';
import { AardSubtitlePhase } from '@src/ext/module/aard/enums/aard-subtitle-phase.enum';


/**
 *           /\
 *          //\\         Automatic
 *         //  \\         Aspect
 *        //    \\         Ratio
 *               \\         Detector
 *      //XXXX    \\
 *     //          \\    (Totes not a Witcher reference)
 *    //            \\       (Witcher 2 best Witcher)
 *   //XXXXXXXXXXXXXX\\
 *
 */

const PIXEL_SIZE = 4;
let ROW_SIZE = -1;

export class Aard {
  //#region configuration parameters
  private logger: ComponentLogger;
  private videoData: VideoData;
  private settings: Settings;
  private siteSettings: SiteSettings;
  private eventBus: EventBus;
  private arid: string;
  private arVariant?: ArVariant;

  private eventBusCommands = {
    'uw-environment-change': {
      function: (newEnvironment: ExtensionEnvironment) => {
        // This event also fires on every player resize. Restarting a running Aard resets the resizer's
        // last aspect ratio to the file's ratio, which briefly un-crops the video.
        if (this.status.aardActive) {
          return;
        }
        this.startCheck();
      }
    },
    'aard-enable-debug': {
      function: (enabled: boolean) => {
        if (enabled) {
          this.showDebugCanvas();
        } else {
          this.hideDebugCanvas();
        }
      }
    },
    'url-changed': {
      function: () => {
        this.clearAutoDisabled();
      }
    }
    //   'get-aard-timing': {
    //     function: () => this.handlePerformanceDataRequest()
      // }
  };
  //#endregion

  private video: HTMLVideoElement;

  private animationFrame?: number;
  private mainRunning = false;
  private videoFrameCallback?: number;

  //#region internal state
  public status: AardStatus = initAardStatus();
  private timers: AardTimers = initAardTimers();
  private inFallback: boolean = false;
  private fallbackReason: any;
  private canvasStore: AardCanvasStore;
  private testResults: AardTestResults;
  private verticalTestResults: AardTestResults;
  private mem: AardMem;
  private canvasSamples: AardDetectionSample;


  private destroyed: boolean = false;

  private debugConfig: any = {};
  private timer: AardTimer;
  //#endregion

  //#region getters
  get defaultAr() {
    if (!this.video) {
      return undefined;
    }

    this.video.setAttribute('crossOrigin', 'anonymous');

    const ratio = this.video.videoWidth / this.video.videoHeight;
    if (isNaN(ratio)) {
      return undefined;
    }
    return ratio;
  }

  //#endregion getters

  //#region lifecycle
  constructor(videoData: VideoData){
    this.logger = new ComponentLogger(videoData.logAggregator, 'Aard', {});
    this.videoData = videoData;
    this.video = videoData.video;
    this.settings = videoData.settings;
    this.siteSettings = videoData.siteSettings;
    this.eventBus = videoData.eventBus;

    this.eventBus.subscribeMulti(this.eventBusCommands, this);

    this.arid = (Math.random()*100).toFixed();

    // we can tick manually, for debugging
    this.logger.log('ctor', `creating new ArDetector. arid: ${this.arid}`);

    this.timer = new AardTimer();
    this.init();
  }

  /**
   * Initializes Aard with default values and starts autodetection loop.
   * This method should only ever be called from constructor.
   */
  private init() {
    this.canvasStore = {
      main: this.createCanvas('main-gl')
    };

    this.canvasSamples = {
      top: generateSampleArray(
        this.settings.active.aard.sampling.staticCols,
        this.settings.active.aard.canvasDimensions.sampleCanvas.width
      ),
      bottom: generateSampleArray(
        this.settings.active.aard.sampling.staticCols,
        this.settings.active.aard.canvasDimensions.sampleCanvas.width
      ),
      left: generateSampleArray(
        this.settings.active.aard.sampling.staticCols,
        this.settings.active.aard.canvasDimensions.sampleCanvas.height
      ),
      right: generateSampleArray(
        this.settings.active.aard.sampling.staticCols,
        this.settings.active.aard.canvasDimensions.sampleCanvas.height
      )
    };


    // try {
    //   this.showDebugCanvas();
    // } catch (e) {
    //   console.error('FALIED TO CREATE DEBUGG CANVAS', e);
    // }

    try {
      if (this.settings.active.ui.dev?.aardDebugOverlay?.showOnStartup) {
        this.showDebugCanvas();
      }
    } catch (e) {
      console.error(`[uw::aard] failed to create debug UI:`, e);
    }

    this.startCheck();
  }

  private createCanvas(canvasId: string, canvasType?: 'webgl' | 'legacy') {
    ROW_SIZE = this.settings.active.aard.canvasDimensions.sampleCanvas.width * PIXEL_SIZE;

    if (canvasType) {
      if (canvasType === this.settings.active.aard.aardType || this.settings.active.aard.aardType === 'auto') {
        if (canvasType === 'webgl') {
          return new GlCanvas({...this.settings.active.aard.canvasDimensions.sampleCanvas, id: 'main-gl'});
        } else if (canvasType === 'legacy') {
          return new FallbackCanvas({...this.settings.active.aard.canvasDimensions.sampleCanvas, id: 'main-legacy'});
        } else {
          // TODO: throw error
        }
      } else {
        // TODO: throw error
      }

    }

    if (['auto', 'webgl'].includes(this.settings.active.aard.aardType)) {
      try {
        return new GlCanvas({...this.settings.active.aard.canvasDimensions.sampleCanvas, id: 'main-gl'});
      } catch (e) {
        if (this.settings.active.aard.aardType !== 'webgl') {
          return new FallbackCanvas({...this.settings.active.aard.canvasDimensions.sampleCanvas, id: 'main-legacy'});
        }
        this.logger.error('createCanvas', 'could not create webgl canvas:', e);
        this.eventBus.send('uw-config-broadcast', {type: 'aard-error', aardErrors: {webglError: true}});
        throw e;
      }
    } else if (this.settings.active.aard.aardType === 'legacy') {
      return new FallbackCanvas({...this.settings.active.aard.canvasDimensions.sampleCanvas, id: 'main-legacy'});
    } else {
      this.logger.error('createCanvas', 'invalid value in settings.arDetect.aardType:', this.settings.active.aard.aardType);
      this.eventBus.send('uw-config-broadcast', {type: 'aard-error', aardErrors: {invalidSettings: true}});
      throw 'AARD_INVALID_SETTINGS';
    }
  }

  /**
   * Creates and shows debug canvas
   * @param canvasId
   */
  private showDebugCanvas() {
    if (!this.canvasStore.debug) {
      this.canvasStore.debug = new GlDebugCanvas({...this.settings.active.aard.canvasDimensions.sampleCanvas, id: 'uw-debug-gl'});
    }
    this.canvasStore.debug.enableFx();
    if (!this.debugConfig.debugUi) {
      this.debugConfig.debugUi = new AardDebugUi(this, this.video);
      this.debugConfig.debugUi.initContainer();
      this.debugConfig.debugUi.attachCanvases(this.canvasStore.main.canvas, this.canvasStore.debug.canvas);

      // if we don't draw a dummy frame from _real_ sources, we can't update buffer later
      this.canvasStore.debug.drawVideoFrame(this.canvasStore.main.canvas);
    }
  }

  public hideDebugCanvas() {
    if (this.debugConfig.debugUi) {
      this.debugConfig?.debugUi.destroyContainer();
      this.debugConfig.debugUi = undefined;
    }
  }

  public async closeAndDisableDebugOverlay() {
    const config = this.settings.active.ui.dev.aardDebugOverlay;
    const previous = config.showOnStartup;
    config.showOnStartup = false;
    try {
      await this.settings.saveWithoutReload();
    } catch (error) {
      config.showOnStartup = previous;
      throw error;
    }
    this.hideDebugCanvas();
  }
  //#endregion

  /**
   * Checks whether autodetection can run
   */
  startCheck(arVariant?: ArVariant, force: boolean = false) {
    this.arVariant = arVariant ?? this.videoData.resizer?.lastAr?.variant;

    // unless explicitly requested, only run when current crop is automatic
    const currentCropType = this.videoData.resizer?.lastAr?.type;
    if (
      !force
      && currentCropType !== AspectRatioType.Automatic
      && currentCropType !== AspectRatioType.AutomaticUpdate
    ) {
      this.stop();
      return;
    }

    if (!this.videoData.player) {
      // console.warn('Player not detected!');
      // console.log('--- video data: ---\n', this.videoData);
      return;
    }
    if (this.siteSettings.canRunAard(this.videoData.player.environment)) {
      this.start();
    } else {
      this.stop();
    }
  }

  /**
   * Clears autoDisable flag
   */
  clearAutoDisabled() {
    this.status.autoDisabled = false;
    this.timers.autoDisableAt = undefined;
  }

  /**
   * Starts autodetection loop.
   */
  start() {
    if (this.destroyed) {
      return;
    }
    this.clearAutoDisabled();
    if (!this.videoData) {
      this.logger.warn('videoData is undefined.');
      return;
    }
    if (!this.videoData.resizer) {
      this.logger.warn('videoData.resizer is undefined. This is a problem.', this.videoData);
      console.error('Cannot proceed without videoData.resizer.', this.videoData);
      return;
    }
    if (this.videoData.resizer.lastAr.type === AspectRatioType.AutomaticUpdate) {
      // ensure first autodetection will run in any case
      this.videoData.resizer.lastAr = {
        type: AspectRatioType.AutomaticUpdate,
        ratio: this.defaultAr,
        variant: this.arVariant
      };
    }

    // do full reset of test samples
    this.testResults = initAardTestResults(this.settings.active.aard);
    this.verticalTestResults = initAardTestResults(this.settings.active.aard);
    this.mem = initAardMem(this.settings.active.aard);
    // applied edges describe testResults that we've just thrown away; keeping them would make
    // the first detection look like a micro correction and the crop would not be re-applied
    this.appliedEdges = undefined;
    this.pendingMicroCorrection = undefined;
    this.debugConfig.debugUi?.clearMicroPending(false);

    if (this.animationFrame !== undefined) {
      window.cancelAnimationFrame(this.animationFrame);
      this.animationFrame = undefined;
    }
    if (this.videoFrameCallback !== undefined) {
      this.video.cancelVideoFrameCallback?.(this.videoFrameCallback);
      this.videoFrameCallback = undefined;
    }

    this.status.aardActive = true;

    // A paused video may not present another frame to trigger its first callback.
    if (this.getVideoPlaybackState() !== VideoPlaybackState.Playing && this.canTriggerFrameCheck(true)) {
      this.runFrameCheck();
    }
    this.scheduleNextFrameCheck();

    // set auto-disable timer if detection timeout is set
    if (this.settings.active.aard.autoDisable.ifNotChanged) {
      this.timers.autoDisableAt = Date.now() + this.settings.active.aard.autoDisable.ifNotChangedTimeout;
    }
  }

  /**
   * Runs autodetection ONCE.
   * If autodetection loop is running, this will also stop autodetection loop.
   */
  async step(options?: {noCache?: boolean}) {
    if (this.destroyed) {
      return;
    }
    this.stop();

    if (options?.noCache) {
      this.testResults = initAardTestResults(this.settings.active.aard);
      this.verticalTestResults = initAardTestResults(this.settings.active.aard);
      this.mem = initAardMem(this.settings.active.aard);
      this.appliedEdges = undefined;
      this.pendingMicroCorrection = undefined;
      this.debugConfig.debugUi?.clearMicroPending(false);
    }

    await this.main(true);

    // this only ever prints to console when when user is actively using debug
    // functionalities of this addon
    console.info(
      '————————— aard step completed —————————\n\ntest results:\n',
      this.testResults, '\n\ntimers:',
      this.timers
    );
  }

  /**
   * Stops autodetection.
   */
  stop() {
    this.status.aardActive = false;

    if (this.animationFrame !== undefined) {
      window.cancelAnimationFrame(this.animationFrame);
      this.animationFrame = undefined;
    }
    if (this.videoFrameCallback !== undefined) {
      this.video.cancelVideoFrameCallback?.(this.videoFrameCallback);
      this.videoFrameCallback = undefined;
    }
  }

  destroy() {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;

    this.stop();

    // VideoData.destroy() unsubscribes its own commands only. Ours were subscribed with
    // Aard as the source, so we need to remove them ourselves.
    this.eventBus.unsubscribeAll(this);

    try {
      this.hideDebugCanvas();
    } catch (e) {
      this.logger.warn('destroy', 'failed to remove debug UI:', e);
    }

    for (const canvas of [this.canvasStore?.main, this.canvasStore?.debug]) {
      try {
        canvas?.destroy();
      } catch (e) {
        this.logger.warn('destroy', 'failed to destroy canvas:', e);
      }
    }
  }


  //#region animationFrame, scheduling, and other shit
  /**
   * Checks whether conditions for granting a frame check are fulfilled
   * @returns
   */
  private canTriggerFrameCheck(isNewVideoFrame = false) {
    // if video was paused & we know that we already checked that frame,
    // we will not check it again.
    const videoState = this.getVideoPlaybackState();
    const polling = this.settings.active.aard.polling;
    const now = Date.now();

    if (videoState !== VideoPlaybackState.Playing) {
      if (this.status.lastVideoStatus === videoState && !isNewVideoFrame) {
        return false;
      }
    }
    if (this.status.autoDisabled) {
      return false;
    }
    if (this.timers.autoDisableAt < now) {
      this.status.autoDisabled = true;
      return false;
    }
    this.status.lastVideoStatus = videoState;

    const tabVisible = document.visibilityState === 'visible';
    if (!tabVisible && polling.runInBackgroundTabs === AardPollingOptions.No) {
      return false;
    }
    if (this.videoData.player.isTooSmall && polling.runOnSmallVideos === AardPollingOptions.No) {
      return false;
    }

    const isActive = (tabVisible || polling.runInBackgroundTabs !== AardPollingOptions.Reduced)
       && (!this.videoData.player.isTooSmall || polling.runOnSmallVideos !== AardPollingOptions.Reduced);
    const nextCheck = isActive ? this.timers.nextFrameCheckTime : this.timers.reducedPollingNextCheckTime;

    if (now < nextCheck) {
      return false;
    }

    this.timers.nextFrameCheckTime = now + this.settings.active.aard.timers.playing;
    this.timers.reducedPollingNextCheckTime = now + this.settings.active.aard.timers.playingReduced;
    return true;
  }

  /**
   * Bootstraps the main loop.
   *
   * Honestly this doesn't need description, but I want to put some green
   * between two adjacent functions.
   */
  private onAnimationFrame(ts: DOMHighResTimeStamp) {
    // this frame is now running, so its id is no longer cancellable/meaningful.
    this.animationFrame = undefined;

    if (!this.status.aardActive) {
      return;
    }

    if (this.canTriggerFrameCheck()) {
      this.runFrameCheck();
    }

    if (this.status.aardActive && this.animationFrame === undefined) {
      this.scheduleNextFrameCheck();
    }
  }

  private onVideoFrame() {
    this.videoFrameCallback = undefined;

    if (!this.status.aardActive) {
      return;
    }

    if (this.canTriggerFrameCheck(true)) {
      this.runFrameCheck();
    }

    this.scheduleNextFrameCheck();
  }

  private scheduleNextFrameCheck() {
    if (!this.status.aardActive) {
      return;
    }

    if (typeof this.video.requestVideoFrameCallback === 'function') {
      this.videoFrameCallback = this.video.requestVideoFrameCallback(() => this.onVideoFrame());
    } else {
      this.animationFrame = window.requestAnimationFrame((ts: DOMHighResTimeStamp) => this.onAnimationFrame(ts));
    }
  }

  private runFrameCheck() {
    if (this.mainRunning) {
      return;
    }
    resetAardTestResults(this.testResults);
    resetSamples(this.canvasSamples);
    resetSubtitleScanResults(this.testResults);
    this.main();
  }
  //#endregion

  private updateStabilityData() {
    if (this.testResults.letterboxOrientation === LetterboxOrientation.NotLetterbox) {
      this.testResults.detectedAr = this.defaultAr!;
    } else if (this.testResults.letterboxOrientation === LetterboxOrientation.Windowbox) {
      this.testResults.detectedAr = 0;
    } else {
      this.testResults.detectedAr = this.getAr();

      if (! Number.isFinite(this.testResults.detectedAr)) {
        this.testResults.detectedAr = 0;
        this.testResults.aspectRatioUncertain = true;
      }
    }

    if (this.testResults.detectedAr > this.settings.active.aard.limits.maxAr || this.testResults.detectedAr < this.settings.active.aard.limits.minAr) {
      this.testResults.aspectRatioUncertain = true;
      this.testResults.aspectRatioUncertainReason = AardUncertainReason.AspectRatioTooWide;
    }

    const lastAr = this.testResults.stability.ratios[this.testResults.stability.ratioIndex];
    this.testResults.stability.ratioIndex = (this.testResults.stability.ratioIndex + 1) % this.testResults.stability.ratios.length;
    this.testResults.stability.ratios[this.testResults.stability.ratioIndex] = this.testResults.detectedAr;
  }

  /**
   * Main loop for scanning aspect ratio changes
   */
  private async main(forceChartUpdate = false) {
    if (this.mainRunning) {
      return;
    }
    this.mainRunning = true;
    const arConf =  this.settings.active.aard;
    const previousOffset = this.testResults.letterboxOffset;
    const previousOrientation = this.testResults.lastValidLetterboxOrientation;

    try {
      this.timer.next();

      let imageData: Uint8Array | undefined;
      let scanOrientation: LetterboxOrientation.Letterbox | LetterboxOrientation.Pillarbox | undefined;
      this.timer.current.start = performance.now();

      // We abuse a do-while loop to eat our cake (get early returns)
      // and have it, too (if we return early, we still execute code
      // at the end of this function)
      scanFrame:
      {
        imageData = await new Promise<Uint8Array | undefined>(
          resolve => {
            try {
              this.canvasStore.main.drawVideoFrame(this.video);
              this.timer.current.draw = performance.now() - this.timer.current.start;
              resolve(this.canvasStore.main.getImageData());
            } catch (e: any) {
              this.logger.error('onAnimationFrame', 'Error while drawing video frame:', e);
              const isCors = e.name === 'SecurityError';

              if (isCors) {
                this.eventBus.send('uw-config-broadcast', {type: 'aard-error', aardErrors: {cors: true}});
                this.stop();
              }

              if (this.canvasStore.main instanceof FallbackCanvas) {
                if (this.inFallback) {
                  this.eventBus.send('uw-config-broadcast', {type: 'aard-error', aardErrors: this.fallbackReason});
                  this.stop();
                } else {
                  this.eventBus.send('uw-config-broadcast', {type: 'aard-error', aardErrors: {fallbackCanvasError: true}});
                  this.stop();
                }
              } else {
                this.fallbackReason = isCors ? {cors: true} : {webglError: true};
                if (arConf.aardType === 'auto') {
                  this.canvasStore.main.destroy();
                  this.canvasStore.main = this.createCanvas('main-gl', 'legacy');
                }
                this.inFallback = true;

                if (arConf.aardType !== 'auto') {
                  if (!isCors) {
                    this.eventBus.send('uw-config-broadcast', {type: 'aard-error', aardErrors: this.fallbackReason});
                  }
                  this.stop();
                }
              }
              resolve(undefined);
            }
          }
        );
        this.timer.current.getImage = performance.now() - this.timer.current.start;

        // exit early if error
        if (!imageData) {
          return;
        }

        // Update AR cache:
        //     * file AR
        //     * canvas AR
        //     * canvas AR stretch
        //     * compensated width (px)
        this.updateArCache();

        // STEP 1:
        // Test if corners are black. If they're not, we can immediately quit the loop.
        // For performances of measurements, checking orientation of letterbox is part of fastBlackLevel
        orientationCheck:
        {
          this.getBlackLevelFast(
            imageData, 3, 1,
            arConf.canvasDimensions.sampleCanvas.width,
            arConf.canvasDimensions.sampleCanvas.height
          );

          if (this.testResults.letterboxOrientation === LetterboxOrientation.NotLetterbox) {
            this.testResults.flags.noLetterbox = true;
            break orientationCheck;
          }

          this.letterboxOrientationScan(
            imageData,
            arConf.canvasDimensions.sampleCanvas.width,
            arConf.canvasDimensions.sampleCanvas.height
          );
        }

        // if we detect no letterbox, we don't test anything — instead, we immediately reset
        if (this.testResults.letterboxOrientation === LetterboxOrientation.NotLetterbox) {
          // TODO: reset aspect ratio to "AR not applied"
          this.testResults.lastStage = 1;
          this.testResults.letterboxSize = 0;
          this.testResults.letterboxOffset = 0;
          resetGuardLine(this.testResults);

          this.testResults.flags.noLetterbox = true;


          break scanFrame;
        }

        // If we detect both letterbox and pillarbox, we set the flag but continue scanning.
        // Windowboxed content could still contain content that invalidates currently detected aspect ratio.
        if (this.testResults.letterboxOrientation === LetterboxOrientation.Windowbox) {
          this.testResults.flags.doubleLetterbox = true;
        }

        // "subtitle scan" runs. When winddowboxed, we run subtitle scan according to the last detected
        // non-windowboxed pillarbox orientation
        const orientation = this.testResults.letterboxOrientation !== LetterboxOrientation.Windowbox ?
            this.testResults.letterboxOrientation
            : this.testResults.activeLetterbox.orientation;

        if (orientation === LetterboxOrientation.Letterbox) {
          scanOrientation = orientation;
          this.analyzeImage(
            imageData,
            arConf.canvasDimensions.sampleCanvas.width,
            arConf.canvasDimensions.sampleCanvas.height,
            orientation,
          );
        }

        if (orientation === LetterboxOrientation.Pillarbox) {
          scanOrientation = orientation;
          this.analyzeImage(
            imageData,
            arConf.canvasDimensions.sampleCanvas.height,
            arConf.canvasDimensions.sampleCanvas.width,
            orientation,
          );
        }
      }

      // Note that subtitle check should reset aspect ratio outright, regardless of what other tests revealed.
      // Also note that subtitle check should run on newest aspect ratio data, rather than lag one frame behind
      // But implementation details are something for future Tam to figure out

      // If forceFullRecheck is set, then 'not letterbox' should always force-reset the aspect ratio
      // (as aspect ratio may have been set manually while autodetection was off)

      // If debugging is enable,
      this.canvasStore.debug?.drawBuffer(imageData, this.testResults.subtitleScan.regions, this.testResults.stability, scanOrientation);

      // detected is saved regardless of whether it is applied or not, as it is there mostly
      // for debug purposes. We also update stability buffers.
      const lastAr = this.testResults.stability.ratios[this.testResults.stability.ratioIndex];
      this.updateStabilityData(); // <—— detected AR is set here
      const finalAr = this.testResults.detectedAr; // <—— and here we copy it into a convenient variable

      processUpdate:
      {
        // reset to default if no letterbox
        if (this.testResults.letterboxOrientation === LetterboxOrientation.NotLetterbox) {
          // console.warn('DETECTED NOT LETTERBOX! (resetting)')
          this.updateAspectRatio(this.defaultAr!, {forceReset: true});

          this.testResults.flags.noLetterbox = true;
          clearTimeout(this.testResults.stability.timeDuration);

          break processUpdate;
        }

        // when subtitles are uncertain, but not outright missing, we assume last value
        const subtitleEdges = this.testResults.flags.subtitlesConfirmed || this.testResults.flags.subtitlesUncertain
          ? this.testResults.subtitleScan.lastConfirmed
          : undefined;

        // We check for subtitles before we check for windowboxing, because subtitle invalidations happen
        // if we detected subtitles and settings call for AR reset when subtitles are
        // active, process that.
        if (
          subtitleEdges
          && arConf.subtitles.subtitleCropMode !== AardSubtitleCropMode.IgnoreSubtitles
          && (
            // Just because we detect subtitles in letterbox, that doesn't mean subtitles are in the currently cropped area.
            (
              subtitleEdges.top !== -1
              && subtitleEdges.top < this.testResults.stability.lastAppliedFrontOffset - 2
            )
            || subtitleEdges.bottom > this.testResults.stability.lastAppliedBackOffset + 2
          )
        ) {
          // If subtitles are detected and the crop mode requires resetting the AR, we apply the default AR with the FitVideo variant.
          if (arConf.subtitles.subtitleCropMode === AardSubtitleCropMode.ResetAR) {
            this.updateAspectRatio(this.defaultAr!, {forceReset: true, arVariant: ArVariant.FitVideo});
            this.timers.pauseUntil = Date.now() + arConf.subtitles.resumeAfter;
          } else if (arConf.subtitles.subtitleCropMode === AardSubtitleCropMode.ResetAndDisable) {
            this.updateAspectRatio(this.defaultAr!, {forceReset: true, arVariant: ArVariant.FitVideo});
            this.status.autoDisabled = true;
          }

          clearTimeout(this.testResults.stability.timeDuration);
          // we don't break here, because we want to determine current aspect ratio even after resetting due to subtitles.
          // break processUpdate;
        }

        /**
         * We need to re-check for confirmed subtitles here. Crop is designed to only reset when subtitles are detected
         * in the area that's being cropped away. When crop is reset, subtitles are no longer inside the cropped area,
         * and thus the timer doesn't get extended. So we open ourselves at the possibility of crop incorrectly being applied
         * if the pauseUntil timer expires at the wrong moment.
         *
         * If firstImage is detected before firstSubtitle, subtitle isn't considered valid so we don't check for that.
         */
        if (this.testResults.flags.subtitlesConfirmed && arConf.subtitles.subtitleCropMode === AardSubtitleCropMode.ResetAR) {
          this.timers.pauseUntil = Date.now() + arConf.subtitles.resumeAfter;
        }

        // for windowboxing, we keep things as they are, unless scan results detect subtitles
        // or first image in an area that the previous aspect ratio would crop.
        if (this.testResults.letterboxOrientation === LetterboxOrientation.Windowbox) {

          // let's see if we require invalidations:
          if ((
              this.testResults.subtitleScan.regions.top.firstImage !== -1
              && this.testResults.subtitleScan.regions.top.firstImage < this.testResults.stability.lastAppliedFrontOffset - 4
            ) || this.testResults.subtitleScan.regions.bottom.firstImage > this.testResults.stability.lastAppliedBackOffset + 4
          ) {
            this.testResults.flags.cropInvalidated = true;
            this.testResults.activeLetterbox.consecutiveInvalidations++;

            if (this.testResults.activeLetterbox.consecutiveInvalidations > arConf.stability.arSampleCount) {
              this.testResults.activeLetterbox.consecutiveInvalidations = 0;

              this.updateAspectRatio(this.defaultAr!, {forceReset: true});
            }
          }

          this.testResults.flags.doubleLetterbox = true;
          clearTimeout(this.testResults.stability.timeDuration);

          break processUpdate;
        }

        // if detection is uncertain, we don't do anything
        if (this.testResults.aspectRatioUncertain) {
          this.testResults.flags.cropMaintaining = true;

          break processUpdate;
        }

        // TODO: emit debug values if debugging is enabled
        this.testResults.isFinished = true;

        this.testResults.guardLine.front = this.testResults.aspectRatioCheck.frontCandidate;
        this.testResults.guardLine.back = this.testResults.aspectRatioCheck.backCandidate;

        // TODO: set flag if subtitles are far enough from edge to avoid getting cropped
        if (finalAr > 0) {

          if (arConf.stability.confirmationStrategy !== ArConfirmationStrategy.NoConfirming) {
            const ratioTolerance = finalAr * arConf.stability.arTolerance;

            // time duration is a special case that doesn't work with stable delta.
            // we also don't care about whether last AR exists or not for this strategy
            if (arConf.stability.confirmationStrategy === ArConfirmationStrategy.TimeDuration) {

              // Restart confirmation when the detected ratio or content position changes.
              if (
                (!equalish(finalAr, lastAr, ratioTolerance)
                  || this.testResults.letterboxOffset !== previousOffset
                  || this.testResults.letterboxOrientation !== previousOrientation)
                && this.validateOffsetChange()
              ) {
                clearTimeout(this.testResults.stability.timeDuration);

                this.testResults.stability.timeDuration = setTimeout(
                  () => {
                    this.testResults.flags.arStable = true;
                    this.updateAspectRatio(finalAr);

                    if (this.canvasStore.debug) {
                      // this.canvasStore.debug.drawBuffer(imageData);
                      this.timer.getAverage();
                      this.debugConfig?.debugUi?.updateTestResults(this.testResults, this.timers);
                    }
                  },
                  arConf.stability.arConfirmationTime
                );
              }

              break processUpdate;
            }

            let stable = true;
            if (arConf.stability.confirmationStrategy === ArConfirmationStrategy.ConsecutiveScans) {
              for (let i = 1; i < this.testResults.stability.ratios.length; i++) {
                if (
                  !equalish(
                    this.testResults.stability.ratios[i],
                    this.testResults.stability.ratios[0],
                    ratioTolerance
                  )
                ) {
                  stable = false;
                }
              }

                    this.testResults.flags.arStable = false;

              this.testResults.flags.arStable = stable;
              this.testResults.flags.arUnstable = !stable;
            }
          }

          if (!this.validateOffsetChange()) {
            this.testResults.flags.arStable = false;
            this.testResults.flags.arUnstable = true;
            break processUpdate;
          }


          this.testResults.flags.arStable = true;
          this.testResults.flags.arUnstable = false;
          this.updateAspectRatio(finalAr);
        } else {
          this.testResults.aspectRatioUncertain = true;
        }
      }

      // if crop was not invalidated, we reset the count
      if (!this.testResults.flags.cropInvalidated) {
        this.testResults.activeLetterbox.consecutiveInvalidations = 0;
      }

      if (this.canvasStore.debug) {
        // this.canvasStore.debug.drawBuffer(imageData);
        this.timer.getAverage();
        this.debugConfig?.debugUi?.updateTestResults(this.testResults, this.timers, forceChartUpdate);
      }
    } catch (e) {
      console.warn('[Ultrawidify] Aspect ratio autodetection crashed for some reason.\n\nsome reason:', e);
      this.videoData.resizer?.setAr({type: AspectRatioType.AutomaticUpdate, ratio: this.defaultAr, variant: this.arVariant});
    } finally {
      this.mainRunning = false;
    }
  }

  private getVideoPlaybackState(): VideoPlaybackState {
    try {
      if (this.video.ended) {
        return VideoPlaybackState.Ended;
      } else if (this.video.paused) {
        return VideoPlaybackState.Paused;
      } else if (this.video.error) {
        return VideoPlaybackState.Error;
      } else {
        return VideoPlaybackState.Playing;
      }
    } catch (e) {
      this.logger.warn('getVideoPlaybackState]', `There was an error while determining video playback state.`, e);
      return VideoPlaybackState.Error;
    }
  }


  //#region buffer tests
  /**
   * Get black level of a given frame. We sample black level on very few
   * positions — just the corners of the frame. If letterboxing or pillarboxing
   * exists, then pixels in the corners of the frame should be the blackest
   * it gets.
   *
   * Sampling pattern are four lines, each shooting from its respective corner.
   * Value of 'sample' parameter determines how many pixels along this line we
   * are going to sample. Offset means how many pixels of those four lines we
   * are going to skip before we start sampling.
   *
   *    x→ 0 1 ...                 ... x-1
   *  y↓ × ------------... ...------------ ×
   *   0 | 1                             1 |
   *   1 |   2                         2   |
   *   : |     .                     .     :
   *     :       .                 .
   *
   *     :       .                 .       :
   *     |     .                     .     |
   *     |   2                         2   |
   * h-1 | 1                             1 |
   *     × ------------... ...------------ ×
   *
   *
   *                              IMPORTANT NOTES
   *  <> imageData is one-dimensional array, so we need to account for that.
   *  <> blackLevel is the darkest brightest subpixel detected
   *  <> If image has no crop, then this function WILL NOT get the true black level.
   *     In that case, we don't get an accurate black level, but we know straight
   *     away that the image is uncropped. If image is uncropped, we can skip other,
   *     more expensive tests.
   *
   * @param imageData array of pixels (4 bytes/fields per pixel)
   * @param samples number of samples per corner
   * @param width width of the frame
   * @param height height of the frame
   */
  private getBlackLevelFast(imageData: Uint8Array, samples: number, offset: number, width: number, height: number) {
    // there's 4 points for each sample, and 3 components for each of the sampling points.
    const pixelValues = new Array<number>(samples * 12);
    let pvi = 0;

    /**
     * We should ensure we are accessing pixels in ordered manner in order to
     * take advantage of data locality.
     */
    const end = offset + samples;
    for (let i = offset; i < end; i++) {
      const px_r = (i * ROW_SIZE) + (i * PIXEL_SIZE);    // red component starts here
      pixelValues[pvi++] = imageData[px_r];
      pixelValues[pvi++] = imageData[px_r + 1];
      pixelValues[pvi++] = imageData[px_r + 2];
      imageData[px_r + 3] = GlDebugType.BlackLevelSample;

      const endpx_r = px_r + ROW_SIZE - (i * PIXEL_SIZE * 2) - PIXEL_SIZE;  // - twice the offset to mirror the diagonal
      pixelValues[pvi++] = imageData[endpx_r];
      pixelValues[pvi++] = imageData[endpx_r + 1];
      pixelValues[pvi++] = imageData[endpx_r + 2];
      imageData[endpx_r + 3] = GlDebugType.BlackLevelSample;
    }

    // now let's populate the bottom two corners
    for (let i = end; i --> offset;) {
      const row = height - i - 1;  // since first row is 0, last row is height - 1

      const px_r = (row * ROW_SIZE) + (i * PIXEL_SIZE);
      pixelValues[pvi++] = imageData[px_r];
      pixelValues[pvi++] = imageData[px_r + 1];
      pixelValues[pvi++] = imageData[px_r + 2];
      imageData[px_r + 3] = GlDebugType.BlackLevelSample;

      const endpx_r = px_r + (ROW_SIZE) - (i * PIXEL_SIZE * 2) - PIXEL_SIZE;  // - twice the offset to mirror the diagonal
      pixelValues[pvi++] = imageData[endpx_r];
      pixelValues[pvi++] = imageData[endpx_r + 1];
      pixelValues[pvi++] = imageData[endpx_r + 2];
      imageData[endpx_r + 3] = GlDebugType.BlackLevelSample;
    }

    let min = 255;
    let avg = 0;
    let p = 0;

    for (let i = 0; i < pixelValues.length; i++) {
      p = pixelValues[i];
      i++;

      if (p < pixelValues[i]) {
        p = pixelValues[i];
      }
      i++;

      if (p < pixelValues[i]) {
        p = pixelValues[i];
      }

      avg += p;
      if (p < min) {
        min = p;
      }
    }

    // While there's 4 bytes / 3 values per pixel, a
    // avg only contains highest subpixel ... so we really
    // only take one sample per pixel instead of 3/4
    avg = avg / samples;

    if (avg > this.testResults.blackThreshold) {
      this.testResults.letterboxOrientation = LetterboxOrientation.NotLetterbox;
    }

    // only update black level if not letterbox.
    // NOTE: but maybe we could, if blackLevel can only get lower than
    // the default value.
    if (this.testResults.letterboxOrientation === LetterboxOrientation.NotLetterbox) {
      this.testResults.aspectRatioUncertain = false;
    }

    if (min < this.settings.active.aard.blackLevels.defaultBlack) {
      this.testResults.blackLevel = min;
      this.testResults.blackThreshold = min + this.settings.active.aard.blackLevels.blackTolerance;

      /**
       * If black level is higher than some minimum, we should probably use a bit more
       * loose limits when we try to detect the black bars, especially since videos where
       * black isn't actually black usually have pretty shitty quality.
       *
       * "limited" and "full" scale come from Full RGB/Limited RGB, which is a distinction
       * that I suspect is at least partially to blame for the washed out blacks.
       */
      const levels = min < this.settings.active.aard.levels.levelThreshold ? this.settings.active.aard.levels.fullScale : this.settings.active.aard.levels.limitedScale;

      this.testResults.levels.blackLevel = min;
      this.testResults.levels.weakImage = min + levels.weakImage;
      this.testResults.levels.image = min + levels.image;
      this.testResults.levels.subtitleLow = min + levels.subtitleLow;
      this.testResults.levels.subtitleHigh = min + levels.subtitleHigh;
    }
  }

  /**
   * Checks orientation of black bars.
   * @param imageData
   * @param width
   * @param height
   */
  private letterboxOrientationScan(imageData: Uint8Array, width: number, height: number) {
    const lastPixelOffset = ROW_SIZE - PIXEL_SIZE;
    const imageSize = ROW_SIZE * height;

    const xLimit = this.settings.active.aard.letterboxOrientationScan.letterboxLimit;
    const yLimit = this.settings.active.aard.letterboxOrientationScan.pillarboxLimit;

    let letterbox = true, pillarbox = true;
    let xCount = 0, yCount = 0;

    // scan top row
    for (let i = 0; i < ROW_SIZE; i += PIXEL_SIZE) {
      if (
           imageData[i  ] > this.testResults.blackThreshold
        || imageData[i+1] > this.testResults.blackThreshold
        || imageData[i+2] > this.testResults.blackThreshold
      ) {
        imageData[i + 3] = GlDebugType.LetterboxOrientationScanImageDetection
        if (++xCount > xLimit) {
          letterbox = false;
          break;
        }
      } else {
        imageData[i+3] = GlDebugType.LetterboxOrientationScanTrace
      }
    }

    // scan sides
    for (let i = 0; i < imageSize; i += ROW_SIZE) {
      const lastPx = i + lastPixelOffset;

      // left side
      if (
           imageData[i  ] > this.testResults.blackThreshold
        || imageData[i+1] > this.testResults.blackThreshold
        || imageData[i+2] > this.testResults.blackThreshold
      ) {
        imageData[i+3] = GlDebugType.LetterboxOrientationScanImageDetection;
        if (++yCount > yLimit) {
          pillarbox = false;
          break;
        }
      } else {
        imageData[i+3] = GlDebugType.LetterboxOrientationScanTrace;
      }

      // right side
      if (
           imageData[lastPx  ] > this.testResults.blackThreshold
        || imageData[lastPx+1] > this.testResults.blackThreshold
        || imageData[lastPx+2] > this.testResults.blackThreshold
      ) {
        imageData[lastPx+3] = GlDebugType.LetterboxOrientationScanImageDetection;
        if (++yCount > yLimit) {
          pillarbox = false;
          break;
        }
      } else {
        imageData[lastPx+3] = GlDebugType.LetterboxOrientationScanTrace;
      }
    }

    // scan bottom row
    if (letterbox) {
      for (let i = ROW_SIZE * (height - 1); i < imageSize; i += PIXEL_SIZE) {
        if ( imageData[i  ] > this.testResults.blackThreshold
          || imageData[i+1] > this.testResults.blackThreshold
          || imageData[i+2] > this.testResults.blackThreshold
        ) {
          imageData[i + 3] = GlDebugType.LetterboxOrientationScanImageDetection
          if (++xCount > xLimit) {
            letterbox = false;
            break;
          }
        } else {
          imageData[i+3] = GlDebugType.LetterboxOrientationScanTrace
        }
      }
    }

    // determine result
    if (letterbox && pillarbox) {
      this.testResults.letterboxOrientation = LetterboxOrientation.Windowbox;
    } else if (letterbox) {
      this.testResults.letterboxOrientation = LetterboxOrientation.Letterbox;
      this.testResults.lastValidLetterboxOrientation = LetterboxOrientation.Letterbox;
    } else if (pillarbox) {
      this.testResults.letterboxOrientation = LetterboxOrientation.Pillarbox;
      this.testResults.lastValidLetterboxOrientation = LetterboxOrientation.Pillarbox;
    } else {
      this.testResults.letterboxOrientation = LetterboxOrientation.NotLetterbox;
    }
  }

  /**
   * Updates letterbox edge (updates imageLine and guardLine)
   * @param lineCount height of the sample frame (or width, if pillarbox)
   * @param topCandidate First line of image data on the top of  the frame
   * @param bottomCandidate First line with image data on the bottom of the frame
   * @returns
   */
  private updateLetterboxEdgeCandidates(lineCount: number, topCandidate: number, bottomCandidate: number) {
    // if new topCandidate or bottomCandidate aren't valid,
    // use existing value.
    if (topCandidate < 0) {
      topCandidate = this.testResults.aspectRatioCheck.frontCandidate;
    }
    if (bottomCandidate < 0) {
      bottomCandidate = this.testResults.aspectRatioCheck.backCandidate;
    }

    const bottomDistance = (lineCount - bottomCandidate);
    const diff = ~~((topCandidate - bottomDistance) * 0.5);
    const candidateAvg = ~~((topCandidate + bottomDistance) * 0.5);

    this.testResults.aspectRatioCheck.frontCandidate = topCandidate;
    this.testResults.aspectRatioCheck.backCandidate = bottomCandidate;

    // always updated, even if aspect ratio is clearly uncertain/unreliable.
    // (these values are seen in debug UI)
    this.testResults.letterboxSize = candidateAvg;
    this.testResults.letterboxOffset = -diff;

    if (Math.abs(diff) >  this.settings.active.aard.limits.maxLetterboxOffset) {
      this.testResults.aspectRatioUncertain = true;
      this.testResults.aspectRatioUncertainReason = AardUncertainReason.LetterboxNotCenteredEnough;
    }
  }


  /**
   * Checks whether edges are crispy enough.
   * DO NOT USE IF SUBTITLES ARE DETECTED
   * @param results
   * @returns
   */
  private validateEdges(results: AardTestResult_SubtitleRegion, lineSize: number, initialScanSpacing: number): boolean {
    // if letterbox was detected too close to the edge, we assume that scan results are valid
    //  as we can't really reliably check them
    if (
      (initialScanSpacing > 0 && results.certainty.lastCheckedRow < (initialScanSpacing * 2.5))
      || (initialScanSpacing < 0 && results.certainty.lastCheckedRow > (lineSize - (initialScanSpacing * 2.5)))
    ) {
      return true;
    }

    // compact the sparse score buffer
    let scans = 0;
    if (initialScanSpacing > 0) {
      for (let i = 0; i < results.certainty.lastCheckedRow; i++) {
        if (results.certainty.scoreBuffer[i] !== -1) {
          results.certainty.compactedScoreBuffer[scans++] = results.certainty.scoreBuffer[i];
          results.certainty.compactedScoreBuffer[scans++] = i;
        }
      }
    } else {
      for (let i = results.certainty.lastCheckedRow - 1; i >= 0; i--) {
        if (results.certainty.scoreBuffer[i] !== -1) {
          results.certainty.compactedScoreBuffer[scans++] = results.certainty.scoreBuffer[i];
          results.certainty.compactedScoreBuffer[scans++] = i;
        }
      }
    }

    // we try to find the first large outlier
    let avg = 0, lastAvg = 0;
    for (let i = 2; i < scans; i += 2) {
      lastAvg = avg;
      avg = (results.certainty.compactedScoreBuffer[i] + results.certainty.compactedScoreBuffer[i - 2]) * 0.5;

      // faster to do this, than it is to figure out whether we should use fullScale or limitedScale thresholds.
      //                                 ↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓
      if (Math.abs(avg - lastAvg) > (this.testResults.levels.weakImage - this.testResults.levels.blackLevel)) {
        if (
          (initialScanSpacing > 0 && results.certainty.compactedScoreBuffer[i + 1] - 2 > results.firstImage)
          || (initialScanSpacing < 0 && results.certainty.compactedScoreBuffer[i + 1] + 2 < results.firstImage)
        ) {
          return false;
        } else {
          return true;
        }
      }
    }

    return true;
  }

  /**
   * Last sanity check before we allow aspect ratio to change.
   * We reject all changes where one edge changed position and the other one didn't.
   * We have a small tolerance in cases where offsets changed by a pixel.
   * Changes within this tolerance are validated immediately.
   * We have a second, slightly larger tolerance for cases where offsets changed by a few pixels.
   * Changes within this tolerance validate if they pass our standard stability check
   * @returns
   */
  private validateOffsetChange() {
    this.testResults.stability.frontOffsets[this.testResults.stability.offsetIndex] = this.testResults.subtitleScan.regions.top.firstImage;
    this.testResults.stability.backOffsets[this.testResults.stability.offsetIndex] = this.testResults.subtitleScan.regions.bottom.firstImage;

    this.testResults.stability.offsetIndex = (this.testResults.stability.offsetIndex + 1) % this.testResults.stability.frontOffsets.length;


    const topEqualish = equalish(
      this.testResults.subtitleScan.regions.top.firstImage,
      this.testResults.stability.lastAppliedFrontOffset,
      3
    );
    const topEqualishStrict = equalish(
      this.testResults.subtitleScan.regions.top.firstImage,
      this.testResults.stability.lastAppliedFrontOffset,
      1
    );
    const bottomEqualish = equalish(
      this.testResults.subtitleScan.regions.bottom.firstImage,
      this.testResults.stability.lastAppliedBackOffset,
      3
    );
    const bottomEqualishStrict = equalish(
      this.testResults.subtitleScan.regions.bottom.firstImage,
      this.testResults.stability.lastAppliedBackOffset,
      1
    );

    if (
      topEqualishStrict
      && bottomEqualishStrict
    ) {
      return true;  // if AR is maintained, we let things through
    }
    if (
      !topEqualishStrict
      && !bottomEqualishStrict
    ) {
      this.testResults.stability.lastAppliedFrontOffset = this.testResults.subtitleScan.regions.top.firstImage;
      this.testResults.stability.lastAppliedBackOffset = this.testResults.subtitleScan.regions.bottom.firstImage;
      return true;
    }

    // we don't pass the strict tolerance check, but we do pass the looser tolerance check
    // time to check for stability
    if (
      (topEqualish && bottomEqualish)
      || (!topEqualish && !bottomEqualish)
    ) {
      // if this loop finishes without breaking, it means the offsets are stable.
      for (let i = 1; i < this.testResults.stability.frontOffsets.length; i++) {
        if (
          this.testResults.stability.frontOffsets[i] !== this.testResults.stability.frontOffsets[0]
          || this.testResults.stability.backOffsets[i] !== this.testResults.stability.backOffsets[0]
        ) {
          break;
        }
      }
      return true;
    }

    this.testResults.aspectRatioUncertain = true;
    this.testResults.aspectRatioUncertainReason = AardUncertainReason.OnlyOneEdgeChanged;
    return false;
  }

  /**
   * Scans for subtitles
   * @param imageData
   * @param lineWidth  number of pixels in a line
   * @param lineCount  number of lines in the image
   * @returns
   */
  private analyzeImage(
    imageData: Uint8Array,
    lineWidth: number,
    lineCount: number,
    orientation: LetterboxOrientation.Letterbox | LetterboxOrientation.Pillarbox,
  ) {
    const scanConf = this.settings.active.aard.subtitles;

    this.testResults.subtitleDetected = false;

    // SubtitleScanResult Regions
    const ssrRegions = this.testResults.subtitleScan.regions;

    // The limit describes the remaining image, not the bars removed from it.
    const maxLetterboxSize = orientation === LetterboxOrientation.Letterbox
      ? lineCount * (1 - this.mem.arCache.fileAr / this.settings.active.aard.limits.maxAr) * 0.5
      : lineCount * (1 - this.settings.active.aard.limits.minAr / this.mem.arCache.fileAr) * 0.5;
    // Include permitted off-center bars and one coarse scan step past the boundary.
    const scanDistance = Math.min(lineCount, Math.ceil(
      Math.max(0, maxLetterboxSize) + this.settings.active.aard.limits.maxLetterboxOffset + 1 + scanConf.refiningScanSpacing
    ));

    resetSubtitleScanResults(this.testResults);
    clearImageCertaintyCache(this.mem);

    // it doesn't matter whether subtitle stability checks run on the first frame,
    // which means we can increment interval frame before doing anything.
    // note that unlike the rest of test results, stability.intervalFrame is not
    // resettable.
    ssrRegions.top.stability.intervalFrame++;
    ssrRegions.bottom.stability.intervalFrame++;

    // don't let the numbers go too high. Note that intervalFrame can be set differently
    // for top and bottom regions, such that subtitle stability is being processed on
    // odd checks for top and even for bottom (or vice versa)
    if (! (ssrRegions.top.stability.intervalFrame % this.settings.active.aard.subtitles.stability.confirmationScanInterval)) {
      ssrRegions.top.stability.intervalFrame = 0;
    }
    if (! (ssrRegions.bottom.stability.intervalFrame % this.settings.active.aard.subtitles.stability.confirmationScanInterval)) {
      ssrRegions.bottom.stability.intervalFrame = 0;
    }

    this.analyzeRegionIterative({
      imageData,
      lineWidth,
      lineCount,
      startRow: 2,
      endRow: scanDistance,
      scanSpacing: scanConf.refiningScanSpacing,
      results: ssrRegions.top,
      orientation,
    });

    this.analyzeRegionIterative({
      imageData,
      lineWidth,
      lineCount,
      startRow: lineCount - 3,
      endRow: lineCount - scanDistance,
      scanSpacing: -scanConf.refiningScanSpacing,
      results: ssrRegions.bottom,
      orientation,
    });

    if (ssrRegions.top.imageUncertain || ssrRegions.bottom.imageUncertain) {
      this.testResults.aspectRatioUncertain = true;
    } else {
      this.testResults.aspectRatioUncertain = false;
    }

    // We validate edges only when in letterbox or pillarbox. With windowbox, we skip that
    // (as we can never set aspect ratio when windowboxed, only reset)
    // We do edge validations before subtitles, because uncertain aspect ratios may cause subtitle detection to
    // to detect subtitles in areas that aren't being currently cropped.
    if (this.testResults.letterboxOrientation !== LetterboxOrientation.Windowbox) {
      if (!this.testResults.aspectRatioUncertain) {
        const topValid = this.validateEdges(
          ssrRegions.top,
          lineWidth,
          scanConf.refiningScanSpacing
        );
        const bottomValid = this.validateEdges(
          ssrRegions.bottom,
          lineWidth,
          scanConf.refiningScanSpacing
        );

        if (!topValid || !bottomValid) {
          this.testResults.aspectRatioUncertain = true;
          this.testResults.aspectRatioUncertainReason = AardUncertainReason.EdgeNotValid;
        }
      }

      if (!this.testResults.aspectRatioUncertain) {
        // 1. updateLetterboxEdgeCandidates runs regardless of whether we detected subtitles or not.
        // 2. it's also not affected by whether subtitleDetected is set
        // 3. we actually need to only reset letterbox if subtitle is actually outside of the crop area
        this.updateLetterboxEdgeCandidates(
          lineCount,
          ssrRegions.top.firstImage,
          ssrRegions.bottom.firstImage
        )
      }
    }

    // If aspect ratio detection is uncertain, subtitle detection uses last applied edge offsets instead of firstImage
    // in order to prevent subtitle detection in non-cropped part of the video.
    let topEdge, bottomEdge;

    if (this.testResults.aspectRatioUncertain) {
      const maxCroppedLetterboxSize = lineCount * (1 - (this.mem.arCache.fileAr / this.videoData.player!.aspectRatio));

      // if image is not reliably detected and if last applied front offset is small, max cropped letterbox size (or firstImage,
      // if firstImage is closer to the edge than max possible letterbox). If lastAppliedOffset is 0, then we might miss subtitles,
      // which will cause subtitle detection to be skipped. Subtitles might thus be missed, aard might stop getting paused, and
      // after a while aspect ratio might get applied in a situation where it shouldn't.
      if (this.testResults.stability.lastAppliedFrontOffset < 1) {
        topEdge = ssrRegions.top.firstImage === -1
          ? maxCroppedLetterboxSize
          : Math.min(maxCroppedLetterboxSize, ssrRegions.top.firstImage);
      } else {
        topEdge = this.testResults.stability.lastAppliedFrontOffset;
      }

      if (this.testResults.stability.lastAppliedBackOffset > lineCount - 2) {
        bottomEdge = ssrRegions.bottom.firstImage === -1
          ? lineCount - maxCroppedLetterboxSize
          : Math.max(lineCount - maxCroppedLetterboxSize, ssrRegions.bottom.firstImage);
      } else {
        bottomEdge = this.testResults.stability.lastAppliedBackOffset;
      }
    } else {
      topEdge = ssrRegions.top.firstImage;
      bottomEdge = ssrRegions.bottom.firstImage;
    }

    // -------------------- firstSubtitle must be a thing  AND first subtitle must be closer to the edge  AND ALSO  first image must not be default placeholder value
    const hasTopSubtitle    =    ssrRegions.top.hasSubtitle && (ssrRegions.top.firstSubtitle < topEdge && topEdge !== -1);
    const hasBottomSubtitle = ssrRegions.bottom.hasSubtitle && ssrRegions.bottom.firstSubtitle > bottomEdge;

    // if we detected subtitles on pillarboxed content, something is very wrong.
    if (
      this.testResults.letterboxOrientation === LetterboxOrientation.Pillarbox
      && (hasTopSubtitle || hasBottomSubtitle)
    ) {
      this.testResults.aspectRatioUncertain = true;
      this.testResults.aspectRatioUncertainReason = AardUncertainReason.SubtitlesDetectedWhileNotLetterboxed;
    }


    // We always check for subs, even if aspect ratio is uncertain.
    const topUncertain = hasTopSubtitle && ssrRegions.top.subtitlesUnstable;
    const bottomUncertain = hasBottomSubtitle && ssrRegions.bottom.subtitlesUnstable;

    if ((hasTopSubtitle && !topUncertain) || (hasBottomSubtitle && !bottomUncertain)) {
      this.testResults.flags.subtitlesConfirmed = true;
      this.testResults.flags.subtitlesUncertain = topUncertain || bottomUncertain;
      this.testResults.flags.noSubtitles = false;
      const previousSubtitles = this.testResults.subtitleScan.lastConfirmed;
      this.testResults.subtitleScan.lastConfirmed = {
        top: topUncertain ? previousSubtitles?.top ?? -1 : hasTopSubtitle ? ssrRegions.top.firstSubtitle : -1,
        bottom: bottomUncertain ? previousSubtitles?.bottom ?? -1 : hasBottomSubtitle ? ssrRegions.bottom.firstSubtitle : -1,
      };
    } else if (topUncertain || bottomUncertain) {
      this.testResults.flags.noSubtitles = false;
      this.testResults.flags.subtitlesConfirmed = false;
      this.testResults.flags.subtitlesUncertain = true;
    } else {
      this.testResults.flags.noSubtitles = true;
      this.testResults.flags.subtitlesConfirmed = false;
      this.testResults.flags.subtitlesUncertain = false;
      this.testResults.subtitleScan.lastConfirmed = undefined;
    }

    const subtitleEdges = this.testResults.subtitleScan.lastConfirmed;
    if (subtitleEdges) {
      const borderTop = this.testResults.activeLetterbox.width;
      const borderBottom = lineCount - this.testResults.activeLetterbox.width;
      this.testResults.subtitleDetected = (
        (subtitleEdges.top !== -1 && subtitleEdges.top < borderTop)
        || subtitleEdges.bottom > borderBottom
      );
    }

    this.timer.current.scan = performance.now() - this.timer.current.start;
  }


  /**
   * Scans region of video frame for presence of subtitles
   * @param imageData
   * @param startRow
   * @param endRow
   * @param minDetections
   * @param results
   */
  private analyzeRegionLinear(
    imageData: Uint8Array,
    startRow: number,
    endRow: number,
    scanSpacing: number,
    results: AardTestResult_SubtitleRegion,
    orientation: LetterboxOrientation.Letterbox | LetterboxOrientation.Pillarbox,
  ) {
    results.imageUncertain = false;

    // setup shortcuts to global variables
    const mem = this.mem.subtitleScan;
    const scanConf = this.settings.active.aard.subtitles;
    const arConf = this.settings.active.aard;

    // set up rows and columns to allow for pillarbox detection
    let lineIncrement, pixelIncrement, lineSize, lineLength, maxRow;

    // here, we need to have actual width and actual height, as the "just swap width and height"
    // hack doesn't work for swapping scan direction. Instead, we need canvas width and canvas
    // height, and adjust increments according to the orientation
    const h = this.canvasStore.main.height;
    const w = this.canvasStore.main.width;

    if (orientation === LetterboxOrientation.Letterbox) {
      lineSize = ROW_SIZE;
      lineLength = ROW_SIZE / PIXEL_SIZE; // in pixels
      lineIncrement = scanSpacing;
      pixelIncrement = PIXEL_SIZE;
      maxRow = h - 1;
    } else {
      lineSize = PIXEL_SIZE;
      lineLength = h;
      lineIncrement = scanSpacing;
      pixelIncrement = ROW_SIZE;
      maxRow = w - 1;
    }

    const normalizedMargin = Math.floor(scanConf.scanMargin * lineLength); // in pixels
    const lineMargin = Math.floor(scanConf.scanMargin * lineLength) * pixelIncrement; // in bytes
    const scanSize = (lineLength - (2 * normalizedMargin)) * PIXEL_SIZE;


    let isBlank, likelySubtitle, likelyImage;
    let rowStart, rowEnd; // GT = gradient test

    let outerIteration = 0;

    let letterPhaseLengthCountIndex = 0; // how many pixels we spent in letter on / letter off

    const changeCountIndex = scanConf.maxPhasesPerType;
    const combinedPhasesChangeCountIndex = scanConf.maxPhasesTotal;

    const lastScannedLines = [-1, -1];
    // search in top letterbox

    const phaseCertaintyScore = [
      0,
      1,
      3,
      9
    ];

    const certaintyThreshold = (scanSize / 4) * 0.42;
    const susThreshold = certaintyThreshold * 0.25;

    //                             | pixels in row | limit %
    const maxDarkPixelsThreshold = Math.ceil(scanSize * 0.25 * 0.7); // if we have more than this % of dark pixels, we trigger uncertain maintaining
    const minDarkPixelsSubtitleThreshold = Math.ceil(scanSize * 0.25 * 0.1); // subtitle detection requires at least this many dark pixels
    const smallExcessThreshold = 16;
    const smallExcessCountThreshold = 8;

    let susScans = 0;
    let imageCertaintyScore = 0;
    let sampleTotalBrightness = 0;
    let searchRow;
    let finalRun = false;
    let invalidationDetected = false;

    let darkPixels = 0;
    let hasSmallExcess = false, hasSmallShort = false;



    outerLoop:
    for (
      searchRow = startRow;
      (scanSpacing > 0 && searchRow < endRow) || (scanSpacing < 0 && searchRow > endRow);
      searchRow += lineIncrement
    ) {
      lastScannedLines[1] = lastScannedLines[0];
      lastScannedLines[0] = searchRow;
      imageCertaintyScore = 0;
      sampleTotalBrightness = 0;

      if (lastScannedLines[0] === lastScannedLines[1] && !finalRun) {
        // console.warn("we are scanning same row as before. This shouldn't happen.");
        continue outerLoop;
      }
      // Code inside here runs ONCE PER ROW

      // Reset phase change counters
      clearSubtitleScanPhaseBuffers(this.mem, scanConf);
      letterPhaseLengthCountIndex  = 0;

      // This shouldn't happen in letterbox mode.
      // However, this _CAN_ happen in pillarbox mode. However, on default settings, by the time
      // we get this far into the scan, we are a) past the halfway point and b) even if we weren't,
      // the chances of finding a valid aspect ratio this far in wouldn't be particularly high.
      if (++outerIteration > h) {
        results.imageUncertain = true;
        break outerLoop;
      }

      //#region prepare for inner loop

      isBlank = true;
      likelySubtitle = false;
      likelyImage = false;
      invalidationDetected = false;

      darkPixels = 0;

      // Scan region is centered.
      // However, since rowStart happens at the start of the line scan loop,
      // we actually set both rowStart and rowEnd to PIXEL_SIZE less than otherwise.
      rowStart = (searchRow * lineSize) + lineMargin - pixelIncrement;
      rowEnd = (searchRow * lineSize) + (lineLength * pixelIncrement) - lineMargin - pixelIncrement;

      //#endregion

      /**
       * This function can break or return early only in the following situations:
       *
       *     * we have enough letters to detect subtitles — continue outerLoop
       *     * Single "letter" is too wide — immediate return, as we found where the image starts
       *
       * Other instances require a bit more complex analysis.
       */
      let phase: AardSubtitlePhase = AardSubtitlePhase.Uninitialized;
      let lastPhase: AardSubtitlePhase = AardSubtitlePhase.Uninitialized;
      let last2Phase: AardSubtitlePhase = AardSubtitlePhase.Uninitialized;

      lineScan:
      while (rowStart < rowEnd) {
        // we increment at the start, so we don't have to worry about forgetting to increment
        // when using continue; in order to continue the line scan
        rowStart += pixelIncrement;

        last2Phase = lastPhase;
        lastPhase = phase;

        // all comparisons are done against the brightest subpixel,
        // so let's get that first
        let v = imageData[rowStart];
        if (imageData[rowStart + 1] > v) {
          v = imageData[rowStart + 1];
        }
        if (imageData[rowStart + 2] > v) {
          v = imageData[rowStart + 2];
        }

        phase = AardSubtitlePhase.Off;
        imageData[rowStart + 3] = GlDebugType.SubtitleThresholdOff;

        if (v > this.testResults.levels.image) { // above black, this may be image content
          phase = AardSubtitlePhase.Image;
          imageData[rowStart + 3] = GlDebugType.SubtitleThresholdNone;
        }
        if (v > this.testResults.levels.subtitleLow) {        // above the subtitle off threshold, this may be a subtitle
          phase = AardSubtitlePhase.SubtitleHalf;
          imageData[rowStart + 3] = GlDebugType.ImageLineThresholdReached;
        }
        if (v > this.testResults.levels.subtitleHigh) {       // increase to 3 if subtitle threshold is passed
          phase = AardSubtitlePhase.SubtitleFull;
          imageData[rowStart + 3] = GlDebugType.SubtitleThresholdOn;
        }

        // image certainty score does not account for short phase corrections, as phase correction buffers
        // are rather limited in size. This means image certainty will continue to get scored for the full
        // line, regardless of whether phase counting stuff has already ran out of buffer.
        imageCertaintyScore += phaseCertaintyScore[phase];
        sampleTotalBrightness += v - this.testResults.levels.blackLevel;

        if (phase === AardSubtitlePhase.Off) {
          darkPixels++;
        } else if (
          !invalidationDetected && (
            results.firstInvalidation === -1
            || (scanSpacing > 0 && searchRow < results.firstInvalidation)
            || (scanSpacing < 0 && searchRow > results.firstInvalidation)
          )
        ) {
          results.firstInvalidation = searchRow;
          invalidationDetected = true;
        }

        if (
          mem.darkPhases[changeCountIndex] >= scanConf.maxPhasesPerType
          || mem.nonDarkPhases[changeCountIndex] >= scanConf.maxPhasesPerType
          || mem.imagePhases[changeCountIndex] >= scanConf.maxPhasesPerType
          || mem.subtitleHalfPhases[changeCountIndex] >= scanConf.maxPhasesPerType
          || mem.subtitleFullPhases[changeCountIndex] >= scanConf.maxPhasesPerType
          || mem.linePhaseLengths[combinedPhasesChangeCountIndex] >= scanConf.maxPhasesTotal
        ) {
          continue lineScan;
        }

        // some things only run when phase change occurs
        if (phase !== lastPhase) {
          // Check if there are small excesses or small shortages.
          // If there's none or if there's both, then last phase was valid.
          // If only one of the two exists with a small enough count, we
          // invalidate last phase. Also, if phases differ by more than one,
          // everything is fine.
          if (
            phase as AardSubtitlePhase === last2Phase && // last2phase can be Uninitialized, and we DO need to rule that out, tslint stop complaining
            last2Phase - lastPhase === 1 || last2Phase - lastPhase === -1 &&
            hasSmallExcess
          ) {
            // correct main phase counter
            mem.linePhaseLengths[mem.linePhaseLengths[combinedPhasesChangeCountIndex - 1]] += mem.linePhaseLengths[mem.linePhaseLengths[combinedPhasesChangeCountIndex]];
            --mem.linePhaseLengths[combinedPhasesChangeCountIndex];

            // time to invalidate last phase
            let wrongPhaseBufferA: 'darkPhases' | 'nonDarkPhases' | 'imagePhases' | 'subtitleHalfPhases' | 'subtitleFullPhases';
            let wrongPhaseBufferB: 'darkPhases' | 'nonDarkPhases' | 'imagePhases' | 'subtitleHalfPhases' | 'subtitleFullPhases' | undefined;

            let last2phaseBufferA: 'darkPhases' | 'nonDarkPhases' | 'imagePhases' | 'subtitleHalfPhases' | 'subtitleFullPhases';
            let last2phaseBufferB: 'darkPhases' | 'nonDarkPhases' | 'imagePhases' | 'subtitleHalfPhases' | 'subtitleFullPhases' | undefined;

            // buffer A always gets the phase-specific buffer.
            // buffer B gets buffer that combines lengths of multiple different phase types
            switch (lastPhase) {
              case AardSubtitlePhase.Off:
                wrongPhaseBufferA = 'darkPhases';
                wrongPhaseBufferB = undefined;
                break;
              case AardSubtitlePhase.Image:
                wrongPhaseBufferA = 'imagePhases';
                wrongPhaseBufferB = 'nonDarkPhases';
                break;
              case AardSubtitlePhase.SubtitleHalf:
                wrongPhaseBufferA = 'subtitleHalfPhases';
                wrongPhaseBufferB = 'nonDarkPhases';
                break;
              case AardSubtitlePhase.SubtitleFull:
                wrongPhaseBufferA = 'subtitleFullPhases';
                wrongPhaseBufferB = 'nonDarkPhases';
                break;
            }
            switch (last2Phase) {
              case AardSubtitlePhase.Off:
                last2phaseBufferA = 'darkPhases';
                last2phaseBufferB = undefined;
                break;
              case AardSubtitlePhase.Image:
                last2phaseBufferA = 'imagePhases';
                last2phaseBufferB = 'nonDarkPhases';
                break;
              case AardSubtitlePhase.SubtitleHalf:
                last2phaseBufferA = 'subtitleHalfPhases';
                last2phaseBufferB = 'nonDarkPhases';
                break;
              case AardSubtitlePhase.SubtitleFull:
                last2phaseBufferA = 'subtitleFullPhases';
                last2phaseBufferB = 'nonDarkPhases';
                break;
            }

            // increase phase lengths BEFORE decreasing the changeCount field.
            // phase length increases ALWAYS come from buffer A, since buffer A is always used for phase-specific lengths.
            mem[last2phaseBufferA!][mem[last2phaseBufferA!][changeCountIndex]] += mem[wrongPhaseBufferA!][mem[wrongPhaseBufferA!][changeCountIndex]];
            if (last2phaseBufferB) {
              mem[last2phaseBufferB!][mem[last2phaseBufferB!][changeCountIndex]] += mem[wrongPhaseBufferA!][mem[wrongPhaseBufferA!][changeCountIndex]];
            }
            --mem[wrongPhaseBufferA!][changeCountIndex];
            if (wrongPhaseBufferB) {
              --mem[wrongPhaseBufferB!][changeCountIndex];
            }

            // if we had to correct our phase, we assume this phase is always legit
            hasSmallExcess = false;
            hasSmallShort = false;
          } else {
            // if phase changed but we didn't need to correct anything, we set hasSmallExcess back to true.
            hasSmallExcess = true;
            hasSmallShort = true;
          }

          letterPhaseLengthCountIndex++;
          mem.linePhaseLengths[letterPhaseLengthCountIndex] = 0;
          mem.linePhaseLengths[combinedPhasesChangeCountIndex]++;

          // increase phase counter as needed
          switch (phase) {
            case AardSubtitlePhase.Off:
              mem.darkPhases[changeCountIndex]++;
              break;
            case AardSubtitlePhase.Image:
              mem.nonDarkPhases[changeCountIndex]++;
              mem.imagePhases[changeCountIndex]++;
              break;
            case AardSubtitlePhase.SubtitleHalf:
              mem.nonDarkPhases[changeCountIndex]++;
              mem.subtitleHalfPhases[changeCountIndex]++;
              break;
            case AardSubtitlePhase.SubtitleFull:
              mem.nonDarkPhases[changeCountIndex]++;
              mem.subtitleFullPhases[changeCountIndex]++;
              break;
          }

          // check that no phase overran its buffer. If we overran
          // the buffer, we need to stop scanning this line
          if (
            mem.darkPhases[changeCountIndex] >= scanConf.maxPhasesPerType
            || mem.nonDarkPhases[changeCountIndex] >= scanConf.maxPhasesPerType
            || mem.imagePhases[changeCountIndex] >= scanConf.maxPhasesPerType
            || mem.subtitleHalfPhases[changeCountIndex] >= scanConf.maxPhasesPerType
            || mem.subtitleFullPhases[changeCountIndex] >= scanConf.maxPhasesPerType
            || mem.linePhaseLengths[combinedPhasesChangeCountIndex] >= scanConf.maxPhasesTotal
          ) {
            continue lineScan;
          }

          // Clear the newly entered phase slot. The final array element is its index.
          switch (phase) {
            case AardSubtitlePhase.Off:
              mem.darkPhases[mem.darkPhases[changeCountIndex]] = 0;
              break;
            case AardSubtitlePhase.Image:
              mem.nonDarkPhases[mem.nonDarkPhases[changeCountIndex]] = 0;
              mem.imagePhases[mem.imagePhases[changeCountIndex]] = 0;
              break;
            case AardSubtitlePhase.SubtitleHalf:
              mem.nonDarkPhases[mem.nonDarkPhases[changeCountIndex]] = 0;
              mem.subtitleHalfPhases[mem.subtitleHalfPhases[changeCountIndex]] = 0;
              break;
            case AardSubtitlePhase.SubtitleFull:
              mem.nonDarkPhases[mem.nonDarkPhases[changeCountIndex]] = 0;
              mem.subtitleFullPhases[mem.subtitleFullPhases[changeCountIndex]] = 0;
              break;
          }
        }

        // save stuff for debug canvas, increase counters as needed
        switch (phase) {
          case AardSubtitlePhase.Off:
            mem.darkPhases[mem.darkPhases[changeCountIndex]]++;
            // ideally, we should also track underruns for 'off'. However, there's a good chance
            // black threshold is too low for it to matter
            // hasSmallExcess &&= mem.darkPhases[mem.darkPhases[changeCountIndex]] > smallExcessCountThreshold;
            // hasSmallShort &&= mem.darkPhases[mem.darkPhases[changeCountIndex]] < smallExcessCountThreshold;
            hasSmallExcess = false;
            hasSmallShort = false;
            break;
          case AardSubtitlePhase.Image:
            mem.nonDarkPhases[mem.nonDarkPhases[changeCountIndex]]++;
            mem.imagePhases[mem.imagePhases[changeCountIndex]]++;

            // these should set to true only if segment length is short enough, and if the excess/short is within the smallExcessThreshold
            hasSmallExcess &&= mem.imagePhases[mem.imagePhases[changeCountIndex]] > smallExcessCountThreshold && (v - this.testResults.levels.image) < smallExcessThreshold;
            hasSmallShort &&= mem.imagePhases[mem.imagePhases[changeCountIndex]] < smallExcessCountThreshold && (this.testResults.levels.subtitleLow - v) < smallExcessThreshold;
            break;
          case AardSubtitlePhase.SubtitleHalf:
            mem.nonDarkPhases[mem.nonDarkPhases[changeCountIndex]]++;
            mem.subtitleHalfPhases[mem.subtitleHalfPhases[changeCountIndex]]++;

            // these should set to true only if segment length is short enough, and if the excess/short is within the smallExcessThreshold
            hasSmallExcess &&= mem.subtitleHalfPhases[mem.subtitleHalfPhases[changeCountIndex]] > smallExcessCountThreshold && (v - this.testResults.levels.subtitleLow) < smallExcessThreshold;
            hasSmallShort &&= mem.subtitleHalfPhases[mem.subtitleHalfPhases[changeCountIndex]] < smallExcessCountThreshold && (this.testResults.levels.subtitleHigh - v) < smallExcessThreshold;
            break;
          case AardSubtitlePhase.SubtitleFull:
            mem.nonDarkPhases[mem.nonDarkPhases[changeCountIndex]]++;
            mem.subtitleFullPhases[mem.subtitleFullPhases[changeCountIndex]]++;

            // these should set to true only if segment length is short enough, and if the excess/short is within the smallExcessThreshold
            hasSmallExcess &&= mem.subtitleFullPhases[mem.subtitleFullPhases[changeCountIndex]] > smallExcessCountThreshold && (v - this.testResults.levels.subtitleHigh) < smallExcessThreshold;
            hasSmallShort = false;
            break;
        }


        // we always update counters at the end, regardless of whether phase changed or not
        switch (phase) {
          case AardSubtitlePhase.SubtitleFull:
            // fall through — case 1 stuff also happens in phase 2
          case AardSubtitlePhase.SubtitleHalf:
          case AardSubtitlePhase.Image:
            isBlank = false;
        }
        mem.linePhaseLengths[letterPhaseLengthCountIndex]++;
      }
      /**
       * LINE SCAN FINISHED, time to process the results
       *
       * We save "brightness score" for this scan, and normalize it to line length.
       * NOTE:
       *  * sampleTotalBrightness contains one value per pixel.
       *  * scanSize assumes 4 values per pixel
       * which is why sampleTotalBrightness is multiplied by PIXEL_SIZE before normalization.
       */
      results.certainty.scoreBuffer[searchRow] = sampleTotalBrightness * PIXEL_SIZE / scanSize;
      if (scanSpacing > 0 && results.certainty.lastCheckedRow < searchRow) {
        results.certainty.lastCheckedRow = searchRow;
      } else if (scanSpacing < 0 && results.certainty.lastCheckedRow < searchRow) {
        results.certainty.lastCheckedRow = searchRow;
      }

      // we can mark blank lines almost for free
      blankCheck:
      { // if blank OR blank enough
        if (isBlank || mem.darkPhases[changeCountIndex] === 1 && mem.darkPhases[0] > lineLength * 0.95) {
          if (finalRun) {
            // we have just confirmed our results. firstImage was already set earlier
            break outerLoop;
          }
          continue outerLoop;
        }
      }

      // Reset phase length frequency array
      const maxf = mem.phaseLengthFrequency.length - 1;
      for (let i = 0; i < mem.phaseLengthFrequency.length; i++) {
        mem.phaseLengthFrequency[i] = 0;
      }

      /**
       * Convert phase lengths into frequency array.
       *
       * Here's the stuff that goes in:
       *   — ALL subtitle phase lengths
       *   — ALL half-subtitle phase lengths
       *   — short dark phase lengths
       *
       * we ignore dark phase lengths, because we want long
       * phases of non-dark pixels to work against subtitle detection.
       *
       * This function can guess whether the row contains an image, but is
       * not very accurate for this purpose — further processing is needed.
       */
      phaseFrequencyProcessing:
      {
        const subtitlePhaseCount = mem.subtitleFullPhases[changeCountIndex] + 1;
        const subtitleHalfPhaseCount = mem.subtitleHalfPhases[changeCountIndex] + 1;
        const darkPhaseCount = mem.darkPhases[changeCountIndex] + 1;

        for (let i = 0; i < subtitlePhaseCount; i++) {
          const phaseLength = mem.subtitleFullPhases[i];
          if (phaseLength <= maxf) {
            mem.phaseLengthFrequency[phaseLength]++;
          } else {  // we penalize "not a letter" by inflating count of phase lengths longer than max letter width
            mem.phaseLengthFrequency[maxf] += Math.ceil(phaseLength / maxf);
          }
        }
        for (let i = 0; i < subtitleHalfPhaseCount; i++) {
          const phaseLength = mem.subtitleHalfPhases[i];
          if (phaseLength <= maxf) {
            mem.phaseLengthFrequency[phaseLength]++;
          } else {  // we penalize "not a letter" by inflating count of phase lengths longer than max letter width
            mem.phaseLengthFrequency[maxf] += Math.ceil(phaseLength / maxf);
          }
        }
        for (let i = 0; i < darkPhaseCount; i++) {
          const phaseLength = mem.darkPhases[i];
          if (phaseLength <= maxf) {
            mem.phaseLengthFrequency[phaseLength]++;
          }
        }

        // compute average phase length
        let sum = 0, count = 0;
        for (let i = 0; i < mem.phaseLengthFrequency.length; i++) {
          sum += mem.phaseLengthFrequency[i] * i;
          count += mem.phaseLengthFrequency[i];
        }

        // determine whether we're looking at a subtitle based on the
        // heuristics that we've calculated
        const averagePhaseLength = sum / count;

        if (averagePhaseLength < 4 && darkPixels > minDarkPixelsSubtitleThreshold) {
          /**
           * time for critical thinking: just because average length is short, that doesn't mean
           * we're looking at a subtitle, otherwise every compression artifact is gonna trigger
           * subtitle detection ... which is less than ideal.
           *
           * If we have very few counts, phases _better be dab smack in the middle_
           */

          const quarterScan = scanSize >> 4; // divide by 16, because scanSize is in RGBA subpixels, but phase lengths are in pixels
          const lowCountCriteria = (
            (subtitlePhaseCount > 2 || subtitleHalfPhaseCount > 4)
            && mem.darkPhases[0] > quarterScan
            && mem.darkPhases[darkPhaseCount - 1] > quarterScan
          );
          const highCountCriteria = (subtitlePhaseCount > 4 || subtitleHalfPhaseCount > 8);

          if (lowCountCriteria || highCountCriteria) {
            // when we reach the minDetection threshold, we can set the firstSubtitle row
            // we also want to keep firstSubtitle accurate, which means that we have to set
            // firstSubtitle to the detection that happened closest to the edge (in current
            // implementation, we need this to be accurate)
            results.hasSubtitle = true;

            // we always set firstSubtitle if it hasn't been set yet
            if (results.firstSubtitle === -1) {
              results.firstSubtitle = searchRow;
              results.lastSubtitle = searchRow;
            } else {
              if (scanSpacing > 0) { // smaller number = closer to the edge
                if (searchRow < results.firstSubtitle) {
                  results.firstSubtitle = searchRow;
                }
                if (searchRow > results.lastSubtitle) {
                  results.lastSubtitle = searchRow;
                }
              } else {               // bigger number = closer to the edge
                if (searchRow > results.firstSubtitle) {
                  results.firstSubtitle = searchRow;
                }
                if (searchRow < results.lastSubtitle) {
                  results.lastSubtitle = searchRow;
                }
              }
            }
            likelySubtitle = true;
            results.subtitleConfirmations++;
          }
        }
      }

      /**
       * We see if we get to copy candidate line to our buffer. We can run this check
       * AFTER checking for blank rows, as blank rows can never be valid candidates for
       * subtitle stability test (& also default state is already blank row, so no need
       * to copy the buffer unless we found something better)
       *
       * We also only add subtitle candidates to our buffer. Adding non-subtitle lines
       * with lines from image search tends to produce A LOT of subtitles uncertain flags
       * in places where it shouldn't.
       *
       * We also allow for sporadic updates of the stability buffer if we want to have
       * "larger temporal spacing (tm)". In that case, verification runs on stale data,
       * but that's no biggie (except for the part where could just cache the scan results as well)
       *
       * We do not copy to stability buffer during verification runs (finalRun).
       */
      copyToStabilityBuffer:
      {
        if (!finalRun && likelySubtitle && results.stability.intervalFrame === 0) {
          const slotOffset = results.stability.scanSlot * results.stability.slotSize;
          const lineOffset = results.stability.lineSlot * results.stability.lineSize;

          const candidate = mem.linePhaseLengths;
          const buffer = results.stability.buffer;
          const start = slotOffset + lineOffset;
          const stabilityCountIndex = results.stability.lineSize - 1;
          const phaseCount = Math.min(
            candidate[combinedPhasesChangeCountIndex],
            stabilityCountIndex
          );

          // item with most changes gets the slot.
          if (phaseCount >= buffer[start + stabilityCountIndex]) {
            for (let i = 0; i < phaseCount; i++) {
              buffer[start + i] = candidate[i];
            }
            buffer[start + stabilityCountIndex] = phaseCount;

            results.stability.lineSlot++;
            if (results.stability.lineSlot % this.settings.active.aard.subtitles.stability.scanLines === 0) {
              results.stability.lineSlot = 0;
            }
          }
        }
      }

      // save image certainty score to cache
      this.mem.imageCertaintyCache[searchRow] = imageCertaintyScore;

      /**
       * Test for presence of image.
       */
      imagePresenceDetection:
      {
        if (!likelySubtitle) {
          let imageSegment = 0;

          // changes, it contains position of the last phase. Which is zero-based.
          // Which means that the number of phases is one larger than the value at changeCountIndex.
          for (let i = 0; i <= mem.nonDarkPhases[changeCountIndex]; i++) {
            imageSegment += mem.nonDarkPhases[i] * mem.nonDarkPhases[i];
          }

          if (
            imageCertaintyScore > certaintyThreshold
            && darkPixels < maxDarkPixelsThreshold
          ) {
            likelyImage = true;
          } else {
            // if two consecutive scans are NOT image, NOT subtitle, but above sus threshold,
            // the entire scan can be considered unreliable.
            if (imageCertaintyScore > susThreshold) {
              susScans++;

              if (susScans >= 2) {
                results.imageUncertain = true;
                break outerLoop;
              }
            }
          }
        }
      }


      // NOTE: gradient detection is only relevant if we think this might be an image
      // If we do gradient detection on empty lines or subtitle lines, then it can
      // stop the search for "likely image" prematurely.
      if (likelyImage) {
        if (finalRun) {
          results.imageUncertain = true;
          break outerLoop;
        }

        const parRow = -(searchRow + 3) * scanSpacing;

        if (scanSpacing > 0) {
          if (results.firstImage === -1 || searchRow < results.firstImage) {
            results.firstImage = searchRow;

            // When doing the final scan, we check if we have image certainty score for the previous line.
            // if not, we request another scan. If yes, we check whether firstSubtitle exists and if parRow
            // has imageScore no more than 50% of the current line's imageCertaintyScore. If so, our detection
            // is uncertain.
            if (scanSpacing === 1 && parRow >= 0) {
              if (this.mem.imageCertaintyCache[parRow] < 0) {
                searchRow -= (3 * scanSpacing) + lineIncrement;
                finalRun = true;
                continue outerLoop;
              } else {
                if (results.firstSubtitle !== -1 && this.mem.imageCertaintyCache[parRow] <= 0.5 * imageCertaintyScore) {
                  results.imageUncertain = true;
                  break outerLoop;
                }
              }
            }
          }
        } else {
          if (results.firstImage === -1 || searchRow > results.firstImage) {
            results.firstImage = searchRow;

            if (scanSpacing === -1 && parRow <= maxRow) {
              if (this.mem.imageCertaintyCache[parRow] < 0) {
                searchRow -= (3 * scanSpacing) + lineIncrement;
                finalRun = true;
                continue outerLoop;
              } else {
                if (results.firstSubtitle !== -1 && this.mem.imageCertaintyCache[parRow] <= 0.5 * imageCertaintyScore) {
                  results.imageUncertain = true;
                  break outerLoop;
                }
              }
            }
          }
        }

        break outerLoop;
      }

      // if we had to verify a blank space, we need th check that the current image score is
      // at least 50% of the final candidate's image certainty score.
      if (finalRun) {
        if (results.firstImage !== -1 && this.mem.imageCertaintyCache[results.firstImage] < imageCertaintyScore * 2) {
          results.imageUncertain = true;
        }

        break outerLoop;
      }

      // Return if we have enough data to determine we're looking at an invalid aspect ratio.
      if (
        results.firstInvalidation !== -1
        && results.firstSubtitle === -1  // if we detected subs or image, we don't trip out
        && scanSpacing > 0 ?
          searchRow > results.firstInvalidation + this.settings.active.aard.scan.scanLinesAfterFirstNonDark
          : searchRow < results.firstInvalidation - this.settings.active.aard.scan.scanLinesAfterFirstNonDark
      ) {
        results.imageUncertain = true;  // we do not announce invalidations yet
        break outerLoop;
      }
    } // end of outer loop
  }

  /**
   * Tries to determine letterbox through subtitles
   * @param imageData
   * @param startRow
   * @param endRow
   * @param ROW_SIZE
   * @param scanSpacing
   * @param minDetections
   * @param results
   * @param ssrRegionName
   * @returns
   */
  private analyzeRegionIterative(
    {imageData, lineWidth, lineCount, startRow, endRow, scanSpacing, results, orientation}: {
      imageData: Uint8Array,
      lineWidth: number,
      lineCount: number,
      startRow: number,
      endRow: number,
      scanSpacing: number,
      results: AardTestResult_SubtitleRegion,
      orientation: LetterboxOrientation.Letterbox | LetterboxOrientation.Pillarbox,
    }) {

    if (results.stability.intervalFrame === 0) {
      results.stability.scanSlot++;
      if (results.stability.scanSlot % this.settings.active.aard.subtitles.stability.confirmationScans === 0) {
        results.stability.scanSlot = 0;
      }

      // we also NEED to reset current scan slot in the buffer,
      // because otherwise we're guaranteed to get stale and faulty data.
      // resetting the phase counter should generally be enough
      const scanSlotOffset = results.stability.scanSlot * results.stability.slotSize;
      const phaseCounterOffset = results.stability.lineSize - 1;
      for (let i = 0; i < this.settings.active.aard.subtitles.stability.scanLines; i++) {
        results.stability.buffer[scanSlotOffset + i * results.stability.lineSize + phaseCounterOffset] = 0;
      }
    }
    // line slot resets on each scan, which guarantees that the last _n_ lines that we
    // checked for subtitles always happen in the same order.
    results.stability.lineSlot = 0;

    while (true) {
      if (scanSpacing > -1 && scanSpacing < 1) {
        break;
      }
      this.analyzeRegionLinear(
        imageData,
        startRow, endRow,
        scanSpacing, results, orientation
      );

      if (results.firstImage === -1) {
        break;  // we don't return, because subtitles could still be detected
      }

      // We need to ensure small amount of overlap, in case we landed on a sus row
      if (scanSpacing > 0) {
        startRow = Math.max(results.firstImage - Math.floor(scanSpacing * 2) + (scanSpacing / 2), 0);
        endRow = Math.min(results.firstImage + Math.floor(scanSpacing * 2), lineCount - 1);
      } else {
        startRow = Math.min(results.firstImage + Math.floor(-scanSpacing * 2), lineCount - 1);
        endRow = Math.max(results.firstImage - Math.floor(-scanSpacing * 2), 0);
      }

      scanSpacing = scanSpacing / 2;
    }

    // if we detected subtitles, we make sure that we are _really_ detecting subtitles and not just
    // some one-off anomaly. Reminder: we are putting last _n_ lines from last _m_ scans into the
    // so-called stability buffer. Here, we check that each of _n_ lines didn't change between the
    // last _m_ scans. If lines don't change between the scans, we confirm the subtitle.
    // We can do this because subtitles don't really change much from frame to frame.
    results.subtitlesUnstable = false;
    if (results.hasSubtitle && this.settings.active.aard.subtitles.stability.confirmationScans > 1) {
      const counterIndexOffset = results.stability.lineSize - 1;
      let lineOffset: number, segmentOffset: number;
      let phaseChangeCount: number;

      // verify that phase change counts are the same between same lines across different scan slots
      for (let li = 0; li < this.settings.active.aard.subtitles.stability.scanLines; li++) {
        lineOffset = li * results.stability.lineSize + counterIndexOffset;

        for (let si = 1; si < this.settings.active.aard.subtitles.stability.confirmationScans; si++) {
          segmentOffset = si * results.stability.slotSize;

          if (results.stability.buffer[lineOffset] !== results.stability.buffer[segmentOffset + lineOffset]) {
            results.subtitlesUnstable = true;
            return;
          }
        }
      }

      for (let li = 0; li < this.settings.active.aard.subtitles.stability.scanLines; li++) {
        lineOffset = li * results.stability.lineSize;
        phaseChangeCount = results.stability.buffer[lineOffset + counterIndexOffset];

        for (let si = 1; si < this.settings.active.aard.subtitles.stability.confirmationScans; si++) {
          segmentOffset = si * results.stability.slotSize;

          for (let pi = 0; pi < phaseChangeCount; pi++) {
            if (!equalish(
              results.stability.buffer[lineOffset + pi],
              results.stability.buffer[segmentOffset + lineOffset + pi],
              this.settings.active.aard.subtitles.stability.phaseLengthTolerance
            )) {
              results.subtitlesUnstable = true;
              return;
            }
          }
        }
      }
    }
  }

  private appliedEdges?: {front: number, back: number, orientation: LetterboxOrientation};
  private pendingMicroCorrection?: {front: number, back: number, since: number};

  /**
   * Updates aspect ratio if new aspect ratio is different enough from the old one
   */
  private updateAspectRatio(
    ar: number,
    options?: {
      uncertainDetection?: boolean,
      forceReset?: boolean,
      arVariant?: ArVariant,
      activeLetterboxOverride?: {
        width: number,
        offset: number,
        orientation: LetterboxOrientation
      }
    }
  ) {
    if (options?.forceReset) {
      this.testResults.stability.lastAppliedFrontOffset = 0;
      this.testResults.stability.lastAppliedBackOffset = 0;
    }
    // Calculate difference between two ratios

    // We need to detect updates even if subtitles are detected — we just don't trigger
    // the actual aspect ratio change if everything is paused.
    if (this.timers.pauseUntil > Date.now() && !options?.forceReset) {
      return false;
    }
    if (!this.videoData.resizer) {
      return false;
    }

    const isInBounds = ar > this.settings.active.aard.limits.minAr && ar < this.settings.active.aard.limits.maxAr;
    const sameOrientation = this.testResults.activeLetterbox.orientation === this.testResults.letterboxOrientation;
    const letterboxDiff = Math.abs(this.testResults.letterboxSize - this.testResults.activeLetterbox.width);
    const playerAr = this.videoData.player?.aspectRatio;
    const videoAr = this.videoData.aspectRatio;
    const previousAr = this.videoData.resizer.lastAr.ratio;

    if (!options?.forceReset) {
      // do nothing for out of bounds (unless options.forceReset is present
      // if options.forceReset is present, this is no longer our circus and these are no longer our monkeys
      if (!isInBounds) {
        this.testResults.aspectRatioUncertain = true;
        this.testResults.aspectRatioUpdated = false;
        return false;
      }

      // do nothing if aspect ratio changed in a way that wouldn't affect the current crop _AT ALL_
      if (
        playerAr === undefined
        || (
          this.arVariant === ArVariant.FitVideo // fillFrame and unconstrained always(-ish) zoom
          && (
            (
              this.testResults.letterboxOrientation === LetterboxOrientation.Pillarbox
              && this.testResults.activeLetterbox.orientation !== LetterboxOrientation.Letterbox
              && videoAr < playerAr
              && ar < videoAr
            ) || (
              this.testResults.letterboxOrientation === LetterboxOrientation.Letterbox
              && this.testResults.activeLetterbox.orientation !== LetterboxOrientation.Pillarbox
              && videoAr > playerAr
              && ar > videoAr
            )
          )
        )
      ) {
        this.testResults.flags.cropMaintaining = true;
        this.testResults.aspectRatioCorrectionPointless = true;
        this.testResults.aspectRatioUpdated = false;
        return false;
      }
    }
    this.testResults.aspectRatioCorrectionPointless = false;

    let transitionTime = 0;


    // if we force reset, there's some special rules.
    if (options?.forceReset) {
      this.pendingMicroCorrection = undefined;

      if (this.debugConfig.debugUi) {
        this.debugConfig.debugUi.clearMicroPending(true);
        if (ar !== previousAr) {
          this.debugConfig.debugUi.recordArChange('normal');
        }
      }
      this.appliedEdges = undefined;

      this.testResults.appliedAr = videoAr;
      this.testResults.activeLetterbox.width = 0;
      this.testResults.activeLetterbox.offset = 0;
      this.testResults.activeLetterbox.orientation = LetterboxOrientation.NotLetterbox;
    } else {
      const transitions = this.settings.active.aard.transitions;
      const isMicroChange = sameOrientation && letterboxDiff > 0 && letterboxDiff <= transitions.microCorrections.maxDelta && !options?.forceReset;
      const isSmallChange = sameOrientation && letterboxDiff > transitions.microCorrections.maxDelta && letterboxDiff <= transitions.smallCorrections.maxDelta && !options?.forceReset;

      const applyMicroChange = transitions.enabled && transitions.microCorrections.enabled;

      const front = this.testResults.aspectRatioCheck.frontCandidate;
      const back = this.testResults.aspectRatioCheck.backCandidate;

      if (isSmallChange) {
        if (transitions.enabled && transitions.smallCorrections.enabled) {
          transitionTime = transitions.smallCorrections.transitionTime;
          this.debugConfig.debugUi?.recordArChange('small');
        }
        this.pendingMicroCorrection = undefined;
        this.debugConfig.debugUi?.clearMicroPending(true);
      } else if (isMicroChange) {
        // micro changes are ignored by default
        if (applyMicroChange) {
          const now = Date.now();
          if (this.pendingMicroCorrection?.front !== front || this.pendingMicroCorrection?.back !== back) {
            this.pendingMicroCorrection = {front, back, since: now};
          }
          if (now - this.pendingMicroCorrection.since < transitions.microCorrections.stableFor) {
            this.debugConfig.debugUi?.setMicroPending(front, back);
            return false;
          }
          if (this.debugConfig.debugUi) {
            this.debugConfig.debugUi?.clearMicroPending(false);
            this.debugConfig.debugUi?.recordArChange('micro');
          }
          transitionTime = transitions.microCorrections.transitionTime;
        } else {
          return false;
        }
      } else  {
        this.pendingMicroCorrection = undefined;

        if (this.debugConfig.debugUi) {
          this.debugConfig.debugUi.clearMicroPending(true);

          if (ar !== previousAr) {
            this.debugConfig.debugUi.recordArChange('normal');
          }
        }
      }

      this.appliedEdges = {front, back, orientation: this.testResults.letterboxOrientation};

      this.testResults.activeAspectRatio = ar;
      this.testResults.appliedAr = ar;
      this.testResults.activeLetterbox.width = this.testResults.letterboxSize;
      this.testResults.activeLetterbox.offset = this.testResults.letterboxOffset;
      this.testResults.activeLetterbox.orientation = this.testResults.letterboxOrientation;
    }

    const pillarbox = this.testResults.letterboxOrientation === LetterboxOrientation.Pillarbox;
    this.videoData.resizer.updateAr({
      type: AspectRatioType.AutomaticUpdate,
      ratio: ar,
      offset: this.testResults.activeLetterbox.offset / (pillarbox ? this.canvasStore.main.width : this.canvasStore.main.height),
      offsetAxis: pillarbox ? 'x' : 'y',
      variant: options?.arVariant ?? this.arVariant,
      transitionTime,
    });


    if (!options?.uncertainDetection) {
      if (this.settings.active.aard.autoDisable.onFirstChange) {
        this.status.autoDisabled = true;
      }
      if (this.settings.active.aard.autoDisable.ifNotChanged) {
        this.timers.autoDisableAt = Date.now() + this.settings.active.aard.autoDisable.ifNotChangedTimeout;
      }
    }

    this.testResults.aspectRatioUpdated = true;
  }

  private updateArCache() {
    const fileAr = this.video.videoWidth / this.video.videoHeight;
    this.mem.arCache.fileAr = fileAr;
    this.mem.arCache.canvasAr = this.canvasStore.main.width / this.canvasStore.main.height;
    this.mem.arCache.canvasArStretch = fileAr / this.mem.arCache.canvasAr;
    this.mem.arCache.compensatedWidth = this.canvasStore.main.width * this.mem.arCache.canvasArStretch;
  }

  /**
   * Calculates video's current aspect ratio based on data in testResults.
   * @returns
   */
  private getAr(): number {
    if (this.testResults.letterboxOrientation === LetterboxOrientation.Pillarbox) {
      const pillarboxCompensated = (this.testResults.letterboxSize * 2 * this.mem.arCache.canvasArStretch);

      return ((this.mem.arCache.compensatedWidth - pillarboxCompensated) / this.canvasStore.main.height);
    } else {
      const heightWithoutLetterbox = this.canvasStore.main.height - (this.testResults.letterboxSize * 2);
      return this.mem.arCache.compensatedWidth / heightWithoutLetterbox;
    }
  }

  //#endregion

}
